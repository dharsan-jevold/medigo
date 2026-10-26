import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { createHash } from 'node:crypto';

type WebhookJob = { type: string; body: unknown };
type BullQueue = {
  add(name: string, data: WebhookJob, options: Record<string, unknown>): Promise<unknown>;
  close(): Promise<void>;
};
type BullWorker = {
  close(): Promise<void>;
  on(event: 'failed', listener: (job: { id?: string } | undefined, error: Error) => void): void;
};
type BullMq = {
  Queue: new (name: string, options: Record<string, unknown>) => BullQueue;
  Worker: new (
    name: string,
    processor: (job: { id?: string; data: WebhookJob }) => Promise<void>,
    options: Record<string, unknown>,
  ) => BullWorker;
};

const QUEUE_NAME = 'medigo-background';

@Injectable()
export class JobsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(JobsService.name);
  private readonly adapter = process.env.JOB_ADAPTER || 'memory';
  private queue?: BullQueue;
  private worker?: BullWorker;
  private pending: Promise<void> = Promise.resolve();
  private closed = false;

  async onModuleInit() {
    if (this.adapter === 'memory') {
      this.logger.warn(
        'Using in-process jobs; this development adapter is not durable and is not coordinated across processes.',
      );
      return;
    }

    if (this.adapter !== 'bullmq') {
      throw new Error(`Unsupported JOB_ADAPTER: ${this.adapter}`);
    }

    const redisUrl = process.env.REDIS_URL;
    if (!redisUrl) {
      throw new Error('REDIS_URL is required when JOB_ADAPTER=bullmq');
    }

    let bullmq: BullMq;
    try {
      bullmq = require('bullmq') as BullMq;
    } catch {
      throw new Error('BullMQ is required when JOB_ADAPTER=bullmq');
    }

    let redis: URL;
    try {
      redis = new URL(redisUrl);
    } catch {
      throw new Error('REDIS_URL must be a valid redis:// or rediss:// URL');
    }
    if (!['redis:', 'rediss:'].includes(redis.protocol) || !redis.hostname) {
      throw new Error('REDIS_URL must be a valid redis:// or rediss:// URL');
    }
    const connection = {
      host: redis.hostname,
      port: Number(redis.port || 6379),
      db: Number(redis.pathname.slice(1) || 0),
      maxRetriesPerRequest: null,
      ...(redis.username ? { username: decodeURIComponent(redis.username) } : {}),
      ...(redis.password ? { password: decodeURIComponent(redis.password) } : {}),
      ...(redis.protocol === 'rediss:' ? { tls: {} } : {}),
    };
    this.queue = new bullmq.Queue(QUEUE_NAME, { connection });

    if (process.env.JOB_WORKER === 'true') {
      this.worker = new bullmq.Worker(
        QUEUE_NAME,
        async (job) => this.processWebhook(job.id || 'unknown', job.data),
        { connection },
      );
      this.worker.on('failed', (job: { id?: string } | undefined, error: Error) => {
        this.logger.error(`Background job ${job?.id || 'unknown'} failed: ${error.message}`);
      });
    }
  }

  async onModuleDestroy() {
    this.closed = true;
    await this.pending;
    await this.worker?.close();
    await this.queue?.close();
  }

  async webhook(id: string, data: WebhookJob) {
    if (this.adapter === 'bullmq') {
      if (!this.queue) throw new Error('BullMQ queue is not initialized');
      await this.queue.add('whatsapp-webhook', data, {
        jobId: createHash('sha256').update(id).digest('hex'),
        attempts: 5,
        backoff: { type: 'exponential', delay: 1000 },
        removeOnComplete: 1000,
        removeOnFail: 5000,
      });
      return { accepted: true, adapter: 'bullmq' };
    }

    if (this.adapter !== 'memory') throw new Error(`Unsupported JOB_ADAPTER: ${this.adapter}`);
    if (this.closed) throw new Error('In-process job adapter is shutting down');

    this.pending = this.pending.then(() => this.processWithRetries(id, data));
    return { accepted: true, adapter: 'memory' };
  }

  private async processWithRetries(id: string, data: WebhookJob) {
    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        await this.processWebhook(id, data);
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (attempt === maxAttempts) {
          this.logger.error(`In-process job ${id} exhausted retries: ${message}`);
          return;
        }
        this.logger.warn(`In-process job ${id} failed on attempt ${attempt}: ${message}`);
        await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** (attempt - 1)));
      }
    }
  }

  private async processWebhook(id: string, data: WebhookJob) {
    this.logger.log(
      JSON.stringify({ event: 'mock-webhook-received', eventId: id, type: data.type, receivedAt: new Date().toISOString() }),
    );
  }
}
