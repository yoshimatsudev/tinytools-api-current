import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';

import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { WebModule } from '../web/web.module';
import { ConfigService } from '@nestjs/config';
import { jwtConstants, jwtSecretFrom } from './constants';
import { SharedModule } from '../application/shared.module';
import { EntitiesModule } from '../web/typeorm.module';

@Module({
  imports: [
    WebModule,
    SharedModule,
    EntitiesModule,
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: jwtSecretFrom(config),
        signOptions: { expiresIn: jwtConstants.expiration },
      }),
    }),
  ],
  providers: [AuthService],
  controllers: [AuthController],
  exports: [AuthService],
})
export class AuthModule {}
