import { ConfigService } from '@nestjs/config';

export const jwtConstants = {
  expiration: '24h',
};

const MIN_SECRET_LENGTH = 32;

/**
 * Secret used to sign the panel login tokens. It must come from the
 * environment (JWT_SECRET): a value in the source code lets anyone who reads
 * the code forge a token for any user.
 */
export function jwtSecretFrom(config: ConfigService): string {
  const secret = config.get<string>('JWT_SECRET');
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET must be set with at least ${MIN_SECRET_LENGTH} characters`,
    );
  }
  return secret;
}
