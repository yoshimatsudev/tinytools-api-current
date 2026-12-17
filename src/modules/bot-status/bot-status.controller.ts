import {
  Body,
  Controller,
  Get,
  BadRequestException,
  HttpCode,
  Post,
  Put,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard';
import { BOT_TOKEN_HEADER, BotTokenGuard } from '../auth/bot-token.guard';
import { BotControl, BotPauseService } from './bot-pause.service';
import { BotStatusService } from './bot-status.service';
import { ReportBotCycleDto } from './dto/report-bot-cycle.dto';
import { SetBotPauseDto } from './dto/set-bot-pause.dto';

@ApiTags('Bot status')
@Controller()
export class BotStatusController {
  constructor(
    private readonly botStatusService: BotStatusService,
    private readonly botPauseService: BotPauseService,
  ) {}

  /** Called by the scraper (tiny-scrap-2) after every step of a cycle. */
  @UseGuards(BotTokenGuard)
  @Post('bot/report')
  @HttpCode(204)
  @ApiHeader({ name: BOT_TOKEN_HEADER, required: false })
  async report(@Body() body: ReportBotCycleDto): Promise<void> {
    await this.botStatusService.report(body);
  }

  /**
   * Asked by the scraper before each cycle and each invoice: is the whole
   * bot, or some marketplace of it, paused on the panel?
   */
  @UseGuards(BotTokenGuard)
  @Get('bot/control')
  @ApiHeader({ name: BOT_TOKEN_HEADER, required: false })
  async control(@Query('bot') bot: string): Promise<BotControl> {
    if (typeof bot !== 'string' || !/^[a-z0-9_-]{1,64}$/i.test(bot)) {
      throw new BadRequestException('bot inválido');
    }
    return this.botPauseService.getControl(bot);
  }

  /** Pause or resume the logged store's bot, or one of its marketplaces. */
  @UseGuards(AuthGuard)
  @Put('api/botPause')
  async setPause(@Request() req, @Body() body: SetBotPauseDto) {
    return this.botPauseService.setPause(req.user.id, body);
  }

  /** Status of the logged user's bot (admins see every bot). */
  @UseGuards(AuthGuard)
  @Get('api/botStatus')
  async getStatus(@Request() req) {
    return this.botStatusService.getStatusForUser(req.user.id);
  }
}
