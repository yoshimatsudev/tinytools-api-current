import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'crypto';

export const BOT_TOKEN_HEADER = 'x-bot-token';

/**
 * Shared secret between the scraper bots and the API (env BOT_REPORT_TOKEN).
 * When the variable is not set the routes stay open, as they were before.
 *
 * Answers 403 (not 401): the scraper reads a 401 from startRoutine as
 * "invoice already processed", and a wrong token must show up as a failure.
 */
@Injectable()
export class BotTokenGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expected = this.config.get<string>('BOT_REPORT_TOKEN');
    if (!expected) return true;

    const request = context.switchToHttp().getRequest();
    const provided = request.headers[BOT_TOKEN_HEADER];
    const a = Buffer.from(typeof provided === 'string' ? provided : '');
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new ForbiddenException('Invalid bot token');
    }
    return true;
  }
}
