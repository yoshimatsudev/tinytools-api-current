import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, MoreThanOrEqual, Repository } from 'typeorm';
import { WebRepository } from '../web/web.repository';
import { ADMIN_ROLE, BotPauseService, controlFrom } from './bot-pause.service';
import {
  applyPause,
  BotState,
  effectiveCycleStatus,
  isIdlePauseCycle,
  outcomePercentages,
  progressPercent,
  resolveBotState,
  StateThresholds,
  summarizeCycles,
} from './bot-status.calculator';
import { ReportBotCycleDto } from './dto/report-bot-cycle.dto';
import { BotCycle } from './entities/bot-cycle.entity';
import { WHOLE_BOT } from './entities/bot-pause.entity';
import { MARKETPLACES, sanitizeSkipped } from './marketplaces';

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const RECENT_CYCLES = 10;
const RETENTION_DAYS = 30;
const MAX_ERROR_LENGTH = 2000;

@Injectable()
export class BotStatusService {
  constructor(
    @InjectRepository(BotCycle)
    private readonly cycles: Repository<BotCycle>,
    private readonly webRepository: WebRepository,
    private readonly config: ConfigService,
    private readonly botPauseService: BotPauseService,
  ) {}

  async report(dto: ReportBotCycleDto): Promise<void> {
    const now = new Date();

    await this.cycles.upsert(
      {
        id: dto.cycleId,
        bot: dto.bot.toLowerCase(),
        status: dto.status,
        phase: dto.phase ?? null,
        startedAt: new Date(dto.startedAt),
        finishedAt: dto.finishedAt ? new Date(dto.finishedAt) : null,
        lastReportAt: now,
        total: dto.total ?? null,
        processed: dto.processed,
        sent: dto.sent,
        alreadyProcessed: dto.alreadyProcessed,
        notFound: dto.notFound,
        failed: dto.failed,
        rejected: dto.rejected ?? 0,
        attention: dto.attention
          ? dto.attention.map(({ id, message }) => ({
              id,
              message: message.slice(0, MAX_ERROR_LENGTH),
            }))
          : null,
        skipped: sanitizeSkipped(dto.skipped),
        lastError: dto.lastError ? dto.lastError.slice(0, MAX_ERROR_LENGTH) : null,
        cron: dto.cron ?? null,
      },
      ['id'],
    );

    if (dto.status !== 'running') {
      await this.cycles.delete({
        startedAt: LessThan(new Date(now.getTime() - RETENTION_DAYS * DAY_MS)),
      });
    }
  }

  async getStatusForUser(userId: number) {
    const user = await this.webRepository.getUserById(userId);
    if (!user) throw new UnauthorizedException();

    const now = new Date();
    const bots =
      user.role >= ADMIN_ROLE ? await this.listReportingBots() : [user.name];

    return {
      generatedAt: now.toISOString(),
      bots: await Promise.all(bots.map((bot) => this.getBotStatus(bot, now))),
    };
  }

  private thresholds(): StateThresholds {
    const minutes = (key: string, fallback: number) => {
      const value = Number(this.config.get(key));
      return (Number.isFinite(value) && value > 0 ? value : fallback) * MINUTE_MS;
    };
    return {
      runningStaleMs: minutes('BOT_RUNNING_STALE_MINUTES', 30),
      offlineAfterMs: minutes('BOT_OFFLINE_AFTER_MINUTES', 90),
    };
  }

  private async listReportingBots(): Promise<string[]> {
    const rows = await this.cycles
      .createQueryBuilder('cycle')
      .select('cycle.bot', 'bot')
      .distinct(true)
      .orderBy('bot')
      .getRawMany<{ bot: string }>();
    return rows.map((row) => row.bot);
  }

  private async getBotStatus(bot: string, now: Date) {
    const thresholds = this.thresholds();
    const name = bot.toLowerCase();

    const recent = await this.cycles.find({
      where: { bot: name },
      order: { startedAt: 'DESC' },
      take: RECENT_CYCLES,
    });
    const last24h = await this.cycles.find({
      where: {
        bot: name,
        startedAt: MoreThanOrEqual(new Date(now.getTime() - DAY_MS)),
      },
    });

    const serialize = (cycle: BotCycle) => ({
      id: cycle.id,
      status: effectiveCycleStatus(cycle, now, thresholds),
      phase: cycle.phase,
      startedAt: cycle.startedAt,
      finishedAt: cycle.finishedAt,
      lastReportAt: cycle.lastReportAt,
      total: cycle.total,
      processed: cycle.processed,
      sent: cycle.sent,
      alreadyProcessed: cycle.alreadyProcessed,
      notFound: cycle.notFound,
      failed: cycle.failed,
      rejected: cycle.rejected,
      skipped: cycle.skipped ?? null,
      lastError: cycle.lastError,
      progressPercent: progressPercent(cycle),
      percentages: outcomePercentages(cycle),
    });

    const pauses = await this.botPauseService.list(name);
    const wholePause = pauses.find((pause) => pause.scope === WHOLE_BOT);

    const latest = recent[0];
    const state: BotState = applyPause(
      resolveBotState(latest, now, thresholds),
      !!wholePause,
    );
    // Ticks skipped while paused carry no numbers: show the last real cycle.
    const lastFinished = recent.find(
      (cycle) =>
        effectiveCycleStatus(cycle, now, thresholds) !== 'running' &&
        !isIdlePauseCycle(cycle),
    );
    // Latest cycle that listed the pending invoices on Tiny.
    const lastListing = recent.find((cycle) => cycle.total !== null);
    const lastFailed = recent.find((cycle) => cycle.lastError);
    // A cycle that failed at login never reached the invoices: keep showing
    // the list from the last cycle that went through all of them.
    const lastCompleted = recent.find(
      (cycle) => effectiveCycleStatus(cycle, now, thresholds) === 'completed',
    );

    return {
      bot: name,
      state,
      lastSeenAt: latest?.lastReportAt ?? null,
      cron: latest?.cron ?? null,
      current: state === 'running' ? serialize(latest) : null,
      control: controlFrom(pauses),
      pause: {
        paused: !!wholePause,
        pausedAt: wholePause?.pausedAt ?? null,
        pausedBy: wholePause?.pausedBy ?? null,
      },
      marketplaces: MARKETPLACES.map(({ key, label }) => {
        const pause = pauses.find((p) => p.scope === key);
        // Only a listing made after the pause knows how many are waiting.
        const counted =
          pause &&
          lastListing &&
          new Date(lastListing.startedAt) >= new Date(pause.pausedAt);
        return {
          key,
          label,
          paused: !!pause,
          pausedAt: pause?.pausedAt ?? null,
          pausedBy: pause?.pausedBy ?? null,
          waiting: counted ? lastListing.skipped?.[key] ?? 0 : null,
        };
      }),
      lastCycle: lastFinished ? serialize(lastFinished) : null,
      lastError: lastFailed
        ? { at: lastFailed.lastReportAt, message: lastFailed.lastError }
        : null,
      // Invoices refused by Tiny in the last completed cycle: they stay on
      // Tiny's pending list until someone fixes them by hand.
      needsAttention: {
        at: lastCompleted?.finishedAt ?? lastCompleted?.lastReportAt ?? null,
        invoices: lastCompleted?.attention ?? [],
      },
      last24h: summarizeCycles(last24h, now, thresholds),
      recentCycles: recent.map(serialize),
    };
  }
}
