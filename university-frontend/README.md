# University Frontend (NestJS, server-rendered)

Env vars (all optional): PORT=3000, AUTH_URL=http://localhost:8080, ACADEMIC_URL=http://localhost:8081,
SESSION_SECRET=<long random string>, NODE_ENV=production (enables Secure cookie; needs HTTPS).

    npm install
    npm run start:dev      # http://localhost:3000

Start the authentication service (8080) and academic service (8081) first.
Security events are written to logs/security.log and viewable by admins at /admin/logs.
