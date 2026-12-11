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
   customer:{create:jest.fn().mockResolvedValue({id:'customer-1'})},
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
  expect(result).toMatchObject({accessToken:'access-token',refreshToken:expect.stringMatching(/^[a-f0-9]{64}$/),user:{id:'user-1',role:'CUSTOMER'}});
 });

 it('logs in an existing Google-linked customer without creating a duplicate customer',async()=>{
  jest.spyOn(OAuth2Client.prototype as any,'verifyIdToken').mockResolvedValue({getPayload:()=>({sub:'google-123',email:'existing@gmail.com',email_verified:true,name:'Existing Customer'})} as any);
  const existingUser={id:'user-existing',email:'existing@gmail.com',role:'CUSTOMER',active:true,passwordHash:'random-hash',customerId:'customer-existing',avatarUrl:null};
  const tx:any={
   user:{findUnique:jest.fn().mockResolvedValue(existingUser),create:jest.fn(),update:jest.fn()},
   customer:{create:jest.fn()},
   authSession:{create:jest.fn().mockResolvedValue({})},
   auditLog:{create:jest.fn().mockResolvedValue({})}
  };
  const jwt:any={signAsync:jest.fn().mockResolvedValue('existing-access-token')};
  const controller=new AppController({$transaction:(callback:any)=>callback(tx)} as any,jwt,{} as any,{} as any,{} as any,{} as any);
  const result=await controller.googleLogin({idToken:'google-id-token'} as any,{ip:'127.0.0.1',headers:{}});
  expect(tx.customer.create).not.toHaveBeenCalled();
  expect(tx.user.create).not.toHaveBeenCalled();
  expect(tx.authSession.create).toHaveBeenCalledWith({data:expect.objectContaining({userId:'user-existing',refreshTokenHash:expect.stringMatching(/^[a-f0-9]{64}$/)})});
  expect(result).toMatchObject({accessToken:'existing-access-token',refreshToken:expect.stringMatching(/^[a-f0-9]{64}$/),user:{id:'user-existing',role:'CUSTOMER',customerId:'customer-existing'}});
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
