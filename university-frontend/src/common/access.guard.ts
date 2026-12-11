import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { ApiService } from './api.service';
import { PUBLIC, ROLES } from './decorators';
import { LogsService } from './logs.service';

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
      private reflector: Reflector,
      private api: ApiService,
      private logs: LogsService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];

    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, targets)) {
      return true;
    }

    const req = ctx.switchToHttp().getRequest<Request>();
    const roles = this.reflector.getAllAndOverride<string[]>(ROLES, targets);
    const s = req.session;

    console.log('ACCESS GUARD CHECK:', req.method, req.originalUrl);

    if (!s?.token || !s.user) {
      this.logs.write(
          'ACCESS_CONTROL',
          'FAILURE',
          req,
          'unauthenticated',
      );

      throw new UnauthorizedException();
    }

    // Reject expired or revoked tokens.
    if (!(await this.api.validate(s.token))) {
      this.logs.write(
          'ACCESS_CONTROL',
          'FAILURE',
          req,
          'invalid or expired token',
      );

      throw new UnauthorizedException();
    }

    if (!roles?.length || !roles.includes(s.user.role)) {
      this.logs.write(
          'ACCESS_CONTROL',
          'FAILURE',
          req,
          'insufficient permissions',
      );

      throw new ForbiddenException();
    }

    return true;
  }
}
