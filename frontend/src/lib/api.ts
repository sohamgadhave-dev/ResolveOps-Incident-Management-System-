export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
const base = import.meta.env.VITE_API_BASE_URL || '/api/v1';
let csrf: Promise<string> | undefined;
async function csrfToken() {
  if (!csrf)
    csrf = fetch(base + '/auth/csrf', { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok)
          throw new ApiError(
            res.status,
            'CSRF_FAILED',
            'Unable to initialize request',
          );
        return (await res.json()).data.token as string;
      })
      .catch((error: unknown) => {
        csrf = undefined;
        throw error;
      });
  return csrf;
}
export async function api<T>(
  path: string,
  method = 'GET',
  body?: unknown,
  retry = true,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (!['GET', 'HEAD'].includes(method))
    headers['X-CSRF-Token'] = await csrfToken();
  const response = await fetch(base + path, {
    method,
    headers,
    credentials: 'include',
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const payload = await response.json().catch(() => null);
  if (
    response.status === 403 &&
    payload?.error?.code === 'CSRF_INVALID' &&
    retry
  ) {
    csrf = undefined;
    return api<T>(path, method, body, false);
  }
  if (response.status === 401 && !path.startsWith('/auth/')) {
    window.dispatchEvent(new Event('resolveops:session-expired'));
  }
  if (!response.ok || !payload?.success)
    throw new ApiError(
      response.status,
      payload?.error?.code ?? 'REQUEST_FAILED',
      payload?.error?.message ?? 'Request failed. Please try again.',
    );
  if (path === '/auth/logout') csrf = undefined;
  return payload.data as T;
}
export function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Something went wrong. Please try again.';
}
