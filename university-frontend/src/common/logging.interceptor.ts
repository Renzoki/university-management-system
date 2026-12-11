import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { tap } from 'rxjs';
import { LogsService } from './logs.service';

/** Logs every successful state-changing request. Failures are logged by the exception filter. */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(private logs: LogsService) {}

  intercept(ctx: ExecutionContext, next: CallHandler) {
    const req = ctx.switchToHttp().getRequest();
    return next.handle().pipe(
      tap(() => {
        if (req.method !== 'GET') this.logs.write('ACTION', 'SUCCESS', req);
      }),
    );
  }
}
