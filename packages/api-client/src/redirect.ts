/**
 * Client-side mirror of the API's redirect validation (apps/api/app/core/url_safety.py):
 * only same-application relative paths are allowed after login.
 */
const ALLOWED_PATH = /^\/[A-Za-z0-9\-._~/%?=&+]*$/;

export function safeRedirectPath(value: string | null | undefined, fallback: string): string {
  if (!value || value.length > 512 || !ALLOWED_PATH.test(value)) return fallback;
  let decoded = value;
  try {
    for (let i = 0; i < 3; i += 1) decoded = decodeURIComponent(decoded);
  } catch {
    return fallback;
  }
  if (decoded.startsWith('//') || decoded.includes('\\')) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(decoded)) return fallback;
  if (/^[a-z][a-z0-9+.-]*:/i.test(decoded.slice(1))) return fallback;
  if (decoded.split(/[?#]/)[0].split('/').includes('..')) return fallback;
  return value;
}
