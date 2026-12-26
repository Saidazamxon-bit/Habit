import { createECDH, createHash, randomUUID } from 'node:crypto';
import { del, get, put } from '@vercel/blob';
import { QueueClient } from '@vercel/queue';
import { sendNotification } from 'web-push';
import { dueAt, MAX_WAIT, nextAt } from './schedule.js';

/*
 * One file per phone: its push address and its reminders. For each phone exactly one message waits in
 * the queue, set to the next ringing time; delivering it sends the notifications and queues the next one.
 * Every change gets a new version, which makes the message that was waiting before harmless.
 */

// A message is delivered to the deployment that sent it, so a waiting chain stays on its version until
// the phone sends its reminders again (on any change, and at least every 3 days of use).
export const queue = new QueueClient();
export const TOPIC = 'eslatma';
const HOUR = 3_600_000;

const pathOf = (id) => `telefon/${id}.json`;
export const idOf = (endpoint) => createHash('sha256').update(endpoint).digest('hex');

export async function load(id) {
  const file = await get(pathOf(id), { access: 'private', useCache: false });
  return file?.stream ? new Response(file.stream).json() : null;
}
export const remove = (id) => del(pathOf(id));

export async function save(data) {
  const id = idOf(data.subscription.endpoint);
  const device = { ...data, version: randomUUID() };
  await put(pathOf(id), JSON.stringify(device), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
  return enqueue(id, device, Date.now());
}

async function enqueue(id, device, after) {
  const next = nextAt(device.reminders, device.timezone, after);
  if (next === null) return null;
  const at = Math.min(next, Date.now() + MAX_WAIT);
  await queue.send(TOPIC, { id, version: device.version, at }, {
    delaySeconds: Math.max(0, Math.ceil((at - Date.now()) / 1000)),
    retentionSeconds: 7 * 24 * 3600,
    // A repeated delivery must not start a second chain.
    idempotencyKey: `${id}:${device.version}:${after}`,
  });
  return next;
}

export async function deliver({ id, version, at }) {
  const device = await load(id);
  if (!device || device.version !== version) return;
  // After a long outage skip what is no longer useful instead of sending it all at once.
  const late = Date.now() - at > HOUR;
  await enqueue(id, device, late ? at + Math.floor((Date.now() - at) / HOUR) * HOUR : at);
  if (late) return;
  const results = await Promise.all(dueAt(device.reminders, device.timezone, at).map((r) => push(device.subscription, r)));
  console.log(`eslatma ${id.slice(0, 8)}: ${results.join(', ') || 'keyingi vaqt rejalashtirildi'}`);
  if (results.includes('gone')) await remove(id);
  else if (results.includes('retry')) throw new Error('push service is unavailable');
}

export function publicKey() {
  const ecdh = createECDH('prime256v1');
  ecdh.setPrivateKey(process.env.VAPID_PRIVATE_KEY, 'base64url');
  return ecdh.getPublicKey('base64url');
}

/** 'sent' | 'gone' (the app was removed) | 'retry' | 'refused' */
export async function push(subscription, { id, title, text, url }) {
  try {
    await sendNotification(subscription, JSON.stringify({ title, body: text, tag: id, url }), {
      TTL: 3600,
      urgency: 'high',
      timeout: 10_000,
      vapidDetails: { subject: process.env.VAPID_SUBJECT, publicKey: publicKey(), privateKey: process.env.VAPID_PRIVATE_KEY },
    });
    return 'sent';
  } catch (e) {
    const status = e?.statusCode;
    if (status === 404 || status === 410) return 'gone';
    console.error('push failed', status ?? e?.code ?? e?.name, String(e?.body ?? '').slice(0, 200));
    return !status || status === 429 || status >= 500 ? 'retry' : 'refused';
  }
}
