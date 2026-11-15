import { AppController } from './app.controller';

const controllerFor = (db: any) => new AppController(
  db,
  {} as any,
  {} as any,
  {} as any,
  { decrypt: () => null } as any,
  {} as any,
);

describe('admin license and operations workflows', () => {
  const manualAssignmentContext = (busyAssignment: { id: string } | null = null) => {
    const tx: any = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'order-1',
          publicId: 'MG-001',
          status: 'READY',
          assignedDeliveryPartnerId: null,
          address: { area: 'Adyar', postalCode: '600001' },
          deliveryAssignments: [],
        }),
      },
      deliveryPartner: { findFirst: jest.fn().mockResolvedValue({ id: 'partner-1', name: 'Rider One' }) },
      serviceArea: {
        findMany: jest.fn().mockResolvedValue([{ deliveryPartners: [{ deliveryPartnerId: 'partner-1' }] }]),
      },
      deliveryAssignment: {
        findFirst: jest.fn().mockResolvedValue(busyAssignment),
        create: jest.fn().mockResolvedValue({ id: 'assignment-1' }),
      },
      deliveryPartnerNotification: { create: jest.fn().mockResolvedValue({}) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    const db: any = { $transaction: jest.fn((callback: (client: typeof tx) => unknown) => callback(tx)) };
    const pushNotifications: any = { sendToPartner: jest.fn().mockResolvedValue([{ success: true, provider: 'FCM' }]) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any, undefined, pushNotifications);
    return { controller, tx, pushNotifications };
  };

  it('records manual pharmacy license verification and the reviewing admin', async () => {
    const updated = { id: 'pharmacy-1', licenseRef: 'LIC-123', licenseExpiresAt: null, licenseVerifiedAt: new Date(), licenseVerifiedBy: 'admin-1', panNumberEncrypted: null };
    const db: any = {
      pharmacy: {
        findUnique: jest.fn().mockResolvedValue({ licenseRef: 'LIC-123', licenseExpiresAt: null }),
        update: jest.fn().mockResolvedValue(updated),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };

    await expect(controllerFor(db).verifyPharmacyLicense('pharmacy-1', { user: { sub: 'admin-1' } }))
      .resolves.toMatchObject({ licenseRef: 'LIC-123', licenseVerifiedAt: expect.any(Date) });
    expect(db.pharmacy.update).toHaveBeenCalledWith({
      where: { id: 'pharmacy-1' },
      data: { licenseVerifiedAt: expect.any(Date), licenseVerifiedBy: 'admin-1' },
    });
    expect(db.auditLog.create).toHaveBeenCalledWith({
      data: { actorId: 'admin-1', action: 'PHARMACY_LICENSE_VERIFIED', resourceType: 'Pharmacy', resourceId: 'pharmacy-1' },
    });
  });

  it('does not verify an expired pharmacy license', async () => {
    const db: any = {
      pharmacy: {
        findUnique: jest.fn().mockResolvedValue({ licenseRef: 'LIC-123', licenseExpiresAt: new Date(Date.now() - 60_000) }),
        update: jest.fn(),
      },
      auditLog: { create: jest.fn() },
    };

    await expect(controllerFor(db).verifyPharmacyLicense('pharmacy-1', { user: { sub: 'admin-1' } }))
      .rejects.toThrow('has expired');
    expect(db.pharmacy.update).not.toHaveBeenCalled();
  });

  it('reports delivery outcomes without inventing performance values for empty history', async () => {
    const deliveredAt = new Date('2026-11-13T10:30:00Z');
    const assignedAt = new Date('2026-11-13T10:00:00Z');
    const db: any = {
      deliveryPartner: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'partner-1', name: 'Rider One', active: true, available: true,
            assignments: [
              {
                id: 'assignment-1', status: 'PICKED_UP', assignedAt,
                order: { id: 'order-1', status: 'DELIVERED', statusHistory: [{ createdAt: deliveredAt }] },
                attempts: [],
              },
              {
                id: 'assignment-2', status: 'REJECTED', assignedAt,
                order: { id: 'order-2', status: 'FAILED_DELIVERY', statusHistory: [] },
                attempts: [{ outcome: 'FAILED_DELIVERY' }],
              },
            ],
          },
          { id: 'partner-2', name: 'New Rider', active: true, available: false, assignments: [] },
        ]),
      },
      order: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'order-3', publicId: 'MG-003', status: 'READY', createdAt: assignedAt, address: { area: 'Adyar', postalCode: '600001' } },
        ]),
      },
      serviceArea: {
        findMany: jest.fn().mockResolvedValue([{
          postalCode: '600001',
          deliveryPartners: [
            { deliveryPartner: { id: 'partner-1', name: 'Rider One' } },
            { deliveryPartner: { id: 'partner-busy', name: 'Busy Rider' } },
          ],
        }]),
      },
      deliveryAssignment: { findMany: jest.fn().mockResolvedValue([{ partnerId: 'partner-busy' }]) },
    };

    await expect(controllerFor(db).deliveryPerformance()).resolves.toEqual({
      partners: [
        {
          id: 'partner-1', name: 'Rider One', active: true, available: true,
          offers: 2, accepted: 1, acceptanceRate: 50, completedOrders: 1, failedOrders: 1,
          failedAttempts: 1, averageAssignmentToDeliveryMinutes: 30,
        },
        {
          id: 'partner-2', name: 'New Rider', active: true, available: false,
          offers: 0, accepted: 0, acceptanceRate: null, completedOrders: 0, failedOrders: 0,
          failedAttempts: 0, averageAssignmentToDeliveryMinutes: null,
        },
      ],
      unclaimedOrders: [
        {
          id: 'order-3', publicId: 'MG-003', status: 'READY', createdAt: assignedAt,
          deliveryReadyAt: assignedAt,
          address: { area: 'Adyar', postalCode: '600001' },
          eligiblePartners: [{ id: 'partner-1', name: 'Rider One' }],
        },
      ],
    });
  });

  it('sends an audited priority offer to an eligible delivery partner', async () => {
    const { controller, tx, pushNotifications } = manualAssignmentContext();

    await expect(controller.assignDeliveryPartner(
      'order-1',
      { partnerId: 'partner-1' } as any,
      { user: { sub: 'admin-1' } },
    )).resolves.toEqual({
      assigned: true,
      assignmentId: 'assignment-1',
      partnerName: 'Rider One',
      pushSent: true,
    });

    expect(tx.deliveryAssignment.create).toHaveBeenCalledWith({
      data: { orderId: 'order-1', partnerId: 'partner-1', status: 'ASSIGNED', active: true },
    });
    expect(tx.deliveryPartnerNotification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ partnerId: 'partner-1', type: 'NEW_ASSIGNMENT', resourceId: 'order-1' }),
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: {
        actorId: 'admin-1',
        action: 'ADMIN_DELIVERY_OFFER_SENT',
        resourceType: 'Order',
        resourceId: 'order-1',
        metadata: { partnerId: 'partner-1', assignmentId: 'assignment-1' },
      },
    });
    expect(pushNotifications.sendToPartner).toHaveBeenCalledWith(
      'partner-1',
      'Priority delivery offer',
      expect.any(String),
      { orderId: 'order-1', publicId: 'MG-001' },
    );
  });

  it('does not send a manual offer to a delivery partner already handling an order', async () => {
    const { controller, tx } = manualAssignmentContext({ id: 'busy-assignment' });

    await expect(controller.assignDeliveryPartner(
      'order-1',
      { partnerId: 'partner-1' } as any,
      { user: { sub: 'admin-1' } },
    )).rejects.toThrow('already handling another active order');
    expect(tx.deliveryAssignment.create).not.toHaveBeenCalled();
  });

  it('creates a persisted session for a signed access token', async () => {
    const db: any = { authSession: { create: jest.fn().mockResolvedValue({}) } };
    const jwt: any = { signAsync: jest.fn().mockResolvedValue('access-token') };
    const controller = new AppController(db, jwt, {} as any, {} as any, {} as any, {} as any);

    await expect((controller as any).issueSessionToken(
      { sub: 'user-1', role: 'ADMIN' },
      { ip: '192.0.2.1', headers: { 'user-agent': 'Test Browser' } },
      true,
    )).resolves.toBe('access-token');

    const sessionId = db.authSession.create.mock.calls[0][0].data.id;
    expect(sessionId).toMatch(/^[a-f0-9]{64}$/);
    expect(db.authSession.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        id: sessionId,
        userId: 'user-1',
        ipAddress: '192.0.2.1',
        userAgent: 'Test Browser',
        expiresAt: expect.any(Date),
      }),
    });
    expect(jwt.signAsync).toHaveBeenCalledWith(
      expect.objectContaining({ sub: 'user-1', role: 'ADMIN', jti: sessionId }),
      { expiresIn: '30d' },
    );
  });

  it('stores failed delivery-code attempts without persisting the code or full phone number', async () => {
    const tx: any = { notification: { create: jest.fn().mockResolvedValue({}) } };
    const controller = controllerFor({});

    await (controller as any).recordDeliveryCodeNotification(
      tx,
      { publicId: 'MG-123', customer: { phone: '+91 98765 43210' } },
      { channel: 'SMS', delivered: false, error: 'Provider unavailable' },
    );

    expect(tx.notification.create).toHaveBeenCalledWith({
      data: {
        recipient: '***3210',
        channel: 'SMS',
        template: 'DELIVERY_VERIFICATION_CODE',
        payload: { orderReference: 'MG-123' },
        status: 'FAILED',
        attempts: 1,
        lastError: 'Provider unavailable',
      },
    });
  });

});
