import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../web/models/entities/user.entity';
import { WebRepository } from '../web/web.repository';
import { SetBotPauseDto } from './dto/set-bot-pause.dto';
import { BotPause, WHOLE_BOT } from './entities/bot-pause.entity';
import { MARKETPLACES } from './marketplaces';

/** users.role at or above this value see and control every bot (admin). */
export const ADMIN_ROLE = 10;

/** A store user controls its own bot (users.name = bot); admins control all. */
export function canControlBot(
  user: Pick<User, 'name' | 'role'>,
  bot: string,
): boolean {
  return (
    user.role >= ADMIN_ROLE ||
    (user.name || '').toLowerCase() === bot.toLowerCase()
  );
}

/** What the bot needs to know before each cycle and each invoice. */
export interface BotControl {
  paused: boolean;
  pausedMarketplaces: string[];
}

export function controlFrom(pauses: Pick<BotPause, 'scope'>[]): BotControl {
  return {
    paused: pauses.some((pause) => pause.scope === WHOLE_BOT),
    pausedMarketplaces: pauses
      .map((pause) => pause.scope)
      .filter((scope) => scope !== WHOLE_BOT)
      .sort(),
  };
}

/** Why an invoice of this bot/marketplace must not be sent now, or null. */
export function blockedReason(
  bot: string,
  marketplace: string | undefined,
  control: BotControl,
): string | null {
  if (control.paused) return `Bot ${bot} pausado no painel`;
  if (marketplace && control.pausedMarketplaces.includes(marketplace)) {
    const label =
      MARKETPLACES.find((m) => m.key === marketplace)?.label ?? marketplace;
    return `${label} pausado no painel para ${bot}`;
  }
  return null;
}

@Injectable()
export class BotPauseService {
  constructor(
    @InjectRepository(BotPause)
    private readonly pauses: Repository<BotPause>,
    private readonly webRepository: WebRepository,
  ) {}

  list(bot: string): Promise<BotPause[]> {
    return this.pauses.find({ where: { bot: bot.toLowerCase() } });
  }

  async getControl(bot: string): Promise<BotControl> {
    return controlFrom(await this.list(bot));
  }

  async blockedReason(
    bot: string,
    marketplace: string | undefined,
  ): Promise<string | null> {
    return blockedReason(bot, marketplace, await this.getControl(bot));
  }

  async setPause(userId: number, dto: SetBotPauseDto): Promise<BotControl> {
    const user = await this.webRepository.getUserById(userId);
    if (!user) throw new UnauthorizedException();

    const bot = dto.bot.toLowerCase();
    if (!canControlBot(user, bot)) {
      throw new ForbiddenException('Você não pode pausar o bot de outra loja');
    }

    if (dto.paused) {
      // Pausing twice keeps the time and author of the first pause.
      await this.pauses
        .createQueryBuilder()
        .insert()
        .into(BotPause)
        .values({
          bot,
          scope: dto.scope,
          pausedAt: new Date(),
          pausedBy: user.username ?? null,
        })
        .orIgnore()
        .execute();
    } else {
      await this.pauses.delete({ bot, scope: dto.scope });
    }

    console.log(
      `[pause] ${user.username} ${dto.paused ? 'paused' : 'resumed'} ${bot}/${dto.scope}`,
    );
    return this.getControl(bot);
  }
}
