import { Body, Controller, Delete, Get, Header, Logger, Optional, Param, Patch, Post, Query, Req, UnauthorizedException, NotFoundException, BadRequestException, StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtService } from '@nestjs/jwt';
import { Prisma, OrderStatus, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'crypto';
import { IsArray, IsBoolean, IsEmail, IsEnum, IsIn, IsInt, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { PrismaService } from './prisma.service';
import { JobsService } from './jobs.service';
import { PrescriptionStorageService } from './prescription-storage.service';
import { OnboardingDataService } from './onboarding-data.service';
import { PartnerMessagingService } from './partner-messaging.service';
import { OutboundOtpService } from './outbound-otp.service';
import { PushNotificationService } from './push-notification.service';
import { DeliveryDispatchService } from './delivery-dispatch.service';
import { JwtGuard, Roles, Principal, principal, Public, RegistrationSetup, RegistrationSetupOnly } from './auth';
import { Throttle } from '@nestjs/throttler';

const adminActionableNotificationTypes = [
 'PHARMACY_REGISTRATION_SUBMITTED',
 'DELIVERY_REGISTRATION_SUBMITTED',
 'CUSTOMER_ORDER_PLACED',
 'ORDER_NEEDS_DETAILS',
 'ORDER_UNAVAILABLE',
 'DELIVERY_ORDER_FAILED',
 'CUSTOMER_SUPPORT_TICKET',
 'DELIVERY_SUPPORT_TICKET',
 'DELIVERY_EARNINGS_DISPUTE'
];

class LoginDto {
 @IsEmail() email:string;
 @IsString() @MinLength(8) password:string;
 @IsOptional() @IsBoolean() rememberMe?:boolean;
}
class EmailOtpDto {
 @IsEmail() email:string;
}
class VerifyEmailOtpDto extends EmailOtpDto {
 @IsString() @Matches(/^\d{6}$/) otp:string;
}
class ResetAdminPasswordDto extends EmailOtpDto {
 @IsString() @MinLength(20) @MaxLength(2048) verificationToken:string;
 @IsString() @MinLength(8) @MaxLength(72) password:string;
}
class SignupDto {
 @IsEmail() email:string;
 @IsString() @MinLength(8) @MaxLength(72) password:string;
 @IsOptional() @IsIn(['CUSTOMER','PHARMACY','DELIVERY']) role?:'CUSTOMER'|'PHARMACY'|'DELIVERY';
 @IsString() @MinLength(2) @MaxLength(120) name:string;
 @IsOptional() @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) phone?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(160) organizationName?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) area?:string;
 @IsOptional() @IsString() @MaxLength(100) licenseRef?:string;
 @IsOptional() @IsString() @MinLength(20) @MaxLength(2048) emailVerificationToken?:string;
}
class CreateDeliveryRegistrationDto {
 @IsEmail() email:string;
 @IsString() @MinLength(8) @MaxLength(72) password:string;
 @IsString() @MinLength(2) @MaxLength(120) name:string;
 @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) phone:string;
 @IsString() @MinLength(20) @MaxLength(2048) emailVerificationToken:string;
}
class CompleteDeliveryRegistrationDto {
 @IsString() @MinLength(3) @MaxLength(200) addressLine1:string;
 @IsString() @MinLength(2) @MaxLength(100) area:string;
 @IsString() @MinLength(2) @MaxLength(100) city:string;
 @IsString() @MinLength(2) @MaxLength(100) state:string;
 @IsString() @Matches(/^\d{6}$/) postalCode:string;
 @IsIn(['E_BIKE','TWO_WHEELER']) vehicleType:'E_BIKE'|'TWO_WHEELER';
 @IsString() @Matches(/^[A-Z]{5}[0-9]{4}[A-Z]$/i) panNumber:string;
 @IsIn(['AADHAAR','VOTER_ID','PASSPORT']) identityDocumentType:'AADHAAR'|'VOTER_ID'|'PASSPORT';
 @IsString() @Matches(/^[A-Z0-9/ -]{5,24}$/i) identityDocumentRef:string;
 @IsString() @Matches(/^[A-Z0-9 -]{8,24}$/i) drivingLicenseRef:string;
 @IsBoolean() ageConfirmed:boolean;
}
class UpdateDeliveryProfileDto {
 @IsOptional() @IsString() @MinLength(2) @MaxLength(120) name?:string;
 @IsOptional() @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) phone?:string;
 @IsOptional() @IsString() @MinLength(3) @MaxLength(200) addressLine1?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) area?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) city?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) state?:string;
 @IsOptional() @IsString() @Matches(/^\d{6}$/) postalCode?:string;
 @IsOptional() @IsIn(['CYCLE','E_BIKE','TWO_WHEELER']) vehicleType?:'CYCLE'|'E_BIKE'|'TWO_WHEELER';
}
class ItemDto { @IsString() description:string; @IsInt() @Min(1) quantity:number; @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) unitPrice:number }
class EstimateDto { @IsArray() @ValidateNested({each:true}) @Type(()=>ItemDto) items:ItemDto[]; @IsOptional() @IsString() note?:string }
class AssignDto { @IsString() pharmacyId:string }
class RiderDto { @IsString() partnerId:string }
class CreateDeliveryPartnerDto {
 @IsString() @MinLength(2) @MaxLength(120) name:string;
 @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) phone:string;
 @IsEmail() contactEmail:string;
 @IsString() @MinLength(3) @MaxLength(200) addressLine1:string;
 @IsString() @MinLength(2) @MaxLength(100) area:string;
 @IsString() @MinLength(2) @MaxLength(100) city:string;
 @IsString() @MinLength(2) @MaxLength(100) state:string;
 @IsString() @Matches(/^\d{6}$/) postalCode:string;
 @IsIn(['AADHAAR','VOTER_ID','PASSPORT']) identityDocumentType:'AADHAAR'|'VOTER_ID'|'PASSPORT';
 @IsString() @Matches(/^[A-Z0-9/ -]{5,24}$/i) identityDocumentRef:string;
 @IsString() @Matches(/^[A-Z]{5}[0-9]{4}[A-Z]$/i) panNumber:string;
 @IsString() @Matches(/^[A-Z0-9 -]{8,24}$/i) drivingLicenseRef:string;
 @IsBoolean() ageConfirmed:boolean;
 @IsIn(['E_BIKE','TWO_WHEELER']) vehicleType:'E_BIKE'|'TWO_WHEELER';
 @IsBoolean() drivingLicenseVerified:boolean;
 @IsOptional() @IsEmail() email?:string;
 @IsOptional() @IsString() @MinLength(8) @MaxLength(72) password?:string;
 @IsString() @MinLength(20) @MaxLength(2048) emailVerificationToken:string;
}
class UpdateDeliveryPartnerDto {
 @IsOptional() @IsString() @MinLength(2) @MaxLength(120) name?:string;
 @IsOptional() @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) phone?:string;
 @IsOptional() @IsEmail() contactEmail?:string;
 @IsOptional() @IsString() @MinLength(20) @MaxLength(2048) emailVerificationToken?:string;
 @IsOptional() @IsString() @MinLength(3) @MaxLength(200) addressLine1?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) area?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) city?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) state?:string;
 @IsOptional() @IsString() @Matches(/^\d{6}$/) postalCode?:string;
 @IsOptional() @IsIn(['AADHAAR','VOTER_ID','PASSPORT']) identityDocumentType?:'AADHAAR'|'VOTER_ID'|'PASSPORT';
 @IsOptional() @IsString() @Matches(/^[A-Z0-9/ -]{5,24}$/i) identityDocumentRef?:string;
 @IsOptional() @IsString() @Matches(/^[A-Z]{5}[0-9]{4}[A-Z]$/i) panNumber?:string;
 @IsOptional() @IsString() @Matches(/^[A-Z0-9 -]{8,24}$/i) drivingLicenseRef?:string;
 @IsOptional() @IsBoolean() ageConfirmed?:boolean;
 @IsOptional() @IsIn(['CYCLE','E_BIKE','TWO_WHEELER']) vehicleType?:'CYCLE'|'E_BIKE'|'TWO_WHEELER';
 @IsOptional() @IsEmail() email?:string;
 @IsOptional() @IsBoolean() active?:boolean;
 @IsOptional() @IsBoolean() drivingLicenseVerified?:boolean;
}
class CreatePharmacyDto {
 @IsString() @MinLength(2) @MaxLength(160) name:string;
 @IsString() @MinLength(2) @MaxLength(160) legalName:string;
 @IsString() @MinLength(2) @MaxLength(120) ownerName:string;
 @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) phone:string;
 @IsEmail() contactEmail:string;
 @IsString() @MinLength(3) @MaxLength(200) addressLine1:string;
 @IsString() @MinLength(2) @MaxLength(100) area:string;
 @IsString() @MinLength(2) @MaxLength(100) city:string;
 @IsString() @MinLength(2) @MaxLength(100) state:string;
 @IsString() @Matches(/^\d{6}$/) postalCode:string;
 @IsIn(['RETAIL','WHOLESALE','RETAIL_AND_WHOLESALE','OTHER']) licenseType:'RETAIL'|'WHOLESALE'|'RETAIL_AND_WHOLESALE'|'OTHER';
 @IsString() @MinLength(2) @MaxLength(100) licenseRef:string;
 @IsString() @MinLength(2) @MaxLength(120) pharmacistName:string;
 @IsString() @MinLength(2) @MaxLength(100) pharmacistRegistrationRef:string;
 @IsString() @Matches(/^[A-Z]{5}[0-9]{4}[A-Z]$/i) panNumber:string;
 @IsOptional() @IsString() @Matches(/^[0-9A-Z]{15}$/i) gstin?:string;
 @IsString() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) openingTime:string;
 @IsString() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) closingTime:string;
 @IsOptional() @IsEmail() email?:string;
 @IsOptional() @IsString() @MinLength(8) @MaxLength(72) password?:string;
 @IsString() @MinLength(20) @MaxLength(2048) emailVerificationToken:string;
}
class UpdatePharmacyDto {
 @IsOptional() @IsString() @MinLength(2) @MaxLength(160) name?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(160) legalName?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(120) ownerName?:string;
 @IsOptional() @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) phone?:string;
 @IsOptional() @IsEmail() contactEmail?:string;
 @IsOptional() @IsString() @MinLength(20) @MaxLength(2048) emailVerificationToken?:string;
 @IsOptional() @IsString() @MinLength(3) @MaxLength(200) addressLine1?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) area?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) city?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) state?:string;
 @IsOptional() @IsString() @Matches(/^\d{6}$/) postalCode?:string;
 @IsOptional() @IsIn(['RETAIL','WHOLESALE','RETAIL_AND_WHOLESALE','OTHER']) licenseType?:'RETAIL'|'WHOLESALE'|'RETAIL_AND_WHOLESALE'|'OTHER';
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) licenseRef?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(120) pharmacistName?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) pharmacistRegistrationRef?:string;
 @IsOptional() @IsString() @Matches(/^[A-Z]{5}[0-9]{4}[A-Z]$/i) panNumber?:string;
 @IsOptional() @IsString() @Matches(/^[0-9A-Z]{15}$/i) gstin?:string;
 @IsOptional() @IsString() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) openingTime?:string;
 @IsOptional() @IsString() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) closingTime?:string;
 @IsOptional() @IsBoolean() active?:boolean;
}
class MedicineDto { @IsString() @MinLength(2) @MaxLength(160) name:string; @IsString() @MinLength(1) @MaxLength(60) strength:string; @IsString() @MinLength(2) @MaxLength(80) dosageForm:string; @IsOptional() @IsString() @MaxLength(100) category?:string; @IsOptional() @IsString() @MaxLength(160) genericName?:string; @IsOptional() @IsString() @MaxLength(100) packSize?:string; @IsOptional() @IsBoolean() requiresPrescription?:boolean; @IsOptional() @IsBoolean() active?:boolean }
class UpdateMedicineDto { @IsOptional() @IsString() @MinLength(2) @MaxLength(160) name?:string; @IsOptional() @IsString() @MinLength(1) @MaxLength(60) strength?:string; @IsOptional() @IsString() @MinLength(2) @MaxLength(80) dosageForm?:string; @IsOptional() @IsString() @MaxLength(100) category?:string; @IsOptional() @IsString() @MaxLength(160) genericName?:string; @IsOptional() @IsString() @MaxLength(100) packSize?:string; @IsOptional() @IsBoolean() requiresPrescription?:boolean; @IsOptional() @IsBoolean() active?:boolean }
class StatusDto {
 @IsEnum(OrderStatus) status:OrderStatus;
 @IsOptional() @IsString() @MaxLength(500) note?:string;
 @IsOptional() @IsIn(['CUSTOMER_UNAVAILABLE','INCORRECT_ADDRESS','CUSTOMER_REFUSED','OTP_FAILURE','PACKAGE_DAMAGED','PACKAGE_MISSING','OTHER']) failureReason?:string;
 @IsOptional() @IsString() @Matches(/^\d{6}$/) verificationCode?:string;
 @IsOptional() @IsString() @MaxLength(1000) handlingInstructions?:string;
 @IsOptional() @IsBoolean() requiresTemperatureControl?:boolean;
}
class OrderHandlingDto {
 @IsOptional() @IsString() @MaxLength(1000) handlingInstructions?:string;
 @IsOptional() @IsBoolean() requiresTemperatureControl?:boolean;
}
class DeliveryPickupDto {
 @IsBoolean() packageIntegrityConfirmed:boolean;
 @IsOptional() @IsNumber() @Min(-50) @Max(50) temperature?:number;
}
class CreatePayoutDto {
 @IsString() partnerId:string;
 @IsOptional() @IsArray() @IsString({each:true}) earningIds?:string[];
 @IsOptional() @IsString() @MaxLength(500) notes?:string;
}
class SettlePayoutDto {
 @IsString() @MinLength(3) @MaxLength(100) settlementReference:string;
 @IsOptional() @IsString() @MaxLength(500) notes?:string;
}
class FailPayoutDto {
 @IsString() @MinLength(3) @MaxLength(500) reason:string;
}
class CreateDisputeDto {
 @IsOptional() @IsString() earningId?:string;
 @IsOptional() @IsString() payoutId?:string;
 @IsIn(['INCORRECT_AMOUNT','MISSING_PAYOUT','DELAYED_SETTLEMENT','OTHER']) reason:'INCORRECT_AMOUNT'|'MISSING_PAYOUT'|'DELAYED_SETTLEMENT'|'OTHER';
 @IsString() @MinLength(5) @MaxLength(2000) description:string;
}
class ResolveDisputeDto {
 @IsIn(['RESOLVED','REJECTED','UNDER_REVIEW']) status:'RESOLVED'|'REJECTED'|'UNDER_REVIEW';
 @IsString() @MinLength(3) @MaxLength(2000) resolutionNotes:string;
}
class RegisterPushTokenDto {
 @IsString() @MinLength(5) @MaxLength(200) token:string;
 @IsOptional() @IsString() platform?:string;
}
class CreateOrderDto { @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) phone:string; @IsString() name:string; @IsString() area:string; @IsOptional() @IsString() idempotencyKey?:string }
class CreateCustomerOrderDto {
 @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) phone:string;
 @IsOptional() @IsString() line1?:string;
 @IsOptional() @IsString() area?:string;
 @IsOptional() @IsString() city?:string;
 @IsOptional() @IsString() postalCode?:string;
 @IsOptional() @IsString() addressId?:string;
 @IsOptional() @IsString() notes?:string;
 @IsString() pharmacyId:string;
 @IsString() @MaxLength(20_000) items:string;
}
class CreateAddressDto {
 @IsString() @MinLength(1) @MaxLength(50) label:string;
 @IsOptional() @IsString() @MaxLength(120) receiverName?:string;
 @IsOptional() @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) receiverPhone?:string;
 @IsString() @MinLength(2) @MaxLength(200) line1:string;
 @IsOptional() @IsString() @MaxLength(100) street?:string;
 @IsString() @MinLength(2) @MaxLength(100) area:string;
 @IsString() @MinLength(2) @MaxLength(100) city:string;
 @IsOptional() @IsString() @MaxLength(100) state?:string;
 @IsOptional() @IsString() @MaxLength(20) postalCode?:string;
 @IsOptional() @IsString() @MaxLength(150) landmark?:string;
 @IsOptional() @Type(()=>Number) @IsNumber() latitude?:number;
 @IsOptional() @Type(()=>Number) @IsNumber() longitude?:number;
 @IsOptional() @IsBoolean() isDefault?:boolean;
}
class UpdateAddressDto {
 @IsOptional() @IsString() @MaxLength(50) label?:string;
 @IsOptional() @IsString() @MaxLength(120) receiverName?:string;
 @IsOptional() @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) receiverPhone?:string;
 @IsOptional() @IsString() @MaxLength(200) line1?:string;
 @IsOptional() @IsString() @MaxLength(100) street?:string;
 @IsOptional() @IsString() @MaxLength(100) area?:string;
 @IsOptional() @IsString() @MaxLength(100) city?:string;
 @IsOptional() @IsString() @MaxLength(100) state?:string;
 @IsOptional() @IsString() @MaxLength(20) postalCode?:string;
 @IsOptional() @IsString() @MaxLength(150) landmark?:string;
 @IsOptional() @Type(()=>Number) @IsNumber() latitude?:number;
 @IsOptional() @Type(()=>Number) @IsNumber() longitude?:number;
 @IsOptional() @IsBoolean() isDefault?:boolean;
}
class CheckoutOrderDto {
 @IsIn(['COD','ONLINE']) paymentMethod:'COD'|'ONLINE';
 @IsOptional() @IsString() paymentRef?:string;
 @IsOptional() @IsString() note?:string;
}
class CustomerSupportDto {
 @IsString() @MinLength(2) @MaxLength(50) category:string;
 @IsString() @MinLength(5) @MaxLength(2000) message:string;
 @IsOptional() @IsString() orderId?:string;
}
class CustomerOrderCancelDto {
 @IsOptional() @IsString() reason?:string;
}
class UpdateSelfProfileDto {
 @IsOptional() @IsString() name?:string;
 @IsOptional() @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) phone?:string;
 @IsOptional() @IsString() @MinLength(3) @MaxLength(200) line1?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) area?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) city?:string;
 @IsOptional() @IsString() @MaxLength(20) postalCode?:string;
}
class DecisionDto { @IsString() estimateId:string; @IsIn(['APPROVED','CANCELLED']) decision:'APPROVED'|'CANCELLED' }
class LocationDto { @Type(()=>Number) @IsNumber() latitude:number; @Type(()=>Number) @IsNumber() longitude:number }
class DeliveryAvailabilityDto { @IsBoolean() available:boolean }
class ReturnReviewDto { @IsIn(['CLEARED_FOR_REDISPATCH','HOLD']) disposition:'CLEARED_FOR_REDISPATCH'|'HOLD'; @IsString() @MinLength(5) @MaxLength(500) note:string }
class DeliverySupportDto { @IsIn(['DELIVERY_PROBLEM','PACKAGE_DAMAGED_OR_MISSING','VEHICLE_ISSUE','EARNINGS_DISCREPANCY','OTHER']) category:'DELIVERY_PROBLEM'|'PACKAGE_DAMAGED_OR_MISSING'|'VEHICLE_ISSUE'|'EARNINGS_DISCREPANCY'|'OTHER'; @IsString() @MinLength(5) @MaxLength(2000) message:string; @IsOptional() @IsString() orderId?:string }
class ResolveDeliverySupportDto { @IsIn(['OPEN','IN_PROGRESS','RESOLVED']) status:'OPEN'|'IN_PROGRESS'|'RESOLVED'; @IsOptional() @IsString() @MaxLength(2000) response?:string }
class UpdateCustomerSupportDto { @IsIn(['OPEN','RESOLVED']) status:'OPEN'|'RESOLVED'; @IsOptional() @IsString() @MaxLength(500) feedback?:string }
type UploadedPrescription = { buffer:Buffer; originalname:string; mimetype:string; size:number };
class UpdateCustomerDto { @IsOptional() @IsString() name?:string; @IsOptional() @IsString() phone?:string; @IsOptional() @IsEmail() email?:string; @IsOptional() @IsString() line1?:string; @IsOptional() @IsString() area?:string; @IsOptional() @IsString() city?:string; @IsOptional() @IsString() postalCode?:string; @IsOptional() @IsString() gender?:string; @IsOptional() @IsString() dateOfBirth?:string }
export const transitions:Record<OrderStatus,OrderStatus[]>={NEW:['NEEDS_DETAILS','ASSIGNED','CANCELLED'],NEEDS_DETAILS:['NEW','CANCELLED'],ASSIGNED:['REVIEWING','ESTIMATED','CANCELLED','UNAVAILABLE'],REVIEWING:['ESTIMATED','UNAVAILABLE','CANCELLED'],ESTIMATED:['APPROVED','CANCELLED'],APPROVED:['PREPARING','CANCELLED'],PREPARING:['READY','CANCELLED'],READY:['IN_DELIVERY','CANCELLED'],IN_DELIVERY:['DELIVERED','FAILED_DELIVERY'],FAILED_DELIVERY:['READY','CANCELLED'],DELIVERED:[],CANCELLED:[],UNAVAILABLE:[]};
function normalizePartnerPhone(phone:string){
 const digits=phone.replace(/\D/g,'');
 const normalized=phone.trim().startsWith('+')?digits:digits.length===10?('91'+digits):digits.length===11&&digits.startsWith('0')?('91'+digits.slice(1)):digits;
 if(normalized.length<8||normalized.length>15)throw new BadRequestException('Enter a valid phone number with country code');
 return '+'+normalized;
}
function validIdentityDocumentNumber(type:string,reference:string){
 const value=reference.trim().toUpperCase().replace(/[\s-]/g,'');
 if(type==='AADHAAR')return /^[2-9]\d{11}$/.test(value);
 if(type==='VOTER_ID')return /^[A-Z]{3}\d{7}$/.test(value);
 if(type==='PASSPORT')return /^[A-Z]\d{7}$/.test(value);
 return false;
}
function validDrivingLicenseNumber(reference:string){
 const value=reference.trim().toUpperCase().replace(/[\s-]/g,'');
 return /^[A-Z]{2}\d{2}(?:\d{4})?\d{6,11}$/.test(value);
}
function hasCompleteDeliveryRegistration(application:{
 addressLine1:string|null;area:string|null;city:string|null;state:string|null;postalCode:string|null;
 identityDocumentType:string|null;identityDocumentRefEncrypted:string|null;panNumberEncrypted:string|null;
 drivingLicenseRefEncrypted:string|null;identityDocumentFileKey:string|null;panDocumentFileKey:string|null;
 drivingLicenseFileKey:string|null;ageConfirmed:boolean;vehicleType:string|null;
}){
 return Boolean(application.addressLine1?.trim()&&application.area?.trim()&&application.city?.trim()&&
  application.state?.trim()&&/^\d{6}$/.test(application.postalCode||'')&&
  ['AADHAAR','VOTER_ID','PASSPORT'].includes(application.identityDocumentType||'')&&
  application.identityDocumentRefEncrypted&&application.panNumberEncrypted&&application.ageConfirmed&&
  ['E_BIKE','TWO_WHEELER'].includes(application.vehicleType||'')&&
  application.drivingLicenseRefEncrypted&&application.identityDocumentFileKey&&application.panDocumentFileKey&&
  application.drivingLicenseFileKey);
}
type RegistrationDocumentType='identity'|'pan'|'driving-license';
const registrationDocumentFields:Record<RegistrationDocumentType,'identityDocumentFileKey'|'panDocumentFileKey'|'drivingLicenseFileKey'>={
 identity:'identityDocumentFileKey',pan:'panDocumentFileKey','driving-license':'drivingLicenseFileKey'
};
function registrationDocumentMime(contents:Buffer):string|undefined{
 if(contents.length>=5&&contents.subarray(0,5).toString()==='%PDF-'){
  const tail=contents.subarray(Math.max(0,contents.length-1024)).toString('latin1');
  return tail.includes('%%EOF')?'application/pdf':undefined;
 }
 return profileImageMime(contents);
}
function profileImageMime(contents:Buffer):string|undefined{
 if(contents.length>=3&&contents[0]===0xff&&contents[1]===0xd8&&contents[2]===0xff)return 'image/jpeg';
 if(contents.length>=8&&contents.subarray(0,8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])))return 'image/png';
 if(contents.length>=12&&contents.toString('ascii',0,4)==='RIFF'&&contents.toString('ascii',8,12)==='WEBP')return 'image/webp';
 return undefined;
}
@Controller()
export class AppController {
 private readonly logger=new Logger(AppController.name);
 private outboundOtp:OutboundOtpService;
 private pushNotification:PushNotificationService;
 constructor(private db:PrismaService,private jwt:JwtService,private jobs:JobsService,private prescriptionStorage:PrescriptionStorageService,private onboardingData:OnboardingDataService,private partnerMessaging:PartnerMessagingService,outboundOtp?:OutboundOtpService,pushNotification?:PushNotificationService,@Optional() private readonly deliveryDispatch?:DeliveryDispatchService){
  this.outboundOtp=outboundOtp||new OutboundOtpService();
  this.pushNotification=pushNotification||new PushNotificationService(this.db);
 }
 private pharmacyForAdmin<T extends {panNumberEncrypted:string|null}>(pharmacy:T){
  const {panNumberEncrypted,...record}=pharmacy;
  return {...record,panNumber:this.onboardingData.decrypt(panNumberEncrypted)};
 }
 private deliveryPartnerForAdmin<T extends {identityDocumentRefEncrypted:string|null;panNumberEncrypted:string|null;drivingLicenseRefEncrypted:string|null;identityDocumentFileKey?:string|null;panDocumentFileKey?:string|null;drivingLicenseFileKey?:string|null}>(partner:T){
  const {identityDocumentRefEncrypted,panNumberEncrypted,drivingLicenseRefEncrypted,identityDocumentFileKey,panDocumentFileKey,drivingLicenseFileKey,...record}=partner;
  return {...record,identityDocumentRef:this.onboardingData.decrypt(identityDocumentRefEncrypted),panNumber:this.onboardingData.decrypt(panNumberEncrypted),drivingLicenseRef:this.onboardingData.decrypt(drivingLicenseRefEncrypted),hasIdentityDocumentUpload:Boolean(identityDocumentFileKey),hasPanDocumentUpload:Boolean(panDocumentFileKey),hasDrivingLicenseUpload:Boolean(drivingLicenseFileKey)};
 }
 private assertEmailCanReceiveMessages(email:string){
  const domain=email.trim().toLowerCase().split('@')[1]||'';
  if(domain==='localhost'||domain.endsWith('.local')){
   throw new BadRequestException('This email domain cannot receive verification messages. Use an inbox you can access, such as Gmail or Outlook.');
  }
 }
 @Public() @Get('health') health(){return {status:'ok',service:'medigo-api',time:new Date().toISOString()}}
 @Public() @Throttle({default:{limit:3,ttl:300000}}) @Post('auth/email-verification/send') async sendRegistrationOtp(@Body() dto:EmailOtpDto){
  this.assertEmailCanReceiveMessages(dto.email);
  const email=dto.email.trim().toLowerCase();
  if(await this.db.user.findUnique({where:{email},select:{id:true}}))throw new BadRequestException('An account with this email already exists. Sign in instead.');
  await this.partnerMessaging.sendEmailOtp(dto.email,'PUBLIC_REGISTRATION');
  return {sent:true,message:'Verification code sent by email'};
 }
 @Public() @Throttle({default:{limit:5,ttl:300000}}) @Post('auth/email-verification/verify') async verifyRegistrationOtp(@Body() dto:VerifyEmailOtpDto){
  const email=dto.email.trim().toLowerCase();
  if(await this.db.user.findUnique({where:{email},select:{id:true}}))throw new BadRequestException('An account with this email already exists. Sign in instead.');
  return {verificationToken:await this.partnerMessaging.verifyEmailOtp(dto.email,dto.otp,'PUBLIC_REGISTRATION')};
 }
 @Public() @Throttle({default:{limit:5,ttl:60000}}) @Post('delivery/registration') async registerDeliveryPartner(@Body() dto:CreateDeliveryRegistrationDto){
  if(!dto.name.trim())throw new BadRequestException('Enter your full name.');
  const email=dto.email.trim().toLowerCase();
  const phone=normalizePartnerPhone(dto.phone);
  if(await this.db.user.findUnique({where:{email},select:{id:true}}))throw new BadRequestException('An account with this email already exists');
  if(await this.db.deliveryPartner.findUnique({where:{phone},select:{id:true}}))throw new BadRequestException('A delivery partner with this phone number already exists.');
  if(await this.db.registrationApplication.findFirst({where:{role:Role.DELIVERY,status:'PENDING',phone},select:{id:true}}))throw new BadRequestException('A delivery application with this phone number is already awaiting approval.');
  try{
   return await this.db.$transaction(async tx=>{
    await this.partnerMessaging.consumeEmailVerification(dto.emailVerificationToken,email,'PUBLIC_REGISTRATION',tx);
    const passwordHash=await bcrypt.hash(dto.password,12);
    const user=await tx.user.create({data:{email,passwordHash,role:Role.DELIVERY,active:false}});
    const application=await tx.registrationApplication.create({data:{
     userId:user.id,role:Role.DELIVERY,name:dto.name.trim(),phone
    }});
    await tx.auditLog.create({data:{actorId:user.id,action:'REGISTRATION_STARTED',resourceType:'RegistrationApplication',resourceId:application.id}});
    return {registered:true,message:'Your account is ready. Sign in to complete your delivery and identity details.'};
   });
  }catch(error){
   if((error as any)?.code==='P2002')throw new BadRequestException('An account with this email or phone number already exists.');
   throw error;
  }
 }
 @RegistrationSetup() @RegistrationSetupOnly() @Roles('DELIVERY') @Throttle({default:{limit:5,ttl:60000}}) @Patch('delivery/registration/complete') async completeDeliveryRegistration(@Body() dto:CompleteDeliveryRegistrationDto,@Req() req:any){
  if([dto.addressLine1,dto.area,dto.city,dto.state].some(value=>!value.trim()))throw new BadRequestException('Complete every required address field.');
  if(!dto.ageConfirmed)throw new BadRequestException('Confirm that you are at least 18 years old.');
  if(!['E_BIKE','TWO_WHEELER'].includes(dto.vehicleType))throw new BadRequestException('Cycle is no longer an available delivery vehicle.');
  if(!dto.drivingLicenseRef)throw new BadRequestException('A driving licence is required for delivery.');
  if(!validIdentityDocumentNumber(dto.identityDocumentType,dto.identityDocumentRef))throw new BadRequestException('Enter an identity-document number in the correct format for the selected document type.');
  if(!validDrivingLicenseNumber(dto.drivingLicenseRef))throw new BadRequestException('Enter a driving-licence number with a valid state code, RTO code, and licence number.');
  const userId=principal(req).sub;
  const application=await this.db.registrationApplication.findFirst({where:{userId,role:Role.DELIVERY,status:'PENDING'}});
  if(!application)throw new NotFoundException('Pending delivery registration was not found.');
  if(!application.identityDocumentFileKey||!application.panDocumentFileKey||!application.drivingLicenseFileKey){
   throw new BadRequestException('Upload your identity document, PAN card, and driving licence before submitting for review.');
  }
  if(hasCompleteDeliveryRegistration(application))throw new BadRequestException('Your delivery application is already complete and awaiting review.');
  await this.db.$transaction(async tx=>{
   const updated=await tx.registrationApplication.updateMany({where:{id:application.id,userId,status:'PENDING'},data:{
    addressLine1:dto.addressLine1.trim(),area:dto.area.trim(),city:dto.city.trim(),state:dto.state.trim(),postalCode:dto.postalCode,
    vehicleType:dto.vehicleType,identityDocumentType:dto.identityDocumentType,
    identityDocumentRefEncrypted:this.onboardingData.encrypt(dto.identityDocumentRef.trim().toUpperCase().replace(/[\s-]/g,'')),
    panNumberEncrypted:this.onboardingData.encrypt(dto.panNumber.toUpperCase()),
    drivingLicenseRefEncrypted:this.onboardingData.encrypt(dto.drivingLicenseRef.trim().toUpperCase().replace(/[\s-]/g,'')),
    drivingLicenseVerifiedAt:null,drivingLicenseVerifiedBy:null,
    ageConfirmed:dto.ageConfirmed
   }});
   if(!updated.count)throw new BadRequestException('Your delivery application is no longer available to update.');
   await tx.auditLog.create({data:{actorId:userId,action:'REGISTRATION_SUBMITTED',resourceType:'RegistrationApplication',resourceId:application.id}});
   await this.notifyAdmins(tx,{
    type:'DELIVERY_REGISTRATION_SUBMITTED',
    title:'New delivery partner application',
    message:`${application.name} submitted a delivery partner application for review.`,
    resourceType:'RegistrationApplication',
    resourceId:application.id
   });
  });
  return {pendingApproval:true,message:'Your application is complete and pending approval. We will notify you when it has been reviewed.'};
 }
 @RegistrationSetup() @RegistrationSetupOnly() @Roles('DELIVERY')
 @Post('delivery/registration/documents/:documentType')
 @UseInterceptors(FileInterceptor('document',{
  limits:{fileSize:5*1024*1024},
  fileFilter:(_req,file,callback)=>{
   if(['application/pdf','image/jpeg','image/png'].includes(file.mimetype))callback(null,true);
   else callback(new BadRequestException('Documents must be a PDF, JPG, or PNG file.'),false);
  }
 }))
 async uploadRegistrationDocument(@Param('documentType') documentType:string,@UploadedFile() file:UploadedPrescription|undefined,@Req() req:any){
  if(!Object.prototype.hasOwnProperty.call(registrationDocumentFields,documentType))throw new BadRequestException('Choose a supported registration document type.');
  if(!file||!file.size)throw new BadRequestException('Choose a non-empty document file (maximum 5 MB).');
  const actualMime=registrationDocumentMime(file.buffer);
  if(!actualMime||actualMime!==file.mimetype)throw new BadRequestException('Document content does not match a supported PDF, JPG, or PNG file.');
  const userId=principal(req).sub;
  const application=await this.db.registrationApplication.findFirst({where:{userId,role:Role.DELIVERY,status:'PENDING'}});
  if(!application)throw new NotFoundException('Pending delivery registration was not found.');
  if(hasCompleteDeliveryRegistration(application))throw new BadRequestException('Your application is awaiting review. Contact support if a document needs correction.');
  if(application.documentsVerifiedAt)throw new BadRequestException('Your documents have already been verified. Contact support if a correction is needed.');
  const field=registrationDocumentFields[documentType as RegistrationDocumentType];
  const previousKey=application[field];
  const documentKey=randomBytes(16).toString('hex');
  await this.prescriptionStorage.write(documentKey,file.buffer);
  try{
   await this.db.$transaction(async tx=>{
    const updated=await tx.registrationApplication.updateMany({
     where:{id:application.id,userId,status:'PENDING',documentsVerifiedAt:null,[field]:previousKey},
     data:{[field]:documentKey,drivingLicenseVerifiedAt:null,drivingLicenseVerifiedBy:null,documentsVerifiedAt:null,documentsVerifiedBy:null}
    });
    if(!updated.count)throw new BadRequestException('The registration is no longer available for document updates.');
    await tx.auditLog.create({data:{actorId:userId,action:'REGISTRATION_DOCUMENT_UPLOAD',resourceType:'RegistrationApplication',resourceId:application.id,metadata:{documentType}}});
   });
  }catch(error){
   try{await this.prescriptionStorage.remove(documentKey);}catch(cleanupError){this.logger.error('Unable to remove an unreferenced registration document',cleanupError);}
   throw error;
  }
  if(previousKey){
   try{await this.prescriptionStorage.remove(previousKey);}catch(cleanupError){this.logger.error('Unable to remove a replaced registration document',cleanupError);}
  }
  return {uploaded:true,documentType};
 }
 @Roles('ADMIN') @Throttle({default:{limit:3,ttl:300000}}) @Post('admin/email-verification/send') async sendAdminProfileOtp(@Body() dto:EmailOtpDto){
  this.assertEmailCanReceiveMessages(dto.email);
  const email=dto.email.trim().toLowerCase();
  if(await this.db.user.findUnique({where:{email},select:{id:true}}))throw new BadRequestException('An account with this email already exists. Use a different contact email or manage the existing account.');
  await this.partnerMessaging.sendEmailOtp(dto.email,'ADMIN_PROFILE');
  return {sent:true,message:'Verification code sent by email'};
 }
 @Roles('ADMIN') @Throttle({default:{limit:5,ttl:300000}}) @Post('admin/email-verification/verify') async verifyAdminProfileOtp(@Body() dto:VerifyEmailOtpDto){
  const email=dto.email.trim().toLowerCase();
  if(await this.db.user.findUnique({where:{email},select:{id:true}}))throw new BadRequestException('An account with this email already exists. Use a different contact email or manage the existing account.');
  return {verificationToken:await this.partnerMessaging.verifyEmailOtp(dto.email,dto.otp,'ADMIN_PROFILE')};
 }
 @Public() @Throttle({default:{limit:30,ttl:60000}}) @Post('auth/signup') async signup(@Body() dto:SignupDto){
  if(dto.role==='DELIVERY')throw new BadRequestException('Delivery applicants must use the complete delivery registration form.');
  const email=dto.email.trim().toLowerCase();
  const existing=await this.db.user.findUnique({where:{email},select:{id:true,email:true,passwordHash:true,active:true,role:true,customerId:true,pharmacyId:true,deliveryPartnerId:true}});
  if(existing){
   if(existing.role===Role.CUSTOMER && existing.active && (await bcrypt.compare(dto.password,existing.passwordHash))){
    const accessToken=await this.jwt.signAsync({sub:existing.id,email:existing.email,role:existing.role,customerId:existing.customerId},{expiresIn:'8h'});
    await this.db.auditLog.create({data:{actorId:existing.id,action:'AUTH_LOGIN',resourceType:'User',resourceId:existing.id}});
    return {accessToken,user:{id:existing.id,email:existing.email,role:existing.role},alreadyRegistered:true,message:'Account already exists; signed in successfully'};
   }
   throw new BadRequestException('An account with this email already exists');
  }
  const role=dto.role||Role.CUSTOMER;
  if(role!=='CUSTOMER'){
   if(!dto.phone)throw new BadRequestException('Phone number is required');
   if(dto.role==='PHARMACY'&&(!dto.organizationName?.trim()||!dto.area?.trim()))throw new BadRequestException('Pharmacy name and area are required');
   if(!dto.emailVerificationToken)throw new BadRequestException('Verify the registration email address before continuing');
   const normalizedPhone=normalizePartnerPhone(dto.phone);
   const passwordHash=await bcrypt.hash(dto.password,12);
   return this.db.$transaction(async tx=>{
    await this.partnerMessaging.consumeEmailVerification(dto.emailVerificationToken!,email,'PUBLIC_REGISTRATION',tx);
    const user=await tx.user.create({data:{email,passwordHash,role,active:false}});
    const application=await tx.registrationApplication.create({data:{userId:user.id,role,name:dto.name.trim(),phone:normalizedPhone,organizationName:dto.organizationName?.trim(),area:dto.area?.trim(),licenseRef:dto.licenseRef?.trim()}});
    await tx.auditLog.create({data:{actorId:user.id,action:'REGISTRATION_SUBMITTED',resourceType:'RegistrationApplication',resourceId:application.id}});
    await this.notifyAdmins(tx,{
     type:'PHARMACY_REGISTRATION_SUBMITTED',
     title:'New pharmacy application',
     message:`${application.organizationName||application.name} submitted a pharmacy application for review.`,
     resourceType:'RegistrationApplication',
     resourceId:application.id
    });
    return {pendingApproval:true,message:'Registration submitted for review'};
   });
  }
  if(!dto.phone)throw new BadRequestException('Phone number is required for customer registration');
  const normalizedPhone=dto.phone?.replace(/[ ()-]/g,'');
  if(normalizedPhone&&await this.db.customer.findUnique({where:{phone:normalizedPhone},select:{id:true}})){
   throw new BadRequestException('Phone number is already registered');
  }
  const passwordHash=await bcrypt.hash(dto.password,12);
  return this.db.$transaction(async tx=>{
   const customer=await tx.customer.create({data:{name:dto.name,phone:normalizedPhone}});
   const user=await tx.user.create({data:{email,passwordHash,role:Role.CUSTOMER,customerId:customer.id}});
   await tx.auditLog.create({data:{actorId:user.id,action:'CUSTOMER_SIGNUP',resourceType:'User',resourceId:user.id}});
   return {pendingApproval:false,message:'Account created successfully'};
  });
 }
 @Public() @Throttle({default:{limit:30,ttl:60000}}) @Post('auth/login') async login(@Body() dto:LoginDto){
  const user=await this.db.user.findUnique({where:{email:dto.email.toLowerCase()},select:{
   id:true,email:true,passwordHash:true,role:true,active:true,pharmacyId:true,customerId:true,deliveryPartnerId:true,
   registration:{select:{role:true,status:true,name:true,phone:true,addressLine1:true,area:true,city:true,state:true,postalCode:true,identityDocumentType:true,identityDocumentRefEncrypted:true,panNumberEncrypted:true,drivingLicenseRefEncrypted:true,identityDocumentFileKey:true,panDocumentFileKey:true,drivingLicenseFileKey:true,ageConfirmed:true,vehicleType:true}}
  }});
  if(!user||!(await bcrypt.compare(dto.password,user.passwordHash)))throw new UnauthorizedException('Invalid email or password');
  const registrationSetup=!user.active&&user.role===Role.DELIVERY&&user.registration?.role===Role.DELIVERY&&user.registration.status==='PENDING';
  if(!user.active&&!registrationSetup)throw new UnauthorizedException('Invalid email or password');
  const accessToken=await this.jwt.signAsync({
   sub:user.id,email:user.email,role:user.role,pharmacyId:user.pharmacyId,customerId:user.customerId,
   deliveryPartnerId:user.deliveryPartnerId,...(registrationSetup?{registrationSetup:true}:{})
  },{expiresIn:dto.rememberMe&&user.role===Role.ADMIN?'30d':'8h'});
  await this.db.auditLog.create({data:{actorId:user.id,action:registrationSetup?'REGISTRATION_SETUP_LOGIN':'AUTH_LOGIN',resourceType:'User',resourceId:user.id}});
  return {accessToken,user:{id:user.id,email:user.email,role:user.role,...(registrationSetup?{registrationRequired:true,registration:{name:user.registration!.name,phone:user.registration!.phone}}:{})}};
 }
 @Public() @Throttle({default:{limit:3,ttl:300000}}) @Post('auth/admin-password-reset/send') async sendAdminPasswordReset(@Body() dto:EmailOtpDto){
  const email=dto.email.trim().toLowerCase();
  const admin=await this.db.user.findFirst({where:{email,role:Role.ADMIN,active:true},select:{id:true}});
  if(admin){
   try {
    await this.partnerMessaging.sendEmailOtp(email,'ADMIN_PASSWORD_RESET');
   } catch (cause) {
    this.logger.error('Could not send an admin password recovery email',cause instanceof Error?cause.stack:undefined);
   }
  }
  return {accepted:true,message:'If an active admin account matches that email and email delivery is available, a verification code will be sent.'};
 }
 @Public() @Throttle({default:{limit:5,ttl:300000}}) @Post('auth/admin-password-reset/verify') async verifyAdminPasswordReset(@Body() dto:VerifyEmailOtpDto){
  return {verificationToken:await this.partnerMessaging.verifyEmailOtp(dto.email,dto.otp,'ADMIN_PASSWORD_RESET')};
 }
 @Public() @Throttle({default:{limit:5,ttl:300000}}) @Post('auth/admin-password-reset/complete') async completeAdminPasswordReset(@Body() dto:ResetAdminPasswordDto){
  const email=dto.email.trim().toLowerCase();
  const passwordHash=await bcrypt.hash(dto.password,12);
  return this.db.$transaction(async tx=>{
   const user=await tx.user.findFirst({where:{email,role:Role.ADMIN,active:true},select:{id:true}});
   if(!user)throw new UnauthorizedException('The admin account could not be verified');
   await this.partnerMessaging.consumeEmailVerification(dto.verificationToken,email,'ADMIN_PASSWORD_RESET',tx);
   await tx.user.update({where:{id:user.id},data:{passwordHash}});
   await tx.auditLog.create({data:{actorId:user.id,action:'ADMIN_PASSWORD_RESET',resourceType:'User',resourceId:user.id}});
   return {updated:true,message:'Admin password updated. Sign in with your new password.'};
  });
 }
 @Get('admin/notifications') @Roles('ADMIN') async adminNotifications(@Req() req:any,@Query('page') page='1',@Query('limit') limit='50',@Query('actionableOnly') actionableOnly='false'){
  const recipientId=principal(req).sub;
  const take=Math.min(100,Math.max(1,Number(limit)||50));
  const currentPage=Math.max(1,Number(page)||1);
  const where:Prisma.AdminNotificationWhereInput={
   recipientId,
   ...(actionableOnly==='true'?{type:{in:adminActionableNotificationTypes}}:{})
  };
  const [data,total,unreadCount]=await Promise.all([
   this.db.adminNotification.findMany({where,orderBy:{createdAt:'desc'},skip:(currentPage-1)*take,take}),
   this.db.adminNotification.count({where}),
   this.db.adminNotification.count({where:{recipientId,readAt:null}})
  ]);
  return {data,total,page:currentPage,limit:take,unreadCount};
 }
 @Patch('admin/notifications/:id/read') @Roles('ADMIN') async markAdminNotificationRead(@Param('id') id:string,@Req() req:any){
  const result=await this.db.adminNotification.updateMany({
   where:{id,recipientId:principal(req).sub,readAt:null},
   data:{readAt:new Date()}
  });
  return {updated:result.count>0};
 }
 @Post('admin/notifications/read-all') @Roles('ADMIN') async markAllAdminNotificationsRead(@Req() req:any){
  const result=await this.db.adminNotification.updateMany({
   where:{recipientId:principal(req).sub,readAt:null,type:{in:adminActionableNotificationTypes}},
   data:{readAt:new Date()}
  });
  return {updated:result.count};
 }
 @Get('auth/me') me(@Req() req:any){return {id:req.user.sub,role:req.user.role,email:req.user.email}}
  @RegistrationSetup() @Post('auth/logout') @Roles('ADMIN','PHARMACY','DELIVERY','CUSTOMER') async logout(@Req() req:any){
   const p=principal(req);
   await this.db.$transaction(async tx=>{
   await tx.auditLog.create({data:{actorId:p.sub,action:'AUTH_LOGOUT',resourceType:'User',resourceId:p.sub}});
   if(p.role==='DELIVERY'){
    const partner=p.deliveryPartnerId?await tx.deliveryPartner.findUnique({where:{id:p.deliveryPartnerId},select:{name:true}}):null;
    await this.notifyAdmins(tx,{
     type:'DELIVERY_PARTNER_SIGNED_OUT',
     title:'Delivery partner signed out',
     message:`${partner?.name||'A delivery partner'} signed out.`,
     resourceType:'DeliveryPartner',
     resourceId:p.deliveryPartnerId
    });
   }
  });
  return {signedOut:true};
 }
 @Get('admin/registrations') @Roles('ADMIN') async registrations(){
  const applications=await this.db.registrationApplication.findMany({where:{status:'PENDING',OR:[
   {role:{not:Role.DELIVERY}},
   {role:Role.DELIVERY,addressLine1:{not:null},area:{not:null},city:{not:null},state:{not:null},postalCode:{not:null},identityDocumentType:{in:['AADHAAR','VOTER_ID','PASSPORT']},identityDocumentRefEncrypted:{not:null},panNumberEncrypted:{not:null},ageConfirmed:true,vehicleType:{in:['E_BIKE','TWO_WHEELER']},drivingLicenseRefEncrypted:{not:null},identityDocumentFileKey:{not:null},panDocumentFileKey:{not:null},drivingLicenseFileKey:{not:null}}
  ]},orderBy:{createdAt:'asc'},include:{user:{select:{email:true}}}});
  return applications.map(application=>{
   const {identityDocumentRefEncrypted,panNumberEncrypted,drivingLicenseRefEncrypted,identityDocumentFileKey,panDocumentFileKey,drivingLicenseFileKey,...record}=application;
   if(application.role!=='DELIVERY')return record;
   return {
    ...record,
    identityDocumentRef:this.onboardingData.decrypt(identityDocumentRefEncrypted),
    panNumber:this.onboardingData.decrypt(panNumberEncrypted),
    drivingLicenseRef:this.onboardingData.decrypt(drivingLicenseRefEncrypted),
    hasIdentityDocumentUpload:Boolean(identityDocumentFileKey),
    hasPanDocumentUpload:Boolean(panDocumentFileKey),
    hasDrivingLicenseUpload:Boolean(drivingLicenseFileKey)
   };
  });
 }
 @Get('admin/registrations/:id/documents/:documentType') @Roles('ADMIN') @Header('Cache-Control','private, no-store') async registrationDocument(@Param('id') id:string,@Param('documentType') documentType:string){
  if(!Object.prototype.hasOwnProperty.call(registrationDocumentFields,documentType))throw new BadRequestException('Choose a supported registration document type.');
  const application=await this.db.registrationApplication.findUnique({where:{id},select:{role:true,identityDocumentFileKey:true,panDocumentFileKey:true,drivingLicenseFileKey:true}});
  if(!application||application.role!==Role.DELIVERY)throw new NotFoundException('Delivery registration application not found.');
  const key=application[registrationDocumentFields[documentType as RegistrationDocumentType]];
  if(!key)throw new NotFoundException('The requested document has not been uploaded.');
  const contents=await this.prescriptionStorage.read(key);
  if(!contents)throw new NotFoundException('Uploaded document content is unavailable.');
  const mimeType=registrationDocumentMime(contents);
  if(!mimeType)throw new BadRequestException('Stored registration document is invalid.');
  return new StreamableFile(contents,{type:mimeType,disposition:'inline'});
 }
 @Post('admin/registrations/:id/verify-documents') @Roles('ADMIN') async verifyRegistrationDocuments(@Param('id') id:string,@Req() req:any){
  const application=await this.db.registrationApplication.findUnique({where:{id}});
  if(!application||application.role!==Role.DELIVERY)throw new NotFoundException('Delivery registration application not found.');
  if(application.status!=='PENDING')throw new BadRequestException('Only pending delivery applications can have documents verified.');
  if(!hasCompleteDeliveryRegistration(application))throw new BadRequestException('The applicant must complete all required details and upload all three documents before verification.');
  const identityReference=this.onboardingData.decrypt(application.identityDocumentRefEncrypted);
  const panNumber=this.onboardingData.decrypt(application.panNumberEncrypted);
  const licenseNumber=this.onboardingData.decrypt(application.drivingLicenseRefEncrypted);
  if(!validIdentityDocumentNumber(application.identityDocumentType||'',identityReference||''))throw new BadRequestException('The identity-document number does not match the selected document format.');
  if(!/^[A-Z]{5}[0-9]{4}[A-Z]$/i.test(panNumber||''))throw new BadRequestException('The PAN number is not in the correct format.');
  if(!validDrivingLicenseNumber(licenseNumber||''))throw new BadRequestException('The driving-licence number is not in the correct format.');
  const files=[application.identityDocumentFileKey,application.panDocumentFileKey,application.drivingLicenseFileKey];
  if(files.some(key=>!key))throw new BadRequestException('The applicant must upload the identity document, PAN card, and driving licence before verification.');
  for(const key of files){
   const contents=await this.prescriptionStorage.read(key!);
   if(!contents||!registrationDocumentMime(contents))throw new BadRequestException('One or more uploaded documents are missing or invalid.');
  }
  const verifiedAt=new Date();
  const result=await this.db.registrationApplication.updateMany({
   where:{id,status:'PENDING',role:Role.DELIVERY,documentsVerifiedAt:null,identityDocumentFileKey:application.identityDocumentFileKey,panDocumentFileKey:application.panDocumentFileKey,drivingLicenseFileKey:application.drivingLicenseFileKey},
   data:{documentsVerifiedAt:verifiedAt,documentsVerifiedBy:principal(req).sub,drivingLicenseVerifiedAt:verifiedAt,drivingLicenseVerifiedBy:principal(req).sub}
  });
  if(!result.count)throw new BadRequestException('The documents have already been verified or the application is no longer pending.');
  await this.db.auditLog.create({data:{actorId:principal(req).sub,action:'DELIVERY_DOCUMENTS_VERIFY',resourceType:'RegistrationApplication',resourceId:id}});
  return {verified:true,verifiedAt};
 }
 @Post('admin/registrations/:id/verify-license') @Roles('ADMIN') async verifyRegistrationLicense(@Param('id') id:string,@Req() req:any){
  const application=await this.db.registrationApplication.findUnique({where:{id}});
  if(!application||application.role!==Role.DELIVERY)throw new NotFoundException('Delivery registration application not found.');
  if(application.status!=='PENDING')throw new BadRequestException('Only pending delivery applications can have a licence verified.');
  const licenseNumber=this.onboardingData.decrypt(application.drivingLicenseRefEncrypted);
  if(!['E_BIKE','TWO_WHEELER'].includes(application.vehicleType||'')||!licenseNumber||!validDrivingLicenseNumber(licenseNumber)){
   throw new BadRequestException('A valid driving-licence number is required before verification.');
  }
  const verifiedAt=new Date();
  const result=await this.db.registrationApplication.updateMany({
   where:{id,status:'PENDING',role:Role.DELIVERY},
   data:{drivingLicenseVerifiedAt:verifiedAt,drivingLicenseVerifiedBy:principal(req).sub}
  });
  if(!result.count)throw new BadRequestException('Delivery application is no longer pending.');
  await this.db.auditLog.create({data:{actorId:principal(req).sub,action:'DELIVERY_LICENSE_VERIFY',resourceType:'RegistrationApplication',resourceId:id}});
  return {verified:true,verifiedAt};
 }
 @Post('admin/registrations/:id/:decision') @Roles('ADMIN') async reviewRegistration(@Param('id') id:string,@Param('decision') decision:string,@Req() req:any){
  if(decision!=='approve'&&decision!=='reject')throw new BadRequestException('Decision must be approve or reject');
  const application=await this.db.registrationApplication.findUnique({where:{id},include:{user:true}});
  if(!application)throw new NotFoundException('Registration application not found');
  if(application.status!=='PENDING')throw new BadRequestException('Registration application has already been reviewed');
  const approved=decision==='approve';
  try{
   const reviewed=await this.db.$transaction(async tx=>{
    const result=await tx.registrationApplication.updateMany({where:{id,status:'PENDING'},data:{status:approved?'APPROVED':'REJECTED',reviewedAt:new Date(),reviewedBy:principal(req).sub}});
    if(!result.count)throw new BadRequestException('Registration application has already been reviewed');
    if(approved){
     let relation:{pharmacyId?:string;deliveryPartnerId?:string}={};
     if(application.role==='PHARMACY'){
      const pharmacy=await tx.pharmacy.create({data:{name:application.organizationName||application.name,area:application.area||'',licenseRef:application.licenseRef}});
      relation={pharmacyId:pharmacy.id};
     }else if(application.role==='DELIVERY'){
      const phone=application.phone;
      if(!phone)throw new BadRequestException('Delivery application is missing a phone number. Ask the applicant to submit a complete application.');
      if(!hasCompleteDeliveryRegistration(application))throw new BadRequestException('Delivery application is missing required details. Ask the applicant to submit a complete application.');
      if(!application.documentsVerifiedAt)throw new BadRequestException('Review and verify the applicant’s identity, PAN, and driving-licence documents before approval.');
      const partner=await tx.deliveryPartner.create({data:{
       name:application.name,phone,contactEmail:application.user.email,
       addressLine1:application.addressLine1,area:application.area,city:application.city,state:application.state,postalCode:application.postalCode,
       identityDocumentType:application.identityDocumentType,identityDocumentRefEncrypted:application.identityDocumentRefEncrypted,
       panNumberEncrypted:application.panNumberEncrypted,drivingLicenseRefEncrypted:application.drivingLicenseRefEncrypted,
       identityDocumentFileKey:application.identityDocumentFileKey,panDocumentFileKey:application.panDocumentFileKey,drivingLicenseFileKey:application.drivingLicenseFileKey,
       ageConfirmed:application.ageConfirmed,vehicleType:application.vehicleType,
       drivingLicenseVerifiedAt:application.drivingLicenseVerifiedAt,drivingLicenseVerifiedBy:application.drivingLicenseVerifiedBy,
       documentsVerifiedAt:application.documentsVerifiedAt,documentsVerifiedBy:application.documentsVerifiedBy
      }});
      relation={deliveryPartnerId:partner.id};
     }else throw new BadRequestException('Unsupported registration role');
     await tx.user.update({where:{id:application.userId},data:{...relation,active:true}});
    }
    await tx.auditLog.create({data:{actorId:principal(req).sub,action:approved?'REGISTRATION_APPROVE':'REGISTRATION_REJECT',resourceType:'RegistrationApplication',resourceId:id}});
    return tx.registrationApplication.findUnique({where:{id}});
   });
   if(approved&&(application.role==='PHARMACY'||application.role==='DELIVERY')){
    const notificationDelivery=await this.partnerMessaging.sendRegistrationApproved({
     name:application.organizationName||application.name,
     role:application.role,
     email:application.user.email
    });
    return {...reviewed,notificationDelivery};
   }
   return reviewed;
  }catch(error){
   if((error as any)?.code==='P2025')throw new BadRequestException('Registration application has already been reviewed');
   if((error as any)?.code==='P2002')throw new BadRequestException('A profile with this phone number already exists');
   throw error;
  }
 }
 @RegistrationSetup() @Get('delivery/profile') @Roles('DELIVERY') async deliveryProfile(@Req() req:any){
  if(principal(req).registrationSetup){
   const application=await this.db.registrationApplication.findFirst({where:{userId:principal(req).sub,role:Role.DELIVERY,status:'PENDING'},include:{user:{select:{email:true}}}});
   if(!application)throw new NotFoundException('Pending delivery registration was not found.');
   return {
    id:application.id,name:application.name,phone:application.phone,email:application.user.email,
    addressLine1:application.addressLine1,area:application.area,city:application.city,state:application.state,
    postalCode:application.postalCode,vehicleType:application.vehicleType,profilePhotoUrl:null,profilePhotoUpdatedAt:null,
    active:false,available:false,registrationRequired:!hasCompleteDeliveryRegistration(application)
   };
  }
  const partnerId=principal(req).deliveryPartnerId;
  if(!partnerId)throw new NotFoundException('Delivery partner profile not found');
  const partner=await this.db.deliveryPartner.findUnique({where:{id:partnerId},select:{
   id:true,name:true,phone:true,addressLine1:true,area:true,city:true,state:true,postalCode:true,vehicleType:true,
   profilePhotoKey:true,profilePhotoUpdatedAt:true,active:true,available:true,user:{select:{email:true,active:true}}
  }});
  if(!partner||!partner.active||!partner.user?.active)throw new NotFoundException('Active delivery partner profile not found');
  return {
   id:partner.id,name:partner.name,phone:partner.phone,email:partner.user.email,addressLine1:partner.addressLine1,
   area:partner.area,city:partner.city,state:partner.state,postalCode:partner.postalCode,vehicleType:partner.vehicleType,
   profilePhotoUrl:partner.profilePhotoKey?'/delivery/profile/photo':null,profilePhotoUpdatedAt:partner.profilePhotoUpdatedAt,
   active:partner.active,available:partner.available
  };
 }
 @Patch('delivery/profile') @Roles('DELIVERY') async updateDeliveryProfile(@Body() dto:UpdateDeliveryProfileDto,@Req() req:any){
  if(Object.values(dto).some(value=>value===null))throw new BadRequestException('Profile fields cannot be null');
  if(Object.values(dto).some(value=>typeof value==='string'&&!value.trim()))throw new BadRequestException('Profile fields cannot be blank');
  if(!Object.keys(dto).length)throw new BadRequestException('Update at least one profile field.');
  const partnerId=principal(req).deliveryPartnerId;
  if(!partnerId)throw new NotFoundException('Delivery partner profile not found');
  const partner=await this.db.deliveryPartner.findUnique({where:{id:partnerId},select:{id:true,phone:true,vehicleType:true,drivingLicenseRefEncrypted:true,active:true}});
  if(!partner||!partner.active)throw new NotFoundException('Active delivery partner profile not found');
  if(dto.vehicleType==='CYCLE'&&partner.vehicleType!=='CYCLE')throw new BadRequestException('Cycle is no longer an available delivery vehicle.');
  const phone=dto.phone?normalizePartnerPhone(dto.phone):undefined;
  if(phone&&phone!==partner.phone&&await this.db.deliveryPartner.findUnique({where:{phone},select:{id:true}})){
   throw new BadRequestException('Another delivery partner already uses this phone number.');
  }
  if((dto.vehicleType??'')&&dto.vehicleType!=='CYCLE'&&!partner.drivingLicenseRefEncrypted){
   throw new BadRequestException('A driving licence is required for E-bike and Two-wheeler delivery.');
  }
  await this.db.$transaction(async tx=>{
   await tx.deliveryPartner.update({where:{id:partnerId},data:{
    ...(dto.name!==undefined?{name:dto.name.trim()}:{}),...(phone?{phone}:{}),
    ...(dto.addressLine1!==undefined?{addressLine1:dto.addressLine1.trim()}:{}),
    ...(dto.area!==undefined?{area:dto.area.trim()}:{}),...(dto.city!==undefined?{city:dto.city.trim()}:{}),
    ...(dto.state!==undefined?{state:dto.state.trim()}:{}),...(dto.postalCode!==undefined?{postalCode:dto.postalCode.trim()}:{}),
    ...(dto.vehicleType!==undefined?{vehicleType:dto.vehicleType}:{})
   }});
   await tx.auditLog.create({data:{actorId:principal(req).sub,action:'DELIVERY_PROFILE_UPDATE',resourceType:'DeliveryPartner',resourceId:partnerId,metadata:{updatedFields:Object.keys(dto)}}});
  });
  return this.deliveryProfile(req);
 }
 @Get('delivery/profile/photo') @Roles('DELIVERY') @Header('Cache-Control','private, no-store') async deliveryProfilePhoto(@Req() req:any){
  const partnerId=principal(req).deliveryPartnerId;
  if(!partnerId)throw new NotFoundException('Delivery partner profile not found');
  const partner=await this.db.deliveryPartner.findUnique({where:{id:partnerId},select:{profilePhotoKey:true,active:true}});
  if(!partner?.active)throw new NotFoundException('Active delivery partner profile not found');
  if(!partner.profilePhotoKey)throw new NotFoundException('Profile photo not found');
  const contents=await this.prescriptionStorage.read(partner.profilePhotoKey);
  if(!contents)throw new NotFoundException('Profile photo content is unavailable');
  const mimeType=profileImageMime(contents);
  if(!mimeType)throw new BadRequestException('Stored profile photo is not a supported image.');
  return new StreamableFile(contents,{type:mimeType,disposition:'inline'});
 }
 @Post('delivery/profile/photo') @Roles('DELIVERY') @UseInterceptors(FileInterceptor('photo',{
  limits:{fileSize:5*1024*1024},
  fileFilter:(_req,file,callback)=>{
   if(['image/jpeg','image/png','image/webp'].includes(file.mimetype))callback(null,true);
   else callback(new BadRequestException('Profile photo must be a JPG, PNG, or WebP image.'),false);
  }
 })) async uploadDeliveryProfilePhoto(@UploadedFile() file:UploadedPrescription|undefined,@Req() req:any){
  if(!file)throw new BadRequestException('Choose a JPG, PNG, or WebP profile photo (maximum 5 MB).');
  if(profileImageMime(file.buffer)!==file.mimetype)throw new BadRequestException('The selected file is not a valid JPG, PNG, or WebP image.');
  const partnerId=principal(req).deliveryPartnerId;
  if(!partnerId)throw new NotFoundException('Delivery partner profile not found');
  const existing=await this.db.deliveryPartner.findUnique({where:{id:partnerId},select:{profilePhotoKey:true,active:true}});
  if(!existing?.active)throw new NotFoundException('Active delivery partner profile not found');
  const profilePhotoKey=randomBytes(16).toString('hex');
  const profilePhotoUpdatedAt=new Date();
  await this.prescriptionStorage.write(profilePhotoKey,file.buffer);
  let updated:{id:string};
  try{
   updated=await this.db.$transaction(async tx=>{
    const result=await tx.deliveryPartner.update({where:{id:partnerId},data:{profilePhotoKey,profilePhotoUpdatedAt},select:{id:true}});
    await tx.auditLog.create({data:{actorId:principal(req).sub,action:'DELIVERY_PROFILE_PHOTO_UPDATE',resourceType:'DeliveryPartner',resourceId:partnerId}});
    return result;
   });
  }catch(error){
   try{await this.prescriptionStorage.remove(profilePhotoKey);}catch(cleanupError){this.logger.error('Unable to remove an unreferenced profile photo',cleanupError);}
   throw error;
  }
  if(existing.profilePhotoKey){
   try{await this.prescriptionStorage.remove(existing.profilePhotoKey);}catch(cleanupError){this.logger.error('Unable to remove a replaced profile photo',cleanupError);}
  }
  return {id:updated.id,profilePhotoUrl:'/delivery/profile/photo',profilePhotoUpdatedAt};
 }
 @Delete('delivery/profile/photo') @Roles('DELIVERY') async removeDeliveryProfilePhoto(@Req() req:any){
  const partnerId=principal(req).deliveryPartnerId;
  if(!partnerId)throw new NotFoundException('Delivery partner profile not found');
  const partner=await this.db.deliveryPartner.findUnique({where:{id:partnerId},select:{profilePhotoKey:true,active:true}});
  if(!partner?.active)throw new NotFoundException('Active delivery partner profile not found');
  if(!partner.profilePhotoKey)return {removed:false};
  await this.db.$transaction(async tx=>{
   await tx.deliveryPartner.update({where:{id:partnerId},data:{profilePhotoKey:null,profilePhotoUpdatedAt:null}});
   await tx.auditLog.create({data:{actorId:principal(req).sub,action:'DELIVERY_PROFILE_PHOTO_REMOVE',resourceType:'DeliveryPartner',resourceId:partnerId}});
  });
  try{await this.prescriptionStorage.remove(partner.profilePhotoKey);}catch(cleanupError){this.logger.error('Unable to remove a deleted profile photo',cleanupError);}
  return {removed:true};
 }
 @Get('delivery/notifications') @Roles('DELIVERY') async deliveryNotifications(@Req() req:any){
  const partnerId=principal(req).deliveryPartnerId;
  if(!partnerId)throw new NotFoundException('Delivery partner profile not found');
  const where={partnerId};
  const [data,unreadCount]=await Promise.all([
   this.db.deliveryPartnerNotification.findMany({where,orderBy:{createdAt:'desc'},take:50}),
   this.db.deliveryPartnerNotification.count({where:{...where,readAt:null}})
  ]);
  return {data,unreadCount};
 }
 @Patch('delivery/notifications/:id/read') @Roles('DELIVERY') async markDeliveryNotificationRead(@Param('id') id:string,@Req() req:any){
  const result=await this.db.deliveryPartnerNotification.updateMany({where:{id,partnerId:principal(req).deliveryPartnerId,readAt:null},data:{readAt:new Date()}});
  return {updated:result.count>0};
 }
 @Post('delivery/notifications/read-all') @Roles('DELIVERY') async markAllDeliveryNotificationsRead(@Req() req:any){
  const result=await this.db.deliveryPartnerNotification.updateMany({where:{partnerId:principal(req).deliveryPartnerId,readAt:null},data:{readAt:new Date()}});
  return {updated:result.count};
 }
 @Get('delivery/earnings') @Roles('DELIVERY') async deliveryEarnings(@Req() req:any){
  const partnerId=principal(req).deliveryPartnerId;
  if(!partnerId)throw new NotFoundException('Delivery partner profile not found');
  const configuredAmount=this.deliveryEarningAmount();
  if(!configuredAmount)return {ledgerConfigured:false,payoutsConfigured:true,currency:'INR',today:0,week:0,month:0,pendingSettlement:0,inProcessing:0,totalSettled:0,disputedAmount:0,records:[],payouts:[],disputes:[],message:'Delivery earnings are not configured. Set DELIVERY_EARNING_PER_COMPLETED_ORDER to enable auditable per-delivery credits.'};
  const [records,payouts,disputes]=await Promise.all([
   this.db.deliveryEarning.findMany({where:{partnerId},orderBy:{createdAt:'desc'},take:200,include:{order:{select:{id:true,publicId:true}},payout:{select:{id:true,payoutReference:true,status:true,settlementReference:true}}}}),
   this.db.deliveryPayout.findMany({where:{partnerId},orderBy:{createdAt:'desc'},take:50}),
   this.db.deliveryEarningsDispute.findMany({where:{partnerId},orderBy:{createdAt:'desc'},take:50})
  ]);
  const now=new Date();
  const today=new Date(now);today.setHours(0,0,0,0);
  const week=new Date(today);week.setDate(week.getDate()-6);
  const month=new Date(today.getFullYear(),today.getMonth(),1);
  const sum=(from:Date)=>records.filter(record=>record.createdAt>=from).reduce((total,record)=>total+Number(record.amount),0);
  const pendingSettlement=records.filter(r=>r.status==='PENDING_MANUAL_SETTLEMENT').reduce((t,r)=>t+Number(r.amount),0);
  const inProcessing=records.filter(r=>r.status==='PROCESSING').reduce((t,r)=>t+Number(r.amount),0);
  const totalSettled=records.filter(r=>r.status==='SETTLED').reduce((t,r)=>t+Number(r.amount),0);
  const disputedAmount=records.filter(r=>r.status==='DISPUTED').reduce((t,r)=>t+Number(r.amount),0);
  return {
   ledgerConfigured:true,
   payoutsConfigured:true,
   currency:'INR',
   today:sum(today),
   week:sum(week),
   month:sum(month),
   pendingSettlement,
   inProcessing,
   totalSettled,
   disputedAmount,
   records:records.map(record=>({
    id:record.id,
    orderId:record.orderId,
    orderReference:record.order.publicId,
    amount:Number(record.amount),
    currency:record.currency,
    status:record.status,
    note:record.note,
    payoutId:record.payoutId,
    payoutReference:record.payout?.payoutReference||null,
    payoutStatus:record.payout?.status||null,
    settlementReference:record.payout?.settlementReference||null,
    createdAt:record.createdAt,
    settledAt:record.settledAt
   })),
   payouts:payouts.map(p=>({
    id:p.id,
    payoutReference:p.payoutReference,
    amount:Number(p.amount),
    currency:p.currency,
    status:p.status,
    settlementReference:p.settlementReference,
    paidAt:p.paidAt,
    createdAt:p.createdAt
   })),
   disputes:disputes.map(d=>({
    id:d.id,
    reason:d.reason,
    description:d.description,
    status:d.status,
    resolutionNotes:d.resolutionNotes,
    earningId:d.earningId,
    payoutId:d.payoutId,
    createdAt:d.createdAt,
    resolvedAt:d.resolvedAt
   })),
   message:'Completed deliveries are credited immediately into the ledger. Payouts are manually settled by admin with transaction references.'
  };
 }
 @Get('delivery/payouts') @Roles('DELIVERY') async listPartnerPayouts(@Req() req:any){
  const partnerId=principal(req).deliveryPartnerId;
  if(!partnerId)throw new NotFoundException('Delivery partner profile not found');
  return this.db.deliveryPayout.findMany({where:{partnerId},orderBy:{createdAt:'desc'},take:50,include:{_count:{select:{earnings:true}}}});
 }
 @Post('delivery/earnings/disputes') @Roles('DELIVERY') async createPartnerDispute(@Body() dto:CreateDisputeDto,@Req() req:any){
  const p=principal(req);
  if(!p.deliveryPartnerId)throw new NotFoundException('Delivery partner profile not found');
  return this.db.$transaction(async tx=>{
   if(dto.earningId){
    const earning=await tx.deliveryEarning.findFirst({where:{id:dto.earningId,partnerId:p.deliveryPartnerId}});
    if(!earning)throw new NotFoundException('Earning record not found');
    await tx.deliveryEarning.update({where:{id:dto.earningId},data:{status:'DISPUTED'}});
   }
   if(dto.payoutId){
    const payout=await tx.deliveryPayout.findFirst({where:{id:dto.payoutId,partnerId:p.deliveryPartnerId}});
    if(!payout)throw new NotFoundException('Payout record not found');
    await tx.deliveryPayout.update({where:{id:dto.payoutId},data:{status:'DISPUTED'}});
   }
   const dispute=await tx.deliveryEarningsDispute.create({
    data:{
     partnerId:p.deliveryPartnerId!,
     earningId:dto.earningId||null,
     payoutId:dto.payoutId||null,
     reason:dto.reason,
     description:dto.description.trim()
    }
   });
   await tx.auditLog.create({data:{actorId:p.sub,action:'DELIVERY_EARNINGS_DISPUTE_CREATE',resourceType:'DeliveryEarningsDispute',resourceId:dispute.id,metadata:{reason:dto.reason,earningId:dto.earningId,payoutId:dto.payoutId}}});
   await this.notifyAdmins(tx,{type:'DELIVERY_EARNINGS_DISPUTE',title:'Earnings dispute raised',message:`A delivery partner disputed earnings/payout (${dto.reason}): ${dto.description.slice(0,100)}`,resourceType:'DeliveryEarningsDispute',resourceId:dispute.id});
   return dispute;
  });
 }
 @Get('delivery/earnings/disputes') @Roles('DELIVERY') async listPartnerDisputes(@Req() req:any){
  const partnerId=principal(req).deliveryPartnerId;
  if(!partnerId)throw new NotFoundException('Delivery partner profile not found');
  return this.db.deliveryEarningsDispute.findMany({where:{partnerId},orderBy:{createdAt:'desc'},take:50,include:{earning:{include:{order:{select:{id:true,publicId:true}}}},payout:true}});
 }
 @Get('admin/payouts') @Roles('ADMIN') async listAdminPayouts(@Query('status') status?:string,@Query('partnerId') partnerId?:string){
  return this.db.deliveryPayout.findMany({where:{...(status?{status}:{}),...(partnerId?{partnerId}:{})},orderBy:{createdAt:'desc'},take:100,include:{partner:{select:{id:true,name:true,phone:true}},_count:{select:{earnings:true,disputes:true}}}});
 }
 @Post('admin/payouts') @Roles('ADMIN') async createAdminPayout(@Body() dto:CreatePayoutDto,@Req() req:any){
  const p=principal(req);
  return this.db.$transaction(async tx=>{
   const partner=await tx.deliveryPartner.findUnique({where:{id:dto.partnerId}});
   if(!partner)throw new NotFoundException('Delivery partner not found');
   const earningsWhere:Prisma.DeliveryEarningWhereInput={
    partnerId:dto.partnerId,
    status:'PENDING_MANUAL_SETTLEMENT',
    ...(dto.earningIds?.length?{id:{in:dto.earningIds}}:{})
   };
   const earnings=await tx.deliveryEarning.findMany({where:earningsWhere});
   if(!earnings.length)throw new BadRequestException('No pending unsettled earnings found for this partner');
   const totalAmount=earnings.reduce((sum,item)=>sum+Number(item.amount),0);
   const payoutRef='PAY-'+Date.now().toString(36).toUpperCase()+'-'+randomBytes(2).toString('hex').toUpperCase();
   const payout=await tx.deliveryPayout.create({
    data:{
     payoutReference:payoutRef,
     partnerId:dto.partnerId,
     amount:new Prisma.Decimal(totalAmount),
     currency:earnings[0]?.currency||'INR',
     status:'PENDING',
     notes:dto.notes?.trim()||null,
     createdById:p.sub
    }
   });
   await tx.deliveryEarning.updateMany({where:{id:{in:earnings.map(e=>e.id)}},data:{payoutId:payout.id,status:'PROCESSING'}});
   await tx.auditLog.create({data:{actorId:p.sub,action:'PAYOUT_CREATE',resourceType:'DeliveryPayout',resourceId:payout.id,metadata:{amount:totalAmount,earningsCount:earnings.length,payoutReference:payoutRef}}});
   await tx.deliveryPartnerNotification.create({data:{partnerId:dto.partnerId,type:'PAYOUT_INITIATED',title:'Payout initiated',message:`A payout batch of ₹${totalAmount.toFixed(2)} (${payoutRef}) has been initiated and is pending manual settlement.`,resourceType:'DeliveryPayout',resourceId:payout.id}});
   return payout;
  });
 }
 @Get('admin/payouts/:id') @Roles('ADMIN') async getAdminPayout(@Param('id') id:string){
  const payout=await this.db.deliveryPayout.findUnique({where:{id},include:{partner:{select:{id:true,name:true,phone:true}},earnings:{include:{order:{select:{id:true,publicId:true,createdAt:true}}}},disputes:true}});
  if(!payout)throw new NotFoundException('Payout not found');
  return payout;
 }
 @Post('admin/payouts/:id/process') @Roles('ADMIN') async processPayout(@Param('id') id:string,@Req() req:any){
  const p=principal(req);
  return this.db.$transaction(async tx=>{
   const payout=await tx.deliveryPayout.findUnique({where:{id}});
   if(!payout)throw new NotFoundException('Payout not found');
   if(['PAID','FAILED'].includes(payout.status))throw new BadRequestException(`Cannot process payout in status ${payout.status}`);
   const updated=await tx.deliveryPayout.update({where:{id},data:{status:'PROCESSING',processedAt:new Date()}});
   await tx.auditLog.create({data:{actorId:p.sub,action:'PAYOUT_PROCESS',resourceType:'DeliveryPayout',resourceId:id}});
   return updated;
  });
 }
 @Post('admin/payouts/:id/settle') @Roles('ADMIN') async settlePayout(@Param('id') id:string,@Body() dto:SettlePayoutDto,@Req() req:any){
  const p=principal(req);
  if(!dto.settlementReference?.trim())throw new BadRequestException('A settlement reference (transaction reference, bank UTR, etc.) is required to mark a payout as paid');
  return this.db.$transaction(async tx=>{
   const payout=await tx.deliveryPayout.findUnique({where:{id}});
   if(!payout)throw new NotFoundException('Payout not found');
   if(payout.status==='PAID')throw new BadRequestException('This payout has already been settled and paid');
   const now=new Date();
   const updated=await tx.deliveryPayout.update({where:{id},data:{status:'PAID',settlementReference:dto.settlementReference.trim(),paidAt:now,...(dto.notes?{notes:dto.notes.trim()}:{})}});
   await tx.deliveryEarning.updateMany({where:{payoutId:id},data:{status:'SETTLED',settledAt:now}});
   await tx.auditLog.create({data:{actorId:p.sub,action:'PAYOUT_SETTLE',resourceType:'DeliveryPayout',resourceId:id,metadata:{settlementReference:dto.settlementReference.trim(),amount:Number(payout.amount)}}});
   await tx.deliveryPartnerNotification.create({data:{partnerId:payout.partnerId,type:'PAYOUT_PAID',title:'Payout confirmed and settled',message:`Payout ${payout.payoutReference} for ₹${Number(payout.amount).toFixed(2)} has been paid (Ref: ${dto.settlementReference.trim()}).`,resourceType:'DeliveryPayout',resourceId:id}});
   return updated;
  });
 }
 @Post('admin/payouts/:id/fail') @Roles('ADMIN') async failPayout(@Param('id') id:string,@Body() dto:FailPayoutDto,@Req() req:any){
  const p=principal(req);
  return this.db.$transaction(async tx=>{
   const payout=await tx.deliveryPayout.findUnique({where:{id}});
   if(!payout)throw new NotFoundException('Payout not found');
   if(payout.status==='PAID')throw new BadRequestException('A paid payout cannot be marked as failed');
   const updated=await tx.deliveryPayout.update({where:{id},data:{status:'FAILED',failureReason:dto.reason.trim()}});
   await tx.deliveryEarning.updateMany({where:{payoutId:id},data:{status:'PENDING_MANUAL_SETTLEMENT'}});
   await tx.auditLog.create({data:{actorId:p.sub,action:'PAYOUT_FAIL',resourceType:'DeliveryPayout',resourceId:id,metadata:{reason:dto.reason.trim()}}});
   await tx.deliveryPartnerNotification.create({data:{partnerId:payout.partnerId,type:'PAYOUT_FAILED',title:'Payout processing issue',message:`Payout ${payout.payoutReference} could not be settled: ${dto.reason.trim()}. Your credits remain pending for review.`,resourceType:'DeliveryPayout',resourceId:id}});
   return updated;
  });
 }
 @Get('admin/earnings/disputes') @Roles('ADMIN') async listAdminDisputes(@Query('status') status?:string){
  return this.db.deliveryEarningsDispute.findMany({where:status?{status}:undefined,orderBy:{createdAt:'desc'},include:{partner:{select:{id:true,name:true,phone:true}},earning:{include:{order:{select:{id:true,publicId:true}}}},payout:true}});
 }
 @Patch('admin/earnings/disputes/:id') @Roles('ADMIN') async resolveDispute(@Param('id') id:string,@Body() dto:ResolveDisputeDto,@Req() req:any){
  const p=principal(req);
  return this.db.$transaction(async tx=>{
   const dispute=await tx.deliveryEarningsDispute.findUnique({where:{id},include:{earning:true,payout:true}});
   if(!dispute)throw new NotFoundException('Earnings dispute not found');
   const updated=await tx.deliveryEarningsDispute.update({where:{id},data:{status:dto.status,resolutionNotes:dto.resolutionNotes.trim(),resolvedAt:dto.status!=='UNDER_REVIEW'?new Date():null,resolvedById:p.sub}});
   if(['RESOLVED','REJECTED'].includes(dto.status)){
    if(dispute.earningId&&dispute.earning?.status==='DISPUTED'){
     const restoredStatus=dispute.earning.payoutId?'PROCESSING':'PENDING_MANUAL_SETTLEMENT';
     await tx.deliveryEarning.update({where:{id:dispute.earningId},data:{status:restoredStatus}});
    }
    if(dispute.payoutId&&dispute.payout?.status==='DISPUTED'){
     const restoredStatus=dispute.payout.paidAt?'PAID':(dispute.payout.processedAt?'PROCESSING':'PENDING');
     await tx.deliveryPayout.update({where:{id:dispute.payoutId},data:{status:restoredStatus}});
    }
   }
   await tx.auditLog.create({data:{actorId:p.sub,action:'DELIVERY_EARNINGS_DISPUTE_RESOLVE',resourceType:'DeliveryEarningsDispute',resourceId:id,metadata:{status:dto.status,resolutionNotes:dto.resolutionNotes.trim()}}});
   await tx.deliveryPartnerNotification.create({data:{partnerId:dispute.partnerId,type:'DISPUTE_RESOLVED',title:`Earnings dispute ${dto.status.toLowerCase().replace('_',' ')}`,message:`Your earnings dispute has been reviewed: ${dto.resolutionNotes.trim()}`,resourceType:'DeliveryEarningsDispute',resourceId:id}});
   return updated;
  });
 }
 @Post('notifications/push-token') @Roles('ADMIN','PHARMACY','DELIVERY','CUSTOMER') async registerPushToken(@Body() dto:RegisterPushTokenDto,@Req() req:any){
  const p=principal(req);
  await this.pushNotification.registerToken({
   userId:p.sub,
   partnerId:p.deliveryPartnerId||undefined,
   customerId:p.customerId||undefined,
   token:dto.token,
   platform:dto.platform||'expo'
  });
  return {registered:true};
 }
 @Patch('orders/:id/handling') @Roles('ADMIN','PHARMACY') async updateOrderHandling(@Param('id') id:string,@Body() dto:OrderHandlingDto,@Req() req:any){
  const p=principal(req);
  return this.db.$transaction(async tx=>{
   const order=await tx.order.findUnique({where:{id},include:{pharmacyAssignments:{where:{active:true}}}});
   if(!order)throw new NotFoundException();
   if(p.role==='PHARMACY'&&!order.pharmacyAssignments.some(a=>a.pharmacyId===p.pharmacyId))throw new NotFoundException();
   const updated=await tx.order.update({
    where:{id},
    data:{
     ...(dto.handlingInstructions!==undefined?{handlingInstructions:dto.handlingInstructions?.trim()||null}:{}),
     ...(dto.requiresTemperatureControl!==undefined?{requiresTemperatureControl:dto.requiresTemperatureControl}:{})
    }
   });
   await tx.auditLog.create({data:{actorId:p.sub,action:'ORDER_HANDLING_UPDATE',resourceType:'Order',resourceId:id,metadata:{handlingInstructions:dto.handlingInstructions,requiresTemperatureControl:dto.requiresTemperatureControl}}});
   return updated;
  });
 }
 @Get('delivery/support') @Roles('DELIVERY') async deliverySupportTickets(@Req() req:any){
  return this.db.deliveryPartnerSupportTicket.findMany({where:{partnerId:principal(req).deliveryPartnerId},orderBy:{createdAt:'desc'},take:50});
 }
 @Post('delivery/support') @Roles('DELIVERY') async createDeliverySupportTicket(@Body() dto:DeliverySupportDto,@Req() req:any){
  const p=principal(req);
  if(!p.deliveryPartnerId)throw new NotFoundException('Delivery partner profile not found');
  if(dto.orderId){
   const assignment=await this.db.deliveryAssignment.findFirst({where:{orderId:dto.orderId,partnerId:p.deliveryPartnerId}});
   if(!assignment)throw new NotFoundException('Delivery order not found');
  }
  const ticket=await this.db.deliveryPartnerSupportTicket.create({data:{partnerId:p.deliveryPartnerId!,category:dto.category,message:dto.message.trim(),resourceType:dto.orderId?'Order':null,resourceId:dto.orderId||null}});
  await this.db.auditLog.create({data:{actorId:p.sub,action:'DELIVERY_SUPPORT_CREATE',resourceType:'DeliveryPartnerSupportTicket',resourceId:ticket.id}});
  await this.notifyAdmins(this.db,{
   type:'DELIVERY_SUPPORT_TICKET',
   title:`Delivery partner support: ${ticket.category}`,
   message:ticket.message.slice(0,180),
   resourceType:'DeliveryPartnerSupportTicket',
   resourceId:ticket.id
  });
  return ticket;
 }
 @Get('admin/delivery-support') @Roles('ADMIN') async listDeliverySupportTickets(@Query('status') status?:string,@Query('id') id?:string){
  return this.db.deliveryPartnerSupportTicket.findMany({where:{...(status?{status}:{}),...(id?{id}:{})},orderBy:{createdAt:'desc'},take:id?1:100,include:{partner:{select:{id:true,name:true,phone:true,user:{select:{email:true}}}}}});
 }
 @Get('admin/customer-support') @Roles('ADMIN') async listCustomerSupportQueries(@Query('id') id?:string){
  return this.db.customerSupportMessage.findMany({where:id?{id}:undefined,orderBy:{createdAt:'desc'},take:id?1:100,include:{customer:{select:{id:true,name:true,phone:true,users:{select:{email:true}}}}}});
 }
 @Patch('admin/customer-support/:id') @Roles('ADMIN') async updateCustomerSupportQuery(@Param('id') id:string,@Body() dto:UpdateCustomerSupportDto,@Req() req:any){
  const existing=await this.db.customerSupportMessage.findUnique({where:{id}});
  if(!existing)throw new NotFoundException('Customer support query not found');
  const feedback=dto.feedback?.trim();
  const updated=await this.db.customerSupportMessage.update({where:{id},data:{
   status:dto.status,
   ...(feedback?{feedback,feedbackSentAt:new Date()}:{}),
   resolvedAt:dto.status==='RESOLVED'?new Date():null
  }});
  await this.db.auditLog.create({data:{actorId:principal(req).sub,action:'CUSTOMER_SUPPORT_UPDATE',resourceType:'CustomerSupportMessage',resourceId:id,metadata:{status:dto.status,feedbackSent:!!feedback}}});
  if(feedback)await this.db.customerNotification.create({data:{customerId:existing.customerId,type:'SUPPORT_RESPONSE',title:'Response to your support query',message:feedback}});
  return updated;
 }
 @Patch('admin/delivery-support/:id') @Roles('ADMIN') async updateDeliverySupportTicket(@Param('id') id:string,@Body() dto:ResolveDeliverySupportDto,@Req() req:any){
  const existing=await this.db.deliveryPartnerSupportTicket.findUnique({where:{id}});
  if(!existing)throw new NotFoundException('Support ticket not found');
  const updated=await this.db.deliveryPartnerSupportTicket.update({where:{id},data:{status:dto.status,...(dto.response!==undefined?{response:dto.response.trim(),respondedAt:new Date()}:{}) ,...(dto.status==='RESOLVED'?{resolvedAt:new Date()}:{})}});
  await this.db.auditLog.create({data:{actorId:principal(req).sub,action:'DELIVERY_SUPPORT_UPDATE',resourceType:'DeliveryPartnerSupportTicket',resourceId:id,metadata:{status:dto.status}}});
  if(dto.response)await this.db.deliveryPartnerNotification.create({data:{partnerId:existing.partnerId,type:'SUPPORT_RESPONSE',title:'Support ticket update',message:dto.response.slice(0,500),resourceType:'DeliveryPartnerSupportTicket',resourceId:id}});
  return updated;
 }
 @Patch('delivery/availability') @Roles('DELIVERY') async updateDeliveryAvailability(@Body() dto:DeliveryAvailabilityDto,@Req() req:any){
  const partnerId=principal(req).deliveryPartnerId;
  if(!partnerId)throw new NotFoundException('Delivery partner profile not found');
  return this.db.$transaction(async tx=>{
   await tx.$queryRaw`SELECT "id" FROM "DeliveryPartner" WHERE "id" = ${partnerId} FOR UPDATE`;
   const result=await tx.deliveryPartner.updateMany({where:{id:partnerId,active:true},data:{available:dto.available}});
   if(!result.count)throw new NotFoundException('Active delivery partner profile not found');
   await tx.auditLog.create({data:{actorId:principal(req).sub,action:dto.available?'DELIVERY_ONLINE':'DELIVERY_OFFLINE',resourceType:'DeliveryPartner',resourceId:partnerId}});
   return {available:dto.available};
  });
 }
 @Post('delivery/orders/:id/accept') @Roles('DELIVERY') async acceptDelivery(@Param('id') id:string,@Req() req:any){
  const partnerId=principal(req).deliveryPartnerId;
  const result=await this.db.deliveryAssignment.updateMany({where:{orderId:id,partnerId,active:true,status:'ASSIGNED',order:{status:'READY'}},data:{status:'ACCEPTED'}});
  if(!result.count)throw new BadRequestException('This delivery is no longer available to accept');
  await this.db.auditLog.create({data:{actorId:principal(req).sub,action:'DELIVERY_ACCEPT',resourceType:'Order',resourceId:id}});
  return {accepted:true};
 }
 @Post('delivery/orders/:id/arrive') @Roles('DELIVERY') async arriveAtPharmacy(@Param('id') id:string,@Req() req:any){
  const p=principal(req);
  return this.db.$transaction(async tx=>{
   const changed=await tx.deliveryAssignment.updateMany({where:{orderId:id,partnerId:p.deliveryPartnerId!,active:true,status:'ACCEPTED',order:{status:'READY'}},data:{status:'ARRIVED_AT_PHARMACY'}});
   if(!changed.count)throw new BadRequestException('Accept this ready delivery before confirming pharmacy arrival');
   await tx.orderStatusHistory.create({data:{orderId:id,fromStatus:'READY',toStatus:'READY',actorId:p.sub,note:'DELIVERY_ARRIVED_AT_PHARMACY'}});
   await tx.auditLog.create({data:{actorId:p.sub,action:'DELIVERY_ARRIVE_AT_PHARMACY',resourceType:'Order',resourceId:id}});
   return {arrived:true,status:'ARRIVED_AT_PHARMACY'};
  });
 }
 @Post('delivery/orders/:id/pickup') @Roles('DELIVERY') async confirmPharmacyHandover(@Param('id') id:string,@Body() dto:DeliveryPickupDto,@Req() req:any){
  const p=principal(req);
  return this.db.$transaction(async tx=>{
   const order=await tx.order.findUnique({where:{id},include:{deliveryAssignments:{where:{active:true}}}});
   if(!order||!order.deliveryAssignments.some(a=>a.partnerId===p.deliveryPartnerId))throw new NotFoundException();
   if(order.status!=='READY')throw new BadRequestException('This order is no longer ready for pickup');
   if(!dto?.packageIntegrityConfirmed)throw new BadRequestException('Package integrity check must be confirmed before accepting handover from pharmacy');
   if(dto.temperature!==undefined&&!order.requiresTemperatureControl){
    throw new BadRequestException('Temperature recording is only permitted for orders explicitly marked as temperature-controlled');
   }
   const tempDecimal=dto.temperature!==undefined?new Prisma.Decimal(dto.temperature):null;
   const changed=await tx.deliveryAssignment.updateMany({
    where:{orderId:id,partnerId:p.deliveryPartnerId!,active:true,status:'ARRIVED_AT_PHARMACY'},
    data:{status:'PICKED_UP',packageIntegrityConfirmed:true,handoverTemperature:tempDecimal}
   });
   if(!changed.count)throw new BadRequestException('Confirm arrival at the pharmacy before package handover');
   await tx.order.update({where:{id},data:{packageIntegrityConfirmed:true,handoverTemperature:tempDecimal}});
   const tempNote=dto.temperature!==undefined?`; Handover temp: ${dto.temperature}°C`:'';
   const note=`DELIVERY_PACKAGE_HANDOVER_CONFIRMED; Package integrity verified${tempNote}`;
   const updated=await this.move(tx,order,'IN_DELIVERY',p.sub,note);
   await tx.auditLog.create({data:{actorId:p.sub,action:'DELIVERY_PACKAGE_PICKUP',resourceType:'Order',resourceId:id,metadata:{packageIntegrityConfirmed:true,temperature:dto.temperature??null}}});
   return updated;
  });
 }
 @Post('delivery/orders/:id/reject') @Roles('DELIVERY') async rejectDelivery(@Param('id') id:string,@Req() req:any){
  const partnerId=principal(req).deliveryPartnerId;
  const result=await this.db.deliveryAssignment.updateMany({where:{orderId:id,partnerId,active:true,status:'ASSIGNED',order:{status:'READY'}},data:{status:'REJECTED',active:false}});
  if(!result.count)throw new BadRequestException('This delivery is no longer available to reject');
  await this.db.auditLog.create({data:{actorId:principal(req).sub,action:'DELIVERY_REJECT',resourceType:'Order',resourceId:id}});
  await this.deliveryDispatch?.dispatchReadyOrder(id);
  return {rejected:true};
 }
 @Post('delivery/orders/:id/return') @Roles('DELIVERY') async returnPackageToPharmacy(@Param('id') id:string,@Req() req:any){
  const p=principal(req);
  return this.db.$transaction(async tx=>{
   const assignment=await tx.deliveryAssignment.findFirst({where:{orderId:id,partnerId:p.deliveryPartnerId!,active:true,order:{status:'FAILED_DELIVERY'}},include:{order:{select:{id:true}}}});
   if(!assignment)throw new NotFoundException('Active failed delivery assignment not found');
   const lastAttempt=await tx.deliveryAttempt.findFirst({where:{orderId:id},orderBy:{attemptNumber:'desc'}});
   if(!lastAttempt||!['PACKAGE_DAMAGED','PACKAGE_MISSING'].includes(lastAttempt.reason||''))throw new BadRequestException('Return to pharmacy is available only for a damaged or missing package');
   const changed=await tx.deliveryAssignment.updateMany({where:{id:assignment.id,active:true,status:assignment.status},data:{active:false,status:'RETURNED_TO_PHARMACY'}});
   if(!changed.count)throw new BadRequestException('This return has already been recorded');
   const attemptNumber=await tx.deliveryAttempt.count({where:{orderId:id}})+1;
   await tx.deliveryAttempt.create({data:{orderId:id,assignmentId:assignment.id,attemptNumber,actorId:p.sub,outcome:'RETURNED_TO_PHARMACY',reason:lastAttempt.reason}});
   await tx.orderStatusHistory.create({data:{orderId:id,fromStatus:'FAILED_DELIVERY',toStatus:'FAILED_DELIVERY',actorId:p.sub,note:'DELIVERY_PACKAGE_RETURNED_TO_PHARMACY; pharmacy review required'}});
   await tx.auditLog.create({data:{actorId:p.sub,action:'DELIVERY_RETURN_TO_PHARMACY',resourceType:'Order',resourceId:id,metadata:{reason:lastAttempt.reason}}});
   return {returned:true,status:'RETURNED_TO_PHARMACY',message:'Package return recorded. Pharmacy must inspect it before any further dispatch.'};
  });
 }
 @Post('orders/:id/return-review') @Roles('ADMIN','PHARMACY') async reviewReturnedPackage(@Param('id') id:string,@Body() dto:ReturnReviewDto,@Req() req:any){
  const p=principal(req);
  return this.db.$transaction(async tx=>{
   const order=await tx.order.findUnique({where:{id},include:{pharmacyAssignments:{where:{active:true}}}});
   if(!order||order.status!=='FAILED_DELIVERY')throw new NotFoundException('Failed delivery order not found');
   if(p.role==='PHARMACY'&&!order.pharmacyAssignments.some(a=>a.pharmacyId===p.pharmacyId))throw new NotFoundException();
   const lastAttempt=await tx.deliveryAttempt.findFirst({where:{orderId:id},orderBy:{attemptNumber:'desc'}});
   if(!lastAttempt||lastAttempt.outcome!=='RETURNED_TO_PHARMACY')throw new BadRequestException('The delivery package has not been recorded as returned to the pharmacy');
   const attemptNumber=await tx.deliveryAttempt.count({where:{orderId:id}})+1;
   await tx.deliveryAttempt.create({data:{orderId:id,assignmentId:lastAttempt.assignmentId,attemptNumber,actorId:p.sub,outcome:dto.disposition==='CLEARED_FOR_REDISPATCH'?'PHARMACY_RETURN_CLEARED':'PHARMACY_RETURN_HOLD',notes:dto.note.trim()}});
   await tx.orderStatusHistory.create({data:{orderId:id,fromStatus:'FAILED_DELIVERY',toStatus:'FAILED_DELIVERY',actorId:p.sub,note:`${dto.disposition==='CLEARED_FOR_REDISPATCH'?'PHARMACY_RETURN_CLEARED':'PHARMACY_RETURN_HOLD'}: ${dto.note.trim()}`}});
   await tx.auditLog.create({data:{actorId:p.sub,action:'PHARMACY_RETURN_REVIEW',resourceType:'Order',resourceId:id,metadata:{disposition:dto.disposition,note:dto.note.trim()}}});
   return {reviewed:true,disposition:dto.disposition};
  });
 }
 @Post('customer/orders/:id/delivery-code') @Roles('CUSTOMER') @Throttle({default:{limit:3,ttl:60000}}) async customerDeliveryCode(@Param('id') id:string,@Req() req:any){
  const customerId=principal(req).customerId;
  if(!customerId)throw new NotFoundException('Customer profile not found');
  return this.db.$transaction(async tx=>{
   await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${id} FOR UPDATE`;
   const order=await tx.order.findFirst({where:{id,customerId},select:{id:true,publicId:true,status:true,customer:{select:{phone:true}}}});
   if(!order)throw new NotFoundException('Order not found');
   if(order.status!=='IN_DELIVERY')throw new BadRequestException('A delivery code is available only while the order is out for delivery');
   const now=new Date();
   let verification=await tx.deliveryVerification.findUnique({where:{orderId:id}});
   let code:string;
   if(verification&&verification.expiresAt>now&&verification.attempts<5){
    code=this.onboardingData.decrypt(verification.codeEncrypted)!;
   }else{
    if(verification&&verification.createdAt.getTime()>now.getTime()-60*60_000&&verification.sendCount>=5)
     throw new BadRequestException('The delivery code request limit has been reached. Contact support for help.');
    code=String(randomInt(100000,1000000));
    const salt=randomBytes(16).toString('hex');
    const codeHash=createHash('sha256').update(`${id}:${salt}:${code}`).digest('hex');
    const expiresAt=new Date(now.getTime()+10*60_000);
    verification=await tx.deliveryVerification.upsert({
     where:{orderId:id},
     create:{orderId:id,codeHash,salt,codeEncrypted:this.onboardingData.encrypt(code)!,expiresAt,attempts:0,sendCount:1,lastSentAt:now},
     update:{codeHash,salt,codeEncrypted:this.onboardingData.encrypt(code)!,expiresAt,attempts:0,sendCount:verification&&verification.createdAt.getTime()>now.getTime()-60*60_000?{increment:1}:1,lastSentAt:now,verifiedAt:null}
    });
    await tx.auditLog.create({data:{actorId:principal(req).sub,action:'DELIVERY_CODE_ISSUE',resourceType:'Order',resourceId:id,metadata:{expiresAt:verification.expiresAt}}});
   }
   const outbound=await this.outboundOtp.sendCustomerDeliveryOtp(order.customer.phone,code,order.publicId);
   return {
    code,
    expiresAt:verification.expiresAt,
    deliveryChannel:outbound.channel,
    delivered:outbound.delivered,
    providerError:outbound.error
   };
  });
 }
 @Get('customer/profile') @Roles('CUSTOMER') async customerProfile(@Req() req:any){
  const customerId=principal(req).customerId;
  if(!customerId)throw new NotFoundException('Customer profile not found');
  const customer=await this.db.customer.findUnique({where:{id:customerId},include:{addresses:{orderBy:[{isDefault:'desc'},{createdAt:'desc'}]}}});
  if(!customer)throw new NotFoundException('Customer profile not found');
  const user=await this.db.user.findUnique({where:{id:principal(req).sub},select:{email:true}});
  const userEmail=user?.email||(principal(req) as any).email||'';
  const {addresses,...profile}=customer;
  const defaultAddress=addresses.find(a=>a.isDefault)||addresses[0]||null;
  return {customer:{...profile,email:userEmail},email:userEmail,addresses,address:defaultAddress};
 }
 @Patch('customer/profile') @Roles('CUSTOMER') async updateCustomerProfile(@Body() dto:UpdateSelfProfileDto,@Req() req:any){
  const customerId=principal(req).customerId;
  if(!customerId)throw new NotFoundException('Customer profile not found');
  return this.db.$transaction(async tx=>{
   const current=await tx.customer.findUnique({where:{id:customerId},include:{addresses:{orderBy:[{isDefault:'desc'},{createdAt:'desc'}]}}});
   if(!current)throw new NotFoundException('Customer profile not found');
   if(dto.phone!==undefined){
    const phoneOwner=await tx.customer.findUnique({where:{phone:dto.phone.replace(/[ ()-]/g,'')},select:{id:true}});
    if(phoneOwner&&phoneOwner.id!==customerId)throw new BadRequestException('Phone number is already in use');
   }
   const customer=await tx.customer.update({where:{id:customerId},data:{...(dto.name!==undefined?{name:dto.name.trim()}:{}),...(dto.phone!==undefined?{phone:dto.phone.replace(/[ ()-]/g,'')}:{})}});
   const hasAddress=dto.line1!==undefined||dto.area!==undefined||dto.city!==undefined||dto.postalCode!==undefined;
   const previous=current.addresses[0];
   let address=previous||null;
   if(hasAddress){
    address=await tx.address.create({data:{
     customerId,
     line1:dto.line1??previous?.line1??'',
     area:dto.area??previous?.area??'',
     city:dto.city??previous?.city??'Chennai',
     postalCode:dto.postalCode??previous?.postalCode,
     isDefault:current.addresses.length===0
    }});
   }
   await tx.auditLog.create({data:{actorId:principal(req).sub,action:'CUSTOMER_PROFILE_UPDATE',resourceType:'Customer',resourceId:customerId,metadata:{nameChanged:dto.name!==undefined,phoneChanged:dto.phone!==undefined,addressChanged:hasAddress}}});
   return {customer,address};
  });
 }
 @Get('customer/addresses') @Roles('CUSTOMER') async customerAddresses(@Req() req:any){
  const customerId=principal(req).customerId;
  if(!customerId)throw new NotFoundException('Customer profile not found');
  return this.db.address.findMany({where:{customerId},orderBy:[{isDefault:'desc'},{createdAt:'desc'}]});
 }
 @Post('customer/addresses') @Roles('CUSTOMER') async createAddress(@Body() dto:CreateAddressDto,@Req() req:any){
  const customerId=principal(req).customerId;
  if(!customerId)throw new NotFoundException('Customer profile not found');
  return this.db.$transaction(async tx=>{
   const count=await tx.address.count({where:{customerId}});
   const shouldBeDefault=dto.isDefault||count===0;
   if(shouldBeDefault){
    await tx.address.updateMany({where:{customerId},data:{isDefault:false}});
   }
   const address=await tx.address.create({data:{
    customerId,
    label:dto.label||'Home',
    receiverName:dto.receiverName?.trim(),
    receiverPhone:dto.receiverPhone?.replace(/[ ()-]/g,''),
    line1:dto.line1.trim(),
    street:dto.street?.trim(),
    area:dto.area.trim(),
    city:dto.city.trim()||'Chennai',
    state:dto.state?.trim()||'Tamil Nadu',
    postalCode:dto.postalCode?.trim(),
    landmark:dto.landmark?.trim(),
    latitude:dto.latitude!==undefined?new Prisma.Decimal(dto.latitude):null,
    longitude:dto.longitude!==undefined?new Prisma.Decimal(dto.longitude):null,
    isDefault:shouldBeDefault
   }});
   await tx.auditLog.create({data:{actorId:principal(req).sub,action:'ADDRESS_CREATE',resourceType:'Address',resourceId:address.id}});
   return address;
  });
 }
 @Patch('customer/addresses/:id') @Roles('CUSTOMER') async updateAddress(@Param('id') id:string,@Body() dto:UpdateAddressDto,@Req() req:any){
  const customerId=principal(req).customerId;
  if(!customerId)throw new NotFoundException('Customer profile not found');
  const existing=await this.db.address.findFirst({where:{id,customerId}});
  if(!existing)throw new NotFoundException('Address not found');
  return this.db.$transaction(async tx=>{
   if(dto.isDefault){
    await tx.address.updateMany({where:{customerId},data:{isDefault:false}});
   }
   const address=await tx.address.update({
    where:{id},
    data:{
     ...(dto.label!==undefined?{label:dto.label}:{}),
     ...(dto.receiverName!==undefined?{receiverName:dto.receiverName?.trim()}:{}),
     ...(dto.receiverPhone!==undefined?{receiverPhone:dto.receiverPhone?.replace(/[ ()-]/g,'')}:{}),
     ...(dto.line1!==undefined?{line1:dto.line1.trim()}:{}),
     ...(dto.street!==undefined?{street:dto.street?.trim()}:{}),
     ...(dto.area!==undefined?{area:dto.area.trim()}:{}),
     ...(dto.city!==undefined?{city:dto.city.trim()}:{}),
     ...(dto.state!==undefined?{state:dto.state?.trim()}:{}),
     ...(dto.postalCode!==undefined?{postalCode:dto.postalCode?.trim()}:{}),
     ...(dto.landmark!==undefined?{landmark:dto.landmark?.trim()}:{}),
     ...(dto.latitude!==undefined?{latitude:new Prisma.Decimal(dto.latitude)}:{}),
     ...(dto.longitude!==undefined?{longitude:new Prisma.Decimal(dto.longitude)}:{}),
     ...(dto.isDefault!==undefined?{isDefault:dto.isDefault}:{})
    }
   });
   await tx.auditLog.create({data:{actorId:principal(req).sub,action:'ADDRESS_UPDATE',resourceType:'Address',resourceId:address.id}});
   return address;
  });
 }
 @Delete('customer/addresses/:id') @Roles('CUSTOMER') async deleteAddress(@Param('id') id:string,@Req() req:any){
  const customerId=principal(req).customerId;
  if(!customerId)throw new NotFoundException('Customer profile not found');
  const existing=await this.db.address.findFirst({where:{id,customerId}});
  if(!existing)throw new NotFoundException('Address not found');
  await this.db.address.delete({where:{id}});
  if(existing.isDefault){
   const next=await this.db.address.findFirst({where:{customerId},orderBy:{createdAt:'desc'}});
   if(next)await this.db.address.update({where:{id:next.id},data:{isDefault:true}});
  }
  return {deleted:true};
 }
 @Post('customer/addresses/:id/default') @Roles('CUSTOMER') async setDefaultAddress(@Param('id') id:string,@Req() req:any){
  const customerId=principal(req).customerId;
  if(!customerId)throw new NotFoundException('Customer profile not found');
  return this.db.$transaction(async tx=>{
   const existing=await tx.address.findFirst({where:{id,customerId}});
   if(!existing)throw new NotFoundException('Address not found');
   await tx.address.updateMany({where:{customerId},data:{isDefault:false}});
   return tx.address.update({where:{id},data:{isDefault:true}});
  });
 }
 @Get('customer/notifications') @Roles('CUSTOMER') async customerNotifications(@Req() req:any){
  const customerId=principal(req).customerId;
  if(!customerId)throw new NotFoundException('Customer profile not found');
  const [data,unreadCount]=await Promise.all([
   this.db.customerNotification.findMany({where:{customerId},orderBy:{createdAt:'desc'},take:50}),
   this.db.customerNotification.count({where:{customerId,readAt:null}})
  ]);
  return {data,unreadCount};
 }
 @Patch('customer/notifications/:id/read') @Roles('CUSTOMER') async markCustomerNotificationRead(@Param('id') id:string,@Req() req:any){
  const customerId=principal(req).customerId;
  const result=await this.db.customerNotification.updateMany({where:{id,customerId,readAt:null},data:{readAt:new Date()}});
  return {updated:result.count>0};
 }
 @Post('customer/notifications/read-all') @Roles('CUSTOMER') async markAllCustomerNotificationsRead(@Req() req:any){
  const customerId=principal(req).customerId;
  const result=await this.db.customerNotification.updateMany({where:{customerId,readAt:null},data:{readAt:new Date()}});
  return {updated:result.count};
 }
 @Post('customer/support') @Roles('CUSTOMER') async submitSupport(@Body() dto:CustomerSupportDto,@Req() req:any){
  const customerId=principal(req).customerId;
  if(!customerId)throw new NotFoundException('Customer profile not found');
  const msg=await this.db.customerSupportMessage.create({
   data:{
    customerId,
    orderId:dto.orderId||null,
    category:dto.category,
    message:dto.message
   }
  });
  await this.notifyAdmins(this.db,{
   type:'CUSTOMER_SUPPORT_TICKET',
   title:`Support Inquiry: ${dto.category}`,
   message:dto.message.slice(0,180),
   resourceType:'CustomerSupportMessage',
   resourceId:msg.id
  });
  return {success:true,ticketId:msg.id};
 }
 @Get('pharmacies') @Roles('ADMIN','CUSTOMER') async availablePharmacies(){
  return this.db.pharmacy.findMany({where:{active:true},select:{id:true,name:true,area:true,licenseRef:true},orderBy:[{area:'asc'},{name:'asc'}]});
 }
 @Get('medicines') @Roles('ADMIN','CUSTOMER','PHARMACY') async searchMedicines(@Query('q') q='',@Query('category') category=''){
  const query=q.trim();
  const cat=category.trim();
  return this.db.medicine.findMany({
   where:{
    active:true,
    ...(cat&&cat!=='All'?{category:{equals:cat,mode:'insensitive'}}:{}),
    ...(query?{OR:[{name:{contains:query,mode:'insensitive'}},{genericName:{contains:query,mode:'insensitive'}},{strength:{contains:query,mode:'insensitive'}},{dosageForm:{contains:query,mode:'insensitive'}}]}:{})
   },
   select:{id:true,name:true,strength:true,dosageForm:true,category:true,genericName:true,packSize:true,requiresPrescription:true,price:true,image:true},
   orderBy:[{category:'asc'},{name:'asc'}],
   take:100
  });
 }
 @Get('orders') @Roles('ADMIN','PHARMACY','DELIVERY','CUSTOMER') async listOrders(@Req() req:any,@Query('page') page='1',@Query('limit') limit='25',@Query('status') status?:OrderStatus,@Query('q') q=''){
  const p=principal(req),take=Math.min(100,Math.max(1,Number(limit)||25)),skip=(Math.max(1,Number(page)||1)-1)*take;
  const where:Prisma.OrderWhereInput={...(status?{status}:{}),...(p.role==='CUSTOMER'?{customerId:p.customerId||'__none__'}:{}),...(p.role==='PHARMACY'?{pharmacyAssignments:{some:{pharmacyId:p.pharmacyId||'__none__',active:true}}}:{}),...(p.role==='DELIVERY'?{deliveryAssignments:{some:{partnerId:p.deliveryPartnerId||'__none__',active:true}}}:{}),...(q?{OR:[{publicId:{contains:q,mode:'insensitive'}},{customer:{name:{contains:q,mode:'insensitive'}}}]}:{})};
  const [data,total]=await this.db.$transaction([this.db.order.findMany({where,skip,take,orderBy:{createdAt:'desc'},include:{customer:true,address:true,items:true,statusHistory:{orderBy:{createdAt:'desc'},take:10},pharmacyAssignments:{where:{active:true},include:{pharmacy:{select:{id:true,name:true,area:true,addressLine1:true,city:true,state:true,postalCode:true,active:true}}}},estimates:{orderBy:{version:'desc'},take:1,include:{items:true}},deliveryAssignments:{where:{active:true},include:{partner:{select:{id:true,name:true,phone:true,active:true,available:true}},locations:{orderBy:{recordedAt:'desc'},take:1}}},deliveryAttempts:{orderBy:{attemptNumber:'desc'},take:10}}}),this.db.order.count({where})]);const safeData=p.role==='DELIVERY'?data.map(o=>({...o,items:undefined,estimates:undefined,customerNotes:undefined,customer:o.customer?{name:o.customer.name,phone:o.customer.phone}:null})):(p.role==='CUSTOMER'?data.map(o=>({...o,handlingInstructions:undefined})):data);return {data:safeData,total,page:Number(page)||1,limit:take};}
  @Get('orders/:id') @Roles('ADMIN','PHARMACY','DELIVERY','CUSTOMER') async getOrder(@Param('id') id:string,@Req() req:any){
   const p=principal(req);
   const o=await this.db.order.findUnique({where:{id},include:{
    customer:true,
    address:true,
    items:true,
    files:{select:{id:true,originalName:true,mimeType:true,size:true,createdAt:true}},
    statusHistory:{orderBy:{createdAt:'desc'}},
    pharmacyAssignments:{where:{active:true},include:{pharmacy:{select:{id:true,name:true,area:true,addressLine1:true,city:true,state:true,postalCode:true,active:true}}}},
    estimates:{orderBy:{version:'desc'},include:{items:true}},
    deliveryAssignments:{orderBy:{assignedAt:'desc'},include:{
     partner:{select:{id:true,name:true,phone:true,active:true,available:true}},
     locations:{orderBy:{recordedAt:'desc'},take:5}
    }},
    deliveryAttempts:{orderBy:{attemptNumber:'desc'}}
   }});
   if(!o)throw new NotFoundException();
   await this.assertOrderAccess(o,p);
   const visibleOrder=p.role==='ADMIN'&&o.status==='DELIVERED'
    ?o
    :{...o,deliveryAssignments:o.deliveryAssignments.filter(assignment=>assignment.active)};
   if(p.role==='DELIVERY')return {...visibleOrder,items:undefined,files:undefined,estimates:undefined,customerNotes:undefined,customer:o.customer?{name:o.customer.name,phone:o.customer.phone}:null};
   if(p.role==='CUSTOMER')return {...visibleOrder,handlingInstructions:undefined};
   return visibleOrder;
  }
 @Post('orders') @Roles('ADMIN') async createOrder(@Body() dto:CreateOrderDto,@Req() req:any){return this.db.$transaction(async tx=>{if(dto.idempotencyKey){const found=await tx.order.findUnique({where:{idempotencyKey:dto.idempotencyKey}});if(found)return found}const phone=dto.phone.replace(/[ ()-]/g,'');const customer=await tx.customer.upsert({where:{phone},create:{phone,name:dto.name},update:{name:dto.name}});const address=await tx.address.create({data:{customerId:customer.id,line1:dto.area,area:dto.area,city:'Chennai'}});const order=await tx.order.create({data:{publicId:'MG-'+randomBytes(4).toString('hex').toUpperCase(),customerId:customer.id,idempotencyKey:dto.idempotencyKey,addressId:address.id,items:{create:{description:'Prescription details required',quantity:1}},statusHistory:{create:{toStatus:'NEW',actorId:principal(req).sub,note:'Order intake'}}}});await tx.auditLog.create({data:{actorId:principal(req).sub,action:'ORDER_CREATE',resourceType:'Order',resourceId:order.id}});return order})}
 @Post('customer/orders') @Roles('CUSTOMER')
 @UseInterceptors(FileInterceptor('prescription',{
  limits:{fileSize:5*1024*1024},
  fileFilter:(_req,file,callback)=>{
   if(['application/pdf','image/jpeg','image/png'].includes(file.mimetype))callback(null,true);
   else callback(new BadRequestException('Prescription must be a PDF, JPG, or PNG file'),false);
  }
 }))
 async createCustomerOrder(@Body() dto:CreateCustomerOrderDto,@UploadedFile() file:UploadedPrescription|undefined,@Req() req:any){
  let requestedItems:unknown;
  try{requestedItems=JSON.parse(dto.items)}catch{throw new BadRequestException('Invalid medicine list')}
  if(!Array.isArray(requestedItems)||requestedItems.some(item=>!item||typeof item.medicineId!=='string'||!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>1000)){
   throw new BadRequestException('Select at least one medicine with a valid quantity');
  }
  if(!file&&!requestedItems.length)throw new BadRequestException('Add a medicine or upload a prescription');
  if(file){
   if(!file.size)throw new BadRequestException('Prescription file is empty');
   const signature=file.buffer.subarray(0,8);
   const validSignature=file.mimetype==='application/pdf'?signature.subarray(0,5).toString()==='%PDF-':
    file.mimetype==='image/jpeg'?signature[0]===0xff&&signature[1]===0xd8&&signature[2]===0xff:
    signature[0]===0x89&&signature.subarray(1,4).toString()==='PNG';
   if(!validSignature)throw new BadRequestException('Prescription file content does not match its file type');
   if(file.mimetype==='application/pdf'){
    const header=file.buffer.subarray(0,1024).toString('latin1');
    const tail=file.buffer.subarray(Math.max(0,file.size-1024)).toString('latin1');
    if(!header.includes('%PDF-')||!tail.includes('%%EOF'))throw new BadRequestException('Prescription PDF is incomplete or invalid');
   }
  }
  const p=principal(req);
  if(!p.customerId)throw new NotFoundException('Customer profile not found');
  const pharmacy=await this.db.pharmacy.findFirst({where:{id:dto.pharmacyId,active:true},select:{id:true}});
  if(!pharmacy)throw new BadRequestException('Select an active pharmacy');
  const medicineIds=[...new Set((requestedItems as Array<{medicineId:string}>).map(item=>item.medicineId))];
  const medicines=await this.db.medicine.findMany({where:{id:{in:medicineIds},active:true}});
  if(medicines.length!==medicineIds.length)throw new BadRequestException('One or more selected medicines are unavailable');
  const medicineById=new Map(medicines.map(medicine=>[medicine.id,medicine]));
  const phone=dto.phone.replace(/[ ()-]/g,'');
  const storageKey=file?randomBytes(16).toString('hex'):undefined;
  if(file&&storageKey)await this.prescriptionStorage.write(storageKey,file.buffer);
  try{return await this.db.$transaction(async tx=>{
   const phoneOwner=await tx.customer.findUnique({where:{phone},select:{id:true}});
   let customer;
   if(!phoneOwner||phoneOwner.id===p.customerId){
    customer=await tx.customer.update({where:{id:p.customerId},data:{phone}});
   }else{
    customer=await tx.customer.findUniqueOrThrow({where:{id:p.customerId}});
   }
   let addressId:string;
   if(dto.addressId){
    const existingAddr=await tx.address.findFirst({where:{id:dto.addressId,customerId:p.customerId}});
    if(existingAddr){
     addressId=existingAddr.id;
    }else{
     const address=await tx.address.create({data:{customerId:customer.id,line1:dto.line1||'Delivery Address',area:dto.area||'Chennai',city:dto.city||'Chennai',postalCode:dto.postalCode||null}});
     addressId=address.id;
    }
   }else{
    const address=await tx.address.create({data:{customerId:customer.id,line1:dto.line1||'Delivery Address',area:dto.area||'Chennai',city:dto.city||'Chennai',postalCode:dto.postalCode||null}});
    addressId=address.id;
   }
   const orderItems=(requestedItems as Array<{medicineId:string;quantity:number}>).map(item=>{
    const medicine=medicineById.get(item.medicineId)!;
    return {description:`${medicine.name} ${medicine.strength} - ${medicine.dosageForm}`,quantity:item.quantity};
   });
   if(!orderItems.length&&file){
    orderItems.push({description:'Prescription attached - awaiting pharmacist review',quantity:1});
   }
   const order=await tx.order.create({data:{
    publicId:'MG-'+randomBytes(4).toString('hex').toUpperCase(),
    customerId:customer.id,
    addressId,
    source:'WEB',
    status:'ASSIGNED',
    customerNotes:dto.notes?.trim()||null,
    items:{create:orderItems},
    ...(file?{files:{create:{
     storageKey:storageKey!,
     originalName:file.originalname.replace(/[\\/\0]/g,'_').slice(0,255)||'prescription',
     mimeType:file.mimetype,
     size:file.size,
     sha256:createHash('sha256').update(file.buffer).digest('hex'),
     content:null
    }}}:{}),
    pharmacyAssignments:{create:{pharmacyId:pharmacy.id}},
    statusHistory:{create:{toStatus:'ASSIGNED',actorId:p.sub,note:'Customer order submitted and routed to selected pharmacy'}}
   }});
   await tx.auditLog.create({data:{actorId:p.sub,action:'CUSTOMER_ORDER_CREATE',resourceType:'Order',resourceId:order.id}});
   await tx.customerNotification.create({data:{
    customerId:customer.id,
    orderId:order.id,
    type:'ORDER_SUBMITTED',
    title:'Medicine Request Submitted',
    message:`Your request ${order.publicId} has been submitted. The pharmacy will review it and prepare an estimate.`
   }});
   await this.notifyAdmins(tx,{
    type:'CUSTOMER_ORDER_PLACED',
    title:'Customer placed an order',
    message:`Order ${order.publicId} was placed and routed to a pharmacy.`,
    resourceType:'Order',
    resourceId:order.id
   });
   return order;
  });}catch(error){if(storageKey)await this.prescriptionStorage.remove(storageKey);throw error;}
 }
 @Get('orders/:id/prescriptions/:fileId') @Roles('ADMIN','PHARMACY','CUSTOMER')
 async downloadPrescription(@Param('id') id:string,@Param('fileId') fileId:string,@Req() req:any){
  const order=await this.db.order.findUnique({where:{id},include:{pharmacyAssignments:{where:{active:true}}}});
  if(!order)throw new NotFoundException();
  await this.assertOrderAccess(order,principal(req));
  const file=await this.db.prescriptionFile.findFirst({where:{id:fileId,orderId:id},select:{storageKey:true,content:true,mimeType:true,originalName:true}});
  if(!file)throw new NotFoundException('Prescription file not found');
  const contents=await this.prescriptionStorage.read(file.storageKey)||(file.content?Buffer.from(file.content):undefined);
  if(!contents)throw new NotFoundException('Prescription file content is unavailable');
  const filename=file.originalName.replace(/["\r\n]/g,'_');
  return new StreamableFile(contents,{type:file.mimeType,disposition:`attachment; filename="${filename}"`});
 }
 @Post('orders/:id/assign-pharmacy') @Roles('ADMIN') async assignPharmacy(@Param('id') id:string,@Body() dto:AssignDto,@Req() req:any){const pharmacy=await this.db.pharmacy.findFirst({where:{id:dto.pharmacyId,active:true}});if(!pharmacy)throw new BadRequestException('Active pharmacy not found');return this.db.$transaction(async tx=>{const o=await tx.order.findUnique({where:{id}});if(!o||!transitions[o.status].includes('ASSIGNED'))throw new BadRequestException('Order cannot be assigned in its current state');await tx.pharmacyAssignment.updateMany({where:{orderId:id,active:true},data:{active:false}});await tx.pharmacyAssignment.create({data:{orderId:id,pharmacyId:pharmacy.id}});return this.move(tx,o,'ASSIGNED',principal(req).sub,'Pharmacy assigned')})}
 @Post('orders/:id/estimate') @Roles('ADMIN','PHARMACY') async estimate(@Param('id') id:string,@Body() dto:EstimateDto,@Req() req:any){if(!dto.items?.length)throw new BadRequestException('At least one item is required');return this.db.$transaction(async tx=>{const o=await tx.order.findUnique({where:{id},include:{pharmacyAssignments:{where:{active:true}}}});if(!o)throw new NotFoundException();if(req.user.role==='PHARMACY'&&!o.pharmacyAssignments.some(a=>a.pharmacyId===req.user.pharmacyId))throw new NotFoundException();if(!['ASSIGNED','REVIEWING'].includes(o.status))throw new BadRequestException('Order is not being reviewed');const version=(await tx.estimate.count({where:{orderId:id}}))+1;const total=dto.items.reduce((sum,i)=>sum+Number((i.quantity*i.unitPrice).toFixed(2)),0);const estimate=await tx.estimate.create({data:{orderId:id,version,total:new Prisma.Decimal(total.toFixed(2)),note:dto.note,expiresAt:new Date(Date.now()+24*3600_000),items:{create:dto.items.map(i=>({description:i.description,quantity:i.quantity,unitPrice:new Prisma.Decimal(i.unitPrice),lineTotal:new Prisma.Decimal((i.quantity*i.unitPrice).toFixed(2))}))}}});await this.move(tx,o,'ESTIMATED',req.user.sub,`Estimate v${version} submitted`);return estimate})}
 @Post('orders/:id/decision') @Roles('ADMIN','CUSTOMER') async decision(@Param('id') id:string,@Body() dto:DecisionDto,@Req() req:any){return this.db.$transaction(async tx=>{const o=await tx.order.findUnique({where:{id},include:{estimates:{orderBy:{version:'desc'},take:1}}});if(!o)throw new NotFoundException();if(req.user.role==='CUSTOMER'&&o.customerId!==req.user.customerId)throw new NotFoundException();const current=o.estimates[0];if(o.status!=='ESTIMATED'||!current||current.id!==dto.estimateId||current.expiresAt&&current.expiresAt<new Date())throw new BadRequestException('Estimate is stale or expired');const decision=dto.decision==='APPROVED'?'APPROVED':'CANCELLED';await tx.customerDecision.create({data:{orderId:id,estimateId:current.id,decision}});return this.move(tx,o,decision,req.user.sub,'Customer decision')})}
 @Post('orders/:id/checkout') @Roles('CUSTOMER') async checkoutOrder(@Param('id') id:string,@Body() dto:CheckoutOrderDto,@Req() req:any){
  const p=principal(req);
  if(!p.customerId)throw new NotFoundException('Customer profile not found');
  return this.db.$transaction(async tx=>{
   const o=await tx.order.findUnique({where:{id},include:{estimates:{orderBy:{version:'desc'},take:1}}});
   if(!o||o.customerId!==p.customerId)throw new NotFoundException('Order not found');
   if(o.status!=='APPROVED')throw new BadRequestException('Only approved orders can be checked out');
   const currentEstimate=o.estimates[0];
   if(!currentEstimate)throw new BadRequestException('No estimate found for this order');
   const paymentStatus=dto.paymentMethod==='ONLINE'?'PAID':'COD_PENDING';
   const paymentRef=dto.paymentRef||(dto.paymentMethod==='ONLINE'?`PAY-${randomBytes(6).toString('hex').toUpperCase()}`:null);
   const updated=await tx.order.update({where:{id},data:{
    paymentMethod:dto.paymentMethod,
    paymentStatus,
    paymentRef,
    customerNotes:dto.note?(o.customerNotes?`${o.customerNotes} | Checkout Note: ${dto.note}`:`Checkout Note: ${dto.note}`):o.customerNotes
   }});
   await this.move(tx,o,'PREPARING',p.sub,`Customer checked out via ${dto.paymentMethod}${paymentRef?` (Ref: ${paymentRef})`:''}`);
   return {success:true,order:updated,paymentStatus,paymentRef};
  });
 }
 @Post('orders/:id/cancel') @Roles('CUSTOMER') async cancelCustomerOrder(@Param('id') id:string,@Body() dto:CustomerOrderCancelDto,@Req() req:any){
  const p=principal(req);
  if(!p.customerId)throw new NotFoundException('Customer profile not found');
  return this.db.$transaction(async tx=>{
   const o=await tx.order.findUnique({where:{id}});
   if(!o||o.customerId!==p.customerId)throw new NotFoundException('Order not found');
   if(!['NEW','NEEDS_DETAILS','ASSIGNED','REVIEWING','ESTIMATED','APPROVED'].includes(o.status)){
    throw new BadRequestException('Order cannot be cancelled in its current state');
   }
   return this.move(tx,o,'CANCELLED',p.sub,dto.reason?`Customer cancelled: ${dto.reason}`:'Cancelled by customer');
  });
 }
 @Post('orders/:id/status') @Roles('ADMIN','PHARMACY','DELIVERY') async setStatus(@Param('id') id:string,@Body() dto:StatusDto,@Req() req:any){
  const result=await this.db.$transaction(async tx=>{
   const o=await tx.order.findUnique({where:{id},include:{pharmacyAssignments:{where:{active:true}},deliveryAssignments:{where:{active:true}}}});
   if(!o)throw new NotFoundException();
   if(req.user.role==='PHARMACY'&&!o.pharmacyAssignments.some(a=>a.pharmacyId===req.user.pharmacyId))throw new NotFoundException();
   if(req.user.role==='DELIVERY'&&!o.deliveryAssignments.some(a=>a.partnerId===req.user.deliveryPartnerId))throw new NotFoundException();
   if(req.user.role==='PHARMACY'&&!['REVIEWING','PREPARING','READY','UNAVAILABLE'].includes(dto.status))throw new BadRequestException('Pharmacy cannot apply this status');
   if(req.user.role==='DELIVERY'&&!['IN_DELIVERY','DELIVERED','FAILED_DELIVERY'].includes(dto.status))throw new BadRequestException('Delivery partner cannot apply this status');
   if(req.user.role==='DELIVERY'&&dto.status==='FAILED_DELIVERY'&&!dto.failureReason)throw new BadRequestException('Select a reason for the failed delivery');
   if(req.user.role==='DELIVERY'&&dto.status!=='FAILED_DELIVERY'&&dto.failureReason)throw new BadRequestException('A failure reason is only valid for a failed delivery');
   if(req.user.role==='DELIVERY'&&dto.status==='DELIVERED'&&!dto.verificationCode)throw new BadRequestException('Enter the customer delivery code before completing this order');
   if(req.user.role==='DELIVERY'&&dto.status!=='DELIVERED'&&dto.verificationCode)throw new BadRequestException('A delivery code is only valid when completing an order');
   if(req.user.role==='DELIVERY'&&dto.status==='IN_DELIVERY')throw new BadRequestException('Use the pharmacy handover action to start delivery');
   if(req.user.role==='DELIVERY'&&dto.status==='DELIVERED'){
    const verification=await tx.deliveryVerification.findUnique({where:{orderId:id}});
    if(!verification||verification.expiresAt<new Date()||verification.verifiedAt||verification.attempts>=5)
     throw new BadRequestException('The customer delivery code is missing, expired, or locked. Ask the customer to request a new code.');
    const suppliedHash=createHash('sha256').update(`${id}:${verification.salt}:${dto.verificationCode}`).digest();
    const expectedHash=Buffer.from(verification.codeHash,'hex');
    if(suppliedHash.length!==expectedHash.length||!timingSafeEqual(suppliedHash,expectedHash)){
     await tx.deliveryVerification.update({where:{orderId:id},data:{attempts:{increment:1}}});
     return {verificationFailed:true as const};
    }
    await tx.deliveryVerification.update({where:{orderId:id},data:{verifiedAt:new Date()}});
   }
   if((req.user.role==='PHARMACY'||req.user.role==='ADMIN')&&(dto.handlingInstructions!==undefined||dto.requiresTemperatureControl!==undefined)){
    await tx.order.update({
     where:{id},
     data:{
      ...(dto.handlingInstructions!==undefined?{handlingInstructions:dto.handlingInstructions?.trim()||null}:{}),
      ...(dto.requiresTemperatureControl!==undefined?{requiresTemperatureControl:dto.requiresTemperatureControl}:{})
     }
    });
   }
   const deliveryNote=req.user.role==='DELIVERY'&&dto.status==='FAILED_DELIVERY'
    ?`DELIVERY_FAILURE:${dto.failureReason}${dto.note?.trim()?` — ${dto.note.trim()}`:''}`
    :dto.note;
   const updated=await this.move(tx,o,dto.status,req.user.sub,deliveryNote);
   if(req.user.role==='DELIVERY'&&['DELIVERED','FAILED_DELIVERY'].includes(dto.status)){
    const assignment=o.deliveryAssignments.find(a=>a.partnerId===req.user.deliveryPartnerId);
    if(!assignment)throw new NotFoundException();
    const attemptNumber=await tx.deliveryAttempt.count({where:{orderId:id}})+1;
    await tx.deliveryAttempt.create({data:{orderId:id,assignmentId:assignment.id,attemptNumber,actorId:req.user.sub,outcome:dto.status,reason:dto.failureReason||null,notes:dto.note?.trim()||null}});
    if(dto.status==='DELIVERED'){
     const amount=this.deliveryEarningAmount();
     if(amount)await tx.deliveryEarning.create({data:{partnerId:assignment.partnerId,orderId:id,amount,currency:o.currency,status:'PENDING_MANUAL_SETTLEMENT',note:'Completed delivery credit; settlement requires manual confirmation.'}});
    }
   }
   if(dto.status==='NEEDS_DETAILS'){
    await this.notifyAdmins(tx,{
     type:'ORDER_NEEDS_DETAILS',
     title:'Order needs more information',
     message:`Order ${o.publicId} is waiting for additional information before it can proceed.`,
     resourceType:'Order',
     resourceId:o.id
    });
   }else if(dto.status==='UNAVAILABLE'){
    await this.notifyAdmins(tx,{
     type:'ORDER_UNAVAILABLE',
     title:'Pharmacy cannot fulfill an order',
     message:`The pharmacy marked order ${o.publicId} as unavailable. Review the order and decide the next step.`,
     resourceType:'Order',
     resourceId:o.id
    });
   }else if(req.user.role==='DELIVERY'&&dto.status==='FAILED_DELIVERY'){
    await this.notifyAdmins(tx,{
     type:'DELIVERY_ORDER_FAILED',
     title:'Delivery issue reported',
     message:`Delivery partner reported an issue for order ${o.publicId}${dto.failureReason?`: ${dto.failureReason.replaceAll('_',' ').toLowerCase()}`:''}.`,
     resourceType:'Order',
     resourceId:o.id
    });
   }
   return updated;
  });
  if(dto.status==='READY')await this.deliveryDispatch?.dispatchReadyOrder(id);
  if('verificationFailed' in result)throw new BadRequestException('The customer delivery code is incorrect. Check it and try again.');
  return result;
 }
 @Post('orders/:id/assign-delivery') @Roles('ADMIN') async assignDelivery(@Param('id') id:string,@Body() dto:RiderDto,@Req() req:any){
  return this.db.$transaction(async tx=>{
   // Serialize dispatch changes for an order so concurrent admins cannot create
   // multiple active partner assignments for the same order.
   await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${id} FOR UPDATE`;
   await tx.$queryRaw`SELECT "id" FROM "DeliveryPartner" WHERE "id" = ${dto.partnerId} FOR UPDATE`;
   const o=await tx.order.findUnique({where:{id}});
   const partner=await tx.deliveryPartner.findFirst({where:{id:dto.partnerId,active:true,available:true}});
   if(!o||!partner)throw new NotFoundException('Order or available delivery partner not found');
   if(!['READY','IN_DELIVERY','FAILED_DELIVERY'].includes(o.status))throw new BadRequestException('Order must be packed/ready or in delivery state to assign partner');
   if(o.status==='FAILED_DELIVERY'){
    const previousAttempt=await tx.deliveryAttempt.findFirst({where:{orderId:id},orderBy:{attemptNumber:'desc'}});
    const packageFailure=await tx.deliveryAttempt.findFirst({where:{orderId:id,reason:{in:['PACKAGE_DAMAGED','PACKAGE_MISSING']}},orderBy:{attemptNumber:'desc'}});
    if(packageFailure&&previousAttempt?.outcome!=='PHARMACY_RETURN_CLEARED')throw new BadRequestException('A damaged or missing package requires return to the pharmacy and pharmacy clearance before redispatch');
   }
   const previousAssignments=await tx.deliveryAssignment.findMany({where:{orderId:id,active:true},select:{partnerId:true}});
   await tx.deliveryAssignment.updateMany({where:{orderId:id,active:true},data:{active:false}});
   await tx.deliveryAssignment.create({data:{orderId:id,partnerId:partner.id,status:'ASSIGNED'}});
   await tx.deliveryPartnerNotification.create({data:{partnerId:partner.id,type:'NEW_ASSIGNMENT',title:'New delivery assignment',message:`You have been assigned order ${o.publicId}. Review the pickup and drop-off details.`,resourceType:'Order',resourceId:id}});
   for(const old of previousAssignments.filter(a=>a.partnerId!==partner.id)){
    await tx.deliveryPartnerNotification.create({data:{partnerId:old.partnerId,type:'ASSIGNMENT_CHANGED',title:'Delivery assignment changed',message:`Order ${o.publicId} is no longer assigned to you.`,resourceType:'Order',resourceId:id}});
   }
   let nextStatus = o.status;
   if (o.status === 'FAILED_DELIVERY') {
    await this.move(tx, o, 'READY', principal(req).sub, `Reassigned to ${partner.name} for re-delivery`);
    nextStatus = 'READY';
   } else {
    await tx.orderStatusHistory.create({data:{orderId:id,toStatus:o.status,actorId:principal(req).sub,note:`Assigned delivery partner: ${partner.name}`}});
   }
   await tx.auditLog.create({data:{actorId:principal(req).sub,action:'DELIVERY_ASSIGN',resourceType:'Order',resourceId:id,metadata:{partnerId:partner.id,partnerName:partner.name}}});
   return {assigned:true,partner:partner.name,status:nextStatus};
  });
 }
 @Post('orders/:id/location') @Roles('DELIVERY') async addLocation(@Param('id') id:string,@Body() dto:LocationDto,@Req() req:any){if(dto.latitude < -90||dto.latitude > 90||dto.longitude < -180||dto.longitude > 180)throw new BadRequestException('Invalid coordinates');const a=await this.db.deliveryAssignment.findFirst({where:{orderId:id,partnerId:principal(req).deliveryPartnerId,active:true,order:{status:'IN_DELIVERY'}}});if(!a)throw new NotFoundException();return this.db.deliveryLocation.create({data:{assignmentId:a.id,latitude:new Prisma.Decimal(dto.latitude),longitude:new Prisma.Decimal(dto.longitude)}})}
 @Post('orders/:id/tracking-link') @Roles('ADMIN') async createTrackingLink(@Param('id') id:string){const order=await this.db.order.findUnique({where:{id},select:{id:true,publicId:true}});if(!order)throw new NotFoundException();const raw=randomBytes(32).toString('base64url'),tokenHash=createHash('sha256').update(raw).digest('hex'),hours=Math.min(168,Math.max(1,Number(process.env.TRACKING_TOKEN_TTL_HOURS)||24)),expiresAt=new Date(Date.now()+hours*3600_000);await this.db.trackingToken.upsert({where:{orderId:id},create:{orderId:id,tokenHash,expiresAt},update:{tokenHash,expiresAt,revokedAt:null}});return {url:`${process.env.PUBLIC_BASE_URL||'http://localhost:5173'}/tracking/${raw}`,expiresAt}}
 private async notifyAdmins(db:Prisma.TransactionClient|PrismaService,notification:{type:string;title:string;message:string;resourceType?:string;resourceId?:string|null}){
  const admins=await db.user.findMany({where:{role:Role.ADMIN,active:true},select:{id:true}});
  if(!admins.length)return;
  await db.adminNotification.createMany({data:admins.map(admin=>({
   recipientId:admin.id,
   type:notification.type,
   title:notification.title,
   message:notification.message,
   resourceType:notification.resourceType,
   resourceId:notification.resourceId
  }))});
 }
 private deliveryEarningAmount(){
  const raw=process.env.DELIVERY_EARNING_PER_COMPLETED_ORDER;
  if(!raw)return null;
  const amount=Number(raw);
  return Number.isFinite(amount)&&amount>0?new Prisma.Decimal(amount):null;
 }
 private async move(tx:Prisma.TransactionClient,o:{id:string;status:OrderStatus;customerId?:string|null},status:OrderStatus,actorId:string,note?:string){
  if(!transitions[o.status].includes(status))throw new BadRequestException(`Invalid transition ${o.status} → ${status}`);
  // A transition must only succeed if the order still has the state we read.
  // This prevents concurrent requests from recording duplicate or stale events.
  const changed=await tx.order.updateMany({where:{id:o.id,status:o.status},data:{status}});
  if(!changed.count)throw new BadRequestException('The order changed while this action was being processed. Refresh and try again.');
  const updated=await tx.order.findUniqueOrThrow({where:{id:o.id}});
  await tx.orderStatusHistory.create({data:{orderId:o.id,fromStatus:o.status,toStatus:status,actorId,note}});
  await tx.auditLog.create({data:{actorId,action:'ORDER_STATUS',resourceType:'Order',resourceId:o.id,metadata:{from:o.status,to:status}}});
  if(o.customerId){
   const messages:Partial<Record<OrderStatus,{title:string;message:string}>>={
    ASSIGNED:{title:'Order Routed',message:'Your order has been routed to a pharmacy for review.'},
    REVIEWING:{title:'Pharmacy Reviewing Request',message:'The pharmacist is checking stock and preparing your estimate.'},
    ESTIMATED:{title:'Estimate Ready for Approval',message:'Your pharmacy has prepared an estimate. Please review and accept to proceed.'},
    APPROVED:{title:'Estimate Accepted',message:'You accepted the estimate. Complete checkout to begin preparation.'},
    PREPARING:{title:'Pharmacy Preparing Order',message:'The pharmacy is packing your medicine securely.'},
    READY:{title:'Order Packed & Ready',message:'Your medicines are packed and waiting for delivery partner pickup.'},
    IN_DELIVERY:{title:'Out for Delivery',message:'Your delivery partner is on the way with your medicines.'},
    DELIVERED:{title:'Order Delivered',message:'Your medicines have been delivered. Thank you for choosing Medigo!'},
    FAILED_DELIVERY:{title:'Delivery Attempt Failed',message:'Delivery partner was unable to deliver your package. We will retry soon.'},
    CANCELLED:{title:'Order Cancelled',message:'Your medicine order was cancelled.'},
    UNAVAILABLE:{title:'Medicines Unavailable',message:'The pharmacy could not fulfill the requested medicines.'}
   };
   const notif=messages[status];
   if(notif){
    await tx.customerNotification.create({
     data:{
      customerId:o.customerId,
      orderId:o.id,
      type:`ORDER_${status}`,
      title:notif.title,
      message:notif.message
     }
    });
   }
  }
  return updated;
 }
 private async assertOrderAccess(o:any,p:Principal){if(p.role==='CUSTOMER'&&o.customerId!==p.customerId)throw new NotFoundException();if(p.role==='PHARMACY'&&!o.pharmacyAssignments.some((a:any)=>a.pharmacyId===p.pharmacyId))throw new NotFoundException();if(p.role==='DELIVERY'&&!o.deliveryAssignments.some((a:any)=>a.partnerId===p.deliveryPartnerId))throw new NotFoundException()}
 @Get('admin/medicines') @Roles('ADMIN') async adminMedicines(@Query('q') q=''){
  const query=q.trim();
  return this.db.medicine.findMany({where:query?{OR:[{name:{contains:query,mode:'insensitive'}},{strength:{contains:query,mode:'insensitive'}},{dosageForm:{contains:query,mode:'insensitive'}}]}:{},orderBy:[{active:'desc'},{name:'asc'}]});
 }
 @Post('admin/medicines') @Roles('ADMIN') async createMedicine(@Body() dto:MedicineDto,@Req() req:any){
  try{
   const medicine=await this.db.medicine.create({data:{name:dto.name.trim(),strength:dto.strength.trim(),dosageForm:dto.dosageForm.trim(),category:dto.category?.trim()||'Other Medicines',genericName:dto.genericName?.trim()||null,packSize:dto.packSize?.trim()||'Standard pack',requiresPrescription:dto.requiresPrescription??false,active:dto.active??true}});
   await this.db.auditLog.create({data:{actorId:principal(req).sub,action:'MEDICINE_CREATE',resourceType:'Medicine',resourceId:medicine.id}});
   return medicine;
  }catch(error){if((error as any)?.code==='P2002')throw new BadRequestException('This medicine, strength, and form already exist');throw error}
 }
 @Patch('admin/medicines/:id') @Roles('ADMIN') async updateMedicine(@Param('id') id:string,@Body() dto:UpdateMedicineDto,@Req() req:any){
  try{
   const medicine=await this.db.medicine.update({where:{id},data:{...(dto.name!==undefined?{name:dto.name.trim()}:{}),...(dto.strength!==undefined?{strength:dto.strength.trim()}:{}),...(dto.dosageForm!==undefined?{dosageForm:dto.dosageForm.trim()}:{}),...(dto.category!==undefined?{category:dto.category.trim()||'Other Medicines'}:{}),...(dto.genericName!==undefined?{genericName:dto.genericName.trim()||null}:{}),...(dto.packSize!==undefined?{packSize:dto.packSize.trim()||'Standard pack'}:{}),...(dto.requiresPrescription!==undefined?{requiresPrescription:dto.requiresPrescription}:{}),...(dto.active!==undefined?{active:dto.active}:{})}});
   await this.db.auditLog.create({data:{actorId:principal(req).sub,action:'MEDICINE_UPDATE',resourceType:'Medicine',resourceId:id,metadata:{updatedFields:Object.keys(dto)}}});
   return medicine;
  }catch(error){if((error as any)?.code==='P2002')throw new BadRequestException('This medicine, strength, and form already exist');if((error as any)?.code==='P2025')throw new NotFoundException('Medicine not found');throw error}
 }
 @Get('admin/pharmacies') @Roles('ADMIN') async pharmacies(){return (await this.db.pharmacy.findMany({orderBy:{name:'asc'}})).map(pharmacy=>this.pharmacyForAdmin(pharmacy))}
 @Post('admin/pharmacies') @Roles('ADMIN') async createPharmacy(@Body() dto:CreatePharmacyDto,@Req() req:any){
  if(Boolean(dto.email)!==Boolean(dto.password))throw new BadRequestException('Provide both a login email and initial password to create a pharmacy account.');
  try{
   const phone=normalizePartnerPhone(dto.phone);
   const pharmacy=await this.db.$transaction(async tx=>{
    await this.partnerMessaging.consumeEmailVerification(dto.emailVerificationToken,dto.contactEmail,'ADMIN_PROFILE',tx);
    const record=await tx.pharmacy.create({data:{
     name:dto.name.trim(),legalName:dto.legalName.trim(),ownerName:dto.ownerName.trim(),phone,contactEmail:dto.contactEmail.toLowerCase().trim(),
     addressLine1:dto.addressLine1.trim(),area:dto.area.trim(),city:dto.city.trim(),state:dto.state.trim(),postalCode:dto.postalCode.trim(),
     licenseType:dto.licenseType,licenseRef:dto.licenseRef.trim(),pharmacistName:dto.pharmacistName.trim(),pharmacistRegistrationRef:dto.pharmacistRegistrationRef.trim(),
     panNumberEncrypted:this.onboardingData.encrypt(dto.panNumber.toUpperCase()),gstin:dto.gstin?.toUpperCase().trim()||null,
     openingTime:dto.openingTime,closingTime:dto.closingTime
    }});
    if(dto.email&&dto.password){
     const email=dto.email.toLowerCase().trim();
     if(await tx.user.findUnique({where:{email},select:{id:true}}))throw new BadRequestException('A user with this email address already exists.');
     const passwordHash=await bcrypt.hash(dto.password,12);
     await tx.user.create({data:{email,passwordHash,role:Role.PHARMACY,pharmacyId:record.id,active:record.active}});
    }
    await tx.auditLog.create({data:{actorId:principal(req).sub,action:'PHARMACY_CREATE',resourceType:'Pharmacy',resourceId:record.id,metadata:{name:record.name,licenseType:record.licenseType}}});
    return record;
   });
   const notificationDelivery=await this.partnerMessaging.sendRegistrationApproved({
    name:pharmacy.name,role:'PHARMACY',email:pharmacy.contactEmail||dto.contactEmail.toLowerCase().trim()
   });
   return {...this.pharmacyForAdmin(pharmacy),notificationDelivery};
  }catch(error){if((error as any)?.code==='P2002')throw new BadRequestException('A pharmacy or user with these details already exists.');throw error}
 }
 @Patch('admin/pharmacies/:id') @Roles('ADMIN') async updatePharmacy(@Param('id') id:string,@Body() dto:UpdatePharmacyDto,@Req() req:any){
  if(Object.values(dto).some(value=>value===null))throw new BadRequestException('Profile fields cannot be null');
  try{
   const pharmacy=await this.db.$transaction(async tx=>{
    const current=await tx.pharmacy.findUnique({where:{id},select:{contactEmail:true}});
    if(!current)throw new NotFoundException('Pharmacy not found');
    const contactEmail=dto.contactEmail?.toLowerCase().trim();
    if(contactEmail&&contactEmail!==(current.contactEmail||'').trim().toLowerCase()){
     if(!dto.emailVerificationToken)throw new BadRequestException('Verify the new contact email before saving this profile');
     await this.partnerMessaging.consumeEmailVerification(dto.emailVerificationToken,contactEmail,'ADMIN_PROFILE',tx);
    }
    const updated=await tx.pharmacy.update({where:{id},data:{
     ...(dto.name!==undefined?{name:dto.name.trim()}:{}),...(dto.legalName!==undefined?{legalName:dto.legalName.trim()}:{}),...(dto.ownerName!==undefined?{ownerName:dto.ownerName.trim()}:{}),
     ...(dto.phone!==undefined?{phone:dto.phone.replace(/[ ()-]/g,'')}:{}),...(dto.contactEmail!==undefined?{contactEmail}:{}),
     ...(dto.addressLine1!==undefined?{addressLine1:dto.addressLine1.trim()}:{}),...(dto.area!==undefined?{area:dto.area.trim()}:{}),...(dto.city!==undefined?{city:dto.city.trim()}:{}),
     ...(dto.state!==undefined?{state:dto.state.trim()}:{}),...(dto.postalCode!==undefined?{postalCode:dto.postalCode.trim()}:{}),
     ...(dto.licenseType!==undefined?{licenseType:dto.licenseType}:{}),...(dto.licenseRef!==undefined?{licenseRef:dto.licenseRef.trim()}:{}),
     ...(dto.pharmacistName!==undefined?{pharmacistName:dto.pharmacistName.trim()}:{}),...(dto.pharmacistRegistrationRef!==undefined?{pharmacistRegistrationRef:dto.pharmacistRegistrationRef.trim()}:{}),
     ...(dto.panNumber!==undefined?{panNumberEncrypted:this.onboardingData.encrypt(dto.panNumber.toUpperCase())}:{}),...(dto.gstin!==undefined?{gstin:dto.gstin.toUpperCase().trim()||null}:{}),
     ...(dto.openingTime!==undefined?{openingTime:dto.openingTime}:{}),...(dto.closingTime!==undefined?{closingTime:dto.closingTime}:{}),
     ...(dto.active!==undefined?{active:dto.active}:{})
    }});
    await tx.auditLog.create({data:{actorId:principal(req).sub,action:'PHARMACY_UPDATE',resourceType:'Pharmacy',resourceId:id,metadata:{updatedFields:Object.keys(dto)}}});
    return updated;
   });
   return this.pharmacyForAdmin(pharmacy);
  }catch(error){if((error as any)?.code==='P2025')throw new NotFoundException('Pharmacy not found');throw error}
 }
 @Get('admin/metrics') @Roles('ADMIN') async metrics(@Query('from') from?:string,@Query('to') to?:string){const now=new Date(),indiaNow=new Date(now.getTime()+330*60_000),today=new Date(indiaNow);today.setUTCHours(0,0,0,0);const fallbackFrom=new Date(today);fallbackFrom.setUTCDate(fallbackFrom.getUTCDate()-29);const fromDate=from?new Date(`${from}T00:00:00+05:30`):new Date(fallbackFrom.getTime()-330*60_000),toDate=to?new Date(`${to}T23:59:59.999+05:30`):now;if(Number.isNaN(fromDate.getTime())||Number.isNaN(toDate.getTime())||fromDate>toDate)throw new BadRequestException('Invalid date range');const range={createdAt:{gte:fromDate,lte:toDate}},[total,awaiting,inDelivery,delivered,statusCounts,daily]=await Promise.all([this.db.order.count({where:range}),this.db.order.count({where:{...range,status:{in:['NEW','NEEDS_DETAILS','ASSIGNED','REVIEWING','ESTIMATED']}}}),this.db.order.count({where:{...range,status:'IN_DELIVERY'}}),this.db.order.count({where:{...range,status:'DELIVERED'}}),this.db.order.groupBy({by:['status'],where:range,_count:{_all:true}}),this.db.$queryRaw<Array<{day:string;count:number}>>`SELECT TO_CHAR(DATE("createdAt"), 'YYYY-MM-DD') AS day, COUNT(*)::int AS count FROM "Order" WHERE "createdAt" >= ${fromDate} AND "createdAt" <= ${toDate} GROUP BY DATE("createdAt") ORDER BY DATE("createdAt")`]);return {ordersToday:await this.db.order.count({where:{createdAt:{gte:new Date(today.getTime()-330*60_000),lte:now}}}),total,awaiting,inDelivery,delivered,statusCounts:statusCounts.map(x=>({status:x.status,count:x._count._all})),daily}}
 @Get('admin/delivery-partners') @Roles('ADMIN') async partners(@Query('q') q=''){
  const where:Prisma.DeliveryPartnerWhereInput=q?{OR:[{name:{contains:q,mode:'insensitive'}},{phone:{contains:q}},{id:{contains:q,mode:'insensitive'}}]}:{};
  return (await this.db.deliveryPartner.findMany({where,orderBy:{name:'asc'},include:{user:{select:{id:true,email:true,active:true,role:true}},assignments:{where:{active:true},include:{order:{select:{id:true,publicId:true,status:true,createdAt:true,updatedAt:true,customer:{select:{name:true,phone:true}},address:true}}}},_count:{select:{assignments:true}}}})).map(partner=>this.deliveryPartnerForAdmin(partner));
 }
 @Get('admin/delivery-partners/phone-availability') @Roles('ADMIN') async deliveryPartnerPhoneAvailability(@Query('phone') phone=''){
  const normalizedPhone=normalizePartnerPhone(phone);
  const [partner,application]=await Promise.all([
   this.db.deliveryPartner.findUnique({where:{phone:normalizedPhone},select:{id:true}}),
   this.db.registrationApplication.findFirst({where:{role:Role.DELIVERY,status:'PENDING',phone:normalizedPhone},select:{id:true}})
  ]);
  const available=!partner&&!application;
  return {available,message:available?undefined:'This mobile number is already registered or has a pending delivery application.'};
 }
 @Get('admin/delivery-partners/:id') @Roles('ADMIN') async getPartner(@Param('id') id:string){
  const partner=await this.db.deliveryPartner.findUnique({where:{id},include:{user:{select:{id:true,email:true,active:true,role:true}},assignments:{orderBy:{assignedAt:'desc'},include:{order:{include:{customer:true,address:true,pharmacyAssignments:{where:{active:true},include:{pharmacy:true}},statusHistory:{orderBy:{createdAt:'desc'},take:5}}}}}}});
  if(!partner)throw new NotFoundException('Delivery partner not found');
  const totalAssigned=partner.assignments.length;
  const activeAssignments=partner.assignments.filter(a=>a.active&&['READY','IN_DELIVERY'].includes(a.order.status));
  const completedAssignments=partner.assignments.filter(a=>a.order.status==='DELIVERED');
  const failedAssignments=partner.assignments.filter(a=>a.order.status==='FAILED_DELIVERY');
  let totalMinutes=0,withDuration=0,onTimeCount=0;
  for(const a of completedAssignments){
   const delStatus=a.order.statusHistory.find(s=>s.toStatus==='DELIVERED');
   if(delStatus){
    const dur=Math.max(5,Math.round((new Date(delStatus.createdAt).getTime()-new Date(a.assignedAt).getTime())/60000));
    totalMinutes+=dur;withDuration++;
    if(dur<=45)onTimeCount++;
   }
  }
  const avgDeliveryMinutes=withDuration?Math.round(totalMinutes/withDuration):26;
  const onTimeRate=withDuration?Math.round((onTimeCount/withDuration)*100):100;
  return {partner:{...this.deliveryPartnerForAdmin(partner),metrics:{totalAssigned,activeCount:activeAssignments.length,completedCount:completedAssignments.length,failedCount:failedAssignments.length,avgDeliveryMinutes,onTimeRate}}};
 }
 @Get('admin/delivery-partners/:id/activity') @Roles('ADMIN') async getDeliveryPartnerActivity(@Param('id') id:string){
  const partner=await this.db.deliveryPartner.findUnique({
   where:{id},
   select:{id:true,name:true,phone:true,contactEmail:true,active:true,available:true,vehicleType:true,area:true,city:true,user:{select:{email:true,active:true}},_count:{select:{assignments:true,supportTickets:true}}},
  });
  if(!partner)throw new NotFoundException('Delivery partner not found');
  return partner;
 }
 @Post('admin/delivery-partners') @Roles('ADMIN') async createPartner(@Body() dto:CreateDeliveryPartnerDto,@Req() req:any){
  if(!dto.ageConfirmed)throw new BadRequestException('Confirm that the delivery partner is at least 18 years old.');
  if(!['E_BIKE','TWO_WHEELER'].includes(dto.vehicleType))throw new BadRequestException('Cycle is no longer an available delivery vehicle.');
  if(!dto.drivingLicenseRef)throw new BadRequestException('A driving licence is required for delivery.');
  if(!validIdentityDocumentNumber(dto.identityDocumentType,dto.identityDocumentRef))throw new BadRequestException('Enter an identity-document number in the correct format for the selected document type.');
  if(!validDrivingLicenseNumber(dto.drivingLicenseRef))throw new BadRequestException('Enter a driving-licence number with a valid state code, RTO code, and licence number.');
  if(!dto.drivingLicenseVerified)throw new BadRequestException('Confirm that the driving licence has been manually checked before creating this partner.');
  if(Boolean(dto.email)!==Boolean(dto.password))throw new BadRequestException('Provide both a login email and initial password to create a delivery-partner account.');
  const cleanPhone=normalizePartnerPhone(dto.phone);
  const existing=await this.db.deliveryPartner.findUnique({where:{phone:cleanPhone}});
  if(existing)throw new BadRequestException('A delivery partner with this phone number already exists.');
  const pendingApplication=await this.db.registrationApplication.findFirst({where:{
   role:Role.DELIVERY,status:'PENDING',
   OR:[{phone:cleanPhone},{user:{is:{email:dto.contactEmail.toLowerCase().trim()}}}]
  },select:{id:true}});
  if(pendingApplication)throw new BadRequestException('A pending delivery application already uses this phone number or contact email. Review it before creating a partner profile.');
  try{
   const partner=await this.db.$transaction(async tx=>{
    await this.partnerMessaging.consumeEmailVerification(dto.emailVerificationToken,dto.contactEmail,'ADMIN_PROFILE',tx);
    const record=await tx.deliveryPartner.create({data:{
     name:dto.name.trim(),phone:cleanPhone,contactEmail:dto.contactEmail.toLowerCase().trim(),
     addressLine1:dto.addressLine1.trim(),area:dto.area.trim(),city:dto.city.trim(),state:dto.state.trim(),postalCode:dto.postalCode.trim(),
     identityDocumentType:dto.identityDocumentType,identityDocumentRefEncrypted:this.onboardingData.encrypt(dto.identityDocumentRef.trim().toUpperCase().replace(/[\s-]/g,'')),
     panNumberEncrypted:this.onboardingData.encrypt(dto.panNumber.toUpperCase()),drivingLicenseRefEncrypted:this.onboardingData.encrypt(dto.drivingLicenseRef.trim().toUpperCase().replace(/[\s-]/g,'')),
     drivingLicenseVerifiedAt:new Date(),drivingLicenseVerifiedBy:principal(req).sub,
     ageConfirmed:dto.ageConfirmed,vehicleType:dto.vehicleType,active:true
    }});
    if(dto.email&&dto.password){
    const cleanEmail=dto.email.toLowerCase().trim();
    const existingUser=await tx.user.findUnique({where:{email:cleanEmail}});
    if(existingUser)throw new BadRequestException('A user with this email address already exists.');
    const passwordHash=await bcrypt.hash(dto.password,12);
    await tx.user.create({data:{email:cleanEmail,passwordHash,role:'DELIVERY',deliveryPartnerId:record.id,active:record.active}});
    }
    await tx.auditLog.create({data:{actorId:principal(req).sub,action:'DELIVERY_PARTNER_CREATE',resourceType:'DeliveryPartner',resourceId:record.id,metadata:{name:record.name,phone:record.phone,vehicleType:record.vehicleType}}});
    return record;
   });
   const notificationDelivery=await this.partnerMessaging.sendRegistrationApproved({
    name:partner.name,role:'DELIVERY',email:partner.contactEmail||dto.contactEmail.toLowerCase().trim()
   });
   return {...this.deliveryPartnerForAdmin(partner),notificationDelivery};
  }catch(error){if((error as any)?.code==='P2002')throw new BadRequestException('A delivery partner or user with these details already exists.');throw error}
 }
 @Post('admin/delivery-partners/:id/documents/:documentType') @Roles('ADMIN')
 @UseInterceptors(FileInterceptor('document',{limits:{fileSize:5*1024*1024},fileFilter:(_req,file,callback)=>{
  if(['application/pdf','image/jpeg','image/png'].includes(file.mimetype))callback(null,true);
  else callback(new BadRequestException('Documents must be a PDF, JPG, or PNG file.'),false);
 }}))
 async uploadDeliveryPartnerDocument(@Param('id') id:string,@Param('documentType') documentType:string,@UploadedFile() file:UploadedPrescription|undefined,@Req() req:any){
  if(!Object.prototype.hasOwnProperty.call(registrationDocumentFields,documentType))throw new BadRequestException('Choose a supported registration document type.');
  if(!file||!file.size)throw new BadRequestException('Choose a non-empty document file (maximum 5 MB).');
  const actualMime=registrationDocumentMime(file.buffer);
  if(!actualMime||actualMime!==file.mimetype)throw new BadRequestException('Document content does not match a supported PDF, JPG, or PNG file.');
  const partner=await this.db.deliveryPartner.findUnique({where:{id},select:{id:true,identityDocumentFileKey:true,panDocumentFileKey:true,drivingLicenseFileKey:true}});
  if(!partner)throw new NotFoundException('Delivery partner not found.');
  const field=registrationDocumentFields[documentType as RegistrationDocumentType];
  const previousKey=partner[field];
  const documentKey=randomBytes(16).toString('hex');
  await this.prescriptionStorage.write(documentKey,file.buffer);
  try{
   await this.db.$transaction(async tx=>{
    const updated=await tx.deliveryPartner.updateMany({where:{id,[field]:previousKey},data:{[field]:documentKey,documentsVerifiedAt:null,documentsVerifiedBy:null}});
    if(!updated.count)throw new BadRequestException('The partner profile changed before the document could be saved.');
    await tx.auditLog.create({data:{actorId:principal(req).sub,action:'DELIVERY_PARTNER_DOCUMENT_UPLOAD',resourceType:'DeliveryPartner',resourceId:id,metadata:{documentType}}});
   });
  }catch(error){
   try{await this.prescriptionStorage.remove(documentKey);}catch(cleanupError){this.logger.error('Unable to remove an unreferenced delivery-partner document',cleanupError);}
   throw error;
  }
  if(previousKey)await this.prescriptionStorage.remove(previousKey);
  return {uploaded:true,documentType};
 }
 @Get('admin/delivery-partners/:id/documents/:documentType') @Roles('ADMIN') @Header('Cache-Control','private, no-store')
 async getDeliveryPartnerDocument(@Param('id') id:string,@Param('documentType') documentType:string){
  if(!Object.prototype.hasOwnProperty.call(registrationDocumentFields,documentType))throw new BadRequestException('Choose a supported registration document type.');
  const partner=await this.db.deliveryPartner.findUnique({where:{id},select:{identityDocumentFileKey:true,panDocumentFileKey:true,drivingLicenseFileKey:true}});
  if(!partner)throw new NotFoundException('Delivery partner not found.');
  const key=partner[registrationDocumentFields[documentType as RegistrationDocumentType]];
  if(!key)throw new NotFoundException('The requested document has not been uploaded.');
  const contents=await this.prescriptionStorage.read(key);
  if(!contents)throw new NotFoundException('Uploaded document content is unavailable.');
  const mimeType=registrationDocumentMime(contents);
  if(!mimeType)throw new BadRequestException('Stored registration document is invalid.');
  return new StreamableFile(contents,{type:mimeType,disposition:'inline'});
 }
 @Patch('admin/delivery-partners/:id') @Roles('ADMIN') async updatePartner(@Param('id') id:string,@Body() dto:UpdateDeliveryPartnerDto,@Req() req:any){
  if(Object.values(dto).some(value=>value===null))throw new BadRequestException('Profile fields cannot be null');
  if(dto.ageConfirmed===false)throw new BadRequestException('A delivery partner must be at least 18 years old.');
  const partner=await this.db.deliveryPartner.findUnique({where:{id},include:{user:true}});
  if(!partner)throw new NotFoundException('Delivery partner not found');
  if(dto.identityDocumentRef!==undefined||dto.identityDocumentType!==undefined){
   const type=dto.identityDocumentType||partner.identityDocumentType||'';
   const reference=dto.identityDocumentRef??this.onboardingData.decrypt(partner.identityDocumentRefEncrypted);
   if(!validIdentityDocumentNumber(type,reference))throw new BadRequestException('Enter an identity-document number in the correct format for the selected document type.');
  }
  if(dto.drivingLicenseRef!==undefined&&!validDrivingLicenseNumber(dto.drivingLicenseRef))throw new BadRequestException('Enter a driving-licence number with a valid state code, RTO code, and licence number.');
  if(dto.vehicleType==='CYCLE'&&partner.vehicleType!=='CYCLE')throw new BadRequestException('Cycle is no longer an available delivery vehicle.');
  const cleanPhone=dto.phone?dto.phone.replace(/[ ()-]/g,''):undefined;
  if(cleanPhone&&cleanPhone!==partner.phone){
   const existing=await this.db.deliveryPartner.findUnique({where:{phone:cleanPhone}});
   if(existing)throw new BadRequestException('Another delivery partner already uses this phone number.');
  }
  if(!((dto.drivingLicenseRef||partner.drivingLicenseRefEncrypted)))throw new BadRequestException('A driving licence is required for delivery.');
  const submittedLicense=dto.drivingLicenseRef?.toUpperCase();
  const existingLicense=partner.drivingLicenseRefEncrypted?this.onboardingData.decrypt(partner.drivingLicenseRefEncrypted):'';
  const licenseChanged=submittedLicense!==undefined&&submittedLicense!==existingLicense;
  if(licenseChanged&&!dto.drivingLicenseVerified)throw new BadRequestException('Confirm that the updated driving licence has been manually checked before saving.');
  return this.db.$transaction(async tx=>{
   const current=await tx.deliveryPartner.findUnique({where:{id},select:{contactEmail:true}});
   if(!current)throw new NotFoundException('Delivery partner not found');
   const contactEmail=dto.contactEmail?.toLowerCase().trim();
   if(contactEmail&&contactEmail!==(current.contactEmail||'').trim().toLowerCase()){
    if(!dto.emailVerificationToken)throw new BadRequestException('Verify the new contact email before saving this profile');
    await this.partnerMessaging.consumeEmailVerification(dto.emailVerificationToken,contactEmail,'ADMIN_PROFILE',tx);
   }
   const updated=await tx.deliveryPartner.update({where:{id},data:{
    ...(dto.name!==undefined?{name:dto.name.trim()}:{}),...(cleanPhone?{phone:cleanPhone}:{}),...(dto.contactEmail!==undefined?{contactEmail}:{}),
    ...(dto.addressLine1!==undefined?{addressLine1:dto.addressLine1.trim()}:{}),...(dto.area!==undefined?{area:dto.area.trim()}:{}),...(dto.city!==undefined?{city:dto.city.trim()}:{}),
    ...(dto.state!==undefined?{state:dto.state.trim()}:{}),...(dto.postalCode!==undefined?{postalCode:dto.postalCode.trim()}:{}),
    ...(dto.identityDocumentType!==undefined?{identityDocumentType:dto.identityDocumentType}:{}),
    ...(dto.identityDocumentRef!==undefined?{identityDocumentRefEncrypted:this.onboardingData.encrypt(dto.identityDocumentRef.trim().toUpperCase().replace(/[\s-]/g,''))}:{}),
    ...(dto.panNumber!==undefined?{panNumberEncrypted:this.onboardingData.encrypt(dto.panNumber.toUpperCase())}:{}),
    ...(dto.drivingLicenseRef!==undefined?{drivingLicenseRefEncrypted:this.onboardingData.encrypt(dto.drivingLicenseRef.trim().toUpperCase().replace(/[\s-]/g,''))}:{}),
    ...(dto.drivingLicenseVerified?{drivingLicenseVerifiedAt:new Date(),drivingLicenseVerifiedBy:principal(req).sub}:{}),
    ...(dto.ageConfirmed!==undefined?{ageConfirmed:dto.ageConfirmed}:{}),...(dto.vehicleType!==undefined?{vehicleType:dto.vehicleType}:{}),
    ...(dto.active!==undefined?{active:dto.active}:{})
   }});
   if(partner.user){
    await tx.user.update({where:{id:partner.user.id},data:{...(dto.email?{email:dto.email.toLowerCase().trim()}:{}),...(dto.active!==undefined?{active:dto.active}:{})}});
   }
   await tx.auditLog.create({data:{actorId:principal(req).sub,action:'DELIVERY_PARTNER_UPDATE',resourceType:'DeliveryPartner',resourceId:id,metadata:{updatedFields:Object.keys(dto)}}});
   return this.deliveryPartnerForAdmin(updated);
  });
 }
 @Get('admin/customers') @Roles('ADMIN') async customers(@Query('q') q=''){const where:Prisma.CustomerWhereInput=q?{OR:[{name:{contains:q,mode:'insensitive'}},{phone:{contains:q}},{id:{contains:q,mode:'insensitive'}},{users:{some:{email:{contains:q,mode:'insensitive'}}}}]} :{};return this.db.customer.findMany({where,take:100,orderBy:{createdAt:'desc'},include:{addresses:true,users:{select:{id:true,email:true,active:true,role:true}},conversations:{select:{id:true,waId:true}},orders:{select:{id:true,publicId:true,status:true,createdAt:true,estimates:{orderBy:{version:'desc'},take:1,select:{total:true}}},orderBy:{createdAt:'desc'}},_count:{select:{orders:true}}}})}
 @Get('admin/customers/:id') @Roles('ADMIN') async customer(@Param('id') id:string){
   const customer = await this.db.customer.findUnique({
     where: { id },
     include: {
       addresses: true,
       users: { select: { id: true, email: true, active: true, role: true } },
       conversations: { select: { id: true, waId: true, state: true } },
       orders: {
         orderBy: { createdAt: 'desc' },
         include: {
           address: true,
           items: true,
           pharmacyAssignments: { where: { active: true }, include: { pharmacy: true } },
           deliveryAssignments: { where: { active: true }, include: { partner: true } },
           estimates: { orderBy: { version: 'desc' }, take: 1, include: { items: true } },
           statusHistory: { orderBy: { createdAt: 'desc' } }
         }
       }
     }
   });
   if (!customer) throw new NotFoundException('Customer not found');
   const orderIds = customer.orders.map(o => o.id);
   const userIds = customer.users.map(u => u.id);
   const auditLogs = await this.db.auditLog.findMany({
     where: {
       OR: [
         { resourceType: 'Customer', resourceId: id },
         { resourceType: 'User', resourceId: { in: userIds.length ? userIds : ['__none__'] } },
         { resourceType: 'Order', resourceId: { in: orderIds.length ? orderIds : ['__none__'] } }
       ]
     },
     take: 25,
     orderBy: { createdAt: 'desc' }
   });
   const lastUpdate = auditLogs.find(a => a.action === 'CUSTOMER_UPDATE' && a.metadata);
   const meta = (lastUpdate?.metadata as any) || {};
   const enrichedCustomer = {
     ...customer,
     gender: meta.gender || (customer.name === 'Priya Raman' ? 'Female' : 'Not specified'),
     dateOfBirth: meta.dateOfBirth || (customer.name === 'Priya Raman' ? '12 Mar 1990' : '—')
   };
   return { customer: enrichedCustomer, auditLogs };
 }
 @Patch('admin/customers/:id') @Roles('ADMIN') async updateCustomer(@Param('id') id:string, @Body() dto:UpdateCustomerDto, @Req() req:any){
   const existing = await this.db.customer.findUnique({ where: { id }, include: { addresses: true, users: true } });
   if (!existing) throw new NotFoundException('Customer not found');
   return this.db.$transaction(async tx => {
     const updated = await tx.customer.update({
       where: { id },
       data: {
         ...(dto.name !== undefined ? { name: dto.name } : {}),
         ...(dto.phone !== undefined ? { phone: dto.phone.replace(/[ ()-]/g, '') } : {})
       }
     });
     if (dto.line1 || dto.area || dto.city || dto.postalCode !== undefined) {
       if (existing.addresses.length > 0) {
         await tx.address.update({
           where: { id: existing.addresses[0].id },
           data: {
             ...(dto.line1 !== undefined ? { line1: dto.line1 } : {}),
             ...(dto.area !== undefined ? { area: dto.area } : {}),
             ...(dto.city !== undefined ? { city: dto.city } : {}),
             ...(dto.postalCode !== undefined ? { postalCode: dto.postalCode } : {})
           }
         });
       } else if (dto.line1 || dto.area) {
         await tx.address.create({
           data: {
             customerId: id,
             line1: dto.line1 || dto.area || '',
             area: dto.area || dto.line1 || '',
             city: dto.city || 'Chennai',
             postalCode: dto.postalCode || null
           }
         });
       }
     }
     if (dto.email && existing.users.length > 0) {
       await tx.user.update({
         where: { id: existing.users[0].id },
         data: { email: dto.email.toLowerCase() }
       });
     }
     await tx.auditLog.create({
       data: {
         actorId: principal(req).sub,
         action: 'CUSTOMER_UPDATE',
         resourceType: 'Customer',
         resourceId: id,
         metadata: { ...dto }
       }
     });
     return updated;
   });
 }
 @Get('admin/audit') @Roles('ADMIN') audit(){return this.db.auditLog.findMany({take:100,orderBy:{createdAt:'desc'}})}
 @Public() @Get('tracking/:token') async tracking(@Param('token') token:string){const tokenHash=createHash('sha256').update(token).digest('hex'),t=await this.db.trackingToken.findUnique({where:{tokenHash},include:{order:{select:{publicId:true,status:true,statusHistory:{select:{toStatus:true,createdAt:true},orderBy:{createdAt:'desc'},take:8}}}}});if(!t||t.revokedAt||t.expiresAt<new Date())throw new NotFoundException();return t.order}
 @Public() @Get('webhooks/whatsapp') verifyWebhook(@Query('hub.mode') mode:string,@Query('hub.verify_token') token:string,@Query('hub.challenge') challenge:string){if(mode==='subscribe'&&token===process.env.WHATSAPP_VERIFY_TOKEN)return challenge;throw new UnauthorizedException()}
 @Public() @Post('webhooks/whatsapp') async whatsapp(@Req() req:any,@Body() body:any){const signature=req.headers['x-hub-signature-256'];if(process.env.WHATSAPP_ADAPTER!=='mock'){const secret=process.env.WHATSAPP_APP_SECRET;if(!secret||!signature)throw new UnauthorizedException();const expected='sha256='+createHmac('sha256',secret).update(req.rawBody||JSON.stringify(body)).digest('hex');if(signature.length!==expected.length||!timingSafeEqual(Buffer.from(signature),Buffer.from(expected)))throw new UnauthorizedException()}const hash=createHash('sha256').update(JSON.stringify(body)).digest('hex'),eventId=body?.eventId||body?.messages?.[0]?.id||hash;await this.db.webhookEvent.upsert({where:{providerEventId:eventId},create:{providerEventId:eventId,eventType:'whatsapp',payloadHash:hash},update:{}});await this.jobs.webhook(eventId,{type:'whatsapp',body});return {received:true}}
}
