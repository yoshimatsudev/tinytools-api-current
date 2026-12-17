import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BotCycleStatus } from '../entities/bot-cycle.entity';

export const BOT_CYCLE_STATUSES: BotCycleStatus[] = [
  'running',
  'completed',
  'failed',
  'paused',
];

export class AttentionItemDto {
  @ApiProperty({ example: '996792281' })
  @IsString()
  @Matches(/^[0-9]{1,20}$/)
  id: string;

  @ApiProperty()
  @IsString()
  @MaxLength(2000)
  message: string;
}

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

  /** Optional so bots without this field keep reporting. */
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  rejected?: number;

  @ApiPropertyOptional({ type: [AttentionItemDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => AttentionItemDto)
  attention?: AttentionItemDto[];

  /** Invoices left pending because their marketplace is paused ({ shopee: 12 }). */
  @ApiPropertyOptional({ example: { shopee: 12 } })
  @IsOptional()
  @IsObject()
  skipped?: Record<string, number>;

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
