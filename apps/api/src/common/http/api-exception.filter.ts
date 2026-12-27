import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import type { RequestWithId } from './request-id.middleware.js';

export interface ApiFieldError {
  field: string;
  code: string;
}

export interface ApiErrorEnvelope {
  code: string;
  message: string;
  fieldErrors: ApiFieldError[];
  requestId: string;
}

const UPPER_CODE_RE = /^[A-Z][A-Z0-9_:-]{1,99}$/;

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<RequestWithId>();
    const res = http.getResponse<Response>();
    const requestId = req.requestId ?? 'unknown';

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse();
      const envelope = this.normalizeHttpError(status, payload, requestId);
      res.status(status).json(envelope);
      return;
    }

    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred.',
      fieldErrors: [],
      requestId,
    } satisfies ApiErrorEnvelope);
  }

  private normalizeHttpError(status: number, payload: unknown, requestId: string): ApiErrorEnvelope {
    if (typeof payload === 'string') {
      const isCode = UPPER_CODE_RE.test(payload);
      return {
        code: isCode ? payload : this.defaultCodeForStatus(status),
        message: payload,
        fieldErrors: [],
        requestId,
      };
    }

    if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
      const record = payload as Record<string, unknown>;
      const rawMessage = record.message;
      const rawCode = typeof record.code === 'string' ? record.code : undefined;

      let message = 'Request failed.';
      let code = rawCode ?? this.defaultCodeForStatus(status);

      if (typeof rawMessage === 'string' && rawMessage.trim()) {
        message = rawMessage;
        if (!rawCode && UPPER_CODE_RE.test(rawMessage)) {
          code = rawMessage;
        }
      } else if (Array.isArray(rawMessage) && rawMessage.length > 0 && typeof rawMessage[0] === 'string') {
        message = rawMessage.join('; ');
      }

      const fieldErrors = Array.isArray(record.fieldErrors)
        ? record.fieldErrors.filter(
            (item): item is ApiFieldError =>
              Boolean(item) &&
              typeof item === 'object' &&
              typeof (item as Record<string, unknown>).field === 'string' &&
              typeof (item as Record<string, unknown>).code === 'string',
          )
        : [];

      return { code, message, fieldErrors, requestId };
    }

    return {
      code: this.defaultCodeForStatus(status),
      message: 'Request failed.',
      fieldErrors: [],
      requestId,
    };
  }

  private defaultCodeForStatus(status: number): string {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return 'VALIDATION_FAILED';
      case HttpStatus.UNAUTHORIZED:
        return 'UNAUTHORIZED';
      case HttpStatus.FORBIDDEN:
        return 'FORBIDDEN';
      case HttpStatus.NOT_FOUND:
        return 'NOT_FOUND';
      case HttpStatus.CONFLICT:
        return 'CONFLICT';
      case HttpStatus.TOO_MANY_REQUESTS:
        return 'RATE_LIMITED';
      case HttpStatus.BAD_GATEWAY:
        return 'UPSTREAM_ERROR';
      case HttpStatus.SERVICE_UNAVAILABLE:
        return 'SERVICE_UNAVAILABLE';
      default:
        return 'HTTP_ERROR';
    }
  }
}
