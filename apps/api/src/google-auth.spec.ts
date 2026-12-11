import { OAuth2Client } from 'google-auth-library';
import { AppController } from './app.controller';

describe('customer Google authentication', () => {
 const clientId='294442654441-e8cqv28k5s9fpqec9ulv3p498k5u727u.apps.googleusercontent.com';
 const originalClientId=process.env.GOOGLE_WEB_CLIENT_ID;
 beforeEach(()=>{process.env.GOOGLE_WEB_CLIENT_ID=clientId;});
 afterEach(()=>{jest.restoreAllMocks();if(originalClientId===undefined)delete process.env.GOOGLE_WEB_CLIENT_ID;else process.env.GOOGLE_WEB_CLIENT_ID=originalClientId;});

 it('verifies the Google token for the configured audience and creates one customer session',async()=>{
  const verify=jest.spyOn(OAuth2Client.prototype as any,'verifyIdToken').mockResolvedValue({getPayload:()=>({sub:'google-123',email:'new@gmail.com',email_verified:true,name:'New Customer'})} as any);
  const user={id:'user-1',email:'new@gmail.com',role:'CUSTOMER',active:true,passwordHash:'random-hash',customerId:'customer-1',avatarUrl:null};
  const tx:any={
   user:{findUnique:jest.fn().mockResolvedValue(null),create:jest.fn().mockResolvedValue(user)},
   customer:{create:jest.fn().mockResolvedValue({id:'customer-1'}),findUnique:jest.fn().mockResolvedValue({name:'New Customer',phone:null})},
   address:{count:jest.fn().mockResolvedValue(0)},
   authSession:{create:jest.fn().mockResolvedValue({})},
   auditLog:{create:jest.fn().mockResolvedValue({})}
  };
  const db:any={$transaction:(callback:any)=>callback(tx)};
  const jwt:any={signAsync:jest.fn().mockResolvedValue('access-token')};
  const controller=new AppController(db,jwt,{} as any,{} as any,{} as any,{} as any);
  const result=await controller.googleLogin({idToken:'google-id-token'} as any,{ip:'127.0.0.1',headers:{}});
  expect(verify).toHaveBeenCalledWith({idToken:'google-id-token',audience:clientId});
  expect(tx.customer.create).toHaveBeenCalledWith({data:{name:'New Customer'}});
  expect(tx.user.create).toHaveBeenCalledWith({data:expect.objectContaining({email:'new@gmail.com',googleSub:'google-123',role:'CUSTOMER',customerId:'customer-1'}),select:expect.any(Object)});
  expect(tx.authSession.create).toHaveBeenCalledWith({data:expect.objectContaining({userId:'user-1',refreshTokenHash:expect.stringMatching(/^[a-f0-9]{64}$/)})});
  expect(result).toMatchObject({accessToken:'access-token',refreshToken:expect.stringMatching(/^[a-f0-9]{64}$/),needsAddressSetup:true,user:{id:'user-1',role:'CUSTOMER',name:'New Customer',phone:''}});
 });

 it('logs in an existing Google-linked customer without creating a duplicate customer',async()=>{
  jest.spyOn(OAuth2Client.prototype as any,'verifyIdToken').mockResolvedValue({getPayload:()=>({sub:'google-123',email:'existing@gmail.com',email_verified:true,name:'Existing Customer'})} as any);
  const existingUser={id:'user-existing',email:'existing@gmail.com',role:'CUSTOMER',active:true,passwordHash:'random-hash',customerId:'customer-existing',avatarUrl:null};
  const tx:any={
   user:{findUnique:jest.fn().mockResolvedValue(existingUser),create:jest.fn(),update:jest.fn()},
   customer:{create:jest.fn(),findUnique:jest.fn().mockResolvedValue({name:'Existing Customer',phone:'9876543210'})},
   address:{count:jest.fn().mockResolvedValue(1)},
   authSession:{create:jest.fn().mockResolvedValue({})},
   auditLog:{create:jest.fn().mockResolvedValue({})}
  };
  const jwt:any={signAsync:jest.fn().mockResolvedValue('existing-access-token')};
  const controller=new AppController({$transaction:(callback:any)=>callback(tx)} as any,jwt,{} as any,{} as any,{} as any,{} as any);
  const result=await controller.googleLogin({idToken:'google-id-token'} as any,{ip:'127.0.0.1',headers:{}});
  expect(tx.customer.create).not.toHaveBeenCalled();
  expect(tx.user.create).not.toHaveBeenCalled();
  expect(tx.authSession.create).toHaveBeenCalledWith({data:expect.objectContaining({userId:'user-existing',refreshTokenHash:expect.stringMatching(/^[a-f0-9]{64}$/)})});
  expect(result).toMatchObject({accessToken:'existing-access-token',refreshToken:expect.stringMatching(/^[a-f0-9]{64}$/),needsAddressSetup:false,user:{id:'user-existing',role:'CUSTOMER',customerId:'customer-existing',name:'Existing Customer',phone:'9876543210'}});
 });

 it('does not link an existing customer using a third-party email solely because Google marked it verified',async()=>{
  jest.spyOn(OAuth2Client.prototype as any,'verifyIdToken').mockResolvedValue({getPayload:()=>({sub:'google-456',email:'customer@example.com',email_verified:true})} as any);
  const tx:any={user:{findUnique:jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({id:'user-1',email:'customer@example.com',role:'CUSTOMER',active:true,customerId:'customer-1',googleSub:null})}};
  const controller=new AppController({$transaction:(callback:any)=>callback(tx)} as any,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.googleLogin({idToken:'google-id-token'} as any,{})).rejects.toThrow('Sign in with your existing account first');
 });

 it('rotates a stored refresh token and revokes the previous session',async()=>{
  const user={id:'user-1',email:'new@gmail.com',role:'CUSTOMER',active:true,passwordHash:'random-hash',customerId:'customer-1',googleSub:'google-123',avatarUrl:null};
  const tx:any={authSession:{
   findUnique:jest.fn().mockResolvedValue({id:'old-session',userId:user.id,expiresAt:new Date(Date.now()+60000),revokedAt:null,user}),
   updateMany:jest.fn().mockResolvedValue({count:1}),
   create:jest.fn().mockResolvedValue({})
  }};
  const controller=new AppController({$transaction:(callback:any)=>callback(tx)} as any,{signAsync:jest.fn().mockResolvedValue('new-access-token')} as any,{} as any,{} as any,{} as any,{} as any);
  const result=await controller.refreshGoogle({refreshToken:'a'.repeat(64)} as any,{ip:'127.0.0.1',headers:{}});
  expect(tx.authSession.updateMany).toHaveBeenCalledWith({where:{id:'old-session',revokedAt:null,refreshTokenHash:expect.stringMatching(/^[a-f0-9]{64}$/)},data:{revokedAt:expect.any(Date),refreshTokenHash:null}});
  expect(tx.authSession.create).toHaveBeenCalledWith({data:expect.objectContaining({userId:user.id,refreshTokenHash:expect.stringMatching(/^[a-f0-9]{64}$/)})});
  expect(result).toMatchObject({accessToken:'new-access-token',refreshToken:expect.stringMatching(/^[a-f0-9]{64}$/)});
  expect(result.refreshToken).not.toBe('a'.repeat(64));
 });

 it('rejects a revoked or already rotated refresh token',async()=>{
  const user={id:'user-1',email:'new@gmail.com',role:'CUSTOMER',active:true,passwordHash:'random-hash',customerId:'customer-1',googleSub:'google-123',avatarUrl:null};
  const tx:any={authSession:{
   findUnique:jest.fn().mockResolvedValue({id:'old-session',userId:user.id,expiresAt:new Date(Date.now()+60000),revokedAt:new Date(),user}),
   updateMany:jest.fn(),
   create:jest.fn()
  }};
  const controller=new AppController({$transaction:(callback:any)=>callback(tx)} as any,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.refreshGoogle({refreshToken:'b'.repeat(64)} as any,{})).rejects.toThrow('Invalid or expired refresh token');
  expect(tx.authSession.updateMany).not.toHaveBeenCalled();
  expect(tx.authSession.create).not.toHaveBeenCalled();
 });
});

