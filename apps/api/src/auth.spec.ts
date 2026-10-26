import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { JwtGuard } from './auth';

const context = () => ({
  getHandler: () => ({}),
  getClass: () => ({}),
  switchToHttp: () => ({ getRequest: () => ({ headers: { authorization: 'Bearer token' } }) }),
}) as any;

describe('JWT session authorization', () => {
  const reflector = { getAllAndOverride: () => false } as any;

  it('rejects accounts that have been deactivated after login', async () => {
    const jwt = { verifyAsync: async () => ({ sub: 'user-1', role: 'DELIVERY', deliveryPartnerId: 'partner-1' }) } as any;
    const db = { user: { findUnique: async () => ({ active: false, role: 'DELIVERY', deliveryPartnerId: 'partner-1', deliveryPartner: { active: true } }) } } as any;
    const guard = new JwtGuard(jwt, reflector, db);
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a delivery token after its partner is deactivated or unlinked', async () => {
    const jwt = { verifyAsync: async () => ({ sub: 'user-1', role: 'DELIVERY', deliveryPartnerId: 'partner-1' }) } as any;
    const db = { user: { findUnique: async () => ({ active: true, role: 'DELIVERY', deliveryPartnerId: 'partner-1', deliveryPartner: { active: false } }) } } as any;
    const guard = new JwtGuard(jwt, reflector, db);
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('accepts an active delivery account and attaches verified claims', async () => {
    const claims = { sub: 'user-1', role: 'DELIVERY', deliveryPartnerId: 'partner-1' };
    const jwt = { verifyAsync: async () => claims } as any;
    const db = { user: { findUnique: async () => ({ active: true, role: 'DELIVERY', deliveryPartnerId: 'partner-1', deliveryPartner: { active: true } }) } } as any;
    const req = { headers: { authorization: 'Bearer token' } };
    const ctx = { ...context(), switchToHttp: () => ({ getRequest: () => req }) } as any;
    const guard = new JwtGuard(jwt, reflector, db);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req).toHaveProperty('user', claims);
  });

  it('allows active delivery accounts to read the profile route marked for setup applicants', async () => {
    const jwt = { verifyAsync: async () => ({ sub: 'user-1', role: 'DELIVERY', deliveryPartnerId: 'partner-1' }) } as any;
    const db = { user: { findUnique: async () => ({ active: true, role: 'DELIVERY', deliveryPartnerId: 'partner-1', deliveryPartner: { active: true } }) } } as any;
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

  it('rejects applicant setup tokens when the application is no longer pending', async () => {
    const jwt = { verifyAsync: async () => ({ sub: 'user-1', role: 'DELIVERY', registrationSetup: true }) } as any;
    const db = { user: { findUnique: async () => ({ active: false, role: 'DELIVERY', registration: { role: 'DELIVERY', status: 'APPROVED' } }) } } as any;
    const setupReflector = { getAllAndOverride: (key: string) => key === 'registrationSetup' } as any;
    const guard = new JwtGuard(jwt, setupReflector, db);

    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('does not allow a regular delivery session to call the registration-completion route', async () => {
    const jwt = { verifyAsync: async () => ({ sub: 'user-1', role: 'DELIVERY', deliveryPartnerId: 'partner-1' }) } as any;
    const db = { user: { findUnique: async () => ({ active: true, role: 'DELIVERY', deliveryPartnerId: 'partner-1', deliveryPartner: { active: true } }) } } as any;
    const setupReflector = { getAllAndOverride: (key: string) => key === 'registrationSetupOnly' } as any;
    const guard = new JwtGuard(jwt, setupReflector, db);

    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(ForbiddenException);
  });
});
