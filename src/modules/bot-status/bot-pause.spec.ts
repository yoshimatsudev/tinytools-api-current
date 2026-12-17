import { ForbiddenException } from '@nestjs/common';
import {
  blockedReason,
  BotPauseService,
  canControlBot,
  controlFrom,
} from './bot-pause.service';
import {
  applyPause,
  isIdlePauseCycle,
  resolveBotState,
  StateThresholds,
  summarizeCycles,
} from './bot-status.calculator';
import { sanitizeSkipped } from './marketplaces';
import { LOCKED, WebhookService } from '../webhook/webhook.service';

const MIN = 60 * 1000;
const thresholds: StateThresholds = {
  runningStaleMs: 30 * MIN,
  offlineAfterMs: 90 * MIN,
};
const now = new Date('2026-12-17T12:00:00.000Z');
const minutesAgo = (m: number) => new Date(now.getTime() - m * MIN);

describe('pause and bot state', () => {
  it('a reported paused tick makes the bot "paused"', () => {
    expect(
      resolveBotState(
        { status: 'paused', lastReportAt: minutesAgo(5) },
        now,
        thresholds,
      ),
    ).toBe('paused');
  });

  it('a paused bot that stopped reporting is offline', () => {
    expect(
      resolveBotState(
        { status: 'paused', lastReportAt: minutesAgo(120) },
        now,
        thresholds,
      ),
    ).toBe('offline');
  });

  it('a pause set on the panel shows before the next tick', () => {
    expect(applyPause('idle', true)).toBe('paused');
    expect(applyPause('error', true)).toBe('paused');
  });

  it('keeps running/offline while paused, and drops paused once resumed', () => {
    expect(applyPause('running', true)).toBe('running');
    expect(applyPause('offline', true)).toBe('offline');
    expect(applyPause('paused', false)).toBe('idle');
    expect(applyPause('error', false)).toBe('error');
  });

  it('tells skipped ticks from cycles paused mid-way', () => {
    expect(isIdlePauseCycle({ status: 'paused', total: null })).toBe(true);
    expect(isIdlePauseCycle({ status: 'paused', total: 12 })).toBe(false);
    expect(isIdlePauseCycle({ status: 'completed', total: null })).toBe(false);
  });

  it('counts paused cycles apart from completed and failed', () => {
    const cycle = (status: any) => ({
      status,
      lastReportAt: minutesAgo(1),
      processed: 0,
      sent: 0,
      alreadyProcessed: 0,
      notFound: 0,
      failed: 0,
      rejected: 0,
    });
    const summary = summarizeCycles(
      [cycle('paused'), cycle('completed'), cycle('paused')],
      now,
      thresholds,
    );
    expect(summary).toMatchObject({
      cycles: 3,
      completedCycles: 1,
      failedCycles: 0,
      pausedCycles: 2,
    });
  });
});

describe('controlFrom / blockedReason', () => {
  it('splits the whole-bot pause from marketplace pauses', () => {
    expect(
      controlFrom([{ scope: 'tiktok' }, { scope: 'all' }, { scope: 'shopee' }]),
    ).toEqual({ paused: true, pausedMarketplaces: ['shopee', 'tiktok'] });
    expect(controlFrom([])).toEqual({ paused: false, pausedMarketplaces: [] });
  });

  it('blocks every invoice of a paused bot', () => {
    const control = { paused: true, pausedMarketplaces: [] };
    expect(blockedReason('megatech', 'tiktok', control)).toBe(
      'Bot megatech pausado no painel',
    );
    expect(blockedReason('megatech', undefined, control)).not.toBeNull();
  });

  it('blocks only the paused marketplace', () => {
    const control = { paused: false, pausedMarketplaces: ['shopee'] };
    expect(blockedReason('megatech', 'shopee', control)).toBe(
      'Shopee pausado no painel para megatech',
    );
    expect(blockedReason('megatech', 'tiktok', control)).toBeNull();
    expect(blockedReason('megatech', undefined, control)).toBeNull();
  });
});

describe('canControlBot', () => {
  it('a store controls only its own bot; admins control all', () => {
    expect(canControlBot({ name: 'megatech', role: 1 }, 'megatech')).toBe(true);
    expect(canControlBot({ name: 'Megatech', role: 1 }, 'megatech')).toBe(true);
    expect(canControlBot({ name: 'megatech', role: 1 }, 'goldtech')).toBe(false);
    expect(canControlBot({ name: 'goldtech3', role: 10 }, 'megatech')).toBe(true);
  });
});