describe('delivery Google authentication',()=>{
 const clientId='294442654441-e8cqv28k5s9fpqec9ulv3p498k5u727u.apps.googleusercontent.com';
 const originalClientId=process.env.GOOGLE_WEB_CLIENT_ID;
 beforeEach(()=>{process.env.GOOGLE_WEB_CLIENT_ID=clientId;});
 afterEach(()=>{jest.restoreAllMocks();if(originalClientId===undefined)delete process.env.GOOGLE_WEB_CLIENT_ID;else process.env.GOOGLE_WEB_CLIENT_ID=originalClientId;});

 it('logs in an existing Google-linked delivery partner',async()=>{
  jest.spyOn(OAuth2Client.prototype as any,'verifyIdToken').mockResolvedValue({getPayload:()=>({sub:'google-delivery',email:'courier@gmail.com',email_verified:true})} as any);
  const user={id:'delivery-user',email:'courier@gmail.com',role:'DELIVERY',active:true,passwordHash:'random-hash',deliveryPartnerId:'partner-1',googleSub:'google-delivery',registration:null};
  const tx:any={
   user:{findUnique:jest.fn().mockResolvedValue(user),update:jest.fn()},
   authSession:{create:jest.fn().mockResolvedValue({})},
   auditLog:{create:jest.fn().mockResolvedValue({})}
  };
  const controller=new AppController({$transaction:(callback:any)=>callback(tx)} as any,{signAsync:jest.fn().mockResolvedValue('delivery-access-token')} as any,{} as any,{} as any,{} as any,{} as any);

  const result=await controller.googleDeliveryLogin({idToken:'google-id-token'} as any,{ip:'127.0.0.1',headers:{}});

  expect(tx.user.update).not.toHaveBeenCalled();
  expect(tx.authSession.create).toHaveBeenCalledWith({data:expect.objectContaining({userId:user.id})});
  expect(result).toMatchObject({accessToken:'delivery-access-token',user:{id:user.id,email:user.email,role:'DELIVERY'}});
 });

 it('creates a pending delivery registration for a new Google identity',async()=>{
  jest.spyOn(OAuth2Client.prototype as any,'verifyIdToken').mockResolvedValue({getPayload:()=>({sub:'google-new',email:'new@gmail.com',email_verified:true,name:'New Courier'})} as any);
  const pendingUser={id:'delivery-new',email:'new@gmail.com',role:'DELIVERY',active:false,passwordHash:'random-hash',deliveryPartnerId:null,googleSub:'google-new',registration:{id:'registration-new',role:'DELIVERY',status:'PENDING',name:'New Courier',phone:null}};
  const tx:any={
   user:{findUnique:jest.fn().mockResolvedValue(null),create:jest.fn().mockResolvedValue(pendingUser)},
   authSession:{create:jest.fn()},
   auditLog:{create:jest.fn().mockResolvedValue({})}
  };
  const jwt:any={signAsync:jest.fn().mockResolvedValue('registration-setup-token')};
  const controller=new AppController({$transaction:(callback:any)=>callback(tx)} as any,jwt,{} as any,{} as any,{} as any,{} as any);

  const result=await controller.googleDeliveryLogin({idToken:'google-id-token'} as any,{ip:'127.0.0.1',headers:{}});

  expect(tx.user.create).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({
   email:'new@gmail.com',googleSub:'google-new',role:'DELIVERY',active:false,
   registration:{create:{role:'DELIVERY',name:'New Courier'}}
  })}));
  expect(jwt.signAsync).toHaveBeenCalledWith(expect.objectContaining({sub:'delivery-new',role:'DELIVERY',registrationSetup:true}),{expiresIn:'8h'});
  expect(tx.auditLog.create).toHaveBeenCalledWith({data:expect.objectContaining({action:'REGISTRATION_STARTED',resourceId:'registration-new'})});
  expect(tx.authSession.create).not.toHaveBeenCalled();
  expect(result).toMatchObject({accessToken:'registration-setup-token',user:{id:'delivery-new',email:'new@gmail.com',role:'DELIVERY',registrationRequired:true,registration:{name:'New Courier'}}});
 });

 it('rejects a Google account that belongs to a customer',async()=>{
  jest.spyOn(OAuth2Client.prototype as any,'verifyIdToken').mockResolvedValue({getPayload:()=>({sub:'google-customer',email:'customer@gmail.com',email_verified:true})} as any);
  const customer={id:'customer-user',email:'customer@gmail.com',role:'CUSTOMER',active:true,passwordHash:'random-hash',googleSub:null,registration:null};
  const tx:any={user:{findUnique:jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(customer),update:jest.fn()},authSession:{create:jest.fn()}};
  const controller=new AppController({$transaction:(callback:any)=>callback(tx)} as any,{} as any,{} as any,{} as any,{} as any,{} as any);

  await expect(controller.googleDeliveryLogin({idToken:'google-id-token'} as any,{})).rejects.toThrow('another account type');
  expect(tx.user.update).not.toHaveBeenCalled();
  expect(tx.authSession.create).not.toHaveBeenCalled();
 });
});
