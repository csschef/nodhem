export type ApiResult<T> = { ok: boolean; status: number; data: T };

export const sessionExpiredEvent = 'session-expired';

export async function api<T>(path: string, body?: unknown): Promise<ApiResult<T>> {
  const res = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T;

  if (res.status === 401 && path.startsWith('/api/admin')) {
    window.dispatchEvent(new Event(sessionExpiredEvent));
  }
  return { ok: res.ok, status: res.status, data };
}
