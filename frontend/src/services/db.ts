/** Minimal IndexedDB wrapper: one key-value store and one ordered queue. */

export interface QueuedOp {
  key: number;
  userId: number;
  method: 'PUT' | 'DELETE';
  path: string;
  body?: unknown;
}

let opening: Promise<IDBDatabase> | undefined;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('habit', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('kv');
      req.result.createObjectStore('outbox', { keyPath: 'key', autoIncrement: true });
    };
    req.onsuccess = () => {
      // iOS may drop the connection while the app is in the background; reopen on next use.
      req.result.onclose = () => (opening = undefined);
      resolve(req.result);
    };
    req.onerror = () => {
      opening = undefined;
      reject(req.error);
    };
  });
  return opening;
}

async function run<T>(store: 'kv' | 'outbox', mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const attempt = async () => {
    const db = await open();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  };
  try {
    return await attempt();
  } catch {
    opening = undefined;
    return attempt();
  }
}

export const kvGet = <T>(key: string) => run<T | undefined>('kv', 'readonly', (s) => s.get(key));
export const kvSet = (key: string, value: unknown) => run('kv', 'readwrite', (s) => s.put(value, key));
export const kvDelete = (key: string) => run('kv', 'readwrite', (s) => s.delete(key));

export const outboxAdd = (op: Omit<QueuedOp, 'key'>) => run('outbox', 'readwrite', (s) => s.add(op));
export const outboxDelete = (key: number) => run('outbox', 'readwrite', (s) => s.delete(key));
export const outboxList = async (userId: number) =>
  (await run<QueuedOp[]>('outbox', 'readonly', (s) => s.getAll())).filter((o) => o.userId === userId);
