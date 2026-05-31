import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const timeExecution = new Date().toISOString();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';

    // Handle Nest HTTP exceptions
    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse() as unknown;

      if (typeof res === 'string') {
        message = res;
      } else if (typeof res === 'object' && res !== null) {
        const maybeMessage = (res as { message?: unknown }).message;
        if (typeof maybeMessage === 'string') {
          message = maybeMessage;
        } else if (Array.isArray(maybeMessage)) {
          message = maybeMessage.join(', ');
        } else {
          // Fallback: stringify object response
          try {
            message = JSON.stringify(res);
          } catch {
            message = 'Internal server error';
          }
        }
      }
    }

    response.status(status).json({
      error: message,
      errorCode: status,
      timeExecution,
      stack:
        process.env.NODE_ENV === 'production'
          ? undefined
          : exception instanceof Error
            ? exception.stack
            : undefined,
      path: request.url,
    });
  }
}
