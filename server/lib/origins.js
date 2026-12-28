import { HttpError } from './http.js';

/** Extra websites allowed to call this API, from CORS_ORIGINS (comma separated). Usually empty. */
export function allowedOrigins() {
  return (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

/** Block other websites from making changes with a visitor's cookie. */
export function rejectForeignWrites(req, _res, next) {
  const { origin } = req.headers;
  if (origin && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const host = req.headers['x-forwarded-host'] ?? req.headers.host;
    const sameSite = URL.canParse(origin) && new URL(origin).host === host;
    if (!sameSite && !allowedOrigins().includes(origin))
      throw new HttpError(403, 'This website is not allowed to do that.');
  }
  next();
}
