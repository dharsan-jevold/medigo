import { CanActivate, ExecutionContext, Injectable, SetMetadata, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { createHash } from 'node:crypto';
import { PrismaService } from './prisma.service';
export type Principal = { sub:string; jti?:string; role:'ADMIN'|'PHARMACY'|'DELIVERY'|'CUSTOMER'; pharmacyId?:string; customerId?:string; deliveryPartnerId?:string; registrationSetup?:boolean };
export const Public=()=>SetMetadata('public',true);
export const RegistrationSetup=()=>SetMetadata('registrationSetup',true);
export const RegistrationSetupOnly=()=>SetMetadata('registrationSetupOnly',true);
export const Roles=(...roles:Principal['role'][])=>SetMetadata('roles',roles);
@Injectable()
export class JwtGuard implements CanActivate {
 constructor(private jwt:JwtService,private reflector:Reflector,private db:PrismaService){}
 async canActivate(ctx:ExecutionContext){
  if(this.reflector.getAllAndOverride('public',[ctx.getHandler(),ctx.getClass()]))return true;
  const req=ctx.switchToHttp().getRequest<Request>();
  const token=req.headers.authorization?.replace(/^Bearer\s+/i,'');
  if(!token)throw new UnauthorizedException();
  try{
   const claims=await this.jwt.verifyAsync(token);
   const registrationSetup=this.reflector.getAllAndOverride<boolean>('registrationSetup',[ctx.getHandler(),ctx.getClass()]);
   const registrationSetupOnly=this.reflector.getAllAndOverride<boolean>('registrationSetupOnly',[ctx.getHandler(),ctx.getClass()]);
   if(claims.registrationSetup===true){
    if(!registrationSetup||claims.role!=='DELIVERY')throw new ForbiddenException('Complete your delivery partner profile before using this feature.');
    const user=await this.db.user.findUnique({where:{id:claims.sub},select:{active:true,role:true,registration:{select:{role:true,status:true}}}});
    const status=user?.registration?.status;
    if(user?.role!=='DELIVERY'||user.registration?.role!=='DELIVERY'||!['PENDING','APPROVED','REJECTED'].includes(status||'')||user.active!==(status==='APPROVED'))throw new UnauthorizedException('Invalid or expired session');
   }else{
    if(registrationSetupOnly)throw new ForbiddenException('This route is only available while completing your delivery partner profile.');
    if(typeof claims.jti!=='string')throw new UnauthorizedException('Invalid or expired session');
    const session=await this.db.authSession.findUnique({where:{id:claims.jti},select:{userId:true,expiresAt:true,revokedAt:true}});
    if(!session||session.userId!==claims.sub||session.revokedAt||session.expiresAt<=new Date())throw new UnauthorizedException('Invalid or expired session');
    const user=await this.db.user.findUnique({where:{id:claims.sub},select:{active:true,role:true,passwordHash:true,deliveryPartnerId:true,deliveryPartner:{select:{active:true}}}});
    const passwordVersion=user?createHash('sha256').update(user.passwordHash).digest('hex'):null;
    if(!user?.active||user.role==='HOME_NURSE'||user.role!==claims.role||claims.pwdv!==passwordVersion||(claims.role==='DELIVERY'&&(!user.deliveryPartnerId||user.deliveryPartnerId!==claims.deliveryPartnerId||!user.deliveryPartner?.active)))throw new UnauthorizedException('Invalid or expired session');
   }
   (req as any).user=claims;
  }catch(error){if(error instanceof UnauthorizedException||error instanceof ForbiddenException)throw error;throw new UnauthorizedException('Invalid or expired session');}
  return true;
 }
}
@Injectable()
export class RolesGuard implements CanActivate {
 constructor(private reflector:Reflector){}
 canActivate(ctx:ExecutionContext){const roles=this.reflector.getAllAndOverride<Principal['role'][]>('roles',[ctx.getHandler(),ctx.getClass()]);if(!roles?.length)return true;const req=ctx.switchToHttp().getRequest();if(!req.user)throw new UnauthorizedException();if(!roles.includes(req.user.role))throw new ForbiddenException('Role is not allowed');return true}
}
export function principal(req:any):Principal{return req.user}
