/** An error whose message is safe and useful to show to the person using the app. */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Read a string field: anything that is not a string (such as a query object) becomes ''. */
export function text(value, maxLength = 200) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

export function notFound(_req, res) {
  res.status(404).json({ success: false, error: 'Not found' });
}

// Express recognises error handlers by their four arguments.
export function errorHandler(error, req, res, _next) {
  let status = Number(error.status || error.statusCode) || 500;
  let message = 'Something went wrong on our side. Please try again.';

  if (error instanceof HttpError) message = error.message;
  else if (error.code === 'LIMIT_FILE_SIZE')
    [status, message] = [413, 'This file is too large. Please choose one under 4 MB.'];
  else if (error.name === 'MulterError') [status, message] = [400, 'The file could not be read. Please try again.'];
  else if (error.type === 'entity.too.large') message = 'That message is too long.';
  else if (status < 500) message = 'The request could not be understood.';

  if (status >= 500) console.error(`[api] ${req.method} ${req.path} failed:`, error);
  if (res.headersSent) return res.end();
  res.status(status).json({ success: false, error: message });
}
