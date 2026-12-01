import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BotCycleStatus } from '../entities/bot-cycle.entity';

export const BOT_CYCLE_STATUSES: BotCycleStatus[] = [
  'running',
  'completed',
  'failed',
];

/** Full snapshot of a cycle, sent by the scraper after every step. */
export class ReportBotCycleDto {
  @ApiProperty({ example: 'megatech' })
  @IsString()
  @Matches(/^[a-z0-9_-]{1,64}$/i)
  bot: string;

  @ApiProperty()
  @IsUUID()
  cycleId: string;

  @ApiProperty({ enum: BOT_CYCLE_STATUSES })
  @IsIn(BOT_CYCLE_STATUSES)
  status: BotCycleStatus;

  @ApiPropertyOptional({ example: 'sending' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  phase?: string;

  @ApiProperty()
  @IsISO8601()
  startedAt: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsISO8601()
  finishedAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  total?: number;

  @ApiProperty()
  @IsInt()
  @Min(0)
  processed: number;

  @ApiProperty()
  @IsInt()
  @Min(0)
  sent: number;

  @ApiProperty()
  @IsInt()
  @Min(0)
  alreadyProcessed: number;

  @ApiProperty()
  @IsInt()
  @Min(0)
  notFound: number;

  @ApiProperty()
  @IsInt()
  @Min(0)
  failed: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  lastError?: string;

  @ApiPropertyOptional({ example: '*/35 * * * *' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  cron?: string;
}
