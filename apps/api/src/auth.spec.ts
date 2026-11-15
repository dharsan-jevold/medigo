import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { JwtGuard } from './auth';

const context = () => ({
  getHandler: () => ({}),
  getClass: () => ({}),
  switchToHttp: () => ({ getRequest: () => ({ headers: { authorization: 'Bearer token' } }) }),
}) as any;

const activeSession = () => ({
  authSession: {
    findUnique: async () => ({ userId: 'user-1', expiresAt: new Date(Date.now() + 60_000), revokedAt: null }),
  },
});
const passwordHash = 'test-password-hash';
const passwordVersion = createHash('sha256').update(passwordHash).digest('hex');
const activeDeliveryUser = (overrides: Record<string, unknown> = {}) => ({
  active: true,
  role: 'DELIVERY',
  passwordHash,
  deliveryPartnerId: 'partner-1',
  deliveryPartner: { active: true },
  ...overrides,
});

describe('JWT session authorization', () => {
  const reflector = { getAllAndOverride: () => false } as any;

  it('rejects accounts that have been deactivated after login', async () => {
    const jwt = { verifyAsync: async () => ({ sub: 'user-1', jti: 'session-1', pwdv: passwordVersion, role: 'DELIVERY', deliveryPartnerId: 'partner-1' }) } as any;
    const db = { ...activeSession(), user: { findUnique: async () => activeDeliveryUser({ active: false }) } } as any;
    const guard = new JwtGuard(jwt, reflector, db);
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a delivery token after its partner is deactivated or unlinked', async () => {
    const jwt = { verifyAsync: async () => ({ sub: 'user-1', jti: 'session-1', pwdv: passwordVersion, role: 'DELIVERY', deliveryPartnerId: 'partner-1' }) } as any;
    const db = { ...activeSession(), user: { findUnique: async () => activeDeliveryUser({ deliveryPartner: { active: false } }) } } as any;
    const guard = new JwtGuard(jwt, reflector, db);
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a revoked or expired tracked session', async () => {
    const jwt = { verifyAsync: async () => ({ sub: 'user-1', jti: 'session-1', role: 'ADMIN' }) } as any;
    const db = {
      authSession: {
        findUnique: async () => ({ userId: 'user-1', expiresAt: new Date(Date.now() - 1), revokedAt: null }),
      },
      user: { findUnique: jest.fn() },
    } as any;
    const guard = new JwtGuard(jwt, reflector, db);

    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(UnauthorizedException);
    expect(db.user.findUnique).not.toHaveBeenCalled();
  });

  it('rejects a session revoked by an administrator', async () => {
    const jwt = { verifyAsync: async () => ({ sub: 'user-1', jti: 'session-1', role: 'ADMIN' }) } as any;
    const db = {
      authSession: {
        findUnique: async () => ({ userId: 'user-1', expiresAt: new Date(Date.now() + 60_000), revokedAt: new Date() }),
      },
      user: { findUnique: jest.fn() },
    } as any;
    const guard = new JwtGuard(jwt, reflector, db);

    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(UnauthorizedException);
    expect(db.user.findUnique).not.toHaveBeenCalled();
  });

  it('rejects access tokens without a tracked session identifier', async () => {
    const jwt = { verifyAsync: async () => ({ sub: 'user-1', role: 'ADMIN' }) } as any;
    const db = { authSession: { findUnique: jest.fn() }, user: { findUnique: jest.fn() } } as any;
    const guard = new JwtGuard(jwt, reflector, db);

    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(UnauthorizedException);
    expect(db.authSession.findUnique).not.toHaveBeenCalled();
  });

  it('accepts an active delivery account and attaches verified claims', async () => {
    const claims = { sub: 'user-1', jti: 'session-1', pwdv: passwordVersion, role: 'DELIVERY', deliveryPartnerId: 'partner-1' };
    const jwt = { verifyAsync: async () => claims } as any;
    const db = { ...activeSession(), user: { findUnique: async () => activeDeliveryUser() } } as any;
    const req = { headers: { authorization: 'Bearer token' } };
    const ctx = { ...context(), switchToHttp: () => ({ getRequest: () => req }) } as any;
    const guard = new JwtGuard(jwt, reflector, db);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req).toHaveProperty('user', claims);
  });

  it('allows active delivery accounts to read the profile route marked for setup applicants', async () => {
    const jwt = { verifyAsync: async () => ({ sub: 'user-1', jti: 'session-1', pwdv: passwordVersion, role: 'DELIVERY', deliveryPartnerId: 'partner-1' }) } as any;
    const db = { ...activeSession(), user: { findUnique: async () => activeDeliveryUser() } } as any;
    const profileReflector = { getAllAndOverride: (key: string) => key === 'registrationSetup' } as any;
    const guard = new JwtGuard(jwt, profileReflector, db);

    await expect(guard.canActivate(context())).resolves.toBe(true);
  });

  it('allows applicant setup tokens on marked profile and registration routes', async () => {
    const claims = { sub: 'user-1', role: 'DELIVERY', registrationSetup: true };
    const jwt = { verifyAsync: async () => claims } as any;
    const db = { user: { findUnique: async () => ({ active: false, role: 'DELIVERY', registration: { role: 'DELIVERY', status: 'PENDING' } }) } } as any;
    const setupReflector = { getAllAndOverride: (key: string) => key === 'registrationSetup' } as any;
    const req = { headers: { authorization: '******' } };
    const ctx = { ...context(), switchToHttp: () => ({ getRequest: () => req }) } as any;
    const guard = new JwtGuard(jwt, setupReflector, db);

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req).toHaveProperty('user', claims);
  });

  it('rejects applicant setup tokens on delivery feature routes', async () => {
    const jwt = { verifyAsync: async () => ({ sub: 'user-1', role: 'DELIVERY', registrationSetup: true }) } as any;
    const db = { user: { findUnique: async () => ({ active: false, role: 'DELIVERY', registration: { role: 'DELIVERY', status: 'PENDING' } }) } } as any;
    const guard = new JwtGuard(jwt, reflector, db);

    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows approved applicants to read setup-marked status routes with their existing token', async () => {
    const jwt = { verifyAsync: async () => ({ sub: 'user-1', role: 'DELIVERY', registrationSetup: true }) } as any;
    const db = { user: { findUnique: async () => ({ active: true, role: 'DELIVERY', registration: { role: 'DELIVERY', status: 'APPROVED' } }) } } as any;
    const setupReflector = { getAllAndOverride: (key: string) => key === 'registrationSetup' } as any;
    const guard = new JwtGuard(jwt, setupReflector, db);

    await expect(guard.canActivate(context())).resolves.toBe(true);
  });

  it('allows rejected applicants to read setup-marked status routes with their existing token', async () => {
    const jwt = { verifyAsync: async () => ({ sub: 'user-1', role: 'DELIVERY', registrationSetup: true }) } as any;
    const db = { user: { findUnique: async () => ({ active: false, role: 'DELIVERY', registration: { role: 'DELIVERY', status: 'REJECTED' } }) } } as any;
    const setupReflector = { getAllAndOverride: (key: string) => key === 'registrationSetup' } as any;
    const guard = new JwtGuard(jwt, setupReflector, db);

    await expect(guard.canActivate(context())).resolves.toBe(true);
  });

  it('does not allow a regular delivery session to call the registration-completion route', async () => {
    const jwt = { verifyAsync: async () => ({ sub: 'user-1', jti: 'session-1', pwdv: passwordVersion, role: 'DELIVERY', deliveryPartnerId: 'partner-1' }) } as any;
    const db = { ...activeSession(), user: { findUnique: async () => activeDeliveryUser() } } as any;
    const setupReflector = { getAllAndOverride: (key: string) => key === 'registrationSetupOnly' } as any;
    const guard = new JwtGuard(jwt, setupReflector, db);

    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(ForbiddenException);
  });
});
