import 'reflect-metadata';
import './common/session';
import { ValidationError } from 'class-validator';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import * as express from 'express';
import session from 'express-session';
import helmet from 'helmet';
import hbs from 'hbs';
import { join } from 'path';
import { AppModule } from './app.module';
import { ValidationFailure } from './common/dto';

const firstMessage = (errs: ValidationError[]): string => {
    for (const e of errs) {
        if (e.constraints) return Object.values(e.constraints)[0];
        if (e.children?.length) return firstMessage(e.children);
    }
    return 'Invalid input.';
};

async function bootstrap() {
    const app = await NestFactory.create<NestExpressApplication>(AppModule);
    const prod = process.env.NODE_ENV === 'production';

    app.use(
        helmet({
            referrerPolicy: { policy: 'same-origin' },
        }),
    );
    app.use(express.urlencoded({ extended: true, limit: '50kb' }));
    app.use(
        session({
            name: 'connect.sid',
            secret: process.env.SESSION_SECRET ?? 'dev-only-change-me-please-0123456789',
            resave: false,
            saveUninitialized: false,
            cookie: { httpOnly: true, sameSite: 'lax', secure: prod, maxAge: 60 * 60 * 1000 }, // matches 1h token
        }),
    );

    hbs.registerHelper('eq', (a, b) => a === b);
    app.setBaseViewsDir(join(process.cwd(), 'views'));
    app.setViewEngine('hbs');
    app.useStaticAssets(join(process.cwd(), 'public'));

    // Validation failures reject the request; input is never "sanitized".
    app.useGlobalPipes(
        new ValidationPipe({
            transform: true,
            whitelist: true,
            exceptionFactory: (errs) => new ValidationFailure(firstMessage(errs)),
        }),
    );

    await app.listen(process.env.PORT ?? 3000);
}
bootstrap();