import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { PushNotificationService } from './push-notification.service';

const OFFER_TIMEOUT_MS = 30_000;
const DISPATCH_INTERVAL_MS = 5_000;

@Injectable()
export class DeliveryDispatchService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DeliveryDispatchService.name);
  private timer?: ReturnType<typeof setInterval>;
  private scanPromise: Promise<void> = Promise.resolve();
  private scanning = false;

  constructor(
    private readonly db: PrismaService,
    private readonly pushNotifications: PushNotificationService,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => this.scheduleScan(), DISPATCH_INTERVAL_MS);
    this.scheduleScan();
  }

  async onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    await this.scanPromise;
  }

  async dispatchReadyOrder(orderId: string) {
    const offeredPartner = await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { address: true, deliveryAssignments: { where: { active: true } } },
      });
      if (!order || order.status !== 'READY') return null;

      const activeAssignment = order.deliveryAssignments[0];
      if (activeAssignment) {
        if (activeAssignment.status !== 'ASSIGNED') return null;
        if (activeAssignment.assignedAt.getTime() > Date.now() - OFFER_TIMEOUT_MS) return null;

        await tx.deliveryAssignment.updateMany({
          where: { id: activeAssignment.id, active: true, status: 'ASSIGNED' },
          data: { active: false, status: 'EXPIRED' },
        });
        await tx.deliveryPartnerNotification.create({
          data: {
            partnerId: activeAssignment.partnerId,
            type: 'ASSIGNMENT_EXPIRED',
            title: 'Delivery offer expired',
            message: `The delivery offer for order ${order.publicId} has been sent to another partner.`,
            resourceType: 'Order',
            resourceId: order.id,
          },
        });
      }

      const area = order.address?.area.trim();
      if (!area) return null;

      const candidates = await tx.deliveryPartner.findMany({
        where: {
          active: true,
          available: true,
          area: { equals: area, mode: 'insensitive' },
          user: { is: { active: true } },
          assignments: { none: { orderId: order.id } },
        },
        orderBy: { name: 'asc' },
        select: { id: true, name: true },
      });

      for (const candidate of candidates) {
        await tx.$queryRaw`SELECT "id" FROM "DeliveryPartner" WHERE "id" = ${candidate.id} FOR UPDATE`;
        const partner = await tx.deliveryPartner.findFirst({
          where: {
            id: candidate.id,
            active: true,
            available: true,
            area: { equals: area, mode: 'insensitive' },
            user: { is: { active: true } },
            assignments: { none: { orderId: order.id } },
          },
          select: { id: true, name: true },
        });
        if (!partner) continue;

        const busyAssignment = await tx.deliveryAssignment.findFirst({
          where: {
            partnerId: partner.id,
            active: true,
            status: { in: ['ASSIGNED', 'ACCEPTED', 'ARRIVED_AT_PHARMACY', 'PICKED_UP'] },
            order: { status: { in: ['READY', 'IN_DELIVERY'] } },
          },
          select: { id: true },
        });
        if (busyAssignment) continue;

        await tx.deliveryAssignment.create({
          data: { orderId: order.id, partnerId: partner.id, status: 'ASSIGNED' },
        });
        await tx.deliveryPartnerNotification.create({
          data: {
            partnerId: partner.id,
            type: 'NEW_ASSIGNMENT',
            title: 'New delivery offer',
            message: `A delivery in ${area} is ready. Accept within 30 seconds to take order ${order.publicId}.`,
            resourceType: 'Order',
            resourceId: order.id,
          },
        });
        return { id: partner.id, name: partner.name, orderId: order.id, publicId: order.publicId };
      }

      return null;
    });

    if (!offeredPartner) return;
    const deliveries = await this.pushNotifications.sendToPartner(
      offeredPartner.id,
      'New delivery offer',
      `A delivery in your area is ready. Accept within 30 seconds.`,
      { orderId: offeredPartner.orderId, publicId: offeredPartner.publicId },
    );
    for (const delivery of deliveries) {
      if (!delivery.success && delivery.provider !== 'DISABLED') {
        this.logger.warn(`Could not send delivery offer push to partner ${offeredPartner.id}: ${delivery.error || 'Unknown push error'}`);
      }
    }
  }

  private scheduleScan() {
    if (this.scanning) return;
    this.scanning = true;
    this.scanPromise = this.scanReadyOrders()
      .catch((cause: unknown) => {
        const message = cause instanceof Error ? cause.message : String(cause);
        this.logger.error(`Automatic delivery dispatch scan failed: ${message}`);
      })
      .finally(() => {
        this.scanning = false;
      });
  }

  private async scanReadyOrders() {
    const expiredBefore = new Date(Date.now() - OFFER_TIMEOUT_MS);
    const [unassigned, expiredOffers] = await Promise.all([
      this.db.order.findMany({
        where: { status: 'READY', deliveryAssignments: { none: { active: true } } },
        orderBy: { createdAt: 'asc' },
        take: 250,
        select: { id: true },
      }),
      this.db.order.findMany({
        where: {
          status: 'READY',
          deliveryAssignments: {
            some: { active: true, status: 'ASSIGNED', assignedAt: { lte: expiredBefore } },
          },
        },
        orderBy: { createdAt: 'asc' },
        take: 250,
        select: { id: true },
      }),
    ]);

    for (const order of [...unassigned, ...expiredOffers]) {
      try {
        await this.dispatchReadyOrder(order.id);
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : String(cause);
        this.logger.error(`Automatic delivery dispatch failed for order ${order.id}: ${message}`);
      }
    }
  }
}
