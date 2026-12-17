import { IsBoolean, IsIn, IsString, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { WHOLE_BOT } from '../entities/bot-pause.entity';
import { MARKETPLACE_KEYS } from '../marketplaces';

export const PAUSE_SCOPES = [WHOLE_BOT, ...MARKETPLACE_KEYS];

/** Pause or resume a whole bot (scope "all") or one of its marketplaces. */
export class SetBotPauseDto {
  @ApiProperty({ example: 'megatech' })
  @IsString()
  @Matches(/^[a-z0-9_-]{1,64}$/i)
  bot: string;

  @ApiProperty({ enum: PAUSE_SCOPES, example: 'shopee' })
  @IsIn(PAUSE_SCOPES)
  scope: string;

  @ApiProperty()
  @IsBoolean()
  paused: boolean;
}
