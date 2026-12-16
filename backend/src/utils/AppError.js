/**
 * Operational application error carrying HTTP status, machine-readable code, and field errors.
 */
export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_SERVER_ERROR', errors = []) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export const badRequest = (message, errors = [], code = 'BAD_REQUEST') =>
  new AppError(message, 400, code, errors);

export const unauthorized = (message = 'Authentication required.', code = 'UNAUTHORIZED') =>
  new AppError(message, 401, code);

export const forbidden = (message = 'You do not have permission to perform this action.', code = 'FORBIDDEN') =>
  new AppError(message, 403, code);

export const notFound = (message = 'Resource not found.', code = 'NOT_FOUND') =>
  new AppError(message, 404, code);

export const conflict = (message, code = 'CONFLICT') =>
  new AppError(message, 409, code);

export const unprocessable = (message, code = 'UNPROCESSABLE_ENTITY') =>
  new AppError(message, 422, code);

export const tooManyRequests = (message = 'Too many requests. Please try again later.', code = 'TOO_MANY_REQUESTS') =>
  new AppError(message, 429, code);

export const serviceUnavailable = (message = 'Dependent service unavailable.', code = 'SERVICE_UNAVAILABLE') =>
  new AppError(message, 503, code);
