import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Response } from 'express';
import { map } from 'rxjs/operators';
import { Observable } from 'rxjs';

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const response = context.switchToHttp().getResponse<Response>();
    const start = Date.now();

    return next.handle().pipe(
      map((data) => {
        const duration = Date.now() - start;

        return {
          message: 'success',
          responseCode: response.statusCode,
          timeExecution: new Date().toISOString(),
          duration: `${duration}ms`,
          data,
        };
      }),
    );
  }
}
