import { JobsService } from './jobs.service';

describe('JobsService adapter selection', () => {
  const originalAdapter = process.env.JOB_ADAPTER;
  const originalRedisUrl = process.env.REDIS_URL;
  const originalWorker = process.env.JOB_WORKER;

  afterEach(() => {
    if (originalAdapter === undefined) delete process.env.JOB_ADAPTER;
    else process.env.JOB_ADAPTER = originalAdapter;
    if (originalRedisUrl === undefined) delete process.env.REDIS_URL;
    else process.env.REDIS_URL = originalRedisUrl;
    if (originalWorker === undefined) delete process.env.JOB_WORKER;
    else process.env.JOB_WORKER = originalWorker;
  });

  it('accepts local work with the in-process adapter and no Redis', async () => {
    process.env.JOB_ADAPTER = 'memory';
    delete process.env.REDIS_URL;
    const jobs = new JobsService();

    await jobs.onModuleInit();
    await expect(jobs.webhook('test-event', { type: 'whatsapp', body: {} })).resolves.toEqual({
      accepted: true,
      adapter: 'memory',
    });
    await jobs.onModuleDestroy();
  });

  it('retries failed in-process jobs up to their successful attempt', async () => {
    jest.useFakeTimers();
    process.env.JOB_ADAPTER = 'memory';
    const jobs = new JobsService();
    const processWebhook = jest
      .spyOn(jobs as any, 'processWebhook')
      .mockRejectedValueOnce(new Error('temporary failure'))
      .mockRejectedValueOnce(new Error('temporary failure'))
      .mockResolvedValueOnce(undefined);

    await jobs.onModuleInit();
    await jobs.webhook('retry-event', { type: 'whatsapp', body: {} });
    const shutdown = jobs.onModuleDestroy();
    await jest.advanceTimersByTimeAsync(1000);
    await shutdown;

    expect(processWebhook).toHaveBeenCalledTimes(3);
    jest.useRealTimers();
  });

  it('fails clearly when BullMQ is selected without Redis', async () => {
    process.env.JOB_ADAPTER = 'bullmq';
    delete process.env.REDIS_URL;
    const jobs = new JobsService();

    await expect(jobs.onModuleInit()).rejects.toThrow(
      'REDIS_URL is required when JOB_ADAPTER=bullmq',
    );
  });
});
