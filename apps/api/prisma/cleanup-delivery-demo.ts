import { PrismaClient } from '@prisma/client';
import { config } from 'dotenv';

config({ path: '../../.env' });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL must be configured before cleaning delivery demo data.');

const databaseHost = new URL(databaseUrl).hostname;
if (!['localhost', '127.0.0.1', '::1'].includes(databaseHost)) {
  throw new Error('Delivery demo data can only be cleaned from a local development database.');
}

const db = new PrismaClient();
const demoOrderPrefix = 'MG-DPTEST-';

async function main() {
  const removed = await db.$transaction(async (tx) => {
    const demoOrders = await tx.order.findMany({
      where: { publicId: { startsWith: demoOrderPrefix } },
      select: { id: true },
    });
    const notifications = await tx.deliveryPartnerNotification.deleteMany({
      where: {
        OR: [
          { id: { in: ['seed-dp-notification-offer', 'seed-dp-notification-earnings', 'seed-dp-notification-paid'] } },
          { resourceType: 'Order', resourceId: { in: [...demoOrders.map((order) => order.id), '__no_demo_order__'] } },
          { message: { contains: demoOrderPrefix } },
        ],
      },
    });
    await tx.deliveryPartnerSupportTicket.deleteMany({
      where: { id: { in: ['seed-dp-support-open', 'seed-dp-support-progress', 'seed-dp-support-resolved'] } },
    });
    await tx.deliveryEarningsDispute.deleteMany({
      where: { id: { in: ['seed-dp-dispute-bonus', 'seed-dp-dispute-settlement'] } },
    });
    await tx.deliveryAttempt.deleteMany({ where: { id: 'seed-dp-failed-attempt' } });
    await tx.deliveryEarning.deleteMany({
      where: { order: { publicId: { startsWith: demoOrderPrefix } } },
    });
    const orders = await tx.order.deleteMany({ where: { publicId: { startsWith: demoOrderPrefix } } });
    await tx.deliveryPayout.deleteMany({
      where: { payoutReference: { in: ['DEMO-PAYOUT-SETTLED-001', 'DEMO-PAYOUT-PROCESSING-001'] } },
    });
    return { orders: orders.count, notifications: notifications.count };
  });

  console.log(`Removed ${removed.orders} local delivery demo orders and ${removed.notifications} linked notifications, and cleaned related synthetic records. No delivery demo orders were created.`);
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error(`Delivery demo cleanup failed: ${message}`);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