describe('sanitizeSkipped', () => {
  it('keeps known marketplaces with positive integer counts', () => {
    expect(
      sanitizeSkipped({ shopee: 12, tiktok: 0, evil: 3, mercado: -1, shein: 1.5 }),
    ).toEqual({ shopee: 12 });
    expect(sanitizeSkipped({})).toBeNull();
    expect(sanitizeSkipped([1])).toBeNull();
    expect(sanitizeSkipped('x')).toBeNull();
    expect(sanitizeSkipped(undefined)).toBeNull();
  });
});

describe('BotPauseService.setPause', () => {
  const build = (user: any) => {
    const execute = jest.fn().mockResolvedValue(undefined);
    const qb: any = {
      insert: () => qb,
      into: () => qb,
      values: jest.fn(() => qb),
      orIgnore: () => qb,
      execute,
    };
    const repo: any = {
      createQueryBuilder: () => qb,
      delete: jest.fn().mockResolvedValue(undefined),
      find: jest.fn().mockResolvedValue([{ scope: 'shopee' }]),
    };
    const web: any = { getUserById: jest.fn().mockResolvedValue(user) };
    return { service: new BotPauseService(repo, web), repo, qb, execute };
  };

  it('pauses a marketplace of the own bot and records who did it', async () => {
    const { service, qb, execute } = build({
      username: 'megatech',
      name: 'megatech',
      role: 1,
    });
    const control = await service.setPause(6, {
      bot: 'MegaTech',
      scope: 'shopee',
      paused: true,
    });
    expect(qb.values).toHaveBeenCalledWith(
      expect.objectContaining({
        bot: 'megatech',
        scope: 'shopee',
        pausedBy: 'megatech',
      }),
    );
    expect(execute).toHaveBeenCalled();
    expect(control).toEqual({ paused: false, pausedMarketplaces: ['shopee'] });
  });

  it('resuming deletes the pause', async () => {
    const { service, repo } = build({ username: 'megatech', name: 'megatech', role: 1 });
    await service.setPause(6, { bot: 'megatech', scope: 'all', paused: false });
    expect(repo.delete).toHaveBeenCalledWith({ bot: 'megatech', scope: 'all' });
  });

  it("refuses to pause another store's bot", async () => {
    const { service, repo, execute } = build({
      username: 'goldtech',
      name: 'goldtech',
      role: 1,
    });
    await expect(
      service.setPause(4, { bot: 'megatech', scope: 'all', paused: true }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(execute).not.toHaveBeenCalled();
    expect(repo.delete).not.toHaveBeenCalled();
  });
});

describe('WebhookService.testWebhook with a pause', () => {
  const build = (reason: string | null) => {
    const pauses: any = { blockedReason: jest.fn().mockResolvedValue(reason) };
    const web: any = {
      getApiKeyAndIdByName: jest.fn().mockResolvedValue({ id: 6, apiKey: 'k' }),
    };
    const service = new WebhookService({} as any, web, {} as any, pauses);
    const startRoutine = jest
      .spyOn(service, 'startRoutine')
      .mockResolvedValue({ status_code: 200 } as any);
    return { service, pauses, startRoutine };
  };

  it('answers 423 and does not touch the invoice when paused', async () => {
    const { service, pauses, startRoutine } = build('Shopee pausado no painel para megatech');
    await expect(service.testWebhook('997164321', 'shopee')).rejects.toMatchObject({
      status: LOCKED,
    });
    expect(pauses.blockedReason).toHaveBeenCalledWith('megatech', 'shopee');
    expect(startRoutine).not.toHaveBeenCalled();
  });

  it('sends normally when nothing is paused', async () => {
    const { service, startRoutine } = build(null);
    await service.testWebhook('997164321', 'tiktok');
    expect(startRoutine).toHaveBeenCalled();
  });

  it('still runs simulations (dryRun / analyzeOnly) while paused', async () => {
    const { service, pauses, startRoutine } = build('Bot megatech pausado no painel');
    await service.testWebhook('997164321', 'shopee', true);
    await service.testWebhook('997164321', 'shopee', false, true);
    expect(pauses.blockedReason).not.toHaveBeenCalled();
    expect(startRoutine).toHaveBeenCalledTimes(2);
  });
});
