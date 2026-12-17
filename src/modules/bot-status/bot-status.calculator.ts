import { BotCycle } from './entities/bot-cycle.entity';

/**
 * running  – a cycle is in progress and the bot reported recently
 * idle     – last cycle finished fine, waiting for the next cron tick
 * error    – last cycle failed (e.g. Tiny login rejected)
 * offline  – the bot stopped reporting (container down, crashed mid-cycle…)
 * paused   – paused on the panel: the bot does not log in nor send invoices
 * unknown  – the bot never reported anything
 */
export type BotState =
  | 'running'
  | 'idle'
  | 'error'
  | 'offline'
  | 'paused'
  | 'unknown';

/** Like BotCycleStatus, plus cycles that stopped reporting mid-way. */
export type EffectiveCycleStatus =
  | 'running'
  | 'completed'
  | 'failed'
  | 'paused'
  | 'interrupted';

export interface StateThresholds {
  /** A running cycle with no report for this long is considered dead. */
  runningStaleMs: number;
  /** A finished bot with no report for this long is considered offline. */
  offlineAfterMs: number;
}

export type CycleCounts = Pick<
  BotCycle,
  'processed' | 'sent' | 'alreadyProcessed' | 'notFound' | 'failed' | 'rejected'
>;

export interface OutcomePercentages {
  sent: number | null;
  alreadyProcessed: number | null;
  notFound: number | null;
  failed: number | null;
  rejected: number | null;
}

/** Percentage rounded to one decimal; null when there is nothing to divide. */
export function percent(part: number, whole: number): number | null {
  if (!whole) return null;
  return Math.round((part / whole) * 1000) / 10;
}

/** How the processed invoices ended up, as % of the processed ones. */
export function outcomePercentages(counts: CycleCounts): OutcomePercentages {
  return {
    sent: percent(counts.sent, counts.processed),
    alreadyProcessed: percent(counts.alreadyProcessed, counts.processed),
    notFound: percent(counts.notFound, counts.processed),
    failed: percent(counts.failed, counts.processed),
    rejected: percent(counts.rejected ?? 0, counts.processed),
  };
}

/** % of the invoices listed in this cycle that were already handled. */
export function progressPercent(
  cycle: Pick<BotCycle, 'total' | 'processed'>,
): number | null {
  if (cycle.total === null || cycle.total === undefined) return null;
  if (cycle.total === 0) return 100;
  return Math.min(100, percent(cycle.processed, cycle.total));
}

function msSince(date: Date, now: Date): number {
  return now.getTime() - new Date(date).getTime();
}

export function effectiveCycleStatus(
  cycle: Pick<BotCycle, 'status' | 'lastReportAt'>,
  now: Date,
  thresholds: StateThresholds,
): EffectiveCycleStatus {
  if (
    cycle.status === 'running' &&
    msSince(cycle.lastReportAt, now) > thresholds.runningStaleMs
  ) {
    return 'interrupted';
  }
  return cycle.status;
}

export function resolveBotState(
  latest: Pick<BotCycle, 'status' | 'lastReportAt'> | undefined,
  now: Date,
  thresholds: StateThresholds,
): BotState {
  if (!latest) return 'unknown';

  const status = effectiveCycleStatus(latest, now, thresholds);
  if (status === 'running') return 'running';
  if (status === 'interrupted') return 'offline';
  if (msSince(latest.lastReportAt, now) > thresholds.offlineAfterMs) {
    return 'offline';
  }
  if (status === 'paused') return 'paused';
  return status === 'failed' ? 'error' : 'idle';
}

/**
 * A pause set on the panel wins over the last cycle as soon as it is set,
 * before the bot's next tick reports it. A running cycle keeps "running"
 * (it stops after the invoice being sent) and a dead bot keeps "offline".
 */
export function applyPause(state: BotState, wholeBotPaused: boolean): BotState {
  if (!wholeBotPaused) return state === 'paused' ? 'idle' : state;
  return state === 'running' || state === 'offline' ? state : 'paused';
}

/** A tick skipped while the whole bot was paused: it never listed invoices. */
export function isIdlePauseCycle(
  cycle: Pick<BotCycle, 'status' | 'total'>,
): boolean {
  return cycle.status === 'paused' && cycle.total === null;
}

export interface CyclesSummary extends CycleCounts {
  cycles: number;
  completedCycles: number;
  failedCycles: number;
  interruptedCycles: number;
  pausedCycles: number;
  percentages: OutcomePercentages;
}

export function summarizeCycles(
  cycles: Pick<
    BotCycle,
    | 'status'
    | 'lastReportAt'
    | 'processed'
    | 'sent'
    | 'alreadyProcessed'
    | 'notFound'
    | 'failed'
    | 'rejected'
  >[],
  now: Date,
  thresholds: StateThresholds,
): CyclesSummary {
  const totals: CycleCounts = {
    processed: 0,
    sent: 0,
    alreadyProcessed: 0,
    notFound: 0,
    failed: 0,
    rejected: 0,
  };
  let completedCycles = 0;
  let failedCycles = 0;
  let interruptedCycles = 0;
  let pausedCycles = 0;

  for (const cycle of cycles) {
    totals.processed += cycle.processed;
    totals.sent += cycle.sent;
    totals.alreadyProcessed += cycle.alreadyProcessed;
    totals.notFound += cycle.notFound;
    totals.failed += cycle.failed;
    totals.rejected += cycle.rejected ?? 0;

    const status = effectiveCycleStatus(cycle, now, thresholds);
    if (status === 'completed') completedCycles++;
    if (status === 'failed') failedCycles++;
    if (status === 'interrupted') interruptedCycles++;
    if (status === 'paused') pausedCycles++;
  }

  return {
    cycles: cycles.length,
    completedCycles,
    failedCycles,
    interruptedCycles,
    pausedCycles,
    ...totals,
    percentages: outcomePercentages(totals),
  };
}
