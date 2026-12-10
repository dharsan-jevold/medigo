import './load-env';
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  if (process.env.NODE_ENV === 'production' && process.env.JOB_ADAPTER !== 'bullmq') {
    throw new Error('The production worker requires JOB_ADAPTER=bullmq');
  }
  process.env.JOB_WORKER = 'true';
  const app = await NestFactory.createApplicationContext(AppModule);
  app.enableShutdownHooks();
  new Logger('Worker').log('Background worker started');
}

bootstrap();
