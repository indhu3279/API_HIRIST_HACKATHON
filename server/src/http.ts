import { randomUUID } from 'node:crypto';
import type { ErrorRequestHandler, RequestHandler, Response } from 'express';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly retryable = false,
    public readonly field?: string,
  ) {
    super(message);
  }
}

export function sendData<T>(res: Response, data: T): void {
  res.json({ data, requestId: res.locals.requestId ?? randomUUID() });
}

export const identifyRequest: RequestHandler = (_req, res, next) => {
  res.locals.requestId = randomUUID();
  res.setHeader('Cache-Control', 'no-store');
  next();
};

export const handleError: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  const parserType = (error as { type?: unknown } | null)?.type;
  const failure = error instanceof ApiError ? error
    : parserType === 'entity.too.large' ? new ApiError(413, 'FILE_TOO_LARGE', 'The submitted data is too large.')
    : parserType === 'entity.parse.failed' ? new ApiError(400, 'INVALID_INPUT', 'Send a valid JSON request.')
    : new ApiError(500, 'INTERNAL_ERROR', 'The request could not be completed. Try again.', true);
  res.status(failure.status).json({
    error: { code: failure.code, message: failure.message, retryable: failure.retryable, field: failure.field },
    requestId: res.locals.requestId ?? randomUUID(),
  });
};
