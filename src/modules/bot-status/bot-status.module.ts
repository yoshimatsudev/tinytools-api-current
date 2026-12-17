import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WebModule } from '../web/web.module';
import { BotPauseService } from './bot-pause.service';
import { BotStatusController } from './bot-status.controller';
import { BotStatusService } from './bot-status.service';
import { BotCycle } from './entities/bot-cycle.entity';
import { BotPause } from './entities/bot-pause.entity';

@Module({
  imports: [WebModule, TypeOrmModule.forFeature([BotCycle, BotPause])],
  providers: [BotStatusService, BotPauseService],
  controllers: [BotStatusController],
  // The webhook refuses invoices of a paused bot/marketplace.
  exports: [BotPauseService],
})
export class BotStatusModule {}
