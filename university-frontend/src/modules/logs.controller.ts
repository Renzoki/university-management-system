import { Controller, Get, Render } from '@nestjs/common';
import { Roles } from '../common/decorators';
import { LogsService } from '../common/logs.service';

@Controller('admin')
export class LogsController {
  constructor(private logs: LogsService) {}

  @Roles('ADMIN') @Get('logs')
  @Render('logs')
  view() {
    return { title: 'Security logs', entries: this.logs.recent() };
  }
}
