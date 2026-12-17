import { Column, Entity, PrimaryColumn } from 'typeorm';

/** paused: the bot skipped the cycle (or stopped mid-way) because of a pause set on the panel. */
export type BotCycleStatus = 'running' | 'completed' | 'failed' | 'paused';

/** An invoice Tiny refused because of its data, with Tiny's reason. */
export interface AttentionItem {
  id: string;
  message: string;
}

/**
 * One execution ("ciclo") of a scraper bot: login on Tiny, list pending
 * invoices and send each one to /webhook/startRoutine. The bot reports a full
 * snapshot of the cycle after every step, so each row is upserted by id.
 */
@Entity({ name: 'bot_cycles' })
export class BotCycle {
  @PrimaryColumn({ name: 'id', type: 'uuid' })
  id: string;

  @Column({ name: 'bot', type: 'varchar', length: 64 })
  bot: string;

  @Column({ name: 'status', type: 'varchar', length: 16 })
  status: BotCycleStatus;

  @Column({ name: 'phase', type: 'varchar', length: 32, nullable: true })
  phase: string | null;

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt: Date;

  @Column({ name: 'finished_at', type: 'timestamptz', nullable: true })
  finishedAt: Date | null;

  /** Server-side time of the last report; used to detect a dead bot. */
  @Column({ name: 'last_report_at', type: 'timestamptz' })
  lastReportAt: Date;

  /** Invoices found on Tiny for this cycle (null until listing finishes). */
  @Column({ name: 'total', type: 'integer', nullable: true })
  total: number | null;

  @Column({ name: 'processed', type: 'integer', default: 0 })
  processed: number;

  @Column({ name: 'sent', type: 'integer', default: 0 })
  sent: number;

  @Column({ name: 'already_processed', type: 'integer', default: 0 })
  alreadyProcessed: number;

  @Column({ name: 'not_found', type: 'integer', default: 0 })
  notFound: number;

  @Column({ name: 'failed', type: 'integer', default: 0 })
  failed: number;

  /** Refused by Tiny because of the invoice data: needs a manual fix. */
  @Column({ name: 'rejected', type: 'integer', default: 0 })
  rejected: number;

  /** The refused invoices of this cycle and why (latest list wins). */
  @Column({ name: 'attention', type: 'jsonb', nullable: true })
  attention: AttentionItem[] | null;

  /**
   * Invoices left pending on Tiny because their marketplace was paused,
   * per marketplace ({ shopee: 12 }).
   */
  @Column({ name: 'skipped', type: 'jsonb', nullable: true })
  skipped: Record<string, number> | null;

  @Column({ name: 'last_error', type: 'text', nullable: true })
  lastError: string | null;

  @Column({ name: 'cron', type: 'varchar', length: 64, nullable: true })
  cron: string | null;
}
