import { ForbiddenException } from '@nestjs/common';
import { BotTokenGuard } from './bot-token.guard';

const contextWith = (headers: Record<string, string>) =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ headers }) }),
  }) as any;

const guardWith = (token: string | undefined) =>
  new BotTokenGuard({ get: () => token } as any);

describe('BotTokenGuard', () => {
  it('lets everything through when BOT_REPORT_TOKEN is not set', () => {
    expect(guardWith(undefined).canActivate(contextWith({}))).toBe(true);
  });

  it('accepts the right token', () => {
    expect(
      guardWith('segredo').canActivate(contextWith({ 'x-bot-token': 'segredo' })),
    ).toBe(true);
  });

  it('answers 403 for a missing or wrong token', () => {
    const guard = guardWith('segredo');
    expect(() => guard.canActivate(contextWith({}))).toThrow(ForbiddenException);
    expect(() =>
      guard.canActivate(contextWith({ 'x-bot-token': 'segredx' })),
    ).toThrow(ForbiddenException);
    expect(() =>
      guard.canActivate(contextWith({ 'x-bot-token': 'segredo-mais-longo' })),
    ).toThrow(ForbiddenException);
  });
});
