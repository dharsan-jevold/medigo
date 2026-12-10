import { Module } from '@nestjs/common';
import * as path from 'node:path';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { PrismaService } from './prisma.service';
import { JwtGuard, RolesGuard } from './auth';
import { JobsService } from './jobs.service';
import { PrescriptionStorageService } from './prescription-storage.service';
import { OnboardingDataService } from './onboarding-data.service';
import { PartnerMessagingService } from './partner-messaging.service';
import { TransactionalEmailService } from './transactional-email.service';
import { OutboundOtpService } from './outbound-otp.service';
import { PushNotificationService } from './push-notification.service';
import { DeliveryDispatchService } from './delivery-dispatch.service';
import { PostalCodeNearbyService } from './postal-code-nearby.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        path.resolve(__dirname, '../../../.env'),
        path.resolve(__dirname, '../../../../.env'),
        '../../.env',
        '../.env',
        '.env',
        '.env.local',
      ],
      validate: (rawEnv) => {
        const env = { ...rawEnv };
        if (!env.ONBOARDING_DATA_KEY && env.NODE_ENV !== 'production') {
          env.ONBOARDING_DATA_KEY = 'BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=';
        }
        if (!process.env.ONBOARDING_DATA_KEY && env.ONBOARDING_DATA_KEY) {
          process.env.ONBOARDING_DATA_KEY = env.ONBOARDING_DATA_KEY;
        }
        const onboardingKey = env.ONBOARDING_DATA_KEY;
        if (
          !onboardingKey ||
          Buffer.from(onboardingKey, 'base64').length !== 32 ||
          Buffer.from(onboardingKey, 'base64').toString('base64') !== onboardingKey
        ) {
          throw new Error('ONBOARDING_DATA_KEY must be a base64-encoded 32-byte key');
        }
        if (env.NODE_ENV === 'production' && (!env.JWT_SECRET || env.JWT_SECRET.length < 32)) {
          throw new Error('JWT_SECRET must be at least 32 characters in production');
        }
        if (env.NODE_ENV === 'production' && env.WHATSAPP_ADAPTER !== 'meta') {
          throw new Error('Production cannot run with the mock WhatsApp adapter');
        }
        if (env.NODE_ENV === 'production' && (!env.SMTP_HOST || !env.SMTP_PORT || !env.SMTP_USER || !env.SMTP_PASSWORD || !env.SMTP_FROM)) {
          throw new Error('SMTP host, port, username, app password, and sender address are required in production');
        }
        if (env.NODE_ENV === 'production' && (!Number.isInteger(Number(env.SMTP_PORT)) || Number(env.SMTP_PORT) < 1 || Number(env.SMTP_PORT) > 65535)) {
          throw new Error('SMTP_PORT must be a valid TCP port');
        }
        if (env.NODE_ENV === 'production' && env.JOB_ADAPTER !== 'bullmq') {
          throw new Error('Production requires JOB_ADAPTER=bullmq');
        }
        if (env.JOB_ADAPTER && !['memory', 'bullmq'].includes(env.JOB_ADAPTER)) {
          throw new Error('JOB_ADAPTER must be memory or bullmq');
        }
        if (env.JOB_ADAPTER === 'bullmq' && !env.REDIS_URL) {
          throw new Error('REDIS_URL is required when JOB_ADAPTER=bullmq');
        }
        if (!env.DATABASE_URL) throw new Error('DATABASE_URL is required');
        return env;
      },
    }),
    JwtModule.registerAsync({
      useFactory: (config: ConfigService) => ({
        secret: config.get('JWT_SECRET') || 'local-development-secret-change-before-production',
        signOptions: { expiresIn: '8h' },
      }),
      inject: [ConfigService],
    }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]),
  ],
  controllers: [AppController],
  providers: [
    PrismaService,
    JobsService,
    PrescriptionStorageService,
    PartnerMessagingService,
    TransactionalEmailService,
    OutboundOtpService,
    PushNotificationService,
    DeliveryDispatchService,
    {
      provide: PostalCodeNearbyService,
      useFactory: () => new PostalCodeNearbyService(),
    },
    {
      provide: OnboardingDataService,
      useFactory: (config: ConfigService) => new OnboardingDataService(config.getOrThrow('ONBOARDING_DATA_KEY')),
      inject: [ConfigService],
    },
    JwtGuard,
    RolesGuard,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
