export class ApiError extends Error {
  constructor(
    /** 0 = the server could not be reached */
    readonly status: number,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
  /** Worth sending again later, unchanged. */
  get temporary() {
    return this.status === 0 || this.status === 408 || this.status === 429 || this.status >= 500;
  }
}

export async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  let text: string;
  const payload = body === undefined ? undefined : JSON.stringify(body);
  try {
    res = await fetch('/api' + path, {
      method,
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Habit-Client': 'web' },
      body: payload,
      // lets the request finish when the app is closed right after a tap (browsers allow 64 KB)
      keepalive: !!payload && payload.length < 20_000,
      signal: AbortSignal.timeout(30_000),
    });
    text = await res.text();
  } catch {
    throw new ApiError(0, 'Internet aloqasi yo‘q. Ulanishni tekshirib, qayta urinib ko‘ring.');
  }
  let data: any;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    // e.g. a hosting error page or a Wi-Fi login page instead of our API
    throw new ApiError(res.ok ? 0 : res.status, 'Server javobi noto‘g‘ri. Birozdan so‘ng qayta urinib ko‘ring.');
  }
  if (!res.ok) throw new ApiError(res.status, data?.error?.message ?? 'Xatolik yuz berdi.', data?.error?.fields);
  return data as T;
}
