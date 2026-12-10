import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';
import { PrismaService } from './prisma.service';
import { PushNotificationService } from './push-notification.service';

const DEFAULT_OFFER_TIMEOUT_SECONDS = 30;
const DISPATCH_INTERVAL_MS = 5_000;
const OFFERABLE_ORDER_STATUSES: OrderStatus[] = [
  'READY_FOR_PICKUP',
  'WAITING_FOR_DELIVERY_PARTNER',
  'READY',
];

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

  async broadcastOrderOffers(orderId: string) {
    const offerTimeoutMs = DEFAULT_OFFER_TIMEOUT_SECONDS * 1000;
    const notificationTargets = await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { address: true, deliveryAssignments: { where: { active: true } } },
      });
      if (!order || !OFFERABLE_ORDER_STATUSES.includes(order.status)) return [];

      const activeAssignments = order.deliveryAssignments;
      if (activeAssignments.some((assignment) => assignment.status !== 'ASSIGNED')) return [];
      if (activeAssignments.some((assignment) => assignment.assignedAt.getTime() > Date.now() - offerTimeoutMs)) return [];

      if (activeAssignments.length) {
        await tx.deliveryAssignment.updateMany({
          where: { orderId: order.id, active: true, status: 'ASSIGNED' },
          data: { active: false, status: 'EXPIRED' },
        });
        for (const assignment of activeAssignments) {
          await tx.deliveryPartnerNotification.create({
            data: {
              partnerId: assignment.partnerId,
              type: 'ASSIGNMENT_EXPIRED',
              title: 'Delivery offer expired',
              message: `The delivery offer for order ${order.publicId} has expired.`,
              resourceType: 'Order',
              resourceId: order.id,
            },
          });
        }
      }

      const postalCode = order.address?.postalCode?.trim();
      if (!postalCode) return [];
      const area = order.address?.area?.trim() || postalCode;

      const serviceAreas = await tx.serviceArea.findMany({
        where: {
          active: true,
          postalCode,
        },
        select: { id: true },
      });
      if (!serviceAreas.length) return [];
      const serviceAreaIds = serviceAreas.map(({ id }) => id);

      const candidates = await tx.deliveryPartner.findMany({
        where: {
          active: true,
          available: true,
          user: { is: { active: true } },
          serviceAreas: { some: { serviceAreaId: { in: serviceAreaIds } } },
          // An expired offer is still an offer the partner has already seen.
          // Keep it in history so the periodic scan does not notify them again.
          assignments: { none: { orderId: order.id } },
        },
        orderBy: { name: 'asc' },
        select: { id: true, name: true },
      });

      const offered: Array<{ id: string; name: string }> = [];
      for (const candidate of candidates) {
        await tx.$queryRaw`SELECT "id" FROM "DeliveryPartner" WHERE "id" = ${candidate.id} FOR UPDATE`;
        const partner = await tx.deliveryPartner.findFirst({
          where: {
            id: candidate.id,
            active: true,
            available: true,
            user: { is: { active: true } },
            serviceAreas: { some: { serviceAreaId: { in: serviceAreaIds } } },
            assignments: { none: { orderId: order.id } },
          },
          select: { id: true, name: true },
        });
        if (!partner) continue;

        const busyAssignment = await tx.deliveryAssignment.findFirst({
          where: {
            partnerId: partner.id,
            active: true,
            status: { in: ['ACCEPTED', 'ARRIVED_AT_PHARMACY', 'PICKED_UP'] },
            order: { status: { in: ['APPROVED', 'CUSTOMER_APPROVED', 'PAYMENT_SUCCESSFUL', 'PREPARING', 'READY', 'READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'DELIVERY_ACCEPTED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY'] } },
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
            message: `Order ${order.publicId} is awaiting delivery in ${area}. Accept to reserve this delivery.`,
            resourceType: 'Order',
            resourceId: order.id,
          },
        });
        offered.push({ id: partner.id, name: partner.name });
      }

      return offered.map((partner) => ({ ...partner, orderId: order.id, publicId: order.publicId, area }));
    }, { maxWait: 10_000, timeout: 30_000 });

    await Promise.all(notificationTargets.map(async (target) => {
      const deliveries = await this.pushNotifications.sendToPartner(
        target.id,
        'New delivery offer',
        `Order ${target.publicId} is awaiting delivery in ${target.area}. Open ZIVIPLUS to accept it.`,
        { orderId: target.orderId, publicId: target.publicId },
      );
      for (const delivery of deliveries) {
        if (!delivery.success && delivery.provider !== 'DISABLED') {
          this.logger.warn(`Could not send delivery offer push to partner ${target.id}: ${delivery.error || 'Unknown push error'}`);
        }
      }
    }));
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
    const expiredBefore = new Date(Date.now() - DEFAULT_OFFER_TIMEOUT_SECONDS * 1000);
    const [unassigned, expiredOffers] = await Promise.all([
      this.db.order.findMany({
        where: { status: { in: OFFERABLE_ORDER_STATUSES }, deliveryAssignments: { none: { active: true } } },
        orderBy: { createdAt: 'asc' },
        take: 250,
        select: { id: true },
      }),
      this.db.order.findMany({
        where: {
          status: { in: OFFERABLE_ORDER_STATUSES },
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
        await this.broadcastOrderOffers(order.id);
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : String(cause);
        this.logger.error(`Automatic delivery dispatch failed for order ${order.id}: ${message}`);
      }
    }
  }

}
