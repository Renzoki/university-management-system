
import { ForbiddenException, Injectable, NestMiddleware } from '@nestjs/common';
import { randomBytes, timingSafeEqual } from 'crypto';
import type { NextFunction, Request, Response } from 'express';

const ROLE_LABELS = {
  STUDENT: 'Student',
  FACULTY: 'Professor',
  ADMIN: 'Administrator',
};

@Injectable()
export class LocalsMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const s = req.session;

    s.csrf ??= randomBytes(32).toString('hex');

    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const sent = req.body?._csrf;

      const valid =
          typeof sent === 'string' &&
          typeof s.csrf === 'string' &&
          sent.length === s.csrf.length &&
          timingSafeEqual(Buffer.from(sent), Buffer.from(s.csrf));

      if (!valid) {
        console.error('CSRF VALIDATION FAILED:', {
          method: req.method,
          path: req.originalUrl,
          hasSubmittedToken: typeof sent === 'string',
          submittedTokenLength: typeof sent === 'string' ? sent.length : null,
          hasSessionToken: typeof s.csrf === 'string',
          sessionTokenLength: typeof s.csrf === 'string' ? s.csrf.length : null,
          sessionId: req.sessionID,
        });

        throw new ForbiddenException();
      }
    }

    res.locals.csrf = s.csrf;
    res.locals.flash = s.flash;
    delete s.flash;

    res.locals.user = s.user;
    res.locals.roleLabel = s.user
        ? ROLE_LABELS[s.user.role]
        : undefined;

    res.locals.isAdmin = s.user?.role === 'ADMIN';
    res.locals.isStudent = s.user?.role === 'STUDENT';
    res.locals.isFaculty = s.user?.role === 'FACULTY';

    next();
  }
}
