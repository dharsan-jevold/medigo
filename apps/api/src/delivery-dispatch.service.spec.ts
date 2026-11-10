import { DeliveryDispatchService } from './delivery-dispatch.service';

describe('automatic delivery dispatch', () => {
  const makeService = (options?: {
    order?: Record<string, unknown>;
    candidates?: Array<{ id: string; name: string }>;
    busyAssignments?: Array<{ id: string } | null>;
  }) => {
    const order = options?.order || {
      id: 'order-1',
      publicId: 'MG-1',
      status: 'READY',
      address: { area: 'Adyar' },
      deliveryAssignments: [],
    };
    const partner = { id: 'partner-1', name: 'Nearby Driver' };
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      order: { findUnique: jest.fn().mockResolvedValue(order) },
      deliveryAssignment: {
        create: jest.fn().mockResolvedValue({}),
        findFirst: jest.fn()
          .mockImplementationOnce(() => Promise.resolve(options?.busyAssignments?.[0] || null))
          .mockImplementationOnce(() => Promise.resolve(options?.busyAssignments?.[1] || null)),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      deliveryPartner: {
        findMany: jest.fn().mockResolvedValue(options?.candidates || [partner]),
        findFirst: jest.fn().mockImplementation(({ where }: { where: { id: string } }) =>
          Promise.resolve({ id: where.id, name: where.id === 'partner-2' ? 'Second Driver' : partner.name }),
        ),
      },
      deliveryPartnerNotification: { create: jest.fn().mockResolvedValue({}) },
    };
    const db = { $transaction: jest.fn((callback: (client: typeof tx) => unknown) => callback(tx)) };
    const pushNotifications = { sendToPartner: jest.fn().mockResolvedValue([]) };
    return { service: new DeliveryDispatchService(db as never, pushNotifications as never), tx, pushNotifications };
  };

  it('offers a pharmacy-ready order to an available partner in the delivery area', async () => {
    const { service, tx, pushNotifications } = makeService();

    await service.broadcastOrderOffers('order-1');

    expect(tx.deliveryPartner.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        available: true,
      }),
    }));
    expect(tx.deliveryAssignment.create).toHaveBeenCalledWith({
      data: { orderId: 'order-1', partnerId: 'partner-1', status: 'ASSIGNED' },
    });
    expect(pushNotifications.sendToPartner).toHaveBeenCalledWith(
      'partner-1',
      'New delivery offer',
      expect.any(String),
      { orderId: 'order-1', publicId: 'MG-1' },
    );
  });

  it.each(['APPROVED', 'PREPARING'])('does not offer an order before the pharmacy marks it ready (%s)', async (status) => {
    const { service, tx, pushNotifications } = makeService({ order: {
      id: 'order-1',
      publicId: 'MG-1',
      status,
      address: { area: 'Adyar' },
      deliveryAssignments: [],
    } });

    await service.broadcastOrderOffers('order-1');

    expect(tx.deliveryAssignment.create).not.toHaveBeenCalled();
    expect(pushNotifications.sendToPartner).not.toHaveBeenCalled();
  });

  it('broadcasts the offer to every eligible partner in the delivery area', async () => {
    const candidates = [{ id: 'partner-1', name: 'First Driver' }, { id: 'partner-2', name: 'Second Driver' }];
    const { service, tx, pushNotifications } = makeService({ candidates });

    await service.broadcastOrderOffers('order-1');

    expect(tx.deliveryAssignment.create).toHaveBeenCalledTimes(2);
    expect(tx.deliveryPartnerNotification.create).toHaveBeenCalledTimes(2);
    expect(pushNotifications.sendToPartner).toHaveBeenCalledTimes(2);
    expect(pushNotifications.sendToPartner).toHaveBeenCalledWith('partner-1', 'New delivery offer', expect.any(String), { orderId: 'order-1', publicId: 'MG-1' });
    expect(pushNotifications.sendToPartner).toHaveBeenCalledWith('partner-2', 'New delivery offer', expect.any(String), { orderId: 'order-1', publicId: 'MG-1' });
  });

  it('skips a partner already handling another active order', async () => {
    const { service, tx } = makeService({
      candidates: [{ id: 'partner-1', name: 'Busy Driver' }, { id: 'partner-2', name: 'Second Driver' }],
      busyAssignments: [{ id: 'assignment-busy' }, null],
    });

    await service.broadcastOrderOffers('order-1');

    expect(tx.deliveryAssignment.create).toHaveBeenCalledWith({
      data: { orderId: 'order-1', partnerId: 'partner-2', status: 'ASSIGNED' },
    });
  });

  it('expires an unanswered offer before trying the next partner', async () => {
    const { service, tx } = makeService({
      order: {
        id: 'order-1',
        publicId: 'MG-1',
        status: 'READY',
        address: { area: 'Adyar' },
        deliveryAssignments: [{
          id: 'assignment-1',
          partnerId: 'partner-1',
          status: 'ASSIGNED',
          assignedAt: new Date(Date.now() - 60_000),
        }],
      },
      candidates: [{ id: 'partner-2', name: 'Second Driver' }],
    });

    await service.broadcastOrderOffers('order-1');

    expect(tx.deliveryAssignment.updateMany).toHaveBeenCalledWith({
      where: { orderId: 'order-1', active: true, status: 'ASSIGNED' },
      data: { active: false, status: 'EXPIRED' },
    });
    expect(tx.deliveryAssignment.create).toHaveBeenCalledWith({
      data: { orderId: 'order-1', partnerId: 'partner-2', status: 'ASSIGNED' },
    });
  });

  it('waits when there is no available partner in the delivery area', async () => {
    const { service, tx, pushNotifications } = makeService({ candidates: [] });

    await service.broadcastOrderOffers('order-1');

    expect(tx.deliveryAssignment.create).not.toHaveBeenCalled();
    expect(pushNotifications.sendToPartner).not.toHaveBeenCalled();
  });
});
