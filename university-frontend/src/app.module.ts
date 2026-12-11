import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AccessGuard } from './common/access.guard';
import { ApiService } from './common/api.service';
import { AppExceptionFilter } from './common/exception.filter';
import { LocalsMiddleware } from './common/locals.middleware';
import { LoggingInterceptor } from './common/logging.interceptor';
import { LogsService } from './common/logs.service';
import { AccountController } from './modules/account.controller';
import { CoursesController } from './modules/courses.controller';
import { EnrollmentsController } from './modules/enrollments.controller';
import { LogsController } from './modules/logs.controller';

@Module({
  controllers: [AccountController, CoursesController, EnrollmentsController, LogsController],
  providers: [
    ApiService,
    LogsService,
    { provide: APP_GUARD, useClass: AccessGuard },
    { provide: APP_FILTER, useClass: AppExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LocalsMiddleware).forRoutes('*path');
  }
}
