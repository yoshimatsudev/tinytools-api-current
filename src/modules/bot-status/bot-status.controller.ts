import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard';
import { BotStatusService } from './bot-status.service';
import { ReportBotCycleDto } from './dto/report-bot-cycle.dto';

@ApiTags('Bot status')
@Controller()
export class BotStatusController {
  constructor(private readonly botStatusService: BotStatusService) {}

  /** Called by the scraper (tiny-scrap-2) after every step of a cycle. */
  @Post('bot/report')
  @HttpCode(204)
  @ApiHeader({ name: 'x-bot-token', required: false })
  async report(
    @Headers('x-bot-token') token: string | undefined,
    @Body() body: ReportBotCycleDto,
  ): Promise<void> {
    this.botStatusService.assertReportToken(token);
    await this.botStatusService.report(body);
  }

  /** Status of the logged user's bot (admins see every bot). */
  @UseGuards(AuthGuard)
  @Get('api/botStatus')
  async getStatus(@Request() req) {
    return this.botStatusService.getStatusForUser(req.user.id);
  }
}
