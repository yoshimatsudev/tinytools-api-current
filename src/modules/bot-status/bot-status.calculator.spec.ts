import {
  effectiveCycleStatus,
  outcomePercentages,
  percent,
  progressPercent,
  resolveBotState,
  StateThresholds,
  summarizeCycles,
} from './bot-status.calculator';

const MIN = 60 * 1000;
const thresholds: StateThresholds = {
  runningStaleMs: 30 * MIN,
  offlineAfterMs: 90 * MIN,
};
const now = new Date('2026-12-01T12:00:00.000Z');
const minutesAgo = (m: number) => new Date(now.getTime() - m * MIN);

const counts = (
  processed: number,
  sent: number,
  alreadyProcessed = 0,
  notFound = 0,
  failed = 0,
  rejected = 0,
) => ({ processed, sent, alreadyProcessed, notFound, failed, rejected });

describe('percent', () => {
  it('rounds to one decimal', () => {
    expect(percent(1, 3)).toBe(33.3);
    expect(percent(2, 3)).toBe(66.7);
  });

  it('returns null when the whole is zero', () => {
    expect(percent(0, 0)).toBeNull();
  });
});

describe('outcomePercentages', () => {
  it('splits processed invoices by outcome', () => {
    expect(outcomePercentages(counts(40, 26, 6, 2, 2, 4))).toEqual({
      sent: 65,
      alreadyProcessed: 15,
      notFound: 5,
      failed: 5,
      rejected: 10,
    });
  });

  it('treats a missing rejected counter (older rows) as zero', () => {
    const { rejected, ...withoutRejected } = counts(10, 10);
    expect(outcomePercentages(withoutRejected as any).rejected).toBe(0);
  });

  it('is all null before anything was processed', () => {
    expect(outcomePercentages(counts(0, 0))).toEqual({
      sent: null,
      alreadyProcessed: null,
      notFound: null,
      failed: null,
      rejected: null,
    });
  });
});

describe('progressPercent', () => {
  it('is null while invoices are still being listed', () => {
    expect(progressPercent({ total: null, processed: 0 })).toBeNull();
  });

  it('is 100 when there was nothing to process', () => {
    expect(progressPercent({ total: 0, processed: 0 })).toBe(100);
  });

  it('is processed / total', () => {
    expect(progressPercent({ total: 55, processed: 11 })).toBe(20);
  });

  it('never goes above 100', () => {
    expect(progressPercent({ total: 2, processed: 3 })).toBe(100);
  });
});

describe('resolveBotState', () => {
  it('is unknown when the bot never reported', () => {
    expect(resolveBotState(undefined, now, thresholds)).toBe('unknown');
  });

  it('is running while a cycle reports recently', () => {
    expect(
      resolveBotState(
        { status: 'running', lastReportAt: minutesAgo(2) },
        now,
        thresholds,
      ),
    ).toBe('running');
  });

  it('is offline when a running cycle stopped reporting', () => {
    expect(
      resolveBotState(
        { status: 'running', lastReportAt: minutesAgo(31) },
        now,
        thresholds,
      ),
    ).toBe('offline');
  });

  it('is idle after a completed cycle', () => {
    expect(
      resolveBotState(
        { status: 'completed', lastReportAt: minutesAgo(20) },
        now,
        thresholds,
      ),
    ).toBe('idle');
  });

  it('is error after a failed cycle (e.g. Tiny login rejected)', () => {
    expect(
      resolveBotState(
        { status: 'failed', lastReportAt: minutesAgo(5) },
        now,
        thresholds,
      ),
    ).toBe('error');
  });

  it('is offline when nothing was reported for too long', () => {
    expect(
      resolveBotState(
        { status: 'completed', lastReportAt: minutesAgo(91) },
        now,
        thresholds,
      ),
    ).toBe('offline');
    expect(
      resolveBotState(
        { status: 'failed', lastReportAt: minutesAgo(91) },
        now,
        thresholds,
      ),
    ).toBe('offline');
  });
});

describe('effectiveCycleStatus', () => {
  it('marks stale running cycles as interrupted', () => {
    expect(
      effectiveCycleStatus(
        { status: 'running', lastReportAt: minutesAgo(45) },
        now,
        thresholds,
      ),
    ).toBe('interrupted');
  });

  it('keeps finished cycles as they are', () => {
    expect(
      effectiveCycleStatus(
        { status: 'completed', lastReportAt: minutesAgo(600) },
        now,
        thresholds,
      ),
    ).toBe('completed');
  });
});

describe('summarizeCycles', () => {
  it('adds up counts and classifies cycles', () => {
    const summary = summarizeCycles(
      [
        { status: 'running', lastReportAt: minutesAgo(1), ...counts(10, 8, 2) },
        { status: 'completed', lastReportAt: minutesAgo(40), ...counts(50, 38, 5, 0, 5, 2) },
        { status: 'failed', lastReportAt: minutesAgo(80), ...counts(0, 0) },
        { status: 'running', lastReportAt: minutesAgo(200), ...counts(40, 32, 3, 5) },
      ],
      now,
      thresholds,
    );

    expect(summary).toEqual({
      cycles: 4,
      completedCycles: 1,
      failedCycles: 1,
      interruptedCycles: 1,
      pausedCycles: 0,
      processed: 100,
      sent: 78,
      alreadyProcessed: 10,
      notFound: 5,
      failed: 5,
      rejected: 2,
      percentages: { sent: 78, alreadyProcessed: 10, notFound: 5, failed: 5, rejected: 2 },
    });
  });

  it('handles an empty window', () => {
    expect(summarizeCycles([], now, thresholds).percentages.sent).toBeNull();
  });
});
