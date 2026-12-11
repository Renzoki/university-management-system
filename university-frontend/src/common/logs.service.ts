
import { Injectable } from '@nestjs/common';
import { appendFileSync, mkdirSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import type { Request } from 'express';

@Injectable()
export class LogsService {
  private file = join(process.cwd(), 'logs', 'security.log');

  constructor() {
    mkdirSync(dirname(this.file), { recursive: true });
  }

  write(
      event: string,
      outcome: 'SUCCESS' | 'FAILURE',
      req: Request,
      detail?: string,
  ) {
    const rec = {
      time: new Date().toISOString(),
      event,
      outcome,
      user: req.session?.user?.email ?? 'anonymous',
      ip: req.ip,
      method: req.method,
      path: req.originalUrl.split('?')[0],
      detail,
    };

    console.log('WRITING SECURITY LOG:', rec);
    console.log('LOG FILE:', this.file);

    try {
      appendFileSync(this.file, JSON.stringify(rec) + '\n');
    } catch (error) {
      console.error('FAILED TO WRITE SECURITY LOG:', error);
    }
  }

  recent(n = 300): any[] {
    try {
      return readFileSync(this.file, 'utf8')
          .trim()
          .split('\n')
          .slice(-n)
          .reverse()
          .map((l) => JSON.parse(l));
    } catch {
      return [];
    }
  }
}
