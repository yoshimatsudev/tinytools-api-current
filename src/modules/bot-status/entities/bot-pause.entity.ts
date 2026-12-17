import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Scope of a pause that stops the whole bot, not just one marketplace. */
export const WHOLE_BOT = 'all';

/**
 * A pause set on the web panel. The row exists while the pause is on;
 * resuming deletes it.
 */
@Entity({ name: 'bot_pauses' })
export class BotPause {
  /** Same name as bot_cycles.bot and users.name ("megatech"). */
  @PrimaryColumn({ name: 'bot', type: 'varchar', length: 64 })
  bot: string;

  /** WHOLE_BOT or a marketplace key ("shopee", "tiktok"...). */
  @PrimaryColumn({ name: 'scope', type: 'varchar', length: 32 })
  scope: string;

  @Column({ name: 'paused_at', type: 'timestamptz' })
  pausedAt: Date;

  /** Panel login (users.username) that set the pause. */
  @Column({ name: 'paused_by', type: 'varchar', length: 255, nullable: true })
  pausedBy: string | null;
}
