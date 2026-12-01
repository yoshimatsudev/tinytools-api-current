import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WebModule } from '../web/web.module';
import { BotStatusController } from './bot-status.controller';
import { BotStatusService } from './bot-status.service';
import { BotCycle } from './entities/bot-cycle.entity';

@Module({
  imports: [WebModule, TypeOrmModule.forFeature([BotCycle])],
  providers: [BotStatusService],
  controllers: [BotStatusController],
})
export class BotStatusModule {}
