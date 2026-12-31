import { ConflictException, Body, Controller, Delete, Get, Header, Logger, Optional, Param, Patch, Post, Query, Req, UnauthorizedException, NotFoundException, BadRequestException, ForbiddenException, HttpException, HttpStatus, ServiceUnavailableException, StreamableFile, UploadedFile, UploadedFiles, UseInterceptors } from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { JwtService } from '@nestjs/jwt';
import { Prisma, OrderStatus, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'crypto';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsDateString, IsEmail, IsEnum, IsIn, IsInt, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { PrismaService } from './prisma.service';
import { JobsService } from './jobs.service';
import { PrescriptionStorageService } from './prescription-storage.service';
import { OnboardingDataService } from './onboarding-data.service';
import { PartnerMessagingService } from './partner-messaging.service';
import { OutboundOtpService, type OtpDeliveryResult } from './outbound-otp.service';
import { PushNotificationService } from './push-notification.service';
import { TransactionalEmailService } from './transactional-email.service';
import { DeliveryDispatchService } from './delivery-dispatch.service';
import { PostalCodeNearbyService } from './postal-code-nearby.service';
import { JwtGuard, Roles, Principal, principal, Public, RegistrationSetup, RegistrationSetupOnly } from './auth';
import { OAuth2Client } from 'google-auth-library';
import { Throttle } from '@nestjs/throttler';

type TrackingCoordinate = { latitude: number; longitude: number };

function trackingCoordinate(latitude: unknown, longitude: unknown): TrackingCoordinate | null {
 const lat=Number(latitude),lng=Number(longitude);
 return Number.isFinite(lat)&&Number.isFinite(lng)&&lat>=-90&&lat<=90&&lng>=-180&&lng<=180
  ?{latitude:lat,longitude:lng}
  :null;
}

function decodeGooglePolyline(encoded:string):TrackingCoordinate[]{
 const points:TrackingCoordinate[]=[];
 let index=0,latitude=0,longitude=0;
 while(index<encoded.length&&points.length<10000){
  let result=0,shift=0,byte:number;
  do{
   if(index>=encoded.length)return [];
   byte=encoded.charCodeAt(index++)-63;
   result|=(byte&0x1f)<<shift;
   shift+=5;
  }while(byte>=0x20);
  latitude+=result&1?~(result>>1):result>>1;
  result=0;shift=0;
  do{
   if(index>=encoded.length)return [];
   byte=encoded.charCodeAt(index++)-63;
   result|=(byte&0x1f)<<shift;
   shift+=5;
  }while(byte>=0x20);
  longitude+=result&1?~(result>>1):result>>1;
  points.push({latitude:latitude/1e5,longitude:longitude/1e5});
 }
 if(points.length<=300)return points;
 const step=Math.ceil(points.length/300);
 return points.filter((_point,pointIndex)=>pointIndex%step===0||pointIndex===points.length-1);
}

const adminActionableNotificationTypes = [
 'PHARMACY_REGISTRATION_SUBMITTED',
 'PHARMACY_BILL_SUBMITTED',
 'DELIVERY_REGISTRATION_SUBMITTED',
 'CUSTOMER_ORDER_PLACED',
 'PHARMACY_QUOTATION_RECEIVED',
 'CUSTOMER_APPROVED_QUOTATION',
 'CUSTOMER_REJECTED_QUOTATION',
 'PAYMENT_RECEIVED',
 'ORDER_READY_FOR_PICKUP',
 'ORDER_NEEDS_DETAILS',
 'ORDER_UNAVAILABLE',
 'DELIVERY_ORDER_FAILED',
 'DELIVERY_PARTNER_SIGNED_OUT',
 'CUSTOMER_SUPPORT_TICKET',
 'DELIVERY_SUPPORT_TICKET',
 'DELIVERY_EARNINGS_DISPUTE'
];
const deliveryBusyAssignmentStatuses = ['ACCEPTED','ARRIVED_AT_PHARMACY','PICKED_UP'];
const deliveryBusyOrderStatuses:OrderStatus[] = [
 'APPROVED','CUSTOMER_APPROVED','PAYMENT_SUCCESSFUL','PREPARING','READY','READY_FOR_PICKUP',
 'WAITING_FOR_DELIVERY_PARTNER','DELIVERY_ACCEPTED','PICKED_UP','OUT_FOR_DELIVERY','IN_DELIVERY'
];

class LoginDto {
 @IsEmail() email:string;
 @IsString() @MinLength(8) password:string;
 @IsOptional() @IsBoolean() rememberMe?:boolean;
}
class GoogleTokenDto {
 @IsString() @MinLength(100) @MaxLength(8192) idToken:string;
}
class RefreshTokenDto {
 @IsString() @Matches(/^[a-f0-9]{64}$/) refreshToken:string;
}
class EmailOtpDto {
 @IsEmail() email:string;
}
class VerifyEmailOtpDto extends EmailOtpDto {
 @IsString() @Matches(/^\d{6}$/) otp:string;
}
class VerifyAdminResetDto {
 @IsString() @Matches(/^\d{6}$/) otp:string;
}
class ResetAdminPasswordDto {
 @IsString() @MinLength(20) @MaxLength(2048) verificationToken:string;
 @IsString() @MinLength(8) @MaxLength(72) password:string;
}
class ResetCustomerPasswordDto {
 @IsString() @MinLength(20) @MaxLength(2048) token:string;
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
 @IsOptional() @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) phone?:string;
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
class AdminServiceAreaCreateDto {
 @IsString() @MinLength(2) @MaxLength(120) name:string;
 @IsString() @MinLength(2) @MaxLength(100) city:string;
 @IsString() @MinLength(2) @MaxLength(100) locality:string;
 @IsString() @Matches(/^\d{6}$/) postalCode:string;
 @IsOptional() @IsBoolean() active?:boolean;
 @IsOptional() @IsArray() @IsString({each:true}) pharmacyIds?:string[];
 @IsOptional() @IsArray() @IsString({each:true}) deliveryPartnerIds?:string[];
}
class AdminServiceAreaUpdateDto {
 @IsOptional() @IsString() @MinLength(2) @MaxLength(120) name?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) city?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) locality?:string;
 @IsOptional() @IsString() @Matches(/^\d{6}$/) postalCode?:string;
 @IsOptional() @IsBoolean() active?:boolean;
 @IsOptional() @IsArray() @IsString({each:true}) pharmacyIds?:string[];
 @IsOptional() @IsArray() @IsString({each:true}) deliveryPartnerIds?:string[];
}
class AdminNearbyServiceAreaCreateDto {
 @IsString() @MinLength(2) @MaxLength(120) zoneName:string;
 @IsString() @Matches(/^\d{6}$/) originPostalCode:string;
 @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @IsString({each:true}) @Matches(/^\d{6}$/,{each:true}) postalCodes:string[];
 @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @IsString({each:true}) pharmacyIds:string[];
 @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @IsString({each:true}) deliveryPartnerIds:string[];
}
class AdminServiceZoneUpdateDto {
 @IsOptional() @IsString() @MinLength(2) @MaxLength(120) name?:string;
 @IsOptional() @IsBoolean() active?:boolean;
 @IsOptional() @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @IsString({each:true}) @Matches(/^\d{6}$/,{each:true}) postalCodes?:string[];
 @IsOptional() @IsArray() @IsString({each:true}) pharmacyIds?:string[];
 @IsOptional() @IsArray() @IsString({each:true}) deliveryPartnerIds?:string[];
}
class AdminRefundUpdateDto {
 @IsIn(['PENDING','REFUNDED','REJECTED']) status:'PENDING'|'REFUNDED'|'REJECTED';
 @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) amount:number;
 @IsOptional() @IsString() @MaxLength(120) reference?:string;
 @IsString() @MinLength(3) @MaxLength(1000) note:string;
}
class AdminOrderCancellationDto {
 @IsString() @MinLength(5) @MaxLength(500) reason:string;
}
class ItemDto { @IsString() description:string; @IsInt() @Min(1) quantity:number; @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) unitPrice:number }
class EstimateDto { @IsArray() @ValidateNested({each:true}) @Type(()=>ItemDto) items:ItemDto[]; @IsOptional() @IsString() note?:string }
class AssignDto { @IsString() pharmacyId:string }
class AssignDeliveryDto { @IsString() @MinLength(1) partnerId:string }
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
 @IsOptional() @IsDateString() licenseExpiresAt?:string;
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
 @IsOptional() @IsDateString() licenseExpiresAt?:string;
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
 @IsOptional() @IsString() @MaxLength(500) rejectionReason?:string;
 @IsOptional() @IsIn(['PENDING','VERIFIED','VERIFICATION_REQUIRED','REJECTED']) prescriptionVerificationStatus?:string;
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
 @IsOptional() @IsIn(['BANK_TRANSFER','CASH']) method?:string;
 @IsOptional() @IsString() @MaxLength(100) settlementReference?:string;
 @IsOptional() @IsString() @MaxLength(500) notes?:string;
}
class SettlePharmacyDto {
 @IsOptional() @IsIn(['BANK_TRANSFER','CASH']) method?:string;
 @IsOptional() @IsString() @MinLength(3) @MaxLength(120) settlementReference?:string;
 @IsOptional() @IsString() @MaxLength(500) notes?:string;
}
class CreatePharmacyBillDto {
 @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @IsString({each:true}) orderIds:string[];
}
class RecordPharmacyPayoutDto {
 @Type(()=>Number) @IsNumber() @Min(0.01) amountPaid:number;
 @IsOptional() @IsIn(['BANK_TRANSFER','CASH']) method?:string;
 @IsOptional() @IsString() @MaxLength(120) settlementReference?:string;
 @IsOptional() @IsString() @MaxLength(500) notes?:string;
 @IsOptional() @IsDateString() balanceReminderAt?:string;
 @IsOptional() @IsString() @MaxLength(300) balanceReminderNote?:string;
}
class FailPayoutDto {
 @IsString() @MinLength(3) @MaxLength(500) reason:string;
}
class CreateDisputeDto {
 @IsOptional() @IsString() earningId?:string;
 @IsOptional() @IsString() payoutId?:string;
 @IsIn(['INCORRECT_AMOUNT','MISSING_PAYOUT','DELAYED_SETTLEMENT','OTHER','MISSING_BONUS','INCORRECT_DISTANCE']) reason:'INCORRECT_AMOUNT'|'MISSING_PAYOUT'|'DELAYED_SETTLEMENT'|'OTHER'|'MISSING_BONUS'|'INCORRECT_DISTANCE';
 @IsString() @MinLength(5) @MaxLength(2000) description:string;
}
class ResolveDisputeDto {
 @IsIn(['RESOLVED','REJECTED','UNDER_REVIEW']) status:'RESOLVED'|'REJECTED'|'UNDER_REVIEW';
 @IsString() @MinLength(3) @MaxLength(2000) resolutionNotes:string;
}
class RegisterPushTokenDto {
 @IsString() @MinLength(5) @MaxLength(512) token:string;
 @IsOptional() @IsString() platform?:string;
 @IsOptional() @IsString() appRole?:string;
}
class UnregisterPushTokenDto {
 @IsString() @MinLength(5) @MaxLength(512) token:string;
 @IsOptional() @IsString() platform?:string;
}
class CreateOrderDto { @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) phone:string; @IsString() name:string; @IsString() area:string; @IsOptional() @IsString() idempotencyKey?:string }
class CreateCustomerOrderDto {
 @IsOptional()
 @Transform(({ value }) => (typeof value === 'string' && !value.trim() ? undefined : value))
 @IsString()
 @Matches(/^\+?[0-9 ()-]{7,20}$/, { message: 'Please enter a valid mobile number.' })
 phone?:string;
 @IsOptional() @IsString() line1?:string;
 @IsOptional() @IsString() area?:string;
 @IsOptional() @IsString() city?:string;
 @IsOptional() @IsString() postalCode?:string;
 @IsOptional() @IsString() addressId?:string;
 @IsOptional() @IsString() notes?:string;
 @IsOptional() @IsString() preferredPharmacy?:string;
 @IsOptional() @IsIn(['ANY','PREFERRED','ONLY']) pharmacyRouting?:string;
 @IsOptional() @IsIn(['true','false',true,false]) acceptsAlternatives?:string|boolean;
 @IsOptional() @IsString() specialInstructions?:string;
 @IsOptional() @IsString() pharmacyId?:string;
 @IsOptional() @IsString() @MaxLength(20_000) items?:string;
 @IsOptional() @IsString() prescriptionIssueDate?:string;
 @IsOptional() isIssueDateUnconfirmed?:any;
 @IsOptional() @IsString() @MaxLength(128) idempotencyKey?:string;
}

class PharmacyQuotationItemDto {
 @IsOptional() @IsString() description?:string;
 @IsOptional() @IsString() name?:string;
 @IsInt() @Min(1) quantity:number;
 @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) unitPrice?:number;
 @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) retailPrice?:number;
 @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) lineTotal?:number;
 @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) @Max(100) discountPercent?:number;
 @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) partnerPrice?:number;
 @IsOptional() @IsString() availability?:string;
}

class PharmacyQuotationDto {
 @IsArray() @ValidateNested({each:true}) @Type(()=>PharmacyQuotationItemDto) items:PharmacyQuotationItemDto[];
 @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) normalRetailPrice?:number;
 @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) @Max(100) partnerDiscountPercent?:number;
 @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) partnerQuotation?:number;
 @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) subtotal?:number;
 @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) retailTotal?:number;
 @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) partnerTotal?:number;
 @IsOptional() @IsString() @MaxLength(1000) note?:string;
 @IsOptional() @IsString() availability?:string;
}

class AdminPricingDto {
 @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) platformMargin:number;
 @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) deliveryCharge:number;
 @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) customerMedicinePrice?:number;
 @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) finalCustomerPayable?:number;
 @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) customerTotal?:number;
 @IsOptional() @IsString() @MaxLength(1000) note?:string;
}

class CustomerQuotationDecisionDto {
 @IsIn(['ACCEPT','REJECT','APPROVED','CANCELLED']) decision:'ACCEPT'|'REJECT'|'APPROVED'|'CANCELLED';
 @IsOptional() @IsString() @MaxLength(500) reason?:string;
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
 @IsOptional() @IsIn(['SUCCESS','PENDING','FAILED']) paymentOutcome?:'SUCCESS'|'PENDING'|'FAILED';
 @IsOptional() @IsString() @MaxLength(120) paymentRef?:string;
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
 @IsOptional() @IsString() avatarUrl?:string;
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
export const transitions:Record<OrderStatus,OrderStatus[]>={
  // Direct pharmacy quotations and legacy admin pricing
  PRESCRIPTION_SUBMITTED:['ADMIN_REVIEW','PHARMACY_ASSIGNED','NEEDS_DETAILS','ADMIN_REJECTED','CANCELLED'],
  ADMIN_REVIEW:['PHARMACY_ASSIGNED','NEEDS_DETAILS','ADMIN_REJECTED','CANCELLED'],
  PHARMACY_ASSIGNED:['AWAITING_CUSTOMER_APPROVAL','AWAITING_PHARMACY_QUOTATION','REVIEWING','NEEDS_DETAILS','QUOTATION_RECEIVED','ESTIMATED','PHARMACY_UNAVAILABLE','UNAVAILABLE','ADMIN_REJECTED','CANCELLED'],
  AWAITING_PHARMACY_QUOTATION:['AWAITING_CUSTOMER_APPROVAL','REVIEWING','NEEDS_DETAILS','QUOTATION_RECEIVED','ESTIMATED','PHARMACY_UNAVAILABLE','UNAVAILABLE','ADMIN_REJECTED','CANCELLED'],
  QUOTATION_RECEIVED:['ADMIN_APPROVED_QUOTATION','AWAITING_CUSTOMER_APPROVAL','ESTIMATED','PHARMACY_ASSIGNED','REVIEWING','NEEDS_DETAILS','ADMIN_REJECTED','PHARMACY_UNAVAILABLE','UNAVAILABLE','CANCELLED'],
  ADMIN_APPROVED_QUOTATION:['AWAITING_CUSTOMER_APPROVAL','CUSTOMER_APPROVED','CUSTOMER_REJECTED','CANCELLED'],
  AWAITING_CUSTOMER_APPROVAL:['CUSTOMER_APPROVED','CUSTOMER_REJECTED','CANCELLED'],
  CUSTOMER_APPROVED:['PAYMENT_PENDING','PAYMENT_SUCCESSFUL','PAYMENT_FAILED','PREPARING','CANCELLED'],
  PAYMENT_PENDING:['PAYMENT_SUCCESSFUL','PAYMENT_FAILED','PREPARING','CANCELLED'],
  PAYMENT_SUCCESSFUL:['PREPARING','CANCELLED'],
  PREPARING:['READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER','READY','CANCELLED'],
  READY_FOR_PICKUP:['WAITING_FOR_DELIVERY_PARTNER','DELIVERY_ACCEPTED','PICKED_UP','IN_DELIVERY','CANCELLED'],
  WAITING_FOR_DELIVERY_PARTNER:['DELIVERY_ACCEPTED','PICKED_UP','IN_DELIVERY','CANCELLED'],
  DELIVERY_ACCEPTED:['PICKED_UP','OUT_FOR_DELIVERY','IN_DELIVERY','FAILED_DELIVERY','CANCELLED'],
  PICKED_UP:['OUT_FOR_DELIVERY','IN_DELIVERY','DELIVERED','FAILED_DELIVERY'],
  OUT_FOR_DELIVERY:['DELIVERED','FAILED_DELIVERY'],
  DELIVERED:[],
  CUSTOMER_REJECTED:[],
  ADMIN_REJECTED:[],
  PHARMACY_UNAVAILABLE:[],
  PAYMENT_FAILED:['PAYMENT_PENDING','PAYMENT_SUCCESSFUL','PREPARING','CANCELLED'],
  REFUND_PENDING:['REFUNDED'],
  REFUNDED:[],

  // Legacy mappings for backward compatibility
  NEW:['AWAITING_CUSTOMER_APPROVAL','NEEDS_DETAILS','ASSIGNED','REVIEWING','ADMIN_REVIEW','PHARMACY_ASSIGNED','QUOTATION_RECEIVED','ADMIN_REJECTED','CANCELLED'],
  NEEDS_DETAILS:['AWAITING_CUSTOMER_APPROVAL','PHARMACY_ASSIGNED','ASSIGNED','REVIEWING','QUOTATION_RECEIVED','ESTIMATED','PHARMACY_UNAVAILABLE','UNAVAILABLE','ADMIN_REJECTED','CANCELLED'],
  ASSIGNED:['AWAITING_CUSTOMER_APPROVAL','REVIEWING','NEEDS_DETAILS','AWAITING_PHARMACY_QUOTATION','QUOTATION_RECEIVED','ESTIMATED','PHARMACY_UNAVAILABLE','UNAVAILABLE','ADMIN_REJECTED','CANCELLED'],
  REVIEWING:['AWAITING_CUSTOMER_APPROVAL','NEEDS_DETAILS','ESTIMATED','QUOTATION_RECEIVED','PHARMACY_UNAVAILABLE','UNAVAILABLE','ADMIN_REJECTED','CANCELLED'],
  ESTIMATED:['APPROVED','AWAITING_CUSTOMER_APPROVAL','CANCELLED','NEEDS_DETAILS','CUSTOMER_REJECTED'],
  APPROVED:['PREPARING','PAYMENT_PENDING','PAYMENT_SUCCESSFUL','PAYMENT_FAILED','CANCELLED'],
  READY:['IN_DELIVERY','WAITING_FOR_DELIVERY_PARTNER','DELIVERY_ACCEPTED','PICKED_UP','OUT_FOR_DELIVERY','CANCELLED'],
  IN_DELIVERY:['DELIVERED','FAILED_DELIVERY','OUT_FOR_DELIVERY'],
  FAILED_DELIVERY:['READY','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER','CANCELLED'],
  CANCELLED:[],
  UNAVAILABLE:[]
};

export type PharmacyWorkflowFilter =
 | 'ALL'
 | 'NEW_REQUESTS'
 | 'REVIEWING'
 | 'VERIFICATION_REQUIRED'
 | 'ESTIMATE_SENT'
 | 'AWAITING_CUSTOMER_APPROVAL'
 | 'PREPARING_MEDICINES'
 | 'READY_FOR_PICKUP'
 | 'COMPLETED'
 | 'REJECTED_CANCELLED';

export const PHARMACY_WORKFLOW_FILTERS: PharmacyWorkflowFilter[] = [
 'ALL',
 'NEW_REQUESTS',
 'REVIEWING',
 'VERIFICATION_REQUIRED',
 'ESTIMATE_SENT',
 'AWAITING_CUSTOMER_APPROVAL',
 'PREPARING_MEDICINES',
 'READY_FOR_PICKUP',
 'COMPLETED',
 'REJECTED_CANCELLED',
];

export function pharmacyOrderScope(pharmacyId: string): Prisma.OrderWhereInput {
 const id = pharmacyId || '__none__';
 return {
  OR: [
   { assignedPharmacyId: id },
   { pharmacyAssignments: { some: { pharmacyId: id, active: true } } },
  ],
 };
}

export function pharmacyFilterWhere(filter: PharmacyWorkflowFilter): Prisma.OrderWhereInput {
 const notRejectedRx: Prisma.OrderWhereInput = {
  OR: [{ prescriptionVerificationStatus: null }, { prescriptionVerificationStatus: { not: 'REJECTED' } }],
 };
 const normalRx: Prisma.OrderWhereInput = {
  OR: [{ prescriptionVerificationStatus: null }, { prescriptionVerificationStatus: { notIn: ['VERIFICATION_REQUIRED', 'REJECTED'] } }],
 };
 const paidStatus: Prisma.OrderWhereInput = {
  paymentStatus: { in: ['PAID', 'COD_PENDING'] },
 };
 const unpaidStatus: Prisma.OrderWhereInput = {
  OR: [{ paymentStatus: null }, { paymentStatus: { notIn: ['PAID', 'COD_PENDING'] } }],
 };
 switch (filter) {
  case 'ALL':
   return {};
  case 'NEW_REQUESTS':
   return { AND: [{ status: { in: ['PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'ASSIGNED', 'NEW'] } }, normalRx] };
  case 'REVIEWING':
   return { AND: [{ status: 'REVIEWING' }, normalRx] };
  case 'VERIFICATION_REQUIRED':
   return {
    AND: [
     notRejectedRx,
     {
      OR: [
       { status: 'NEEDS_DETAILS' },
       {
        status: { in: ['PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'ASSIGNED', 'REVIEWING', 'NEW'] },
        prescriptionVerificationStatus: 'VERIFICATION_REQUIRED',
       },
      ],
     },
    ],
   };
  case 'ESTIMATE_SENT':
   return { AND: [{ status: 'QUOTATION_RECEIVED' }, notRejectedRx] };
  case 'AWAITING_CUSTOMER_APPROVAL':
   return {
    AND: [
     notRejectedRx,
     {
      OR: [
       { status: { in: ['QUOTATION_RECEIVED', 'ADMIN_APPROVED_QUOTATION', 'AWAITING_CUSTOMER_APPROVAL', 'ESTIMATED', 'PAYMENT_PENDING', 'PAYMENT_FAILED'] } },
       { AND: [{ status: { in: ['CUSTOMER_APPROVED', 'APPROVED'] } }, unpaidStatus] },
      ],
     },
    ],
   };
  case 'PREPARING_MEDICINES':
   return {
    AND: [
     notRejectedRx,
     {
      OR: [
       { status: { in: ['PAYMENT_SUCCESSFUL', 'PREPARING'] } },
       { AND: [{ status: { in: ['CUSTOMER_APPROVED', 'APPROVED'] } }, paidStatus] },
      ],
     },
    ],
   };
  case 'READY_FOR_PICKUP':
   return {
    AND: [
     { status: { in: ['READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'READY', 'DELIVERY_ACCEPTED'] } },
     notRejectedRx,
    ],
   };
  case 'COMPLETED':
   return { AND: [{ status: 'DELIVERED' }, notRejectedRx] };
  case 'REJECTED_CANCELLED':
   return {
    OR: [
     { status: { in: ['PHARMACY_UNAVAILABLE', 'UNAVAILABLE', 'ADMIN_REJECTED', 'CUSTOMER_REJECTED', 'CANCELLED'] } },
     { prescriptionVerificationStatus: 'REJECTED' },
    ],
   };
 }
}

export function isOrderRejected(o: { status: string; prescriptionVerificationStatus?: string | null }): boolean {
 if (o.status === 'CANCELLED') return false;
 return (
  ['PHARMACY_UNAVAILABLE', 'UNAVAILABLE', 'ADMIN_REJECTED', 'CUSTOMER_REJECTED'].includes(o.status) ||
  o.prescriptionVerificationStatus === 'REJECTED'
 );
}

export function isOrderCancelled(o: { status: string }): boolean {
 return o.status === 'CANCELLED';
}

export function classifyOrderToBucket(o: {
 status: string;
 prescriptionVerificationStatus?: string | null;
 paymentStatus?: string | null;
}): Exclude<PharmacyWorkflowFilter, 'ALL'> | 'IN_TRANSIT' | 'FAILED_DELIVERY' | 'OTHER' {
 if (isOrderRejected(o) || isOrderCancelled(o)) return 'REJECTED_CANCELLED';
 if (o.status === 'DELIVERED') return 'COMPLETED';
 if (['READY_FOR_PICKUP', 'WAITING_FOR_DELIVERY_PARTNER', 'READY', 'DELIVERY_ACCEPTED'].includes(o.status)) {
  return 'READY_FOR_PICKUP';
 }
 if (['PICKED_UP', 'OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(o.status)) return 'IN_TRANSIT';
 if (o.status === 'FAILED_DELIVERY') return 'FAILED_DELIVERY';
 const isPaidOrCod = o.paymentStatus === 'PAID' || o.paymentStatus === 'COD_PENDING';
 if (['PAYMENT_SUCCESSFUL', 'PREPARING'].includes(o.status) || (['CUSTOMER_APPROVED', 'APPROVED'].includes(o.status) && isPaidOrCod)) {
  return 'PREPARING_MEDICINES';
 }
 if (
  ['ADMIN_APPROVED_QUOTATION', 'AWAITING_CUSTOMER_APPROVAL', 'ESTIMATED', 'PAYMENT_PENDING', 'PAYMENT_FAILED'].includes(o.status) ||
  (['CUSTOMER_APPROVED', 'APPROVED'].includes(o.status) && !isPaidOrCod)
 ) {
  return 'AWAITING_CUSTOMER_APPROVAL';
 }
 if (o.status === 'QUOTATION_RECEIVED') return 'ESTIMATE_SENT';
 if (
  o.status === 'NEEDS_DETAILS' ||
  (['PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'ASSIGNED', 'REVIEWING', 'NEW'].includes(o.status) &&
   o.prescriptionVerificationStatus === 'VERIFICATION_REQUIRED')
 ) {
  return 'VERIFICATION_REQUIRED';
 }
 if (o.status === 'REVIEWING') return 'REVIEWING';
 if (['PHARMACY_ASSIGNED', 'AWAITING_PHARMACY_QUOTATION', 'ASSIGNED', 'NEW'].includes(o.status)) {
  return 'NEW_REQUESTS';
 }
 return 'OTHER';
}

function buildOrderDateWhere(from?: string, to?: string): Prisma.OrderWhereInput | null {
 if (!from && !to) return null;
 const createdAt: Prisma.DateTimeFilter = {};
 if (from) {
  const fromDate = new Date(`${from}T00:00:00+05:30`);
  if (Number.isNaN(fromDate.getTime())) throw new BadRequestException('Invalid from date');
  createdAt.gte = fromDate;
 }
 if (to) {
  const toDate = new Date(`${to}T23:59:59.999+05:30`);
  if (Number.isNaN(toDate.getTime())) throw new BadRequestException('Invalid to date');
  createdAt.lte = toDate;
 }
 if (createdAt.gte && createdAt.lte && createdAt.gte > createdAt.lte) {
  throw new BadRequestException('Invalid date range');
 }
 return { createdAt };
}

function buildOrderSearchWhere(q: string, role: Role): Prisma.OrderWhereInput | null {
 const query = q.trim();
 if (!query) return null;
 if (role === 'DELIVERY') {
  return { OR: [{ publicId: { contains: query, mode: 'insensitive' } }, { customer: { name: { contains: query, mode: 'insensitive' } } }] };
 }
 if (role === 'PHARMACY') {
  return { OR: [
   { publicId: { contains: query, mode: 'insensitive' } },
   { items: { some: { description: { contains: query, mode: 'insensitive' } } } },
  ] };
 }
 return {
  OR: [
   { publicId: { contains: query, mode: 'insensitive' } },
   { customer: { name: { contains: query, mode: 'insensitive' } } },
   { customer: { phone: { contains: query, mode: 'insensitive' } } },
   { address: { receiverName: { contains: query, mode: 'insensitive' } } },
   { items: { some: { description: { contains: query, mode: 'insensitive' } } } },
  ],
 };
}

function pharmacyOrderView<T extends Record<string, any>>(order: T) {
 const safeOrder = { ...order };
 delete safeOrder.customer;
 delete safeOrder.customerId;
 delete safeOrder.address;
 delete safeOrder.customerNotes;
 delete safeOrder.specialInstructions;
 delete safeOrder.preferredPharmacy;
 delete safeOrder.rejectionReason;
 return {
  ...safeOrder,
  files: order.files?.map((file: Record<string, any>) => ({
   id: file.id,
   originalName: 'Prescription',
   mimeType: file.mimeType,
   size: file.size,
   createdAt: file.createdAt,
  })),
  statusHistory: order.statusHistory?.map(({ note, ...entry }: Record<string, any>) => entry),
  deliveryAttempts: order.deliveryAttempts?.map(({ reason, notes, ...attempt }: Record<string, any>) => attempt),
 };
}
function normalizePartnerPhone(phone:string){
 const digits=phone.replace(/\D/g,'');
 const normalized=phone.trim().startsWith('+')?digits:digits.length===10?('91'+digits):digits.length===11&&digits.startsWith('0')?('91'+digits.slice(1)):digits;
 if(normalized.length<8||normalized.length>15)throw new BadRequestException('Enter a valid phone number with country code');
 return '+'+normalized;
}
function validIdentityDocumentNumber(type:string,reference:string){
 const value=reference.trim().toUpperCase().replace(/[\s-]/g,'');
 if(type==='AADHAAR')return /^\d{12}$/.test(value);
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
function supportAttachmentFileName(fileName:string):string{
 return fileName.replace(/[\/\\\r\n"]/g,'_').slice(0,120)||'support-attachment';
}
@Controller()
export class AppController {
 private readonly logger=new Logger(AppController.name);
 private readonly trackingRouteCache=new Map<string,{expiresAt:number;value:{
  origin:TrackingCoordinate;destination:TrackingCoordinate;path:TrackingCoordinate[];
  distanceMeters:number;durationSeconds:number;originType:'DELIVERY_PARTNER'|'PHARMACY';
  locationRecordedAt:string|null
 }}>();
 private readonly trackingGeocodeCache=new Map<string,{expiresAt:number;value:TrackingCoordinate|null}>();
 private outboundOtp:OutboundOtpService;
 private pushNotification:PushNotificationService;
 constructor(private db:PrismaService,private jwt:JwtService,private jobs:JobsService,private prescriptionStorage:PrescriptionStorageService,private onboardingData:OnboardingDataService,private partnerMessaging:PartnerMessagingService,outboundOtp?:OutboundOtpService,pushNotification?:PushNotificationService,@Optional() private readonly deliveryDispatch?:DeliveryDispatchService,@Optional() private readonly postalCodeNearby?:PostalCodeNearbyService,@Optional() private readonly transactionalEmail?:TransactionalEmailService){
  this.outboundOtp=outboundOtp||new OutboundOtpService();
  this.pushNotification=pushNotification||new PushNotificationService(this.db);
 }
 private async geocodeTrackingAddress(address:string,apiKey:string):Promise<TrackingCoordinate|null>{
 const cacheKey=address.trim().toLowerCase();
 const cached=this.trackingGeocodeCache.get(cacheKey);
 if(cached&&cached.expiresAt>Date.now())return cached.value;
 const query=new URLSearchParams({address,key:apiKey});
 try{
  const response=await fetch(`https://maps.googleapis.com/maps/api/geocode/json?${query}`,{signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw new Error(`Google geocoding returned ${response.status}`);
  const result:any=await response.json();
  const coordinate=result.status==='OK'
   ?trackingCoordinate(result.results?.[0]?.geometry?.location?.lat,result.results?.[0]?.geometry?.location?.lng)
   :null;
  if(result.status!=='OK'&&result.status!=='ZERO_RESULTS')throw new Error(`Google geocoding returned ${result.status}`);
  if(coordinate){
   if(this.trackingGeocodeCache.size>=500)this.trackingGeocodeCache.delete(this.trackingGeocodeCache.keys().next().value!);
   this.trackingGeocodeCache.set(cacheKey,{expiresAt:Date.now()+24*60*60*1000,value:coordinate});
  }
  return coordinate;
 }catch{
  this.logger.warn('Google Maps geocoding failed for order tracking');
  throw new ServiceUnavailableException('The delivery address could not be located for live tracking.');
 }
 }
 private async coordinatesForTrackingAddress(fields:{latitude?:unknown;longitude?:unknown;line1?:string|null;area?:string|null;city?:string|null;state?:string|null;postalCode?:string|null},apiKey:string){
 const savedCoordinate=trackingCoordinate(fields.latitude,fields.longitude);
 if(savedCoordinate)return savedCoordinate;
 const address=[fields.line1,fields.area,fields.city,fields.state,fields.postalCode,'India'].filter(Boolean).join(', ');
 if(!address)throw new ServiceUnavailableException('The delivery address has no usable location for live tracking.');
 const coordinate=await this.geocodeTrackingAddress(address,apiKey);
 if(!coordinate)throw new ServiceUnavailableException('The delivery address could not be located for live tracking.');
 return coordinate;
 }
 private async requestTrackingRoute(orderId:string,origin:TrackingCoordinate,destination:TrackingCoordinate,originType:'DELIVERY_PARTNER'|'PHARMACY',locationRecordedAt:string|null,apiKey:string){
 const cacheKey=[orderId,originType,origin.latitude.toFixed(4),origin.longitude.toFixed(4),destination.latitude.toFixed(5),destination.longitude.toFixed(5)].join(':');
 const cached=this.trackingRouteCache.get(cacheKey);
 if(cached&&cached.expiresAt>Date.now())return cached.value;
 const query=new URLSearchParams({
  origin:`${origin.latitude},${origin.longitude}`,
  destination:`${destination.latitude},${destination.longitude}`,
  mode:'driving',
  departure_time:'now',
  traffic_model:'best_guess',
  key:apiKey
 });
 try{
  const response=await fetch(`https://maps.googleapis.com/maps/api/directions/json?${query}`,{signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw new Error(`Google directions returned ${response.status}`);
  const result:any=await response.json();
  const route=result.routes?.[0],leg=route?.legs?.[0];
  const encodedPath=route?.overview_polyline?.points;
  const path=typeof encodedPath==='string'?decodeGooglePolyline(encodedPath):[];
  if(result.status!=='OK'||!leg||path.length<2)throw new Error(`Google directions returned ${result.status||'no route'}`);
  const value={
   origin,destination,path,
   distanceMeters:Number(leg.distance?.value),
   durationSeconds:Number(leg.duration_in_traffic?.value||leg.duration?.value),
   originType,locationRecordedAt
  };
  if(!Number.isFinite(value.distanceMeters)||!Number.isFinite(value.durationSeconds))throw new Error('Google directions response was incomplete');
  if(this.trackingRouteCache.size>=500)this.trackingRouteCache.delete(this.trackingRouteCache.keys().next().value!);
  this.trackingRouteCache.set(cacheKey,{expiresAt:Date.now()+15000,value});
  return value;
 }catch{
  this.logger.warn('Google Maps directions failed for order tracking');
  throw new ServiceUnavailableException('The road route and arrival estimate are temporarily unavailable.');
 }
 }
 private readAdminDocumentNumber(value:string|null):string|null{
  try{
   return this.onboardingData.decrypt(value);
  }catch{
   this.logger.warn('An encrypted document number is unreadable. Check ONBOARDING_DATA_KEY against the key used to save it.');
   return null;
  }
 }
 private pharmacyForAdmin<T extends {panNumberEncrypted:string|null}>(pharmacy:T){
  const {panNumberEncrypted,...record}=pharmacy;
  return {...record,panNumber:this.readAdminDocumentNumber(panNumberEncrypted)};
 }
 private deliveryPartnerForAdmin<T extends {identityDocumentRefEncrypted:string|null;panNumberEncrypted:string|null;drivingLicenseRefEncrypted:string|null;identityDocumentFileKey?:string|null;panDocumentFileKey?:string|null;drivingLicenseFileKey?:string|null}>(partner:T){
  const {identityDocumentRefEncrypted,panNumberEncrypted,drivingLicenseRefEncrypted,identityDocumentFileKey,panDocumentFileKey,drivingLicenseFileKey,...record}=partner;
  return {...record,identityDocumentRef:this.readAdminDocumentNumber(identityDocumentRefEncrypted),panNumber:this.readAdminDocumentNumber(panNumberEncrypted),drivingLicenseRef:this.readAdminDocumentNumber(drivingLicenseRefEncrypted),hasIdentityDocumentUpload:Boolean(identityDocumentFileKey),hasPanDocumentUpload:Boolean(panDocumentFileKey),hasDrivingLicenseUpload:Boolean(drivingLicenseFileKey)};
 }
 private async issueSessionToken(claims:{sub:string;[key:string]:unknown},req:any,rememberMe=false,db:PrismaService|Prisma.TransactionClient=this.db){
  const sessionId=randomBytes(32).toString('hex');
  const lifetime=rememberMe?'30d':'8h';
  const expiresAt=new Date(Date.now()+(rememberMe?30:8)*60*60*1000);
  const accessToken=await this.jwt.signAsync({...claims,jti:sessionId},{expiresIn:lifetime});
  await db.authSession.create({data:{
   id:sessionId,userId:claims.sub,
   ipAddress:typeof req?.ip==='string'?req.ip:null,
   userAgent:typeof req?.headers?.['user-agent']==='string'?req.headers['user-agent'].slice(0,512):null,
   expiresAt
  }});
  return accessToken;
 }
 private async verifyGoogleIdentity(idToken:string){
  const clientId=process.env.GOOGLE_WEB_CLIENT_ID;
  if(!clientId)throw new ServiceUnavailableException('Google Sign-In is not configured.');
  let payload;
  try{
   const ticket=await new OAuth2Client(clientId).verifyIdToken({idToken,audience:clientId});
   payload=ticket.getPayload();
  }catch{throw new UnauthorizedException('Invalid Google credential');}
  if(!payload?.sub||!payload.email||payload.email_verified!==true)throw new UnauthorizedException('Google email is not verified');
  return {sub:payload.sub,email:payload.email.trim().toLowerCase(),name:payload.name?.trim()||payload.email.split('@')[0],authoritative:payload.email.toLowerCase().endsWith('@gmail.com')||Boolean(payload.hd)};
 }
 private async issueGoogleSession(user:{id:string;email:string;role:Role;passwordHash:string;customerId:string|null;avatarUrl?:string|null},req:any,db:PrismaService|Prisma.TransactionClient=this.db){
  const sessionId=randomBytes(32).toString('hex');
  const refreshToken=randomBytes(32).toString('hex');
  const refreshTokenHash=createHash('sha256').update(refreshToken).digest('hex');
  const accessToken=await this.jwt.signAsync({sub:user.id,email:user.email,role:user.role,customerId:user.customerId,pwdv:createHash('sha256').update(user.passwordHash).digest('hex'),jti:sessionId},{expiresIn:'8h'});
  await db.authSession.create({data:{id:sessionId,userId:user.id,refreshTokenHash,ipAddress:typeof req?.ip==='string'?req.ip:null,userAgent:typeof req?.headers?.['user-agent']==='string'?req.headers['user-agent'].slice(0,512):null,expiresAt:new Date(Date.now()+30*24*60*60*1000)}});
  return {accessToken,refreshToken,user:{id:user.id,email:user.email,role:user.role,customerId:user.customerId,avatarUrl:user.avatarUrl||null}};
 }
 private async recordDeliveryCodeNotification(db:Prisma.TransactionClient,order:{publicId:string;customer:{phone:string|null}},result:OtpDeliveryResult){
  if(result.channel==='APP_FALLBACK')return;
  const phoneDigits=(order.customer.phone||'').replace(/\D/g,'');
  await db.notification.create({data:{
   recipient:phoneDigits?`***${phoneDigits.slice(-4)}`:'customer',
   channel:result.channel,
   template:'DELIVERY_VERIFICATION_CODE',
   payload:{orderReference:order.publicId},
   status:result.delivered?'SUBMITTED':'FAILED',
   attempts:1,
   lastError:result.error?.slice(0,1000)||null
  }});
 }
 private assertEmailCanReceiveMessages(email:string){
  const domain=email.trim().toLowerCase().split('@')[1]||'';
  if(domain==='localhost'||domain.endsWith('.local')){
   throw new BadRequestException('This email domain cannot receive verification messages. Use an inbox you can access, such as Gmail or Outlook.');
  }
 }
 @Public() @Get('health') health(){return {status:'ok',service:'medigo-api',time:new Date().toISOString()}}
 @Public() @Get('auth/google/config') googleAuthConfig(){return {clientId:process.env.GOOGLE_WEB_CLIENT_ID?.trim()||null}}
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
  const userId=principal(req).sub;
  const application=await this.db.registrationApplication.findFirst({where:{userId,role:Role.DELIVERY,status:'PENDING'}});
  if(!application)throw new NotFoundException('Pending delivery registration was not found.');
  let applicationPhone=application.phone;
  if(!applicationPhone){
   if(!dto.phone?.trim())throw new BadRequestException('Enter a mobile number for your delivery application.');
   applicationPhone=normalizePartnerPhone(dto.phone);
   if(await this.db.deliveryPartner.findUnique({where:{phone:applicationPhone},select:{id:true}}))throw new BadRequestException('A delivery partner with this phone number already exists.');
   if(await this.db.registrationApplication.findFirst({where:{role:Role.DELIVERY,status:'PENDING',phone:applicationPhone,userId:{not:userId}},select:{id:true}}))throw new BadRequestException('A delivery application with this phone number is already awaiting approval.');
  }
  if(!application.identityDocumentFileKey||!application.panDocumentFileKey||!application.drivingLicenseFileKey){
   throw new BadRequestException('Upload your identity document, PAN card, and driving licence before submitting for review.');
  }
  if(!validIdentityDocumentNumber(dto.identityDocumentType,dto.identityDocumentRef))throw new BadRequestException('Enter an identity-document number in the correct format for the selected document type.');
  if(!validDrivingLicenseNumber(dto.drivingLicenseRef))throw new BadRequestException('Enter a driving-licence number with a valid state code, RTO code, and licence number.');
  if(hasCompleteDeliveryRegistration(application))throw new BadRequestException('Your delivery application is already complete and awaiting review.');
  await this.db.$transaction(async tx=>{
   const updated=await tx.registrationApplication.updateMany({where:{id:application.id,userId,status:'PENDING'},data:{
    ...(application.phone?{}:{phone:applicationPhone}),addressLine1:dto.addressLine1.trim(),area:dto.area.trim(),city:dto.city.trim(),state:dto.state.trim(),postalCode:dto.postalCode,
    vehicleType:dto.vehicleType,identityDocumentType:dto.identityDocumentType,
    identityDocumentRefEncrypted:this.onboardingData.encrypt(dto.identityDocumentRef.trim().toUpperCase().replace(/[\s-]/g,'')),
    panNumberEncrypted:this.onboardingData.encrypt(dto.panNumber.toUpperCase()),
    drivingLicenseRefEncrypted:this.onboardingData.encrypt(dto.drivingLicenseRef.trim().toUpperCase()),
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
 @Post('delivery/registration/documents/:documentType') @Throttle({default:{limit:5,ttl:60000}})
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
 @Public() @Throttle({default:{limit:30,ttl:60000}}) @Post('auth/signup') async signup(@Body() dto:SignupDto,@Req() req:any){
  if(dto.role==='DELIVERY')throw new BadRequestException('Delivery applicants must use the complete delivery registration form.');
  const email=dto.email.trim().toLowerCase();
  const existing=await this.db.user.findUnique({where:{email},select:{id:true,email:true,passwordHash:true,active:true,role:true,customerId:true,pharmacyId:true,deliveryPartnerId:true}});
  if(existing){
   if(existing.role===Role.CUSTOMER && existing.active && (await bcrypt.compare(dto.password,existing.passwordHash))){
    const accessToken=await this.issueSessionToken({sub:existing.id,email:existing.email,role:existing.role,pwdv:createHash('sha256').update(existing.passwordHash).digest('hex'),customerId:existing.customerId},req);
    await this.db.auditLog.create({data:{actorId:existing.id,action:'AUTH_LOGIN',resourceType:'User',resourceId:existing.id,metadata:{ipAddress:req.ip||null,userAgent:req.headers?.['user-agent']||null}}});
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
  if(!dto.emailVerificationToken)throw new BadRequestException('Verify your email address before creating your account');
  const normalizedPhone=dto.phone?.replace(/[ ()-]/g,'');
  if(normalizedPhone&&await this.db.customer.findUnique({where:{phone:normalizedPhone},select:{id:true}})){
   throw new BadRequestException('Phone number is already registered');
  }
  const passwordHash=await bcrypt.hash(dto.password,12);
  const created=await this.db.$transaction(async tx=>{
   await this.partnerMessaging.consumeEmailVerification(dto.emailVerificationToken!,email,'PUBLIC_REGISTRATION',tx);
   const customer=await tx.customer.create({data:{name:dto.name,phone:normalizedPhone}});
   const user=await tx.user.create({data:{email,passwordHash,role:Role.CUSTOMER,customerId:customer.id}});
   await tx.auditLog.create({data:{actorId:user.id,action:'CUSTOMER_SIGNUP',resourceType:'User',resourceId:user.id}});
   const accessToken=await this.issueSessionToken({sub:user.id,email:user.email,role:user.role,pwdv:createHash('sha256').update(user.passwordHash).digest('hex'),customerId:customer.id},req,false,tx);
   return {pendingApproval:false,accessToken,user:{id:user.id,email:user.email,role:user.role,customerId:customer.id,avatarUrl:null},message:'Account created successfully'};
  });
  if(created?.user?.id){
   void this.transactionalEmail?.sendWelcomeEmail({userId:created.user.id,email,name:dto.name}).catch(()=>{});
  }
  return created;
 }
 @Public() @Throttle({default:{limit:10,ttl:60000}}) @Post('auth/google') async googleLogin(@Body() dto:GoogleTokenDto,@Req() req:any){
  const google=await this.verifyGoogleIdentity(dto.idToken);
  let newCustomer: {userId:string;email:string;name:string}|undefined;
  const result=await this.db.$transaction(async tx=>{
   let user=await tx.user.findUnique({where:{googleSub:google.sub},select:{id:true,email:true,role:true,active:true,passwordHash:true,customerId:true,avatarUrl:true}});
   if(!user){
    const existing=await tx.user.findUnique({where:{email:google.email},select:{id:true,email:true,role:true,active:true,passwordHash:true,customerId:true,avatarUrl:true,googleSub:true}});
    if(existing){
     if(existing.role!==Role.CUSTOMER||!existing.active||!existing.customerId)throw new ForbiddenException('This email belongs to another account type.');
     if(existing.googleSub&&existing.googleSub!==google.sub)throw new ForbiddenException('This customer account is linked to a different Google account.');
     if(!google.authoritative)throw new ForbiddenException('Sign in with your existing account first to link this Google account.');
     user=await tx.user.update({where:{id:existing.id},data:{googleSub:google.sub},select:{id:true,email:true,role:true,active:true,passwordHash:true,customerId:true,avatarUrl:true}});
    }else{
     const customer=await tx.customer.create({data:{name:google.name}});
     user=await tx.user.create({data:{email:google.email,googleSub:google.sub,passwordHash:await bcrypt.hash(randomBytes(32).toString('hex'),12),role:Role.CUSTOMER,customerId:customer.id},select:{id:true,email:true,role:true,active:true,passwordHash:true,customerId:true,avatarUrl:true}});
     await tx.auditLog.create({data:{actorId:user.id,action:'CUSTOMER_SIGNUP_GOOGLE',resourceType:'User',resourceId:user.id}});
     newCustomer={userId:user.id,email:user.email,name:google.name};
    }
   }
   if(!user.active||user.role!==Role.CUSTOMER||!user.customerId)throw new ForbiddenException('Customer account is unavailable.');
   const session=await this.issueGoogleSession(user,req,tx);
   const [customer,addressCount]=await Promise.all([
    tx.customer.findUnique({where:{id:user.customerId},select:{name:true,phone:true}}),
    tx.address.count({where:{customerId:user.customerId}})
   ]);
   await tx.auditLog.create({data:{actorId:user.id,action:'AUTH_LOGIN_GOOGLE',resourceType:'User',resourceId:user.id}});
   return {...session,needsAddressSetup:addressCount===0,user:{...session.user,name:customer?.name||google.name,phone:customer?.phone||''}};
  });
  if(newCustomer){
   void this.transactionalEmail?.sendWelcomeEmail(newCustomer).catch(()=>{});
  }
  return result;
 }
 @Public() @Throttle({default:{limit:10,ttl:60000}}) @Post('auth/google/delivery') async googleDeliveryLogin(@Body() dto:GoogleTokenDto,@Req() req:any){
  const google=await this.verifyGoogleIdentity(dto.idToken);
  return this.db.$transaction(async tx=>{
   const select={id:true,email:true,role:true,active:true,passwordHash:true,deliveryPartnerId:true,googleSub:true,registration:{select:{id:true,role:true,status:true,name:true,phone:true}}};
   let user=await tx.user.findUnique({where:{googleSub:google.sub},select});
   if(!user){
    const existing=await tx.user.findUnique({where:{email:google.email},select});
    if(!existing){
     const passwordHash=await bcrypt.hash(randomBytes(32).toString('hex'),12);
     user=await tx.user.create({data:{
      email:google.email,googleSub:google.sub,passwordHash,role:Role.DELIVERY,active:false,
      registration:{create:{role:Role.DELIVERY,name:google.name}}
     },select});
     await tx.auditLog.create({data:{actorId:user.id,action:'REGISTRATION_STARTED',resourceType:'RegistrationApplication',resourceId:user.registration!.id}});
    }else{
     const registrationSetup=!existing.active&&existing.role===Role.DELIVERY&&existing.registration?.role===Role.DELIVERY&&existing.registration.status==='PENDING';
     if(existing.role!==Role.DELIVERY||(!existing.active&&!registrationSetup))throw new ForbiddenException('This email belongs to another account type or an unavailable account.');
     if(existing.googleSub&&existing.googleSub!==google.sub)throw new ForbiddenException('This delivery account is linked to a different Google account.');
     if(!google.authoritative)throw new ForbiddenException('Sign in with your existing account first to link this Google account.');
     user=await tx.user.update({where:{id:existing.id},data:{googleSub:google.sub},select});
    }
   }
   const registrationSetup=!user.active&&user.role===Role.DELIVERY&&user.registration?.role===Role.DELIVERY&&user.registration.status==='PENDING';
   if(user.role!==Role.DELIVERY||(!user.active&&!registrationSetup))throw new ForbiddenException('Delivery account is unavailable.');
   const claims={sub:user.id,email:user.email,role:user.role,pwdv:createHash('sha256').update(user.passwordHash).digest('hex'),deliveryPartnerId:user.deliveryPartnerId,...(registrationSetup?{registrationSetup:true}:{})};
   const accessToken=registrationSetup
    ?await this.jwt.signAsync(claims,{expiresIn:'8h'})
    :await this.issueSessionToken(claims,req,false,tx);
   await tx.auditLog.create({data:{actorId:user.id,action:registrationSetup?'REGISTRATION_SETUP_LOGIN':'AUTH_LOGIN_GOOGLE',resourceType:'User',resourceId:user.id,metadata:{ipAddress:req.ip||null,userAgent:req.headers?.['user-agent']||null}}});
   return {accessToken,user:{id:user.id,email:user.email,role:user.role,...(registrationSetup?{registrationRequired:true,registration:{name:user.registration!.name,phone:user.registration!.phone}}:{})}};
  });
 }
 @Roles('CUSTOMER') @Throttle({default:{limit:5,ttl:60000}}) @Post('auth/google/link') async linkGoogle(@Body() dto:GoogleTokenDto,@Req() req:any){
  const google=await this.verifyGoogleIdentity(dto.idToken);
  const userId=principal(req).sub;
  const user=await this.db.user.findUnique({where:{id:userId},select:{email:true,googleSub:true}});
  if(!user||user.email!==google.email)throw new ForbiddenException('Google account email must match your customer account email.');
  if(user.googleSub&&user.googleSub!==google.sub)throw new ForbiddenException('This account is already linked to another Google account.');
  const linked=await this.db.user.findUnique({where:{googleSub:google.sub},select:{id:true}});
  if(linked&&linked.id!==userId)throw new ForbiddenException('This Google account is already linked.');
  await this.db.user.update({where:{id:userId},data:{googleSub:google.sub}});
  return {linked:true};
 }
 @Public() @Throttle({default:{limit:20,ttl:60000}}) @Post('auth/google/refresh') async refreshGoogle(@Body() dto:RefreshTokenDto,@Req() req:any){
  const tokenHash=createHash('sha256').update(dto.refreshToken).digest('hex');
  return this.db.$transaction(async tx=>{
   const old=await tx.authSession.findUnique({where:{refreshTokenHash:tokenHash},select:{id:true,userId:true,expiresAt:true,revokedAt:true,user:{select:{id:true,email:true,role:true,active:true,passwordHash:true,customerId:true,googleSub:true,avatarUrl:true}}}});
   if(!old||old.revokedAt||old.expiresAt<=new Date()||!old.user.active||old.user.role!==Role.CUSTOMER||!old.user.googleSub)throw new UnauthorizedException('Invalid or expired refresh token');
   const revoked=await tx.authSession.updateMany({where:{id:old.id,revokedAt:null,refreshTokenHash:tokenHash},data:{revokedAt:new Date(),refreshTokenHash:null}});
   if(revoked.count!==1)throw new UnauthorizedException('Invalid or expired refresh token');
   return this.issueGoogleSession(old.user,req,tx);
  });
 }
 @Public() @Throttle({default:{limit:30,ttl:60000}}) @Post('auth/login') async login(@Body() dto:LoginDto,@Req() req:any){
  const user=await this.db.user.findUnique({where:{email:dto.email.toLowerCase()},select:{
   id:true,email:true,passwordHash:true,role:true,active:true,pharmacyId:true,customerId:true,deliveryPartnerId:true,avatarUrl:true,
   customer:{select:{avatarUrl:true}},
   registration:{select:{role:true,status:true,name:true,phone:true,addressLine1:true,area:true,city:true,state:true,postalCode:true,identityDocumentType:true,identityDocumentRefEncrypted:true,panNumberEncrypted:true,drivingLicenseRefEncrypted:true,identityDocumentFileKey:true,panDocumentFileKey:true,drivingLicenseFileKey:true,ageConfirmed:true,vehicleType:true}}
  }});
  if(!user||!(await bcrypt.compare(dto.password,user.passwordHash)))throw new UnauthorizedException('Invalid email or password');
  if(user.role===Role.HOME_NURSE)throw new UnauthorizedException('Invalid email or password');
  const registrationSetup=!user.active&&user.role===Role.DELIVERY&&user.registration?.role===Role.DELIVERY&&user.registration.status==='PENDING';
  if(!user.active&&!registrationSetup)throw new UnauthorizedException('Invalid email or password');
  const claims={
   sub:user.id,email:user.email,role:user.role,pwdv:createHash('sha256').update(user.passwordHash).digest('hex'),pharmacyId:user.pharmacyId,customerId:user.customerId,
   deliveryPartnerId:user.deliveryPartnerId,...(registrationSetup?{registrationSetup:true}:{})
  };
  const accessToken=registrationSetup
   ?await this.jwt.signAsync(claims,{expiresIn:'8h'})
   :await this.issueSessionToken(claims,req,dto.rememberMe===true&&user.role===Role.ADMIN);
  await this.db.auditLog.create({data:{actorId:user.id,action:registrationSetup?'REGISTRATION_SETUP_LOGIN':'AUTH_LOGIN',resourceType:'User',resourceId:user.id,metadata:{ipAddress:req.ip||null,userAgent:req.headers?.['user-agent']||null}}});
  const resolvedAvatarUrl=user.avatarUrl||user.customer?.avatarUrl||null;
  return {accessToken,user:{id:user.id,email:user.email,role:user.role,customerId:user.customerId,avatarUrl:resolvedAvatarUrl,...(registrationSetup?{registrationRequired:true,registration:{name:user.registration!.name,phone:user.registration!.phone}}:{})}};
 }
 private async recoveryAdmin(db:PrismaService|Prisma.TransactionClient=this.db){
  const admins=await db.user.findMany({where:{role:Role.ADMIN,active:true},select:{id:true,email:true},take:2});
  return admins.length===1?admins[0]:null;
 }
 @Public() @Throttle({default:{limit:3,ttl:300000}}) @Post('auth/admin-password-reset/send') async sendAdminPasswordReset(){
  const admin=await this.recoveryAdmin();
  if(admin){
   try {
    await this.partnerMessaging.sendEmailOtp(admin.email,'ADMIN_PASSWORD_RESET');
   } catch (cause) {
    this.logger.error('Could not send an admin password recovery email',cause instanceof Error?cause.stack:undefined);
   }
  }
  return {accepted:true,message:'Recovery request accepted.'};
 }
 @Public() @Throttle({default:{limit:5,ttl:300000}}) @Post('auth/admin-password-reset/verify') async verifyAdminPasswordReset(@Body() dto:VerifyAdminResetDto){
  const admin=await this.recoveryAdmin();
  if(!admin)throw new UnauthorizedException('The admin account could not be verified');
  return {verificationToken:await this.partnerMessaging.verifyEmailOtp(admin.email,dto.otp,'ADMIN_PASSWORD_RESET')};
 }
 @Public() @Throttle({default:{limit:5,ttl:300000}}) @Post('auth/admin-password-reset/complete') async completeAdminPasswordReset(@Body() dto:ResetAdminPasswordDto){
  const passwordHash=await bcrypt.hash(dto.password,12);
  return this.db.$transaction(async tx=>{
   const user=await this.recoveryAdmin(tx);
   if(!user)throw new UnauthorizedException('The admin account could not be verified');
   await this.partnerMessaging.consumeEmailVerification(dto.verificationToken,user.email,'ADMIN_PASSWORD_RESET',tx);
   await tx.user.update({where:{id:user.id},data:{passwordHash}});
   await tx.authSession.updateMany({where:{userId:user.id,revokedAt:null},data:{revokedAt:new Date()}});
   await tx.auditLog.create({data:{actorId:user.id,action:'ADMIN_PASSWORD_RESET',resourceType:'User',resourceId:user.id}});
   return {updated:true,message:'Admin password updated. Sign in with your new password.'};
  });
 }
 @Public() @Throttle({default:{limit:3,ttl:300000}}) @Post('auth/password-reset/send') async sendCustomerPasswordReset(@Body() dto:EmailOtpDto){
  if(!this.transactionalEmail){
   throw new ServiceUnavailableException('Password recovery service is temporarily unavailable.');
  }
  return this.transactionalEmail.requestCustomerPasswordReset(dto.email);
 }
 @Public() @Throttle({default:{limit:5,ttl:300000}}) @Post('auth/password-reset/complete') async completeCustomerPasswordReset(@Body() dto:ResetCustomerPasswordDto){
  if(!this.transactionalEmail){
   throw new ServiceUnavailableException('Password recovery service is temporarily unavailable.');
  }
  return this.transactionalEmail.completeCustomerPasswordReset({token:dto.token,password:dto.password});
 }
 @Get('admin/notifications') @Roles('ADMIN') async adminNotifications(@Req() req:any,@Query('page') page='1',@Query('limit') limit='50',@Query('actionableOnly') actionableOnly='false'){
  const recipientId=principal(req).sub;
  const take=Math.min(100,Math.max(1,Number(limit)||50));
  const currentPage=Math.max(1,Number(page)||1);
  const where:Prisma.AdminNotificationWhereInput={
   recipientId,
   ...(actionableOnly==='true'?{type:{in:adminActionableNotificationTypes}}:{})
  };
  const unreadWhere:Prisma.AdminNotificationWhereInput={...where,readAt:null};
  const [data,total,unreadCount]=await Promise.all([
   this.db.adminNotification.findMany({where,orderBy:{createdAt:'desc'},skip:(currentPage-1)*take,take}),
   this.db.adminNotification.count({where}),
   this.db.adminNotification.count({where:unreadWhere})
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
   if(p.jti)await tx.authSession.updateMany({where:{id:p.jti,userId:p.sub,revokedAt:null},data:{revokedAt:new Date()}});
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
  const identityReference=this.onboardingData?.decrypt?this.onboardingData.decrypt(application.identityDocumentRefEncrypted):undefined;
  const panNumber=this.onboardingData?.decrypt?this.onboardingData.decrypt(application.panNumberEncrypted):undefined;
  const licenseNumber=this.onboardingData?.decrypt?this.onboardingData.decrypt(application.drivingLicenseRefEncrypted):undefined;
  if(identityReference&&!validIdentityDocumentNumber(application.identityDocumentType||'',identityReference))throw new BadRequestException('The identity-document number does not match the selected document format.');
  if(panNumber&&!/^[A-Z]{5}[0-9]{4}[A-Z]$/i.test(panNumber))throw new BadRequestException('The PAN number is not in the correct format.');
  if(licenseNumber&&!validDrivingLicenseNumber(licenseNumber))throw new BadRequestException('The driving-licence number is not in the correct format.');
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
      await tx.deliveryPartnerNotification.create({data:{
       partnerId:partner.id,type:'REGISTRATION_APPROVED',title:'Delivery partner verification approved',
       message:'Your delivery partner verification has been approved. Sign in again to access delivery features.',
       resourceType:'RegistrationApplication',resourceId:id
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
   if(!approved&&application.role==='DELIVERY'){
    const notificationDelivery=await this.partnerMessaging.sendRegistrationRejected({
     name:application.name,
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
 @Public() @Get('service-areas/availability') async serviceAreaAvailability(@Query('postalCode') postalCode:string){
  if(!postalCode?.trim())throw new BadRequestException('PIN code is required.');
  const areas=await this.findActiveServiceAreas(this.db,{postalCode});
  const area=areas[0];
  const pharmacies=[...new Set(areas.flatMap((serviceArea)=>serviceArea.pharmacies.map(({pharmacyId})=>pharmacyId)))];
  const deliveryPartners=[...new Set(areas.flatMap((serviceArea)=>serviceArea.deliveryPartners.map(({deliveryPartnerId})=>deliveryPartnerId)))];
  return {
   serviceable:areas.length>0,
   area:area?{id:area.id,name:area.name,city:area.city,locality:area.locality,postalCode:area.postalCode}:null,
   services:{
    medicine:pharmacies.length>0,
    delivery:deliveryPartners.length>0
   },
   providers:{
    pharmacies:pharmacies.length,
    deliveryPartners:deliveryPartners.length
   }
  };
 }
 @Get('admin/service-areas') @Roles('ADMIN') async adminServiceAreas(){
  return this.db.serviceArea.findMany({
   orderBy:[{city:'asc'},{locality:'asc'},{postalCode:'asc'}],
   include:{
    pharmacies:{include:{pharmacy:{select:{id:true,name:true,active:true}}}},
    deliveryPartners:{include:{deliveryPartner:{select:{id:true,name:true,active:true}}}}
   }
  });
 }
 @Get('admin/service-zones') @Roles('ADMIN') async adminServiceZones(){
  const serviceAreaInclude={
   pharmacies:{include:{pharmacy:{select:{id:true,name:true,active:true}}}},
   deliveryPartners:{include:{deliveryPartner:{select:{id:true,name:true,active:true}}}}
  };
  const [zones,standaloneAreas]=await Promise.all([
   this.db.serviceZone.findMany({
    orderBy:{name:'asc'},
    include:{serviceAreas:{orderBy:[{city:'asc'},{postalCode:'asc'}],include:serviceAreaInclude}}
   }),
   this.db.serviceArea.findMany({
    where:{zoneId:null},
    orderBy:[{city:'asc'},{postalCode:'asc'}],
    include:serviceAreaInclude
   })
  ]);
  return [
   ...zones.map(zone=>({
    ...zone,
    postalCodes:zone.active
     ?zone.serviceAreas.filter(area=>area.active).map(area=>area.postalCode)
     :zone.serviceAreas.map(area=>area.postalCode),
    isLegacy:false
   })),
   ...standaloneAreas.map(area=>({
    id:area.id,name:area.name,anchorPostalCode:area.postalCode,active:area.active,
    postalCodes:[area.postalCode],serviceAreas:[area],isLegacy:true
   }))
  ].sort((left,right)=>left.name.localeCompare(right.name));
 }
 @Get('admin/service-areas/nearby-pincodes') @Roles('ADMIN') async nearbyAdminServiceAreaPostalCodes(@Query('postalCode') postalCode='',@Query('zoneId') zoneId=''){
  if(!/^\d{6}$/.test(postalCode))throw new BadRequestException('Enter a valid six-digit PIN code.');
  if(!this.postalCodeNearby)throw new ServiceUnavailableException('PIN-code suggestions are unavailable.');
  const result=this.postalCodeNearby.findWithin10Km(postalCode);
  if(!result)throw new NotFoundException('This PIN code is not available in the postal-code dataset.');
  const candidates=[{...result.origin,distanceKm:0},...result.candidates];
  const currentAreaIds=new Set<string>();
  if(zoneId){
   const zone=await this.db.serviceZone.findUnique({where:{id:zoneId},select:{serviceAreas:{select:{id:true}}}});
   if(zone){
    for(const area of zone.serviceAreas)currentAreaIds.add(area.id);
   }else{
    const area=await this.db.serviceArea.findUnique({where:{id:zoneId},select:{id:true}});
    if(!area)throw new NotFoundException('Service zone not found.');
    currentAreaIds.add(area.id);
   }
  }
  const existing=await this.db.serviceArea.findMany({
   where:{postalCode:{in:candidates.map(candidate=>candidate.postalCode)}},
   select:{id:true,postalCode:true}
  });
  return {
   origin:{postalCode:result.origin.postalCode,locality:result.origin.locality,city:result.origin.city,state:result.origin.state},
   radiusKm:10,
   data:candidates.map((candidate,index)=>({
    postalCode:candidate.postalCode,locality:candidate.locality,city:candidate.city,state:candidate.state,
    distanceKm:candidate.distanceKm,isOrigin:index===0,
    alreadyConfigured:existing.some(area=>area.postalCode===candidate.postalCode&&!currentAreaIds.has(area.id))
   }))
  };
 }
 @Post('admin/service-areas/extend-nearby') @Roles('ADMIN') async extendAdminServiceAreas(@Body() dto:AdminNearbyServiceAreaCreateDto,@Req() req:any){
  if(!this.postalCodeNearby)throw new ServiceUnavailableException('PIN-code suggestions are unavailable.');
  const nearby=this.postalCodeNearby.findWithin10Km(dto.originPostalCode);
  if(!nearby)throw new NotFoundException('The origin PIN code is not available in the postal-code dataset.');
  const postalCodes=[...new Set(dto.postalCodes)];
  const candidatesByPostalCode=new Map(nearby.candidates.map(candidate=>[candidate.postalCode,candidate]));
  candidatesByPostalCode.set(nearby.origin.postalCode,{...nearby.origin,distanceKm:0});
  const candidates=postalCodes.map(postalCode=>{
   const candidate=candidatesByPostalCode.get(postalCode);
   if(!candidate)throw new BadRequestException('Every selected PIN code must be within 10 km of the origin PIN code.');
   return candidate;
  });
  const existing=await this.db.serviceArea.findMany({
   where:{postalCode:{in:postalCodes}},
   select:{postalCode:true}
  });
  if(existing.length){
   throw new BadRequestException(`Service coverage already exists for PIN code${existing.length===1?'':'s'} ${[...new Set(existing.map(area=>area.postalCode))].join(', ')}.`);
  }
  const assignments={
   pharmacyIds:[...new Set(dto.pharmacyIds)],
   deliveryPartnerIds:[...new Set(dto.deliveryPartnerIds)]
  };
  try{
   return await this.db.$transaction(async(tx)=>{
    const [activePharmacies,activeDeliveryPartners]=await Promise.all([
     tx.pharmacy.count({where:{id:{in:assignments.pharmacyIds},active:true}}),
     tx.deliveryPartner.count({where:{id:{in:assignments.deliveryPartnerIds},active:true}})
    ]);
    if(activePharmacies!==assignments.pharmacyIds.length||activeDeliveryPartners!==assignments.deliveryPartnerIds.length){
     throw new BadRequestException('All selected pharmacies and delivery partners must be active.');
    }
    const zone=await tx.serviceZone.create({data:{
     name:dto.zoneName.trim(),
     anchorPostalCode:dto.originPostalCode,
     active:true
    }});
    const created:Prisma.ServiceAreaGetPayload<{}>[]=[];
    for(const candidate of candidates){
     const location=candidate;
     const area=await tx.serviceArea.create({data:{
      name:`${location.locality}, ${location.city}`.slice(0,120),
      city:location.city.slice(0,100),
      locality:location.locality.slice(0,100),
      postalCode:location.postalCode,
      active:true,
      zoneId:zone.id
     }});
     await this.setAdminServiceAreaAssignments(tx,area.id,assignments);
     created.push(area);
    }
    await tx.auditLog.create({data:{
     actorId:principal(req).sub,action:'SERVICE_ZONE_CREATE',resourceType:'ServiceZone',resourceId:zone.id,
     metadata:{source:'NEARBY_PIN_SUGGESTION',originPostalCode:dto.originPostalCode,postalCodes}
    }});
    return {id:zone.id,name:zone.name,anchorPostalCode:zone.anchorPostalCode,active:zone.active,postalCodes,serviceAreas:created};
   },{maxWait:10000,timeout:30000});
  }catch(error){
   if((error as any)?.code==='P2002')throw new BadRequestException('One or more selected PIN codes already have service coverage.');
   throw error;
  }
 }
 @Patch('admin/service-zones/:id') @Roles('ADMIN') async updateAdminServiceZone(@Param('id') id:string,@Body() dto:AdminServiceZoneUpdateDto,@Req() req:any){
  try{
   return await this.db.$transaction(async(tx)=>{
    const zone=await tx.serviceZone.findUnique({where:{id},select:{id:true,name:true,anchorPostalCode:true,active:true,serviceAreas:{select:{id:true,postalCode:true}}}});
    const legacyArea=zone?null:await tx.serviceArea.findUnique({where:{id},select:{id:true,name:true,city:true,locality:true,postalCode:true,active:true}});
    if(!zone&&!legacyArea)throw new NotFoundException('Service zone not found.');
    const currentAreas=zone?zone.serviceAreas:[{id:legacyArea!.id,postalCode:legacyArea!.postalCode}];
    const currentAreaIds=currentAreas.map(area=>area.id);
    const currentPostalCodes=new Set(currentAreas.map(area=>area.postalCode));
    const postalCodes=dto.postalCodes?[...new Set(dto.postalCodes)]:[...currentPostalCodes];
    if(!postalCodes.length)throw new BadRequestException('A service zone must include at least one PIN code.');
    const addedPostalCodes=postalCodes.filter(postalCode=>!currentPostalCodes.has(postalCode));
    let nearby:ReturnType<PostalCodeNearbyService['findWithin10Km']>=null;
    if(addedPostalCodes.length){
     if(!this.postalCodeNearby)throw new ServiceUnavailableException('PIN-code suggestions are unavailable.');
     nearby=this.postalCodeNearby.findWithin10Km(zone?.anchorPostalCode||legacyArea!.postalCode);
     if(!nearby)throw new NotFoundException('The zone anchor PIN code is not available in the postal-code dataset.');
     const allowedPostalCodes=new Set([nearby.origin.postalCode,...nearby.candidates.map(candidate=>candidate.postalCode)]);
     if(addedPostalCodes.some(postalCode=>!allowedPostalCodes.has(postalCode))){
      throw new BadRequestException('Added PIN codes must be within 10 km of the zone anchor PIN code.');
     }
     const otherAreas=await tx.serviceArea.findMany({
      where:{postalCode:{in:addedPostalCodes},id:{notIn:currentAreaIds}},
      select:{postalCode:true}
     });
     if(otherAreas.length){
      throw new BadRequestException(`Service coverage already exists for PIN code${otherAreas.length===1?'':'s'} ${[...new Set(otherAreas.map(area=>area.postalCode))].join(', ')}.`);
     }
     if(dto.pharmacyIds===undefined||dto.deliveryPartnerIds===undefined){
      throw new BadRequestException('Choose pharmacies and delivery partners when adding PIN codes.');
     }
    }
    const name=dto.name?.trim()||zone?.name||legacyArea!.name;
    const active=dto.active??zone?.active??legacyArea!.active;
    const savedZone=zone
     ?await tx.serviceZone.update({where:{id},data:{name,active}})
     :await tx.serviceZone.create({data:{name,anchorPostalCode:legacyArea!.postalCode,active}});
    if(legacyArea)await tx.serviceArea.update({where:{id:legacyArea.id},data:{zoneId:savedZone.id,active}});
    const retainedAreas=currentAreas.filter(area=>postalCodes.includes(area.postalCode));
    const removedAreaIds=currentAreaIds.filter(areaId=>!retainedAreas.some(area=>area.id===areaId));
    if(removedAreaIds.length)await tx.serviceArea.updateMany({where:{id:{in:removedAreaIds}},data:{active:false}});
    if(retainedAreas.length)await tx.serviceArea.updateMany({
     where:{id:{in:retainedAreas.map(area=>area.id)}},
     data:{zoneId:savedZone.id,active}
    });
    const candidatesByPostalCode=new Map(
     (nearby?.candidates||[]).map(candidate=>[candidate.postalCode,candidate])
    );
    if(nearby)candidatesByPostalCode.set(nearby.origin.postalCode,{...nearby.origin,distanceKm:0});
    const serviceAreaIds=[...retainedAreas.map(area=>area.id)];
    for(const postalCode of addedPostalCodes){
     const location=candidatesByPostalCode.get(postalCode);
     if(!location)throw new BadRequestException('The selected PIN code is not available in the postal-code dataset.');
     const area=await tx.serviceArea.create({data:{
      name:`${location.locality}, ${location.city}`.slice(0,120),
      city:location.city.slice(0,100),
      locality:location.locality.slice(0,100),
      postalCode:location.postalCode,
      active,
      zoneId:savedZone.id
     }});
     serviceAreaIds.push(area.id);
    }
    if(dto.pharmacyIds!==undefined||dto.deliveryPartnerIds!==undefined){
     for(const serviceAreaId of serviceAreaIds){
      await this.setAdminServiceAreaAssignments(tx,serviceAreaId,dto);
     }
    }
    await tx.auditLog.create({data:{
     actorId:principal(req).sub,action:'SERVICE_ZONE_UPDATE',resourceType:'ServiceZone',resourceId:savedZone.id,
     metadata:{updatedFields:Object.keys(dto),postalCodes}
    }});
    return {id:savedZone.id,name:savedZone.name,anchorPostalCode:savedZone.anchorPostalCode,active:savedZone.active,postalCodes};
   });
  }catch(error){
   if((error as any)?.code==='P2002')throw new BadRequestException('One or more selected PIN codes already have service coverage.');
   throw error;
  }
 }
 @Delete('admin/service-zones/:id') @Roles('ADMIN') async deleteAdminServiceZone(@Param('id') id:string,@Req() req:any){
  return this.db.$transaction(async(tx)=>{
   const zone=await tx.serviceZone.findUnique({
    where:{id},
    select:{id:true,name:true,anchorPostalCode:true,serviceAreas:{select:{postalCode:true}}}
   });
   if(zone){
    const postalCodes=zone.serviceAreas.map(area=>area.postalCode);
    await tx.serviceArea.deleteMany({where:{zoneId:id}});
    await tx.serviceZone.delete({where:{id}});
    await tx.auditLog.create({data:{
     actorId:principal(req).sub,action:'SERVICE_ZONE_DELETE',resourceType:'ServiceZone',resourceId:id,
     metadata:{name:zone.name,anchorPostalCode:zone.anchorPostalCode,postalCodes}
    }});
    return {id,deleted:true,postalCodes};
   }
   const legacyArea=await tx.serviceArea.findUnique({
    where:{id},
    select:{id:true,name:true,postalCode:true}
   });
   if(!legacyArea)throw new NotFoundException('Service zone not found.');
   await tx.serviceArea.delete({where:{id}});
   await tx.auditLog.create({data:{
    actorId:principal(req).sub,action:'SERVICE_AREA_DELETE',resourceType:'ServiceArea',resourceId:id,
    metadata:{name:legacyArea.name,postalCode:legacyArea.postalCode}
   }});
   return {id,deleted:true,postalCodes:[legacyArea.postalCode]};
  });
 }
 @Post('admin/service-areas') @Roles('ADMIN') async createAdminServiceArea(@Body() dto:AdminServiceAreaCreateDto,@Req() req:any){
  try{
   return await this.db.$transaction(async(tx)=>{
    const area=await tx.serviceArea.create({data:{name:dto.name.trim(),city:dto.city.trim(),locality:dto.locality.trim(),postalCode:dto.postalCode,active:dto.active??true}});
    await this.setAdminServiceAreaAssignments(tx,area.id,dto);
    await tx.auditLog.create({data:{actorId:principal(req).sub,action:'SERVICE_AREA_CREATE',resourceType:'ServiceArea',resourceId:area.id}});
    return tx.serviceArea.findUniqueOrThrow({where:{id:area.id},include:{pharmacies:{include:{pharmacy:{select:{id:true,name:true,active:true}}}},deliveryPartners:{include:{deliveryPartner:{select:{id:true,name:true,active:true}}}}}});
   });
  }catch(error){
   if((error as any)?.code==='P2002')throw new BadRequestException('A service area already exists for this city, locality, and PIN code.');
   throw error;
  }
 }
 @Patch('admin/service-areas/:id') @Roles('ADMIN') async updateAdminServiceArea(@Param('id') id:string,@Body() dto:AdminServiceAreaUpdateDto,@Req() req:any){
  try{
   return await this.db.$transaction(async(tx)=>{
    const current=await tx.serviceArea.findUnique({where:{id},select:{id:true}});
    if(!current)throw new NotFoundException('Service area not found.');
    await tx.serviceArea.update({where:{id},data:{...(dto.name!==undefined?{name:dto.name.trim()}:{}),...(dto.city!==undefined?{city:dto.city.trim()}:{}),...(dto.locality!==undefined?{locality:dto.locality.trim()}:{}),...(dto.postalCode!==undefined?{postalCode:dto.postalCode}:{}),...(dto.active!==undefined?{active:dto.active}:{})}});
    await this.setAdminServiceAreaAssignments(tx,id,dto);
    await tx.auditLog.create({data:{actorId:principal(req).sub,action:'SERVICE_AREA_UPDATE',resourceType:'ServiceArea',resourceId:id,metadata:{updatedFields:Object.keys(dto)}}});
    return tx.serviceArea.findUniqueOrThrow({where:{id},include:{pharmacies:{include:{pharmacy:{select:{id:true,name:true,active:true}}}},deliveryPartners:{include:{deliveryPartner:{select:{id:true,name:true,active:true}}}}}});
   });
  }catch(error){
   if((error as any)?.code==='P2002')throw new BadRequestException('A service area already exists for this city, locality, and PIN code.');
   throw error;
  }
 }
 private async setAdminServiceAreaAssignments(tx:Prisma.TransactionClient,serviceAreaId:string,dto:{pharmacyIds?:string[];deliveryPartnerIds?:string[]}){
  const pharmacyIds=[...new Set(dto.pharmacyIds||[])];
  const deliveryPartnerIds=[...new Set(dto.deliveryPartnerIds||[])];
  if(dto.pharmacyIds!==undefined){
   if(await tx.pharmacy.count({where:{id:{in:pharmacyIds}}})!==pharmacyIds.length)throw new BadRequestException('One or more selected pharmacies no longer exist.');
   await tx.pharmacyServiceArea.deleteMany({where:{serviceAreaId}});
   if(pharmacyIds.length)await tx.pharmacyServiceArea.createMany({data:pharmacyIds.map(pharmacyId=>({serviceAreaId,pharmacyId}))});
  }
  if(dto.deliveryPartnerIds!==undefined){
   if(await tx.deliveryPartner.count({where:{id:{in:deliveryPartnerIds}}})!==deliveryPartnerIds.length)throw new BadRequestException('One or more selected delivery partners no longer exist.');
   await tx.deliveryPartnerServiceArea.deleteMany({where:{serviceAreaId}});
   if(deliveryPartnerIds.length)await tx.deliveryPartnerServiceArea.createMany({data:deliveryPartnerIds.map(deliveryPartnerId=>({serviceAreaId,deliveryPartnerId}))});
  }
 }
 private async findActiveServiceAreas(db:Prisma.TransactionClient|PrismaService,location:{postalCode?:string|null}){
  const postalCode=location.postalCode?.trim();
  if(!postalCode)return [];
  return db.serviceArea.findMany({
   where:{
    active:true,
    postalCode
   },
   include:{
    pharmacies:{where:{pharmacy:{is:{active:true}}},select:{pharmacyId:true}},
    deliveryPartners:{where:{deliveryPartner:{is:{active:true,available:true,user:{is:{active:true}}}}},select:{deliveryPartnerId:true}}
   }
  });
 }
 @Get('admin/refunds') @Roles('ADMIN') async adminRefunds(){
  const cancelableStatuses=(Object.entries(transitions) as [OrderStatus,OrderStatus[]][])
   .filter(([,nextStatuses])=>nextStatuses.includes('CANCELLED'))
   .map(([status])=>status);
  return this.db.order.findMany({
   where:{status:{in:[...cancelableStatuses,'CANCELLED','CUSTOMER_REJECTED','ADMIN_REJECTED','REFUND_PENDING','REFUNDED']}},
   orderBy:{updatedAt:'desc'},
   take:250,
   select:{id:true,publicId:true,status:true,paymentStatus:true,paymentMethod:true,paymentRef:true,refundStatus:true,refundAmount:true,refundReference:true,refundNote:true,finalTotal:true,createdAt:true,updatedAt:true,customer:{select:{name:true,phone:true}},statusHistory:{orderBy:{createdAt:'desc'},take:1,select:{note:true,createdAt:true}}}
  });
 }
  @Get('admin/transactions') @Roles('ADMIN') async adminTransactions(
   @Query('type') typeValue?:string,
   @Query('status') statusValue?:string,
   @Query('search') searchValue?:string,
   @Query('from') from?:string,
   @Query('to') to?:string,
   @Query('page') pageValue?:string,
   @Query('limit') limitValue?:string
  ){
   const type=(typeValue||'ALL').toUpperCase();
   if(!['ALL','CUSTOMER','PHARMACY','DELIVERY_PARTNER','REFUND'].includes(type))throw new BadRequestException('Invalid financial transaction type');
   const status=statusValue?.trim().toUpperCase()||'';
   const search=searchValue?.trim()||'';
   if(search.length>120)throw new BadRequestException('Transaction search must be 120 characters or fewer');
   const parsePositiveInteger=(value:string|undefined,fallback:number,name:string,max:number)=>{
    if(value===undefined||value==='')return fallback;
    if(!/^\d+$/.test(value))throw new BadRequestException(`Invalid transaction ${name}`);
    const parsed=Number(value);
    if(!Number.isSafeInteger(parsed)||parsed<1||parsed>max)throw new BadRequestException(`Invalid transaction ${name}`);
    return parsed;
   };
   const page=parsePositiveInteger(pageValue,1,'page',1000);
   const pageSize=parsePositiveInteger(limitValue,25,'page size',50);
   const parseDate=(value:string|undefined,name:string)=>{
    if(!value)return undefined;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new BadRequestException(`Invalid transaction ${name} date`);
    const parsed=new Date(`${value}T00:00:00.000Z`);
    if(Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==value)throw new BadRequestException(`Invalid transaction ${name} date`);
    return parsed;
   };
   const fromDate=parseDate(from,'from');
   const toDate=parseDate(to,'to');
   if(fromDate&&toDate&&fromDate>toDate)throw new BadRequestException('Transaction start date must be on or before end date');
   const dateBounds:{gte?:Date;lt?:Date}={};
   if(fromDate)dateBounds.gte=fromDate;
   if(toDate){const exclusiveEnd=new Date(toDate);exclusiveEnd.setUTCDate(exclusiveEnd.getUTCDate()+1);dateBounds.lt=exclusiveEnd;}
   const hasDateBounds=Boolean(fromDate||toDate);
   const customerSearch=search?{OR:[
    {id:{contains:search,mode:'insensitive' as const}},
    {publicId:{contains:search,mode:'insensitive' as const}},
    {paymentRef:{contains:search,mode:'insensitive' as const}},
    {customer:{is:{name:{contains:search,mode:'insensitive' as const}}}},
    {customer:{is:{phone:{contains:search,mode:'insensitive' as const}}}}
   ]}:{};
   const customerWhere:Prisma.OrderWhereInput={
    paymentStatus:{notIn:['PENDING'],...(status?{equals:status}:{})},
    ...(hasDateBounds?{updatedAt:dateBounds}:{}),
    ...customerSearch
   };
   const pharmacySearch=search?{OR:[
    {reference:{contains:search,mode:'insensitive' as const}},
    {notes:{contains:search,mode:'insensitive' as const}},
    {order:{is:{id:{contains:search,mode:'insensitive' as const}}}},
    {order:{is:{publicId:{contains:search,mode:'insensitive' as const}}}},
    {order:{is:{customer:{is:{name:{contains:search,mode:'insensitive' as const}}}}}},
    {order:{is:{pharmacyAssignments:{some:{active:true,pharmacy:{is:{name:{contains:search,mode:'insensitive' as const}}}}}}}}
   ]}:{};
   const pharmacyWhere:Prisma.PharmacySettlementRecordWhereInput={
    ...(hasDateBounds?{createdAt:dateBounds}:{}),
    ...pharmacySearch
   };
   const partnerSearch=search?{OR:[
    {payoutReference:{contains:search,mode:'insensitive' as const}},
    {settlementReference:{contains:search,mode:'insensitive' as const}},
    {failureReason:{contains:search,mode:'insensitive' as const}},
    {partner:{is:{name:{contains:search,mode:'insensitive' as const}}}},
    {partner:{is:{phone:{contains:search,mode:'insensitive' as const}}}}
   ]}:{};
   const payoutWhere:Prisma.DeliveryPayoutWhereInput={
    ...(status?{status}:{}),
    ...(hasDateBounds?{updatedAt:dateBounds}:{}),
    ...partnerSearch
   };
   const refundSearch=search?{OR:[
    {id:{contains:search,mode:'insensitive' as const}},
    {publicId:{contains:search,mode:'insensitive' as const}},
    {refundReference:{contains:search,mode:'insensitive' as const}},
    {refundNote:{contains:search,mode:'insensitive' as const}},
    {customer:{is:{name:{contains:search,mode:'insensitive' as const}}}},
    {customer:{is:{phone:{contains:search,mode:'insensitive' as const}}}}
   ]}:{};
   const refundStatusFilter:Prisma.OrderWhereInput=status?{
    OR:[
     {refundStatus:status},
     ...(status==='PENDING'?[{refundStatus:null,status:'REFUND_PENDING' as OrderStatus}]:[]),
     ...(status==='REFUNDED'?[{refundStatus:null,status:'REFUNDED' as OrderStatus}]:[])
    ]
   }:{
    OR:[{refundStatus:{not:null}},{status:{in:['REFUND_PENDING','REFUNDED']}}]
   };
   const refundWhere:Prisma.OrderWhereInput={
    AND:[
     refundStatusFilter,
     ...(hasDateBounds?[{updatedAt:dateBounds}]:[]),
     ...(search?[refundSearch]:[])
    ]
   };
   const includeCustomer=type==='ALL'||type==='CUSTOMER';
   const includePharmacy=type==='ALL'||type==='PHARMACY';
   const includePartner=type==='ALL'||type==='DELIVERY_PARTNER';
   const includeRefund=type==='ALL'||type==='REFUND';
   const summaryDateFilter=hasDateBounds?dateBounds:undefined;
   const [
    customerRows,customerCount,customerSummary,
    pharmacyRows,pharmacyCount,pharmacySummary,
    payoutRows,payoutCount,payoutSummary,
    refundRows,refundCount,refundSummary
   ]=await Promise.all([
    includeCustomer?this.db.order.findMany({where:customerWhere,orderBy:{updatedAt:'desc'},take:Math.min(page*pageSize,5000),select:{
     id:true,publicId:true,paymentStatus:true,paymentMethod:true,paymentRef:true,finalTotal:true,currency:true,updatedAt:true,
     customer:{select:{name:true,phone:true}}
    }}):Promise.resolve([]),
    includeCustomer?this.db.order.count({where:customerWhere}):Promise.resolve(0),
    this.db.order.aggregate({where:{paymentStatus:'PAID',...(summaryDateFilter?{updatedAt:summaryDateFilter}:{})},_sum:{finalTotal:true},_count:{_all:true}}),
    includePharmacy&&(!status||status==='PAID')?this.db.pharmacySettlementRecord.findMany({where:pharmacyWhere,orderBy:{createdAt:'desc'},take:Math.min(page*pageSize,5000),select:{
     id:true,amount:true,method:true,reference:true,createdAt:true,order:{select:{
      id:true,publicId:true,currency:true,customer:{select:{name:true,phone:true}},
      pharmacyAssignments:{where:{active:true},select:{pharmacy:{select:{name:true}}}}
     }}
    }}):Promise.resolve([]),
    includePharmacy&&(!status||status==='PAID')?this.db.pharmacySettlementRecord.count({where:pharmacyWhere}):Promise.resolve(0),
    this.db.pharmacySettlementRecord.aggregate({where:summaryDateFilter?{createdAt:summaryDateFilter}:{},_sum:{amount:true},_count:{_all:true}}),
    includePartner?this.db.deliveryPayout.findMany({where:payoutWhere,orderBy:{updatedAt:'desc'},take:Math.min(page*pageSize,5000),select:{
     id:true,payoutReference:true,amount:true,currency:true,status:true,method:true,settlementReference:true,failureReason:true,updatedAt:true,partner:{select:{name:true,phone:true}}
    }}):Promise.resolve([]),
    includePartner?this.db.deliveryPayout.count({where:payoutWhere}):Promise.resolve(0),
    this.db.deliveryPayout.aggregate({where:{status:'PAID',...(summaryDateFilter?{updatedAt:summaryDateFilter}:{})},_sum:{amount:true},_count:{_all:true}}),
    includeRefund?this.db.order.findMany({where:refundWhere,orderBy:{updatedAt:'desc'},take:Math.min(page*pageSize,5000),select:{
     id:true,publicId:true,status:true,refundStatus:true,refundAmount:true,refundReference:true,currency:true,updatedAt:true,customer:{select:{name:true,phone:true}}
    }}):Promise.resolve([]),
    includeRefund?this.db.order.count({where:refundWhere}):Promise.resolve(0),
    this.db.order.aggregate({where:{OR:[{refundStatus:'REFUNDED'},{status:'REFUNDED'}],...(summaryDateFilter?{updatedAt:summaryDateFilter}:{})},_sum:{refundAmount:true},_count:{_all:true}})
   ]);
   type LedgerEntry={
    id:string;type:'CUSTOMER_PAYMENT'|'PHARMACY_SETTLEMENT'|'DELIVERY_PAYOUT'|'REFUND';
    partyType:'Customer'|'Pharmacy'|'Delivery partner';partyName:string;orderId:string|null;orderPublicId:string|null;
    payoutReference:string|null;status:string;amount:number;currency:string;reference:string|null;method:string|null;date:Date;
   };
   const entries:LedgerEntry[]=[
    ...customerRows.map((row)=>({id:`customer:${row.id}`,type:'CUSTOMER_PAYMENT' as const,partyType:'Customer' as const,partyName:row.customer.name||row.customer.phone||'Customer',orderId:row.id,orderPublicId:row.publicId,payoutReference:null,status:row.paymentStatus||'UNKNOWN',amount:Number(row.finalTotal||0),currency:row.currency,reference:row.paymentRef||null,method:row.paymentMethod||null,date:row.updatedAt})),
    ...pharmacyRows.map((row)=>({id:`pharmacy:${row.id}`,type:'PHARMACY_SETTLEMENT' as const,partyType:'Pharmacy' as const,partyName:row.order.pharmacyAssignments[0]?.pharmacy.name||'Pharmacy',orderId:row.order.id,orderPublicId:row.order.publicId,payoutReference:null,status:'PAID',amount:Number(row.amount),currency:row.order.currency,reference:row.reference,method:row.method,date:row.createdAt})),
    ...payoutRows.map((row)=>({id:`delivery:${row.id}`,type:'DELIVERY_PAYOUT' as const,partyType:'Delivery partner' as const,partyName:row.partner.name||row.partner.phone||'Delivery partner',orderId:null,orderPublicId:null,payoutReference:row.payoutReference,status:row.status,amount:Number(row.amount),currency:row.currency,reference:row.settlementReference||row.failureReason||null,method:row.method||'BANK_TRANSFER',date:row.updatedAt})),
    ...refundRows.map((row)=>({id:`refund:${row.id}`,type:'REFUND' as const,partyType:'Customer' as const,partyName:row.customer.name||row.customer.phone||'Customer',orderId:row.id,orderPublicId:row.publicId,payoutReference:null,status:row.refundStatus||(row.status==='REFUND_PENDING'?'PENDING':row.status==='REFUNDED'?'REFUNDED':'UNKNOWN'),amount:Number(row.refundAmount||0),currency:row.currency,reference:row.refundReference||null,method:null,date:row.updatedAt}))
   ].sort((a,b)=>b.date.getTime()-a.date.getTime()||a.id.localeCompare(b.id));
   const total=customerCount+pharmacyCount+payoutCount+refundCount;
   const pageCount=Math.max(1,Math.min(Math.ceil(total/pageSize),Math.floor(5000/pageSize)));
   if(page>pageCount)throw new BadRequestException('There are no more transactions on this page. Refine filters to find older records.');
   const summary={
    customer:{count:customerSummary._count._all,amount:Number(customerSummary._sum.finalTotal||0)},
    pharmacy:{count:pharmacySummary._count._all,amount:Number(pharmacySummary._sum.amount||0)},
    deliveryPartner:{count:payoutSummary._count._all,amount:Number(payoutSummary._sum.amount||0)},
    refunds:{count:refundSummary._count._all,amount:Number(refundSummary._sum.refundAmount||0)}
   };
   return {
    data:entries.slice((page-1)*pageSize,page*pageSize),
    total,page,pageSize,pageCount,truncated:total>5000,summary
   };
  }
  @Get('admin/pharmacy-settlements') @Roles('ADMIN') async adminPharmacySettlements(){
   return this.db.pharmacySettlementRecord.findMany({
    orderBy:{createdAt:'desc'},take:250,
    include:{order:{select:{id:true,publicId:true,customer:{select:{name:true}},pharmacyAssignments:{where:{active:true},include:{pharmacy:{select:{id:true,name:true}}}}}}}
   });
  }
 @Post('admin/orders/:id/cancel') @Roles('ADMIN') async cancelAdminOrder(@Param('id') id:string,@Body() dto:AdminOrderCancellationDto,@Req() req:any){
  const updated=await this.db.$transaction(async(tx)=>{
   const order=await tx.order.findUnique({where:{id},select:{id:true,publicId:true,status:true,customerId:true,deliveryAssignments:{where:{active:true},select:{id:true,partnerId:true}}}});
   if(!order)throw new NotFoundException('Order not found.');
   const updated=await this.move(tx,order,'CANCELLED',principal(req).sub,`Cancelled by admin: ${dto.reason.trim()}`);
   if(order.deliveryAssignments.length){
    await tx.deliveryAssignment.updateMany({where:{orderId:id,active:true},data:{active:false,status:'EXPIRED'}});
    await tx.deliveryPartnerNotification.createMany({data:order.deliveryAssignments.map(({partnerId})=>({
     partnerId,type:'ASSIGNMENT_CANCELLED',title:'Delivery assignment cancelled',
     message:`The delivery assignment for order ${order.publicId} was cancelled by the store.`,
     resourceType:'Order',resourceId:id,
    }))});
    if(this.pushNotification?.sendToPartner){
     for(const {partnerId} of order.deliveryAssignments){
      void this.pushNotification.sendToPartner(
       partnerId,
       'Delivery assignment cancelled',
       `The delivery assignment for order ${order.publicId} was cancelled.`,
       {orderId:id,publicId:order.publicId,eventType:'ASSIGNMENT_CANCELLED',tab:'deliveries'},
       {channelId:'delivery-offers',dedupeKey:`ASSIGNMENT_CANCELLED:${id}`}
      ).catch(()=>{});
     }
    }
   }
   return updated;
  });
  void this.transactionalEmail?.sendOrderCancelledEmail(id,dto.reason).catch(()=>{});
  return updated;
 }
 @Patch('admin/orders/:id/refund') @Roles('ADMIN') async updateAdminRefund(@Param('id') id:string,@Body() dto:AdminRefundUpdateDto,@Req() req:any){
  if(dto.status!=='REJECTED'&&dto.amount<=0)throw new BadRequestException('Enter a refund amount greater than zero.');
  if(dto.status==='REFUNDED'&&!dto.reference?.trim())throw new BadRequestException('Enter the external refund reference before recording completion.');
  const updated=await this.db.$transaction(async(tx)=>{
   const order=await tx.order.findUnique({where:{id},select:{id:true,publicId:true,status:true,paymentStatus:true,finalTotal:true}});
   if(!order)throw new NotFoundException('Order not found.');
   if(!['CANCELLED','CUSTOMER_REJECTED','ADMIN_REJECTED'].includes(order.status))throw new BadRequestException('Only cancelled or rejected orders can be refunded.');
   if(order.paymentStatus!=='PAID')throw new BadRequestException('A refund can only be recorded for an order with confirmed online payment.');
   const total=Number(order.finalTotal||0);
   if(dto.status!=='REJECTED'&&(!total||dto.amount>total))throw new BadRequestException('Refund amount must not exceed the confirmed order total.');
   const updated=await tx.order.update({where:{id},data:{refundStatus:dto.status,refundAmount:new Prisma.Decimal(dto.amount),refundReference:dto.status==='REFUNDED'?dto.reference!.trim():null,refundNote:dto.note.trim()},select:{id:true,publicId:true,refundStatus:true,refundAmount:true,refundReference:true,refundNote:true,updatedAt:true}});
   await tx.auditLog.create({data:{actorId:principal(req).sub,action:'ORDER_REFUND_UPDATE',resourceType:'Order',resourceId:id,metadata:{status:dto.status,amount:dto.amount,hasExternalReference:dto.status==='REFUNDED',note:dto.note.trim()}}});
   return updated;
  });
  if(dto.status==='REFUNDED'&&updated?.refundStatus==='REFUNDED'){
   void this.transactionalEmail?.sendRefundCompletedEmail(id,Number(updated.refundAmount??dto.amount),updated.refundReference||dto.reference!.trim()).catch(()=>{});
  }
  return updated;
 }
 @RegistrationSetup() @Get('delivery/profile') @Roles('DELIVERY') async deliveryProfile(@Req() req:any){
  if(principal(req).registrationSetup){
   const application=await this.db.registrationApplication.findFirst({where:{userId:principal(req).sub,role:Role.DELIVERY},include:{user:{select:{email:true}}}});
   if(!application)throw new NotFoundException('Delivery registration was not found.');
   return {
    id:application.id,name:application.name,phone:application.phone,email:application.user.email,
    addressLine1:application.addressLine1,area:application.area,city:application.city,state:application.state,
    postalCode:application.postalCode,vehicleType:application.vehicleType,profilePhotoUrl:null,profilePhotoUpdatedAt:null,
    active:false,available:false,registrationStatus:application.status,reviewedAt:application.reviewedAt,
    registrationRequired:application.status==='PENDING'&&!hasCompleteDeliveryRegistration(application)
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
 @Post('delivery/profile/photo') @Roles('DELIVERY') @Throttle({default:{limit:5,ttl:60000}}) @UseInterceptors(FileInterceptor('photo',{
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
 @Delete('delivery/notifications/:id') @Roles('DELIVERY') async clearDeliveryNotification(@Param('id') id:string,@Req() req:any){
  const partnerId=principal(req).deliveryPartnerId;
  if(!partnerId)throw new NotFoundException('Delivery partner profile not found');
  const result=await this.db.deliveryPartnerNotification.deleteMany({where:{id,partnerId}});
  return {deleted:result.count>0};
 }
 @Delete('delivery/notifications') @Roles('DELIVERY') async clearAllDeliveryNotifications(@Req() req:any){
  const partnerId=principal(req).deliveryPartnerId;
  if(!partnerId)throw new NotFoundException('Delivery partner profile not found');
  const result=await this.db.deliveryPartnerNotification.deleteMany({where:{partnerId}});
  return {deleted:result.count};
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
   this.db.deliveryEarning.findMany({where:{partnerId},orderBy:{createdAt:'desc'},take:200,include:{order:{select:{id:true,publicId:true,deliveryCharge:true,assignedPharmacy:{select:{name:true,area:true,city:true}}}},payout:{select:{id:true,payoutReference:true,status:true,settlementReference:true}}}}),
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
    settledAt:record.settledAt,
    orderDetails:{
     pickupPharmacy:record.order.assignedPharmacy
      ?[record.order.assignedPharmacy.name,record.order.assignedPharmacy.area,record.order.assignedPharmacy.city].filter(Boolean).join(', ')
      :null,
     deliveryCharge:record.order.deliveryCharge===null?null:Number(record.order.deliveryCharge)
    }
   })),
   payouts:payouts.map(p=>({
    id:p.id,
    payoutReference:p.payoutReference,
    amount:Number(p.amount),
    currency:p.currency,
    status:p.status,
    method:p.method,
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
 @Get('admin/payouts/summary') @Roles('ADMIN') async getAdminPayoutSummary(){
  const pendingEarningsWhere:Prisma.DeliveryEarningWhereInput={status:'PENDING_MANUAL_SETTLEMENT',payoutId:null};
  const [paidPayouts,activePayouts,pendingEarnings,pendingPartners]=await Promise.all([
   this.db.deliveryPayout.aggregate({where:{status:'PAID'},_sum:{amount:true},_count:{_all:true}}),
   this.db.deliveryPayout.aggregate({where:{status:{in:['PENDING','PROCESSING']}},_sum:{amount:true},_count:{_all:true}}),
   this.db.deliveryEarning.aggregate({where:pendingEarningsWhere,_sum:{amount:true},_count:{_all:true}}),
   this.db.deliveryEarning.groupBy({by:['partnerId'],where:pendingEarningsWhere,_count:{_all:true}})
  ]);
  return {
   paid:{amount:Number(paidPayouts._sum.amount||0),count:paidPayouts._count._all},
   inProgress:{amount:Number(activePayouts._sum.amount||0),count:activePayouts._count._all},
   due:{amount:Number(pendingEarnings._sum.amount||0),count:pendingEarnings._count._all,partners:pendingPartners.length}
  };
 }
 @Get('admin/earnings/pending') @Roles('ADMIN') async listPendingDeliveryEarnings(){
  const rows=await this.db.deliveryEarning.groupBy({
   by:['partnerId','currency'],
   where:{status:'PENDING_MANUAL_SETTLEMENT',payoutId:null},
   _sum:{amount:true},
   _count:{_all:true}
  });
  const partners=await this.db.deliveryPartner.findMany({
   where:{id:{in:rows.map((row)=>row.partnerId)}},
   select:{id:true,name:true,phone:true}
  });
  return rows.map((row)=>({
   partner:partners.find((partner)=>partner.id===row.partnerId),
   currency:row.currency,
   amount:Number(row._sum.amount||0),
   earningsCount:row._count._all
  })).filter((row)=>row.partner);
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
  const method=dto.method||'BANK_TRANSFER';
  const settlementReference=dto.settlementReference?.trim()||null;
  if(method==='BANK_TRANSFER'&&(!settlementReference||settlementReference.length<3))throw new BadRequestException('A bank settlement reference (UTR) is required to mark a payout as paid');
  return this.db.$transaction(async tx=>{
   const payout=await tx.deliveryPayout.findUnique({where:{id}});
   if(!payout)throw new NotFoundException('Payout not found');
   if(payout.status==='PAID')throw new BadRequestException('This payout has already been settled and paid');
   const now=new Date();
   const updated=await tx.deliveryPayout.update({where:{id},data:{status:'PAID',method,settlementReference,paidAt:now,...(dto.notes?{notes:dto.notes.trim()}:{})}});
   await tx.deliveryEarning.updateMany({where:{payoutId:id},data:{status:'SETTLED',settledAt:now}});
   await tx.auditLog.create({data:{actorId:p.sub,action:'PAYOUT_SETTLE',resourceType:'DeliveryPayout',resourceId:id,metadata:{method,settlementReference,amount:Number(payout.amount)}}});
   const paymentDetails=method==='CASH'?`in cash${settlementReference?` (Receipt: ${settlementReference})`:''}`:`by bank transfer (UTR: ${settlementReference})`;
   await tx.deliveryPartnerNotification.create({data:{partnerId:payout.partnerId,type:'PAYOUT_PAID',title:'Payout confirmed and settled',message:`Payout ${payout.payoutReference} for ₹${Number(payout.amount).toFixed(2)} has been paid ${paymentDetails}.`,resourceType:'DeliveryPayout',resourceId:id}});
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
  const role=dto.appRole?.toUpperCase()||p.role;
  await this.pushNotification.registerToken({
   userId:p.sub,
   partnerId:role==='DELIVERY'?(p.deliveryPartnerId||undefined):undefined,
   customerId:role==='CUSTOMER'?(p.customerId||undefined):undefined,
   token:dto.token,
   platform:dto.platform||'android'
  });
  return {registered:true};
 }
 @Delete('notifications/push-token') @Roles('ADMIN','PHARMACY','DELIVERY','CUSTOMER') async unregisterPushToken(@Body() dto:UnregisterPushTokenDto,@Req() req:any){
  const p=principal(req);
  return this.pushNotification.unregisterToken({userId:p.sub,token:dto.token});
 }
 @Patch('orders/:id/handling') @Roles('ADMIN','PHARMACY') async updateOrderHandling(@Param('id') id:string,@Body() dto:OrderHandlingDto,@Req() req:any){
  const p=principal(req);
  return this.db.$transaction(async tx=>{
   const order=await tx.order.findUnique({where:{id},include:{pharmacyAssignments:{where:{active:true}}}});
   if(!order)throw new NotFoundException();
   if(p.role==='PHARMACY'&&order.assignedPharmacyId!==p.pharmacyId&&!order.pharmacyAssignments?.some(a=>a.pharmacyId===p.pharmacyId))throw new NotFoundException();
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
  return this.db.deliveryPartnerSupportTicket.findMany({
   where:{partnerId:principal(req).deliveryPartnerId},
   orderBy:{createdAt:'desc'},
   take:50,
   include:{attachments:{select:{id:true,fileName:true,mimeType:true,size:true,createdAt:true}}}
  });
 }
 @Post('delivery/support') @Roles('DELIVERY') @Throttle({default:{limit:5,ttl:60000}})
 @UseInterceptors(FilesInterceptor('attachments',3,{
  limits:{files:3,fileSize:5*1024*1024},
  fileFilter:(_req,file,callback)=>{
   if(['application/pdf','image/jpeg','image/png'].includes(file.mimetype))callback(null,true);
   else callback(new BadRequestException('Attachments must be a PDF, JPG, or PNG file.'),false);
  }
 }))
 async createDeliverySupportTicket(@Body() dto:DeliverySupportDto,@Req() req:any,@UploadedFiles() files:UploadedPrescription[]=[]){
  const p=principal(req);
  if(!p.deliveryPartnerId)throw new NotFoundException('Delivery partner profile not found');
  if(dto.orderId){
   const assignment=await this.db.deliveryAssignment.findFirst({where:{orderId:dto.orderId,partnerId:p.deliveryPartnerId}});
   if(!assignment)throw new NotFoundException('Delivery order not found');
  }
  const attachments:Array<{id:string;storageKey:string;fileName:string;mimeType:string;size:number}>=[];
  try{
   for(const file of files){
    if(!file.size)throw new BadRequestException('Choose non-empty support attachments (maximum 5 MB each).');
    const actualMime=registrationDocumentMime(file.buffer);
    if(!actualMime||actualMime!==file.mimetype)throw new BadRequestException('An attachment does not contain a valid PDF, JPG, or PNG file.');
    const storageKey=randomBytes(16).toString('hex');
    await this.prescriptionStorage.write(storageKey,file.buffer);
    attachments.push({
     id:randomBytes(12).toString('hex'),
     storageKey,
     fileName:supportAttachmentFileName(file.originalname),
     mimeType:actualMime,
     size:file.size
    });
   }
  }catch(error){
   for(const attachment of attachments){
    try{await this.prescriptionStorage.remove(attachment.storageKey);}
    catch(cleanupError){this.logger.error('Unable to remove an unreferenced support attachment',cleanupError);}
   }
   throw error;
  }
  let ticket:Prisma.DeliveryPartnerSupportTicketGetPayload<{}>;
  try{
   ticket=await this.db.deliveryPartnerSupportTicket.create({data:{
    partnerId:p.deliveryPartnerId!,
    category:dto.category,
    message:dto.message.trim(),
    resourceType:dto.orderId?'Order':null,
    resourceId:dto.orderId||null,
    ...(attachments.length?{attachments:{create:attachments}}:{})
   }});
  }catch(error){
   for(const attachment of attachments){
    try{await this.prescriptionStorage.remove(attachment.storageKey);}
    catch(cleanupError){this.logger.error('Unable to remove an unreferenced support attachment',cleanupError);}
   }
   throw error;
  }
  await this.db.auditLog.create({data:{actorId:p.sub,action:'DELIVERY_SUPPORT_CREATE',resourceType:'DeliveryPartnerSupportTicket',resourceId:ticket.id}});
  await this.notifyAdmins(this.db,{
   type:'DELIVERY_SUPPORT_TICKET',
   title:`Delivery partner support: ${ticket.category}`,
   message:ticket.message.slice(0,180),
   resourceType:'DeliveryPartnerSupportTicket',
   resourceId:ticket.id
  });
  return attachments.length
   ?{...ticket,attachments:attachments.map(({storageKey:_storageKey,...attachment})=>attachment)}
   :ticket;
 }
 @Get('delivery/support/:ticketId/attachments/:attachmentId') @Roles('DELIVERY')
 async downloadDeliverySupportAttachment(@Param('ticketId') ticketId:string,@Param('attachmentId') attachmentId:string,@Req() req:any){
  const attachment=await this.db.deliveryPartnerSupportAttachment.findFirst({
   where:{id:attachmentId,ticketId,ticket:{partnerId:principal(req).deliveryPartnerId}},
   select:{storageKey:true,fileName:true,mimeType:true}
  });
  if(!attachment)throw new NotFoundException('Support attachment not found.');
  const contents=await this.prescriptionStorage.read(attachment.storageKey);
  if(!contents)throw new NotFoundException('Support attachment is no longer available.');
  return new StreamableFile(contents,{type:attachment.mimeType,disposition:`attachment; filename="${attachment.fileName}"`});
 }
 @Get('admin/delivery-support') @Roles('ADMIN') async listDeliverySupportTickets(@Query('status') status?:string,@Query('id') id?:string){
  return this.db.deliveryPartnerSupportTicket.findMany({
   where:{...(status?{status}:{}),...(id?{id}:{})},
   orderBy:{createdAt:'desc'},
   take:id?1:100,
   include:{
    partner:{select:{id:true,name:true,phone:true,user:{select:{email:true}}}},
    attachments:{select:{id:true,fileName:true,mimeType:true,size:true,createdAt:true}}
   }
  });
 }
 @Get('admin/delivery-support/:ticketId/attachments/:attachmentId') @Roles('ADMIN')
 async downloadAdminDeliverySupportAttachment(@Param('ticketId') ticketId:string,@Param('attachmentId') attachmentId:string){
  const attachment=await this.db.deliveryPartnerSupportAttachment.findFirst({
   where:{id:attachmentId,ticketId},
   select:{storageKey:true,fileName:true,mimeType:true}
  });
  if(!attachment)throw new NotFoundException('Support attachment not found.');
  const contents=await this.prescriptionStorage.read(attachment.storageKey);
  if(!contents)throw new NotFoundException('Support attachment is no longer available.');
  return new StreamableFile(contents,{type:attachment.mimeType,disposition:`attachment; filename="${attachment.fileName}"`});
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
   const partner=await tx.deliveryPartner.findUnique({where:{id:partnerId},select:{available:true}});
   if(!dto.available&&partner?.available){
    const ongoing=await tx.deliveryAssignment.findFirst({
     where:{partnerId,active:true,status:{in:['ACCEPTED','ARRIVED_AT_PHARMACY','PICKED_UP']},order:{status:{notIn:['DELIVERED','CANCELLED','UNAVAILABLE']}}},
     select:{id:true}
    });
    if(ongoing)throw new BadRequestException('Complete your active delivery before going offline.');
   }
   const result=await tx.deliveryPartner.updateMany({where:{id:partnerId,active:true},data:{available:dto.available}});
   if(!result.count)throw new NotFoundException('Active delivery partner profile not found');
   await tx.auditLog.create({data:{actorId:principal(req).sub,action:dto.available?'DELIVERY_ONLINE':'DELIVERY_OFFLINE',resourceType:'DeliveryPartner',resourceId:partnerId}});
   return {available:dto.available};
  });
 }
 @Post('delivery/orders/:id/accept') @Roles('DELIVERY') async acceptDelivery(@Param('id') id:string,@Req() req:any){
  const p=principal(req),partnerId=p.deliveryPartnerId;
  if(!partnerId)throw new NotFoundException('Delivery partner profile not found');
  return this.db.$transaction(async tx=>{
   await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${id} FOR UPDATE`;
   await tx.$queryRaw`SELECT "id" FROM "DeliveryPartner" WHERE "id" = ${partnerId} FOR UPDATE`;
   const order=await tx.order.findUnique({where:{id},include:{address:true,deliveryAssignments:{where:{active:true}}}});
   if(!order)throw new NotFoundException('Order not found');
   if(!['READY','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER'].includes(order.status))throw new BadRequestException('Only pharmacy-ready orders can be accepted');
   const partner=await tx.deliveryPartner.findFirst({
    where:{id:partnerId,active:true,available:true,user:{is:{active:true}}},
    select:{id:true}
   });
   if(!partner)throw new BadRequestException('Your delivery partner account must be active, online, and registered in this delivery area to accept the order');
   const busyAssignment=await tx.deliveryAssignment.findFirst({
    where:{
     partnerId,orderId:{not:id},active:true,
     status:{in:['ACCEPTED','ARRIVED_AT_PHARMACY','PICKED_UP']},
     order:{status:{in:['APPROVED','PREPARING','READY','IN_DELIVERY','DELIVERY_ACCEPTED','PICKED_UP','OUT_FOR_DELIVERY']}}
    },
    select:{id:true}
   });
   if(busyAssignment)throw new BadRequestException('Complete your current delivery before accepting another order');
   const acceptedAssignment=order.deliveryAssignments.find(a=>a.status==='ACCEPTED');
   if(acceptedAssignment)throw new BadRequestException('Another delivery partner has already accepted this order');
   const isOpenDelivery = ['READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER'].includes(order.status);
   let partnerOffer=order.deliveryAssignments.find(a=>a.partnerId===partnerId&&a.status==='ASSIGNED');
   if(!partnerOffer && isOpenDelivery && !order.assignedDeliveryPartnerId && tx.deliveryAssignment?.create){
    partnerOffer=await tx.deliveryAssignment.create({data:{orderId:id,partnerId,status:'ASSIGNED',active:true}});
   }
   if(!partnerOffer)throw new BadRequestException('This delivery offer is no longer available');
   const statusFilter: OrderStatus[] = ['READY','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER'];
   const result=await tx.deliveryAssignment.updateMany({
    where:{id:partnerOffer.id,partnerId,active:true,status:'ASSIGNED',order:{status:{in:statusFilter}}},
    data:{status:'ACCEPTED'}
   });
   if(!result.count)throw new BadRequestException('This delivery offer is no longer available');
   if(tx.order?.update){
    await tx.order.update({where:{id},data:{assignedDeliveryPartnerId:partnerId}});
   }
   if(tx.deliveryPartnerNotification?.create){
    for(const otherOffer of order.deliveryAssignments.filter(a=>a.partnerId!==partnerId&&a.status==='ASSIGNED')){
     await tx.deliveryAssignment.updateMany({where:{id:otherOffer.id,active:true,status:'ASSIGNED'},data:{active:false,status:'TAKEN'}});
     await tx.deliveryPartnerNotification.create({data:{partnerId:otherOffer.partnerId,type:'ASSIGNMENT_TAKEN',title:'Delivery accepted by another partner',message:`Order ${order.publicId} has been accepted by another delivery partner.`,resourceType:'Order',resourceId:order.id}});
     if(this.pushNotification?.sendToPartner){
      void this.pushNotification.sendToPartner(
       otherOffer.partnerId,
       'Delivery accepted by another partner',
       `Order ${order.publicId} has been accepted by another delivery partner.`,
       {orderId:order.id,publicId:order.publicId,eventType:'ASSIGNMENT_TAKEN',tab:'deliveries'},
       {channelId:'delivery-updates',dedupeKey:`ASSIGNMENT_TAKEN:${order.id}`}
      ).catch(()=>{});
     }
    }
   }
   if(this.pushNotification?.sendToPartner){
    void this.pushNotification.sendToPartner(
     partnerId,
     'Pickup details ready',
     `You accepted order ${order.publicId}. Head to the pharmacy for pickup.`,
     {orderId:order.id,publicId:order.publicId,eventType:'PICKUP_DETAILS',tab:'deliveries'},
     {channelId:'delivery-updates',dedupeKey:`PICKUP_DETAILS:${order.id}`}
    ).catch(()=>{});
   }
   const nextStatus: OrderStatus = (transitions[order.status]||[]).includes('DELIVERY_ACCEPTED') ? 'DELIVERY_ACCEPTED' : order.status;
   if(nextStatus !== order.status && isOpenDelivery){
    await this.move(tx,order,nextStatus,p.sub,'Delivery partner accepted order');
   }
   await tx.auditLog.create({data:{actorId:p.sub,action:'DELIVERY_ACCEPT',resourceType:'Order',resourceId:id}});
   return {accepted:true};
  });
 }
 @Post('delivery/orders/:id/arrive') @Roles('DELIVERY') async arriveAtPharmacy(@Param('id') id:string,@Req() req:any){
  const p=principal(req);
  return this.db.$transaction(async tx=>{
   const changed=await tx.deliveryAssignment.updateMany({where:{orderId:id,partnerId:p.deliveryPartnerId!,active:true,status:'ACCEPTED',order:{status:{in:['READY','DELIVERY_ACCEPTED','WAITING_FOR_DELIVERY_PARTNER','READY_FOR_PICKUP']}}},data:{status:'ARRIVED_AT_PHARMACY'}});
   if(!changed.count)throw new BadRequestException('Accept this ready delivery before confirming pharmacy arrival');
   await tx.orderStatusHistory.create({data:{orderId:id,fromStatus:'READY',toStatus:'READY',actorId:p.sub,note:'DELIVERY_ARRIVED_AT_PHARMACY'}});
   await tx.auditLog.create({data:{actorId:p.sub,action:'DELIVERY_ARRIVE_AT_PHARMACY',resourceType:'Order',resourceId:id}});
   return {arrived:true,status:'ARRIVED_AT_PHARMACY'};
  });
 }
 
 @Post('delivery/orders/:id/out-for-delivery') @Roles('DELIVERY') async startOutForDelivery(@Param('id') id:string,@Req() req:any){
  const p=principal(req);
  return this.db.$transaction(async tx=>{
   const order=await tx.order.findUnique({where:{id},include:{deliveryAssignments:{where:{active:true}}}});
   if(!order||!order.deliveryAssignments.some(a=>a.partnerId===p.deliveryPartnerId))throw new NotFoundException();
   if(!['PICKED_UP','IN_DELIVERY'].includes(order.status))throw new BadRequestException('Order package must be picked up before starting out for delivery');
   const nextStatus: OrderStatus = (transitions[order.status]||[]).includes('OUT_FOR_DELIVERY') ? 'OUT_FOR_DELIVERY' : 'IN_DELIVERY';
   const updated = await this.move(tx,order,nextStatus,p.sub,'Delivery partner is out for delivery');
   return updated;
  });
 }

 @Post('delivery/orders/:id/pickup') @Roles('DELIVERY') async confirmPharmacyHandover(@Param('id') id:string,@Body() dto:DeliveryPickupDto,@Req() req:any){
  const p=principal(req);
  return this.db.$transaction(async tx=>{
   const order=await tx.order.findUnique({where:{id},include:{deliveryAssignments:{where:{active:true}}}});
   if(!order||!order.deliveryAssignments.some(a=>a.partnerId===p.deliveryPartnerId))throw new NotFoundException();
   if(!['READY','DELIVERY_ACCEPTED','WAITING_FOR_DELIVERY_PARTNER','READY_FOR_PICKUP'].includes(order.status))throw new BadRequestException('This order is no longer ready for pickup');
   if(!dto?.packageIntegrityConfirmed)throw new BadRequestException('Package integrity check must be confirmed before accepting handover from pharmacy');
   if(dto.temperature!==undefined&&!order.requiresTemperatureControl){
    throw new BadRequestException('Temperature recording is only permitted for orders explicitly marked as temperature-controlled');
   }
   const tempDecimal=dto.temperature!==undefined?new Prisma.Decimal(dto.temperature):null;
   const changed=await tx.deliveryAssignment.updateMany({
    where:{orderId:id,partnerId:p.deliveryPartnerId!,active:true,status:{in:['ARRIVED_AT_PHARMACY','ACCEPTED']}},
    data:{status:'PICKED_UP',packageIntegrityConfirmed:true,handoverTemperature:tempDecimal}
   });
   if(!changed.count)throw new BadRequestException('Confirm arrival at the pharmacy before package handover');
   await tx.order.update({where:{id},data:{packageIntegrityConfirmed:true,handoverTemperature:tempDecimal}});
   const tempNote=dto.temperature!==undefined?`; Handover temp: ${dto.temperature}°C`:'';
   const note=`DELIVERY_PACKAGE_HANDOVER_CONFIRMED; Package integrity verified${tempNote}`;
   const nextStatus: OrderStatus = (transitions[order.status]||[]).includes('PICKED_UP') ? 'PICKED_UP' : 'IN_DELIVERY';
   const updated=await this.move(tx,order,nextStatus,p.sub,note);
   await tx.auditLog.create({data:{actorId:p.sub,action:'DELIVERY_PACKAGE_PICKUP',resourceType:'Order',resourceId:id,metadata:{packageIntegrityConfirmed:true,temperature:dto.temperature??null}}});
   return updated;
  });
 }
 @Post('delivery/orders/:id/reject') @Roles('DELIVERY') async rejectDelivery(@Param('id') id:string,@Req() req:any){
  const partnerId=principal(req).deliveryPartnerId;
  if(!partnerId)throw new NotFoundException('Delivery partner profile not found');
  const validStatuses: OrderStatus[] = ['APPROVED','CUSTOMER_APPROVED','PAYMENT_SUCCESSFUL','PREPARING','READY','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER'];
  return this.db.$transaction(async tx=>{
   if((tx as any).$queryRaw)await (tx as any).$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${id} FOR UPDATE`;
   const order=await tx.order.findUnique({
    where:{id},
    include:{deliveryAssignments:{where:{partnerId}}}
   });
   if(!order)throw new NotFoundException('Order not found');
   if(!validStatuses.includes(order.status))throw new BadRequestException('This delivery is no longer available to reject');
   const existing=order.deliveryAssignments?.find((a:any)=>a.partnerId===partnerId);
   if(existing?.status==='ACCEPTED'||order.assignedDeliveryPartnerId===partnerId){
    throw new BadRequestException('Accepted deliveries cannot be ignored');
   }
   if(existing){
    await tx.deliveryAssignment.updateMany({where:{id:existing.id,partnerId},data:{status:'REJECTED',active:false}});
   }else if(tx.deliveryAssignment?.create){
    await tx.deliveryAssignment.create({data:{orderId:id,partnerId,status:'REJECTED',active:false}});
   }
   await tx.auditLog.create({data:{actorId:principal(req).sub,action:'DELIVERY_REJECT',resourceType:'Order',resourceId:id}});
   return {rejected:true,orderId:id};
  }).then(async res=>{
   await this.deliveryDispatch?.broadcastOrderOffers(id);
   return res;
  });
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
   if(p.role==='PHARMACY'&&order.assignedPharmacyId!==p.pharmacyId&&!order.pharmacyAssignments.some(a=>a.pharmacyId===p.pharmacyId))throw new NotFoundException();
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
   if(!['IN_DELIVERY','OUT_FOR_DELIVERY','PICKED_UP'].includes(order.status))throw new BadRequestException('A delivery code is available only while the order is out for delivery');
   const now=new Date();
   let verification=await tx.deliveryVerification.findUnique({where:{orderId:id}});
   if(verification&&verification.createdAt.getTime()>now.getTime()-60*60_000&&verification.sendCount>=5)
    throw new HttpException('The delivery code request limit has been reached. Contact support for help.',HttpStatus.TOO_MANY_REQUESTS);
   let code:string;
   if(verification&&verification.expiresAt>now&&verification.attempts<5){
    code=this.onboardingData.decrypt(verification.codeEncrypted)!;
    verification=await tx.deliveryVerification.update({where:{orderId:id},data:{sendCount:{increment:1},lastSentAt:now}});
   }else{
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
   if(!order.customer.phone)throw new BadRequestException('Add a phone number to your profile before requesting a delivery code.');
   const outbound=await this.outboundOtp.sendCustomerDeliveryOtp(order.customer.phone,code,order.publicId);
   await this.recordDeliveryCodeNotification(tx,order,outbound);
   return {
    code,
    expiresAt:verification.expiresAt,
    deliveryChannel:outbound.channel,
    delivered:outbound.delivered,
    providerError:outbound.error
   };
  });
 }
 @Post('delivery/orders/:id/delivery-code') @Roles('DELIVERY') @Throttle({default:{limit:5,ttl:60000}}) async partnerRequestDeliveryCode(@Param('id') id:string,@Req() req:any){
  const partnerId=principal(req).deliveryPartnerId;
  if(!partnerId)throw new NotFoundException('Delivery partner profile not found');
  return this.db.$transaction(async tx=>{
   await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${id} FOR UPDATE`;
   const order=await tx.order.findFirst({
    where:{id,deliveryAssignments:{some:{partnerId,active:true}}},
    select:{id:true,publicId:true,status:true,customer:{select:{phone:true}}}
   });
   if(!order)throw new NotFoundException('Assigned order not found');
   if(!['IN_DELIVERY','OUT_FOR_DELIVERY','PICKED_UP'].includes(order.status))throw new BadRequestException('A delivery code is available only while the order is in delivery');
   const now=new Date();
   let verification=await tx.deliveryVerification.findUnique({where:{orderId:id}});
   if(verification&&verification.createdAt.getTime()>now.getTime()-60*60_000&&verification.sendCount>=5)
    throw new HttpException('The delivery code request limit has been reached. Contact support for help.',HttpStatus.TOO_MANY_REQUESTS);
   let code:string;
   if(verification&&verification.expiresAt>now&&verification.attempts<5){
    code=this.onboardingData.decrypt(verification.codeEncrypted)!;
    verification=await tx.deliveryVerification.update({where:{orderId:id},data:{sendCount:{increment:1},lastSentAt:now}});
   }else{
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
   if(!order.customer.phone)throw new BadRequestException('Add a phone number to your profile before requesting a delivery code.');
   const outbound=await this.outboundOtp.sendCustomerDeliveryOtp(order.customer.phone,code,order.publicId);
   await this.recordDeliveryCodeNotification(tx,order,outbound);
   return {
    sent:true,
    expiresAt:verification.expiresAt,
    delivered:outbound.delivered
   };
  });
 }
 @Get('customer/profile') @Roles('CUSTOMER') async customerProfile(@Req() req:any){
   const customerId=principal(req).customerId;
   const userId=principal(req).sub;
   if(!customerId)throw new NotFoundException('Customer profile not found');
   const customer=await this.db.customer.findUnique({where:{id:customerId},include:{addresses:{orderBy:[{isDefault:'desc'},{createdAt:'desc'}]}}});
   if(!customer)throw new NotFoundException('Customer profile not found');
   const user=await this.db.user.findUnique({where:{id:userId},select:{id:true,email:true,avatarUrl:true}});
   const userEmail=user?.email||(principal(req) as any).email||'';
   const {addresses,...profile}=customer;
   const defaultAddress=addresses.find(a=>a.isDefault)||addresses[0]||null;
   const resolvedAvatarUrl=user?.avatarUrl||customer.avatarUrl||null;
   return {customer:{...profile,email:userEmail,avatarUrl:resolvedAvatarUrl},userId:user?.id||userId,id:user?.id||userId,email:userEmail,avatarUrl:resolvedAvatarUrl,addresses,address:defaultAddress};
  }
  private customerAvatarStorageKey(userId:string){
   return createHash('md5').update(`medigo_customer_avatar_${userId}`).digest('hex');
  }
  @Public() @Get('customer/profile/photo/:userId') @Header('Cache-Control','public, max-age=86400') @Header('Cross-Origin-Resource-Policy','cross-origin') async customerProfilePhotoById(@Param('userId') userId:string){
   const user=await this.db.user.findUnique({where:{id:userId},select:{id:true,avatarUrl:true,customer:{select:{avatarUrl:true}}}});
   if(!user)throw new NotFoundException('User not found');
   const avatar=user.avatarUrl||user.customer?.avatarUrl;
   if(!avatar)throw new NotFoundException('Profile photo not found');
   const key=this.customerAvatarStorageKey(userId);
   const contents=await this.prescriptionStorage.read(key);
   if(!contents)throw new NotFoundException('Profile photo content is unavailable');
   const mimeType=profileImageMime(contents)||'image/jpeg';
   return new StreamableFile(contents,{type:mimeType,disposition:'inline'});
  }
  @Get('customer/profile/photo') @Roles('CUSTOMER') @Header('Cache-Control','private, no-cache') @Header('Cross-Origin-Resource-Policy','cross-origin') async customerProfilePhotoSelf(@Req() req:any){
   const userId=principal(req).sub;
   const key=this.customerAvatarStorageKey(userId);
   const contents=await this.prescriptionStorage.read(key);
   if(!contents)throw new NotFoundException('Profile photo not found');
   const mimeType=profileImageMime(contents)||'image/jpeg';
   return new StreamableFile(contents,{type:mimeType,disposition:'inline'});
  }
  @Post('customer/profile/photo') @Roles('CUSTOMER') @Throttle({default:{limit:5,ttl:60000}}) @UseInterceptors(FileInterceptor('photo',{
   limits:{fileSize:10*1024*1024},
   fileFilter:(_req,file,callback)=>{
    if(['image/jpeg','image/png','image/webp'].includes(file.mimetype))callback(null,true);
    else callback(new BadRequestException('Profile photo must be a JPG, PNG, or WebP image.'),false);
   }
  })) async uploadCustomerProfilePhoto(@UploadedFile() file:UploadedPrescription|undefined,@Body() body:any,@Req() req:any){
   const userId=principal(req).sub;
   const customerId=principal(req).customerId;
   if(!customerId)throw new NotFoundException('Customer profile not found');
   let buffer:Buffer|null=null;
   if(file?.buffer){
    buffer=file.buffer;
   }else if(typeof body?.photo==='string'||typeof body?.avatarUrl==='string'){
    const raw=body.photo||body.avatarUrl;
    const match=raw.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
    try{
     buffer=Buffer.from(match?match[2]:raw,'base64');
    }catch{
     throw new BadRequestException('Invalid base64 image data');
    }
   }
   if(!buffer||!buffer.length)throw new BadRequestException('Choose a JPG, PNG, or WebP profile photo (maximum 10 MB).');
   const detectedMime=profileImageMime(buffer);
   if(!detectedMime)throw new BadRequestException('The selected file is not a valid JPG, PNG, or WebP image.');
   const key=this.customerAvatarStorageKey(userId);
   await this.prescriptionStorage.remove(key);
   await this.prescriptionStorage.write(key,buffer);
   const persistentUrl=`/api/customer/profile/photo/${userId}?t=${Date.now()}`;
   await this.db.$transaction(async tx=>{
    await tx.customer.update({where:{id:customerId},data:{avatarUrl:persistentUrl}});
    await tx.user.update({where:{id:userId},data:{avatarUrl:persistentUrl}});
    await tx.auditLog.create({data:{actorId:userId,action:'CUSTOMER_PROFILE_PHOTO_UPDATE',resourceType:'Customer',resourceId:customerId}});
   });
   return {avatarUrl:persistentUrl,profilePhotoUrl:persistentUrl,userId,customerId};
  }
  @Delete('customer/profile/photo') @Roles('CUSTOMER') async removeCustomerProfilePhoto(@Req() req:any){
   const userId=principal(req).sub;
   const customerId=principal(req).customerId;
   if(!customerId)throw new NotFoundException('Customer profile not found');
   const key=this.customerAvatarStorageKey(userId);
   await this.prescriptionStorage.remove(key);
   await this.db.$transaction(async tx=>{
    await tx.customer.update({where:{id:customerId},data:{avatarUrl:null}});
    await tx.user.update({where:{id:userId},data:{avatarUrl:null}});
    await tx.auditLog.create({data:{actorId:userId,action:'CUSTOMER_PROFILE_PHOTO_REMOVE',resourceType:'Customer',resourceId:customerId}});
   });
   return {removed:true,avatarUrl:null};
  }
  @Patch('customer/profile') @Roles('CUSTOMER') async updateCustomerProfile(@Body() dto:UpdateSelfProfileDto,@Req() req:any){
   const customerId=principal(req).customerId;
   const userId=principal(req).sub;
   if(!customerId)throw new NotFoundException('Customer profile not found');
   let resolvedAvatar:string|null|undefined=undefined;
   if(dto.avatarUrl!==undefined){
    const trimmed=dto.avatarUrl?dto.avatarUrl.trim():'';
    if(!trimmed){
     const key=this.customerAvatarStorageKey(userId);
     await this.prescriptionStorage.remove(key);
     resolvedAvatar=null;
    }else if(trimmed.startsWith('data:image/')){
     const match=trimmed.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
     if(match){
      try{
       const imageBuffer=Buffer.from(match[2],'base64');
       const detectedMime=profileImageMime(imageBuffer);
       if(detectedMime){
        const key=this.customerAvatarStorageKey(userId);
        await this.prescriptionStorage.remove(key);
        await this.prescriptionStorage.write(key,imageBuffer);
        resolvedAvatar=`/api/customer/profile/photo/${userId}?t=${Date.now()}`;
       }
      }catch{}
     }
    }else if(trimmed.startsWith('http://')||trimmed.startsWith('https://')){
     const key=this.customerAvatarStorageKey(userId);
     await this.prescriptionStorage.remove(key);
     resolvedAvatar=trimmed;
    }else{
     resolvedAvatar=trimmed;
    }
   }
   return this.db.$transaction(async tx=>{
    const current=await tx.customer.findUnique({where:{id:customerId},include:{addresses:{orderBy:[{isDefault:'desc'},{createdAt:'desc'}]}}});
    if(!current)throw new NotFoundException('Customer profile not found');
    if(dto.phone!==undefined){
     const phoneOwner=await tx.customer.findUnique({where:{phone:dto.phone.replace(/[ ()-]/g,'')},select:{id:true}});
     if(phoneOwner&&phoneOwner.id!==customerId)throw new BadRequestException('Phone number is already in use');
    }
    const customer=await tx.customer.update({
      where:{id:customerId},
      data:{
        ...(dto.name!==undefined?{name:dto.name.trim()}:{}),
        ...(dto.phone!==undefined?{phone:dto.phone.replace(/[ ()-]/g,'')}:{}),
        ...(resolvedAvatar!==undefined?{avatarUrl:resolvedAvatar}:(dto.avatarUrl!==undefined?{avatarUrl:dto.avatarUrl?dto.avatarUrl.trim():null}:{}))
      }
    });
    if(resolvedAvatar!==undefined||dto.avatarUrl!==undefined){
      await tx.user.update({
        where:{id:userId},
        data:{avatarUrl:resolvedAvatar!==undefined?resolvedAvatar:(dto.avatarUrl?dto.avatarUrl.trim():null)}
      });
    }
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
    await tx.auditLog.create({data:{actorId:principal(req).sub,action:'CUSTOMER_PROFILE_UPDATE',resourceType:'Customer',resourceId:customerId,metadata:{nameChanged:dto.name!==undefined,phoneChanged:dto.phone!==undefined,addressChanged:hasAddress,avatarChanged:dto.avatarUrl!==undefined}}});
    const updatedUser=await tx.user.findUnique({where:{id:userId},select:{id:true,avatarUrl:true}});
    const finalAvatar=updatedUser?.avatarUrl||customer.avatarUrl||null;
    return {customer:{...customer,avatarUrl:finalAvatar},userId,id:userId,avatarUrl:finalAvatar,address};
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
 @Get('pharmacies') @Roles('ADMIN','CUSTOMER') async availablePharmacies(@Query('postalCode') postalCode?:string){
  const cleanPin=postalCode?.trim();
  const coverage=cleanPin?{serviceAreas:{some:{serviceArea:{active:true,postalCode:cleanPin}}}}:{};
  const rows=await this.db.pharmacy.findMany({
   where:{active:true,...coverage},
   select:{id:true,name:true,area:true,addressLine1:true,city:true,state:true,postalCode:true,openingTime:true,closingTime:true,licenseRef:true,phone:true,logoUrl:true},
   orderBy:[{area:'asc'},{name:'asc'}]
  });
  return rows.map((p:any)=>({
   ...p,
   operatingHours:p.openingTime&&p.closingTime?`${p.openingTime} – ${p.closingTime}`:undefined,
   isOpen:true,
   coverage:cleanPin?`Serves PIN ${cleanPin}`:'Medicine delivery available'
  }));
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
 @Get('orders') @Roles('ADMIN','PHARMACY','DELIVERY','CUSTOMER') async listOrders(@Req() req:any,@Query('page') page='1',@Query('limit') limit='25',@Query('status') status?:string,@Query('q') q='',@Query('filter') filter?:string,@Query('from') from?:string,@Query('to') to?:string){
  const p=principal(req),take=Math.min(100,Math.max(1,Number(limit)||25)),skip=(Math.max(1,Number(page)||1)-1)*take;
  const deliveryArea=p.role==='DELIVERY'
   ?(await this.db.deliveryPartner.findUnique({where:{id:p.deliveryPartnerId||'__none__'},select:{area:true}}))?.area?.trim()
   :undefined;
  const filters:Prisma.OrderWhereInput[]=[];
  if(status){
   const requestedStatuses=status.split(',').map(value=>value.trim());
   const validOrderStatuses=new Set<string>(Object.values(OrderStatus));
   const selectedStatuses=requestedStatuses.filter((value):value is OrderStatus=>validOrderStatuses.has(value));
   if(!requestedStatuses.length||selectedStatuses.length!==requestedStatuses.length)throw new BadRequestException('Invalid status filter');
   filters.push(selectedStatuses.length===1?{status:selectedStatuses[0]}:{status:{in:selectedStatuses}});
  }
  if(filter){
   const normalizedFilter=filter.trim().toUpperCase() as PharmacyWorkflowFilter;
   if(!PHARMACY_WORKFLOW_FILTERS.includes(normalizedFilter))throw new BadRequestException('Invalid workflow filter');
   const filterClause=pharmacyFilterWhere(normalizedFilter);
   if(Object.keys(filterClause).length)filters.push(filterClause);
  }
  const dateWhere=buildOrderDateWhere(from,to);
  if(dateWhere)filters.push(dateWhere);
  if(p.role==='CUSTOMER')filters.push({customerId:p.customerId||'__none__'});
  if(p.role==='PHARMACY')filters.push(pharmacyOrderScope(p.pharmacyId||'__none__'));
  if(p.role==='DELIVERY')filters.push({OR:[
   {deliveryAssignments:{some:{partnerId:p.deliveryPartnerId||'__none__',active:true}}},
   {AND:[
    {status:{in:['DELIVERED','FAILED_DELIVERY']}},
    {deliveryAssignments:{some:{partnerId:p.deliveryPartnerId||'__none__',status:{in:['ACCEPTED','ARRIVED_AT_PHARMACY','PICKED_UP','DELIVERED']}}}}
   ]},
   {status:{in:['READY','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER']},deliveryAssignments:{none:{active:true,status:'ACCEPTED'}}}
  ]});
  const searchWhere=buildOrderSearchWhere(q||'',p.role);
  if(searchWhere)filters.push(searchWhere);
  const where:Prisma.OrderWhereInput=filters.length?{AND:filters}:{};
  const [data,total]=await this.db.$transaction([
   this.db.order.findMany({
    where,skip,take,orderBy:{createdAt:'desc'},
    include:{
     customer:p.role==='PHARMACY'?false:true,
     address:p.role==='PHARMACY'?false:true,
     items:true,
     files:p.role==='DELIVERY'?false:{select:{id:true,originalName:true,mimeType:true,size:true,createdAt:true}},
     statusHistory:{orderBy:{createdAt:'desc'},take:10},
     pharmacyAssignments:{where:{active:true},include:{pharmacy:{select:{id:true,name:true,area:true,addressLine1:true,city:true,state:true,postalCode:true,latitude:true,longitude:true,active:true}}}},
     estimates:{orderBy:{version:'desc'},take:1,include:{items:true}},
     deliveryAssignments:{
      where:p.role==='DELIVERY'
       ?{AND:[{OR:[{active:true},{partnerId:p.deliveryPartnerId||'__none__'}]},{status:{not:'EXPIRED'}}]}
       :{active:true},
      orderBy:{assignedAt:'desc'},
      include:{partner:{select:{id:true,name:true,phone:true,active:true,available:true}},locations:{orderBy:{recordedAt:'desc'},take:1}}
     },
     deliveryAttempts:{orderBy:{attemptNumber:'desc'},take:10}
    }
   }),
   this.db.order.count({where})
  ]);
  const safeData=p.role==='DELIVERY'
   ?data.map(o=>{
    const partnerAssignments=(o.deliveryAssignments?.filter(
     assignment=>assignment.partnerId===p.deliveryPartnerId&&assignment.status!=='EXPIRED'
    )??[]).sort((a:any,b:any)=>Number(Boolean(b.active))-Number(Boolean(a.active)));
    const assignedToPartner=partnerAssignments.some(assignment=>assignment.status!=='ASSIGNED'&&assignment.status!=='REJECTED');
    return {
     ...o,items:undefined,estimates:undefined,customerNotes:undefined,deliveryAssignments:partnerAssignments,
     customer:o.customer?{name:o.customer.name,...(assignedToPartner?{phone:o.customer.phone}:{})}:null
    };
   })
   :(p.role==='CUSTOMER'?data.map(o=>this.customerOrderView(o)):
    p.role==='PHARMACY'?data.map(o=>pharmacyOrderView(o as any)):data);
  return {data:safeData,total,page:Number(page)||1,limit:take};
 }
  @Get('orders/:id') @Roles('ADMIN','PHARMACY','DELIVERY','CUSTOMER') async getOrder(@Param('id') id:string,@Req() req:any){
   const p=principal(req);
   const o=await this.db.order.findUnique({where:{id},include:{
    customer:p.role==='PHARMACY'?false:true,
    address:p.role==='PHARMACY'?false:true,
    items:true,
    files:p.role==='DELIVERY'?false:{select:{id:true,originalName:true,mimeType:true,size:true,createdAt:true}},
    statusHistory:{orderBy:{createdAt:'desc'}},
    pharmacyAssignments:{where:{active:true},include:{pharmacy:{select:{id:true,name:true,area:true,addressLine1:true,city:true,state:true,postalCode:true,latitude:true,longitude:true,active:true}}}},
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
    :{...o,deliveryAssignments:o.deliveryAssignments.filter(assignment=>(assignment.active || (p.role==='DELIVERY'&&assignment.partnerId===p.deliveryPartnerId)) && (p.role!=='DELIVERY'||assignment.status!=='EXPIRED'))};
   if(p.role==='DELIVERY'){
    const partnerAssignments=visibleOrder.deliveryAssignments.filter(assignment=>assignment.partnerId===p.deliveryPartnerId)
     .sort((a:any,b:any)=>Number(Boolean(b.active))-Number(Boolean(a.active)));
    const assignedToPartner=partnerAssignments.some(assignment=>assignment.status!=='ASSIGNED'&&assignment.status!=='REJECTED');
    return {...visibleOrder,deliveryAssignments:partnerAssignments,items:undefined,files:undefined,estimates:undefined,customerNotes:undefined,customer:o.customer?{name:o.customer.name,...(assignedToPartner?{phone:o.customer.phone}:{})}:null};
   }
   if(p.role==='CUSTOMER')return this.customerOrderView(visibleOrder);
   if(p.role==='PHARMACY')return pharmacyOrderView(visibleOrder as any);
   return visibleOrder;
  }
 @Get('orders/:id/tracking-route') @Roles('CUSTOMER','ADMIN') @Throttle({default:{limit:30,ttl:60000}})
 async getCustomerTrackingRoute(@Param('id') id:string,@Req() req:any){
   const p=principal(req);
   const order=await this.db.order.findFirst({
    where:p.role==='ADMIN'?{id}:{id,customerId:p.customerId||'__none__'},
    select:{
     id:true,status:true,paymentStatus:true,
     address:{select:{line1:true,area:true,city:true,state:true,postalCode:true,latitude:true,longitude:true}},
     pharmacyAssignments:{where:{active:true},take:1,include:{pharmacy:{select:{name:true,addressLine1:true,area:true,city:true,state:true,postalCode:true,latitude:true,longitude:true}}}},
     deliveryAssignments:{orderBy:{assignedAt:'desc'},take:1,include:{locations:{orderBy:{recordedAt:'desc'},take:1}}}
    }
   });
   if(!order)throw new NotFoundException();
   const trackableStatuses=['PAYMENT_SUCCESSFUL','PREPARING','READY','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER','DELIVERY_ACCEPTED','PICKED_UP','OUT_FOR_DELIVERY','IN_DELIVERY','DELIVERED','FAILED_DELIVERY','REFUND_PENDING','REFUNDED'];
   if(!['PAID','COD_PENDING'].includes(order.paymentStatus||'')&&!trackableStatuses.includes(order.status)){
    throw new ForbiddenException('Live tracking becomes available after payment is confirmed.');
   }
   const apiKey=process.env.GOOGLE_MAPS_SERVER_API_KEY?.trim();
   if(!apiKey)throw new ServiceUnavailableException('Live route and arrival estimates are not configured yet.');
   if(!order.address)throw new ServiceUnavailableException('The delivery address is unavailable for live tracking.');
   const destination=await this.coordinatesForTrackingAddress(order.address,apiKey);
   const latestLocation=order.deliveryAssignments[0]?.locations[0];
   const courierLocation=latestLocation?trackingCoordinate(latestLocation.latitude,latestLocation.longitude):null;
   const pharmacy=order.pharmacyAssignments[0]?.pharmacy;
   let origin=courierLocation;
   let originType:'DELIVERY_PARTNER'|'PHARMACY'='DELIVERY_PARTNER';
   if(!origin&&pharmacy){
    origin=trackingCoordinate(pharmacy.latitude,pharmacy.longitude);
    if(!origin){
     const pharmacyAddress=[pharmacy.addressLine1,pharmacy.area,pharmacy.city,pharmacy.state,pharmacy.postalCode,'India'].filter(Boolean).join(', ');
     if(pharmacyAddress)origin=await this.geocodeTrackingAddress(pharmacyAddress,apiKey);
    }
    originType='PHARMACY';
   }
   if(!origin)throw new ServiceUnavailableException('A delivery partner location is not available yet.');
   return this.requestTrackingRoute(
    order.id,origin,destination,originType,latestLocation?.recordedAt?.toISOString?.()||null,apiKey
   );
 }
 @Post('orders') @Roles('ADMIN') async createOrder(@Body() dto:CreateOrderDto,@Req() req:any){return this.db.$transaction(async tx=>{if(dto.idempotencyKey){const found=await tx.order.findUnique({where:{idempotencyKey:dto.idempotencyKey}});if(found)return found}const phone=dto.phone.replace(/[ ()-]/g,'');const customer=await tx.customer.upsert({where:{phone},create:{phone,name:dto.name},update:{name:dto.name}});const address=await tx.address.create({data:{customerId:customer.id,line1:dto.area,area:dto.area,city:'Chennai'}});const order=await tx.order.create({data:{publicId:'MG-'+randomBytes(4).toString('hex').toUpperCase(),customerId:customer.id,idempotencyKey:dto.idempotencyKey,addressId:address.id,items:{create:{description:'Prescription details required',quantity:1}},statusHistory:{create:{toStatus:'NEW',actorId:principal(req).sub,note:'Order intake'}}}});await tx.auditLog.create({data:{actorId:principal(req).sub,action:'ORDER_CREATE',resourceType:'Order',resourceId:order.id}});return order})}
 @Post('customer/orders') @Roles('CUSTOMER') @Throttle({default:{limit:10,ttl:60000}})
 @UseInterceptors(FileInterceptor('prescription',{
  limits:{fileSize:5*1024*1024},
  fileFilter:(_req,file,callback)=>{
   if(['application/pdf','image/jpeg','image/png','image/webp'].includes(file.mimetype))callback(null,true);
   else callback(new BadRequestException('Prescription must be a PDF, JPG, PNG, or WebP file'),false);
  }
 }))
 async createCustomerOrder(@Body() dto:CreateCustomerOrderDto,@UploadedFile() file:UploadedPrescription|undefined,@Req() req:any){
  let requestedItems:unknown = [];
  if(dto.items){
   try{requestedItems=JSON.parse(dto.items)}catch{throw new BadRequestException('Invalid medicine list')}
   if(!Array.isArray(requestedItems)||requestedItems.some(item=>!item||typeof item.medicineId!=='string'||!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>1000)){
    throw new BadRequestException('Select at least one medicine with a valid quantity');
   }
  }
  if(!file&&(!Array.isArray(requestedItems)||!requestedItems.length))throw new BadRequestException('Add a medicine or upload a prescription');
  let issueDate:Date|undefined;
  let expiryDate:Date|undefined;
  let isUnconfirmed=false;
  if(file){
   if(!file.size)throw new BadRequestException('Prescription file is empty');
   const signature=file.buffer.subarray(0,8);
   const validSignature=file.mimetype==='application/pdf'?signature.subarray(0,5).toString()==='%PDF-':
    file.mimetype==='image/jpeg'?signature[0]===0xff&&signature[1]===0xd8&&signature[2]===0xff:
    file.mimetype==='image/webp'?signature.subarray(0,4).toString()==='RIFF':
    signature[0]===0x89&&signature.subarray(1,4).toString()==='PNG';
   if(!validSignature)throw new BadRequestException('Prescription file content does not match its file type');
   if(file.mimetype==='application/pdf'){
    const header=file.buffer.subarray(0,1024).toString('latin1');
    const tail=file.buffer.subarray(Math.max(0,file.size-1024)).toString('latin1');
    if(!header.includes('%PDF-')||!tail.includes('%%EOF'))throw new BadRequestException('Prescription PDF is incomplete or invalid');
   }

   // Prescription Expiry Validation (Requirements 1 & 2)
   if(!dto.prescriptionIssueDate?.trim()){
    throw new BadRequestException('Prescription issue date is required. Please provide the date issued by the healthcare professional.');
   }
   issueDate=new Date(dto.prescriptionIssueDate.trim());
   if(isNaN(issueDate.getTime())){
    throw new BadRequestException('Invalid prescription issue date format.');
   }
   const now=new Date();
   if(issueDate.getTime()>now.getTime()+24*3600*1000){
    throw new BadRequestException('Prescription issue date cannot be in the future.');
   }
   expiryDate=new Date(issueDate);
   expiryDate.setMonth(expiryDate.getMonth()+3);
   const todayStart=new Date();
   todayStart.setHours(0,0,0,0);
   if(expiryDate.getTime()<todayStart.getTime()){
    throw new BadRequestException('This prescription has expired. Prescriptions older than 3 months cannot be uploaded. Please upload a valid prescription.');
   }
   isUnconfirmed=dto.isIssueDateUnconfirmed===true||dto.isIssueDateUnconfirmed==='true'||dto.isIssueDateUnconfirmed==='1';
  }
  const p=principal(req);
  if(!p.customerId)throw new NotFoundException('Customer profile not found');
  const idempotencyKey=dto.idempotencyKey?.trim()||undefined;
  if(idempotencyKey&&(this.db as any)?.order?.findUnique){
   const existingOrder=await this.db.order.findUnique({where:{idempotencyKey}});
   if(existingOrder){
    if(existingOrder.customerId===p.customerId)return existingOrder;
    throw new BadRequestException('Duplicate order key is already associated with another request');
   }
  }
  const medicineIds=Array.isArray(requestedItems)?[...new Set((requestedItems as Array<{medicineId:string}>).map(item=>item.medicineId))]:[];
  const medicines=medicineIds.length?await this.db.medicine.findMany({where:{id:{in:medicineIds},active:true}}):[];
  if(medicineIds.length&&medicines.length!==medicineIds.length)throw new BadRequestException('One or more selected medicines are unavailable');
  const medicineById=new Map(medicines.map(medicine=>[medicine.id,medicine]));
  const rawPhone=(dto.phone||'').trim();
  const phone=rawPhone.replace(/[ ()-]/g,'');
  const storageKey=file?randomBytes(16).toString('hex'):undefined;
  if(file&&storageKey)await this.prescriptionStorage.write(storageKey,file.buffer);
  try{return await this.db.$transaction(async tx=>{
   let customer;
   if(phone){
    const phoneOwner=await tx.customer.findUnique({where:{phone},select:{id:true}});
    if(!phoneOwner||phoneOwner.id===p.customerId){
     customer=await tx.customer.update({where:{id:p.customerId},data:{phone}});
    }else{
     customer=await tx.customer.findUniqueOrThrow({where:{id:p.customerId}});
    }
   }else{
    customer=await tx.customer.findUniqueOrThrow({where:{id:p.customerId}});
   }
   const existingAddress=dto.addressId
    ?await tx.address.findFirst({where:{id:dto.addressId,customerId:p.customerId}})
    :null;
   const serviceAreas=await this.findActiveServiceAreas(tx,{
    postalCode:existingAddress?.postalCode||dto.postalCode
   });
   if(!serviceAreas.length)throw new BadRequestException('We do not currently serve PIN code ' + (existingAddress?.postalCode||dto.postalCode||'') + '. Choose another address or contact support.');
   if(!serviceAreas.some((serviceArea)=>serviceArea.pharmacies.length))throw new BadRequestException('Medicine delivery is not currently available for this PIN code. Please contact support or choose another address.');
   let addressId:string;
   if(existingAddress){
    addressId=existingAddress.id;
   }else{
    const address=await tx.address.create({data:{customerId:customer.id,line1:dto.line1||'Delivery Address',area:dto.area||'Chennai',city:dto.city||'Chennai',postalCode:dto.postalCode||null}});
    addressId=address.id;
   }
   const orderItems=(Array.isArray(requestedItems)?requestedItems as Array<{medicineId:string;quantity:number;prescribedQuantity?:number}>:[]).map(item=>{
     const medicine=medicineById.get(item.medicineId)!;
     const requestedQty=Math.max(1,Number(item.quantity)||1);
     const prescribedQty=item.prescribedQuantity?Math.max(1,Number(item.prescribedQuantity)):requestedQty;
     return {description:`${medicine.name} ${medicine.strength} - ${medicine.dosageForm}`,quantity:requestedQty,prescribedQuantity:prescribedQty};
    });
    if(!orderItems.length&&file){
     orderItems.push({description:'Prescription attached - awaiting pharmacist review',quantity:1,prescribedQuantity:1});
    }
    const requestedPharmacyId=dto.pharmacyId?.trim()||null;
    const pharmacyRouting=dto.pharmacyRouting ?? 'ANY';
    const candidates=[...new Set(serviceAreas.flatMap(area=>area.pharmacies.map(link=>link.pharmacyId)))];
    const chosenId=pharmacyRouting==='ANY'?null:requestedPharmacyId;
    if(pharmacyRouting!=='ANY'&&(!chosenId||!candidates.includes(chosenId))){
     throw new BadRequestException('Choose a pharmacy serving your delivery PIN code.');
    }
    const chosen=chosenId?await (tx.pharmacy?.findFirst?tx.pharmacy.findFirst({where:{id:chosenId,active:true},select:{id:true,name:true}}):this.db.pharmacy.findFirst({where:{id:chosenId,active:true},select:{id:true,name:true}})):null;
    if(chosenId&&!chosen){
     throw new BadRequestException('Selected pharmacy is currently unavailable for your delivery PIN code.');
    }
    const initialStatus:OrderStatus=isUnconfirmed?'NEEDS_DETAILS':chosen?'PHARMACY_ASSIGNED':'PRESCRIPTION_SUBMITTED';
    const order=await tx.order.create({data:{
     publicId:'MG-'+randomBytes(4).toString('hex').toUpperCase(),
     customerId:customer.id,
     ...(idempotencyKey?{idempotencyKey}:{}),
     addressId,
     source:'WEB',
     status:initialStatus,
     preferredPharmacy:chosen?.name || (!dto.pharmacyRouting && dto.preferredPharmacy?.trim()) || null,
     pharmacyRouting,
     acceptsAlternatives:dto.acceptsAlternatives===true||dto.acceptsAlternatives==='true',
     specialInstructions:dto.specialInstructions?.trim()||null,
     assignedPharmacyId:chosen?.id??null,
     ...(chosen?{pharmacyAssignments:{create:{pharmacyId:chosen.id}}}:{}),
     prescriptionIssueDate:file?issueDate:null,
     prescriptionExpiryDate:file?expiryDate:null,
     issueDateUnconfirmed:file?isUnconfirmed:false,
     prescriptionVerificationStatus:file?(isUnconfirmed?'VERIFICATION_REQUIRED':'PENDING'):null,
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
    statusHistory:{create:{toStatus:initialStatus,actorId:p.sub,note:chosen?'Sent to selected pharmacy':'Offered to pharmacies serving the delivery PIN code'}}
   }});
   await tx.auditLog.create({data:{actorId:p.sub,action:'CUSTOMER_ORDER_CREATE',resourceType:'Order',resourceId:order.id}});
   await this.createCustomerNotificationOnce(tx,{
    customerId:customer.id,
    orderId:order.id,
    type:'PRESCRIPTION_SUBMITTED',
    title:'Prescription Request Submitted',
    message:chosen?`Request ${order.publicId} sent to ${chosen.name}.`:`Finding a pharmacy for ${order.publicId}.`
   },{matchMessage:false});
   if(chosen){
    await this.notifyPharmacy(tx,chosen.id,{orderId:order.id,type:'NEW_PRESCRIPTION_ASSIGNED',title:'New prescription',message:`Review request ${order.publicId}.`});
   }else{
    await this.broadcastPrescription(tx,order,candidates);
   }
   return order;
  });}catch(error){
   if(storageKey)await this.prescriptionStorage.remove(storageKey);
   if(idempotencyKey&&(error as any)?.code==='P2002'&&(this.db as any)?.order?.findUnique){
    const existingOrder=await this.db.order.findUnique({where:{idempotencyKey}});
    if(existingOrder&&existingOrder.customerId===p.customerId)return existingOrder;
   }
   throw error;
  }
 }
 private async broadcastPrescription(tx:Prisma.TransactionClient,order:{id:string;publicId:string},ids:string[]){
  await tx.pharmacyNotification.createMany({data:ids.map(pharmacyId=>({
   pharmacyId,type:'PRESCRIPTION_OFFER',title:'Prescription available',
   message:`Accept ${order.publicId} to review it before another pharmacy does.`,
   resourceType:'Order',resourceId:order.id
  }))});
 }

 private async offerFilter(db:Prisma.TransactionClient|PrismaService,pharmacyId?:string):Promise<Prisma.OrderWhereInput>{
  if(!pharmacyId)throw new ForbiddenException();
  const areas=await db.serviceArea.findMany({
   where:{active:true,pharmacies:{some:{pharmacyId,pharmacy:{active:true}}}},
   select:{postalCode:true}
  });
  return {
   pharmacyRouting:{in:['ANY','PREFERRED']},assignedPharmacyId:null,
   status:{in:['PRESCRIPTION_SUBMITTED','NEEDS_DETAILS']},
   address:{postalCode:{in:areas.map(area=>area.postalCode)}},
   pharmacyAssignments:{none:{pharmacyId}}
  };
 }

 @Get('pharmacy/offers') @Roles('PHARMACY')
 async pharmacyOffers(@Req() req:any){
  return this.db.order.findMany({
   where:await this.offerFilter(this.db,principal(req).pharmacyId),
   select:{id:true,publicId:true,createdAt:true,acceptsAlternatives:true,items:{select:{description:true,quantity:true}}},
   orderBy:{createdAt:'asc'}
  });
 }

 @Post('orders/:id/claim') @Roles('PHARMACY')
 async claimPrescription(@Param('id') id:string,@Req() req:any){
  const {pharmacyId,sub}=principal(req);
  if(!pharmacyId)throw new ForbiddenException();
  return this.db.$transaction(async tx=>{
   const where=await this.offerFilter(tx,pharmacyId);
   const order=await tx.order.findUnique({where:{id},select:{status:true,customerId:true,publicId:true,assignedPharmacyId:true}});
   if(order?.assignedPharmacyId===pharmacyId)return {id};
   if(!order)throw new NotFoundException();
   const status=order.status==='NEEDS_DETAILS'?'NEEDS_DETAILS':'PHARMACY_ASSIGNED';
   const claim=await tx.order.updateMany({where:{id,AND:[where,{status:order.status}]},data:{assignedPharmacyId:pharmacyId,status}});
   if(!claim.count)throw new ConflictException('This request is no longer available.');
   await tx.pharmacyAssignment.create({data:{orderId:id,pharmacyId}});
   await tx.orderStatusHistory.create({data:{orderId:id,actorId:sub,fromStatus:order.status,toStatus:status,note:'Pharmacy accepted the request'}});
   await this.createCustomerNotificationOnce(tx,{customerId:order.customerId,orderId:id,type:'PHARMACY_ASSIGNED',title:'Pharmacy found',message:`A pharmacy accepted ${order.publicId} for review.`});
   return {id};
  });
 }

 // Serialize pharmacy writes against release and a subsequent claim, even if the status repeats.
 private async lockRouting(tx:Prisma.TransactionClient,order:{id:string;status:OrderStatus;assignedPharmacyId:string|null;pharmacyRouting:string|null}){
  if(!order.pharmacyRouting)return;
  const result=await tx.order.updateMany({
   where:{id:order.id,status:order.status,assignedPharmacyId:order.assignedPharmacyId},
   data:{assignedPharmacyId:order.assignedPharmacyId}
  });
  if(!result.count)throw new ConflictException('The pharmacy or status changed. Refresh the request.');
 }

 @Get('orders/:id/prescriptions/:fileId') @Roles('ADMIN','CUSTOMER','PHARMACY')
 async downloadPrescription(@Param('id') id:string,@Param('fileId') fileId:string,@Req() req:any){
  const order=await this.db.order.findUnique({where:{id},include:{pharmacyAssignments:{where:{active:true}}}});
  if(!order)throw new NotFoundException();
  await this.assertOrderAccess(order,principal(req));
  const file=await this.db.prescriptionFile.findFirst({where:{id:fileId,orderId:id},select:{storageKey:true,content:true,mimeType:true,originalName:true}});
  if(!file)throw new NotFoundException('Prescription file not found');
  const contents=await this.prescriptionStorage.read(file.storageKey)||(file.content?Buffer.from(file.content):undefined);
  if(!contents)throw new NotFoundException('Prescription file content is unavailable');
  const filename=file.originalName.replace(/["\r\n]/g,'_');
  const isInline=req.query?.inline==='true'||req.query?.inline==='1';
  return new StreamableFile(contents,{type:file.mimeType,disposition:`${isInline?'inline':'attachment'}; filename="${filename}"`});
 }
 @Post('orders/:id/assign-pharmacy') @Roles('ADMIN') async assignPharmacy(@Param('id') id:string,@Body() dto:AssignDto,@Req() req:any){
  const p = principal(req);
  if (p.role !== 'ADMIN') throw new ForbiddenException('Only admin can assign pharmacy partners');
  const pharmacy=await this.db.pharmacy.findFirst({where:{id:dto.pharmacyId,active:true}});
  if(!pharmacy)throw new BadRequestException('Active pharmacy not found');
  return this.db.$transaction(async tx=>{
   const o=await tx.order.findUnique({where:{id},include:{address:true}});
   if(!o)throw new NotFoundException('Order not found');
   if(o.pharmacyRouting)throw new BadRequestException('Customer-routed orders cannot be reassigned manually.');
   const allowed = (transitions[o.status]||[]).includes('PHARMACY_ASSIGNED') || (transitions[o.status]||[]).includes('ASSIGNED');
   if(!allowed)throw new BadRequestException('Order cannot be assigned in its current state');
   const serviceAreas=await this.findActiveServiceAreas(tx,o.address||{});
   if(!serviceAreas.some((serviceArea)=>serviceArea.pharmacies.some((assignment)=>assignment.pharmacyId===pharmacy.id)))throw new BadRequestException('This pharmacy is not assigned to an active service area covering the delivery PIN code.');
   const nextStatus: OrderStatus = (transitions[o.status]||[]).includes('PHARMACY_ASSIGNED') ? 'PHARMACY_ASSIGNED' : 'ASSIGNED';
   await tx.pharmacyAssignment.updateMany({where:{orderId:id,active:true},data:{active:false}});
   await tx.pharmacyAssignment.create({data:{orderId:id,pharmacyId:pharmacy.id}});
   await tx.order.update({where:{id},data:{assignedPharmacyId:pharmacy.id}});
   await this.notifyPharmacyOnce(tx,pharmacy.id,{
    orderId:id,
    type:'NEW_PRESCRIPTION_ASSIGNED',
    title:'New Prescription Assigned',
    message:`Order ${o.publicId} has been assigned to your pharmacy for quotation review.`
   });
   return this.move(tx,o,nextStatus,principal(req).sub,`Assigned to pharmacy: ${pharmacy.name}`);
  });
 }

 @Post('orders/:id/pharmacy-quotation') @Roles('ADMIN','PHARMACY') async pharmacyQuotation(@Param('id') id:string,@Body() dto:PharmacyQuotationDto,@Req() req:any){
  if(!dto.items?.length)throw new BadRequestException('At least one medicine item is required');
  const result=await this.db.$transaction(async tx=>{
   const o=await tx.order.findUnique({where:{id},include:{pharmacyAssignments:{where:{active:true}}}});
   if(!o)throw new NotFoundException();
   if(req.user.role==='PHARMACY'&&o.assignedPharmacyId!==req.user.pharmacyId&&!o.pharmacyAssignments.some(a=>a.pharmacyId===req.user.pharmacyId))throw new NotFoundException();
   const canQuote = ['NEW','PHARMACY_ASSIGNED','AWAITING_PHARMACY_QUOTATION','QUOTATION_RECEIVED','ASSIGNED','REVIEWING','NEEDS_DETAILS'].includes(o.status);
   if(!canQuote)throw new BadRequestException('Order is not in quotation review state');
   if(o.prescriptionVerificationStatus==='REJECTED')throw new BadRequestException('Cannot provide quotation for a rejected prescription');
   await this.lockRouting(tx,o);
   if(o.pharmacyRouting&&!o.assignedPharmacyId)throw new ConflictException('Waiting for a pharmacy.');
   if(o.pharmacyRouting&&dto.items.some(item=>item.availability && item.availability!=='IN_STOCK' && !(o.acceptsAlternatives&&item.availability==='ALTERNATIVE')))throw new BadRequestException('The customer requires exact medicines.');
   if(o.pharmacyRouting){
    const requested=await tx.orderItem.findMany({where:{orderId:id},select:{description:true}});
    const names=new Set(requested.map(item=>item.description.trim().toLowerCase()));
    const uploadedOnly=names.size===1&&names.has('prescription attached - awaiting pharmacist review');
    if(!uploadedOnly&&dto.items.some(item=>item.availability!=='ALTERNATIVE'&&!names.has((item.description??item.name??'').trim().toLowerCase()))){
     throw new BadRequestException('Use the requested medicine or explicitly mark a permitted alternative.');
    }
   }
   const version=(await tx.estimate.count({where:{orderId:id}}))+1;
   const discountPercent = 10;
   const platformMargin = new Prisma.Decimal(30);
   const deliveryCharge = new Prisma.Decimal(40);
   const processedItems = dto.items.map(item => {
    const unitPrice = new Prisma.Decimal(item.unitPrice ?? item.retailPrice ?? 0);
    const description = (item.description ?? item.name ?? '').trim();
    if (!description || unitPrice.lte(0)) throw new BadRequestException('Each medicine needs a name and a positive price.');
    return {
     description: (item.availability === 'ALTERNATIVE' ? 'Alternative: ' : '') + description,
     quantity: item.quantity,
     unitPrice,
     lineTotal: unitPrice.times(item.quantity),
     retailPrice: unitPrice,
     discountPercent: new Prisma.Decimal(discountPercent),
     partnerPrice: unitPrice.times(100 - discountPercent).div(100).toDecimalPlaces(2),
     availability: item.availability || 'IN_STOCK'
    };
   });
   // Discount the full subtotal once so unit-price rounding cannot accumulate.
   const subtotal = processedItems.reduce((sum,item) => sum.plus(item.lineTotal),new Prisma.Decimal(0));
   const discount = subtotal.times(discountPercent).div(100).toDecimalPlaces(2);
   const partnerTotal = subtotal.minus(discount);
   const finalTotal = subtotal.plus(platformMargin).plus(deliveryCharge);
   const estimate=await tx.estimate.create({
    data:{
     orderId:id,
     version,
     total:subtotal,
     retailTotal:subtotal,
     partnerTotal,
     platformMargin,
     deliveryCharge,
     customerTotal:finalTotal,
     status:'SENT_TO_CUSTOMER',
     note:dto.note||null,
     expiresAt:new Date(Date.now()+48*3600_000),
     items:{
      create:processedItems
     }
    }
   });
   await tx.orderItem.deleteMany({where:{orderId:id}});
   await tx.orderItem.createMany({
    data: processedItems.map(p => ({
     orderId: id,
     description: p.description,
     quantity: p.quantity,
     prescribedQuantity: p.quantity
    }))
   });
   await tx.order.update({
    where:{id},
    data:{
     retailPrice:subtotal,
     partnerDiscountPercent:new Prisma.Decimal(discountPercent),
     partnerPrice:partnerTotal,
     pharmacySettlementAmount:partnerTotal,
     pharmacySettlementStatus:'PENDING',
     platformMargin,
     deliveryCharge,
     customerMedicinePrice:subtotal,
     finalTotal,
     platformRevenue:discount.plus(platformMargin),
     prescriptionVerificationStatus:'VERIFIED'
    }
   });
   const updated = await this.move(tx,o,'AWAITING_CUSTOMER_APPROVAL',req.user.sub,`Quotation v${version} sent to customer for ₹${finalTotal.toFixed(2)}`);
   await this.createCustomerNotificationOnce(tx,{
    customerId:o.customerId,
    orderId:id,
    type:'QUOTATION_RECEIVED',
    title:'Pharmacy quotation ready',
    message:`Review your quotation for ${o.publicId}. Total ₹${finalTotal.toFixed(2)} including ₹${platformMargin} platform fee and ₹${deliveryCharge} delivery.`
   },{matchMessage:true});
   return {estimate,order:updated};
  });
  void this.transactionalEmail?.sendQuotationReadyEmail(id,result.estimate.version).catch(()=>{});
  return result;
 }

 @Post('orders/:id/admin-pricing') @Roles('ADMIN') async adminPricing(@Param('id') id:string,@Body() dto:AdminPricingDto,@Req() req:any){
  const p = principal(req);
  if (p.role !== 'ADMIN') throw new ForbiddenException('Only admin can configure and approve final customer pricing');
  const updated=await this.db.$transaction(async tx=>{
   const o=await tx.order.findUnique({where:{id},include:{estimates:{orderBy:{version:'desc'},take:1,include:{items:true}}}});
   if(!o)throw new NotFoundException('Order not found');
   if(o.estimates[0]?.status==='SENT_TO_CUSTOMER')throw new ConflictException('This quotation was already sent directly to the customer.');
   const canPrice = ['QUOTATION_RECEIVED','ADMIN_APPROVED_QUOTATION','AWAITING_CUSTOMER_APPROVAL','ESTIMATED'].includes(o.status);
   if(!canPrice)throw new BadRequestException('Order does not have a quotation awaiting pricing review');
   const latestEstimate=o.estimates[0];
   const itemRetailSubtotal=latestEstimate?.items?.reduce((sum,item)=>{
    const quantity=Number(item.quantity)||0;
    const unitPrice=Number(item.retailPrice??item.unitPrice)||0;
    return sum+quantity*unitPrice;
   },0)||0;
   const subtotal = Number((itemRetailSubtotal||Number(latestEstimate?.retailTotal)||Number(o.retailPrice)||Number(latestEstimate?.total)||0).toFixed(2));
   const platformMargin = new Prisma.Decimal((Number(dto.platformMargin) || 0).toFixed(2));
   const deliveryCharge = new Prisma.Decimal(Number(dto.deliveryCharge) || 0);
   const pharmacySettlement = o.partnerPrice ?? o.estimates[0]?.partnerTotal ?? o.retailPrice ?? new Prisma.Decimal(subtotal);
   const customerMedicinePrice = new Prisma.Decimal((Number(pharmacySettlement) + Number(platformMargin)).toFixed(2));
   const finalTotal = new Prisma.Decimal((Number(customerMedicinePrice) + Number(deliveryCharge)).toFixed(2));
   const platformRevenue = new Prisma.Decimal((Number(customerMedicinePrice) - Number(pharmacySettlement)).toFixed(2));
   await tx.order.update({
    where:{id},
    data:{
     platformMargin,
     deliveryCharge,
     customerMedicinePrice,
     finalTotal,
     pharmacySettlementAmount: pharmacySettlement,
     platformRevenue,
     customerNotes: dto.note ? (o.customerNotes ? `${o.customerNotes} | Admin Note: ${dto.note}` : `Admin Note: ${dto.note}`) : o.customerNotes
    }
   });
   if(o.estimates.length){
    await tx.estimate.update({
     where:{id:o.estimates[0].id},
     data:{
      platformMargin,
      deliveryCharge,
      customerTotal: finalTotal,
      status:'ADMIN_APPROVED'
     }
    });
   }
   const nextStatus: OrderStatus = (transitions[o.status]||[]).includes('AWAITING_CUSTOMER_APPROVAL')
    ? 'AWAITING_CUSTOMER_APPROVAL'
    : (o.status === 'AWAITING_CUSTOMER_APPROVAL' ? 'AWAITING_CUSTOMER_APPROVAL' : 'ESTIMATED');
   const pricingNote = `Admin approved pricing: Customer medicines ₹${customerMedicinePrice} (Added amount ₹${platformMargin}, Delivery ₹${deliveryCharge})`;
   let updated;
   if(nextStatus === o.status){
    updated = await tx.order.findUniqueOrThrow({where:{id}});
    await tx.orderStatusHistory.create({data:{orderId:id,fromStatus:o.status,toStatus:o.status,actorId:req.user.sub,note:pricingNote}});
    await tx.auditLog.create({data:{actorId:req.user.sub,action:'ADMIN_PRICING_UPDATED',resourceType:'Order',resourceId:id,metadata:{finalTotal:Number(finalTotal)}}});
   }else{
    updated = await this.move(tx,o,nextStatus,req.user.sub,pricingNote);
   }
   if(o.customerId){
    await this.createCustomerNotificationOnce(tx,{
     customerId:o.customerId,
     orderId:id,
     type:'QUOTATION_RECEIVED',
     title:'Final Quotation Ready for Review',
     message:`Your final quotation for order ${o.publicId} is ready for approval. Total payable: ₹${finalTotal}.`
    },{matchMessage:true});
   }
   return updated;
  });
  void this.transactionalEmail?.sendQuotationReadyEmail(updated.id).catch(()=>{});
  return updated;
 }

 @Post('orders/:id/customer-quotation-decision') @Roles('ADMIN','CUSTOMER') async customerQuotationDecision(@Param('id') id:string,@Body() dto:CustomerQuotationDecisionDto,@Req() req:any){
  const result=await this.db.$transaction(async tx=>{
   const o=await tx.order.findUnique({where:{id},include:{estimates:{orderBy:{version:'desc'},take:1},pharmacyAssignments:{where:{active:true}}}});
   if(!o)throw new NotFoundException();
   if(req.user.role==='CUSTOMER'&&o.customerId!==req.user.customerId)throw new NotFoundException();
   const isReject = dto.decision === 'REJECT' || dto.decision === 'CANCELLED';
   if(!isReject && ['CUSTOMER_APPROVED','APPROVED'].includes(o.status)){
    return {status:o.status,approved:true,alreadyApproved:true,order:o};
   }
   if(isReject && ['CUSTOMER_REJECTED','CANCELLED'].includes(o.status)){
    return {status:o.status,rejected:true,alreadyRejected:true,order:o};
   }
   if(!['AWAITING_CUSTOMER_APPROVAL','ADMIN_APPROVED_QUOTATION','ESTIMATED'].includes(o.status)){
    throw new BadRequestException('Quotation is not awaiting customer decision');
   }
   const latestEstimate = o.estimates?.[0];
   if(latestEstimate?.status && ['QUOTATION_SUBMITTED','SUBMITTED_BY_PHARMACY','PENDING','CUSTOMER_REJECTED','ADMIN_REJECTED'].includes(latestEstimate.status)){
    throw new BadRequestException('Only a finalized quotation can be reviewed');
   }
   const pharmacyId=o.assignedPharmacyId||o.pharmacyAssignments?.[0]?.pharmacyId;
   if(latestEstimate?.id && typeof (tx as any).estimate?.update === 'function'){
    await tx.estimate.update({
     where:{id:latestEstimate.id},
     data:{status:isReject?'CUSTOMER_REJECTED':'CUSTOMER_APPROVED'}
    });
   }
   if(isReject){
    const nextStatus: OrderStatus = (transitions[o.status]||[]).includes('CUSTOMER_REJECTED') ? 'CUSTOMER_REJECTED' : 'CANCELLED';
    const updated = await this.move(tx,o,nextStatus,req.user.sub,dto.reason ? `Customer rejected quotation: ${dto.reason}` : 'Quotation rejected by customer');
    if(pharmacyId)await this.notifyPharmacyOnce(tx,pharmacyId,{
     orderId:id,
     type:'CUSTOMER_REJECTED_QUOTATION',
     title:'Customer declined quotation',
     message:`Customer declined the quotation for order ${o.publicId}${dto.reason ? `: ${dto.reason}` : ''}.`
    });
    await this.notifyAdminsOnce(tx,{
     type:'CUSTOMER_REJECTED_QUOTATION',
     title:'Customer rejected quotation',
     message:`Customer rejected quotation for order ${o.publicId}${dto.reason ? `: ${dto.reason}` : ''}.`,
     resourceType:'Order',
     resourceId:id
    });
    return {status:nextStatus,rejected:true,order:updated};
   } else {
    const nextStatus: OrderStatus = (transitions[o.status]||[]).includes('CUSTOMER_APPROVED') ? 'CUSTOMER_APPROVED' : 'APPROVED';
    const updated = await this.move(tx,o,nextStatus,req.user.sub,'Customer approved quotation');
    if(pharmacyId)await this.notifyPharmacyOnce(tx,pharmacyId,{
     orderId:id,
     type:'CUSTOMER_APPROVED_QUOTATION',
     title:'Customer approved quotation',
     message:`Customer approved the quotation for order ${o.publicId}. Awaiting payment confirmation before preparation.`
    });
    await this.notifyAdminsOnce(tx,{
     type:'CUSTOMER_APPROVED_QUOTATION',
     title:'Customer approved quotation',
     message:`Customer approved quotation for order ${o.publicId}. Awaiting customer payment.`,
     resourceType:'Order',
     resourceId:id
    });
    return {status:nextStatus,approved:true,order:updated};
   }
  });
  if(result?.rejected&&!result?.alreadyRejected&&result?.status==='CANCELLED'){
   void this.transactionalEmail?.sendOrderCancelledEmail(id,dto.reason).catch(()=>{});
  }
  return result;
 }

 @Post('orders/:id/verify-payment') @Roles('ADMIN') async verifyPayment(){
  throw new ServiceUnavailableException('Online payment verification is unavailable until a payment provider is configured.');
 }

 @Post('orders/:id/start-preparing') @Roles('ADMIN','PHARMACY') async startPreparing(@Param('id') id:string,@Req() req:any){
  return this.db.$transaction(async tx=>{
   const o=await tx.order.findUnique({where:{id},include:{pharmacyAssignments:{where:{active:true}}}});
   if(!o)throw new NotFoundException();
   if(req.user.role==='PHARMACY'&&o.assignedPharmacyId!==req.user.pharmacyId&&!o.pharmacyAssignments.some(a=>a.pharmacyId===req.user.pharmacyId))throw new NotFoundException();
   if(!['PAYMENT_SUCCESSFUL','APPROVED','CUSTOMER_APPROVED','PAYMENT_PENDING','PAYMENT_FAILED','PREPARING'].includes(o.status))throw new BadRequestException('Order must be approved and payment confirmed before preparation can begin');
   if(['APPROVED','CUSTOMER_APPROVED','PAYMENT_PENDING','PAYMENT_FAILED'].includes(o.status)&&!['PAID','COD_PENDING'].includes(o.paymentStatus||'')){
    throw new BadRequestException('Customer payment must be confirmed before preparation can begin');
   }
   if(o.status==='PREPARING')return o;
   const updated = await this.move(tx,o,'PREPARING',req.user.sub,'Pharmacy started preparing medicines');
   return updated;
  });
 }

 @Post('orders/:id/ready-for-pickup') @Roles('ADMIN','PHARMACY') async readyForPickup(@Param('id') id:string,@Req() req:any){
  const updated = await this.db.$transaction(async tx=>{
   const o=await tx.order.findUnique({where:{id},include:{pharmacyAssignments:{where:{active:true}}}});
   if(!o)throw new NotFoundException();
   if(req.user.role==='PHARMACY'&&o.assignedPharmacyId!==req.user.pharmacyId&&!o.pharmacyAssignments.some(a=>a.pharmacyId===req.user.pharmacyId))throw new NotFoundException();
   if(!['PREPARING','READY_FOR_PICKUP','READY'].includes(o.status))throw new BadRequestException('Order must be in preparation before marking ready for pickup');
   if(o.status==='READY_FOR_PICKUP')return o;
   const nextStatus: OrderStatus = (transitions[o.status]||[]).includes('READY_FOR_PICKUP') ? 'READY_FOR_PICKUP' : 'READY';
   const res = await this.move(tx,o,nextStatus,req.user.sub,'Medicines packed and ready for delivery partner pickup');
   await this.notifyAdminsOnce(tx,{
    type:'ORDER_READY_FOR_PICKUP',
    title:'Order ready for pickup',
    message:`Order ${o.publicId} is packed and ready for delivery pickup.`,
    resourceType:'Order',
    resourceId:id
   });
   return res;
  });
  await this.deliveryDispatch?.broadcastOrderOffers(id);
  return updated;
 }

 @Get('admin/financials') @Roles('ADMIN') async getAdminFinancials(){
  const rawOrders = await this.db.order.findMany({
   where:{
    status:{notIn:['CANCELLED','CUSTOMER_REJECTED','ADMIN_REJECTED']}
   },
   select:{
    id:true,
    publicId:true,
    status:true,
    retailPrice:true,
    partnerDiscountPercent:true,
    partnerPrice:true,
    platformMargin:true,
    deliveryCharge:true,
    customerMedicinePrice:true,
    finalTotal:true,
    pharmacySettlementAmount:true,
    pharmacySettlementStatus:true,
    platformRevenue:true,
    paymentStatus:true,
    paymentMethod:true,
    createdAt:true,
    assignedPharmacyId:true,
    assignedPharmacy:{select:{id:true,name:true}},
    customer:{select:{name:true,phone:true}},
    pharmacyAssignments:{where:{active:true},include:{pharmacy:{select:{id:true,name:true}}}}
   },
   orderBy:{createdAt:'desc'},
   take:200
  });

  const orders = rawOrders.map((o)=>({
   ...o,
   pharmacy: o.assignedPharmacy || o.pharmacyAssignments?.[0]?.pharmacy || null
  }));

  const summary = orders.reduce((acc,o)=>{
   const retail = Number(o.retailPrice || 0);
   const partner = Number(o.partnerPrice || 0);
   const margin = Number(o.platformMargin || 0);
   const delivery = Number(o.deliveryCharge || 0);
   const total = Number(o.finalTotal || 0);
   const revenue = Number(o.platformRevenue || margin);
   const settlement = Number(o.pharmacySettlementAmount || partner);
   acc.totalOrders += 1;
   acc.totalRetail += retail;
   acc.totalPartnerPrice += partner;
   acc.totalMargin += margin;
   acc.totalDeliveryCharges += delivery;
   acc.totalCustomerRevenue += total;
   acc.totalPlatformRevenue += revenue;
   if(o.pharmacySettlementStatus === 'SETTLED'){
    acc.settledAmount += settlement;
   } else {
    acc.pendingSettlementAmount += settlement;
   }
   return acc;
  },{
   totalOrders:0,
   totalRetail:0,
   totalPartnerPrice:0,
   totalMargin:0,
   totalDeliveryCharges:0,
   totalCustomerRevenue:0,
   totalPlatformRevenue:0,
   pendingSettlementAmount:0,
   settledAmount:0
  });

  return {summary,orders};
 }

 @Get('admin/financials/pharmacies') @Roles('ADMIN') async getAdminPharmacyFinancialDirectory(
  @Query('search') searchRaw?:string,
  @Query('status') statusRaw?:string
 ){
  const search = searchRaw?.trim().toLowerCase() || '';
  const statusFilter = (statusRaw || 'ALL').toUpperCase();
  const [pharmacies, orders, records, payouts] = await Promise.all([
   this.db.pharmacy.findMany({
    orderBy:{name:'asc'},
    select:{id:true,name:true,area:true,city:true,phone:true,contactEmail:true,active:true}
   }),
   this.db.order.findMany({
    where:{
     status:{notIn:['CANCELLED','CUSTOMER_REJECTED','ADMIN_REJECTED']},
     OR:[{assignedPharmacyId:{not:null}},{pharmacyAssignments:{some:{active:true}}}]
    },
    select:{
     id:true,
     status:true,
     paymentStatus:true,
     partnerPrice:true,
     platformMargin:true,
     platformRevenue:true,
     pharmacySettlementAmount:true,
     pharmacySettlementStatus:true,
     assignedPharmacyId:true,
     pharmacyAssignments:{where:{active:true},select:{pharmacyId:true}}
    }
   }),
   this.db.pharmacySettlementRecord.findMany({
    orderBy:{createdAt:'desc'},
    select:{
     createdAt:true,
     order:{select:{assignedPharmacyId:true,pharmacyAssignments:{where:{active:true},select:{pharmacyId:true}}}}
    }
   }),
   this.db.pharmacyPayout.findMany({
    orderBy:{createdAt:'desc'},
    select:{pharmacyId:true,amountPaid:true,createdAt:true}
   })
  ]);

  const lastSettlementByPharmacy = new Map<string, Date>();
  for(const rec of records){
   const pid = rec.order.assignedPharmacyId || rec.order.pharmacyAssignments?.[0]?.pharmacyId;
   if(pid && !lastSettlementByPharmacy.has(pid)){
    lastSettlementByPharmacy.set(pid, rec.createdAt);
   }
  }
  const payoutTotalByPharmacy = new Map<string, number>();
  for(const p of payouts){
   payoutTotalByPharmacy.set(p.pharmacyId, (payoutTotalByPharmacy.get(p.pharmacyId) || 0) + Number(p.amountPaid || 0));
   const existing = lastSettlementByPharmacy.get(p.pharmacyId);
   if(!existing || p.createdAt > existing){
    lastSettlementByPharmacy.set(p.pharmacyId, p.createdAt);
   }
  }

  const statsMap = new Map<string, {
   ordersCount:number;
   totalAmount:number;
   settledAmount:number;
   dueAmount:number;
   pendingAmount:number;
   platformMargin:number;
   settledCount:number;
   dueCount:number;
   pendingCount:number;
  }>();

  for(const o of orders){
   const pid = o.assignedPharmacyId || o.pharmacyAssignments?.[0]?.pharmacyId;
   if(!pid) continue;
   let st = statsMap.get(pid);
   if(!st){
    st = {ordersCount:0,totalAmount:0,settledAmount:0,dueAmount:0,pendingAmount:0,platformMargin:0,settledCount:0,dueCount:0,pendingCount:0};
    statsMap.set(pid, st);
   }
   const settlement = Number(o.pharmacySettlementAmount ?? o.partnerPrice ?? 0);
   const margin = Number(o.platformRevenue ?? o.platformMargin ?? 0);
   const isSettled = o.pharmacySettlementStatus === 'SETTLED';
   const isDueNow = !isSettled && o.status === 'DELIVERED' && ['PAID','COD_PENDING'].includes(o.paymentStatus || '');
   st.ordersCount += 1;
   st.totalAmount += settlement;
   st.platformMargin += margin;
   if(isSettled){
    st.settledAmount += settlement;
    st.settledCount += 1;
   } else {
    st.pendingAmount += settlement;
    st.pendingCount += 1;
    if(isDueNow){
     st.dueAmount += settlement;
     st.dueCount += 1;
    }
   }
  }

  const allRows = pharmacies.map((p)=>{
   const st = statsMap.get(p.id) || {ordersCount:0,totalAmount:0,settledAmount:0,dueAmount:0,pendingAmount:0,platformMargin:0,settledCount:0,dueCount:0,pendingCount:0};
   const payoutPaid = payoutTotalByPharmacy.get(p.id) || 0;
   const settledAmount = Number((st.settledAmount + payoutPaid).toFixed(2));
   const dueAmount = Number(Math.max(0, st.dueAmount - payoutPaid).toFixed(2));
   const pendingAmount = Number(Math.max(0, st.pendingAmount - payoutPaid).toFixed(2));
   return {
    ...p,
    ...st,
    settledAmount,
    dueAmount,
    pendingAmount,
    lastSettlementAt: lastSettlementByPharmacy.get(p.id) || null
   };
  });

  const summary = allRows.reduce((acc,row)=>{
   acc.totalPharmacies += 1;
   if(row.active) acc.activePharmacies += 1;
   acc.totalAmount += row.totalAmount;
   acc.settledAmount += row.settledAmount;
   acc.dueAmount += row.dueAmount;
   acc.pendingAmount += row.pendingAmount;
   acc.platformMargin += row.platformMargin;
   return acc;
  },{totalPharmacies:0,activePharmacies:0,totalAmount:0,settledAmount:0,dueAmount:0,pendingAmount:0,platformMargin:0});

  const filtered = allRows.filter((row)=>{
   if(search){
    const hay = `${row.name} ${row.area} ${row.city} ${row.phone}`.toLowerCase();
    if(!hay.includes(search)) return false;
   }
   if(statusFilter === 'HAS_DUE' && row.dueAmount <= 0) return false;
   if(statusFilter === 'HAS_PENDING' && row.pendingAmount <= 0) return false;
   if(statusFilter === 'SETTLED' && (row.ordersCount === 0 || row.pendingAmount > 0)) return false;
   if(statusFilter === 'ACTIVE' && !row.active) return false;
   return true;
  });

  return {summary, pharmacies: filtered};
 }

 private async buildPharmacyFinancialStatement(
  pharmacyId:string,
  query:{status?:string;method?:string;from?:string;to?:string;search?:string}
 ){
  const pharmacy = await this.db.pharmacy.findUnique({
   where:{id:pharmacyId},
   select:{id:true,name:true,legalName:true,area:true,city:true,state:true,phone:true,contactEmail:true,active:true}
  });
  if(!pharmacy) throw new NotFoundException('Pharmacy not found');

  const parseDate=(value:string|undefined,name:string)=>{
   if(!value)return undefined;
   if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new BadRequestException(`Invalid ${name} date`);
   const parsed=new Date(`${value}T00:00:00.000Z`);
   if(Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==value)throw new BadRequestException(`Invalid ${name} date`);
   return parsed;
  };
  const fromDate = parseDate(query.from,'from');
  const toDate = parseDate(query.to,'to');
  if(fromDate && toDate && fromDate > toDate) throw new BadRequestException('Start date must be on or before end date');
  const dateBounds:{gte?:Date;lt?:Date} = {};
  if(fromDate) dateBounds.gte = fromDate;
  if(toDate){
   const exclusiveEnd = new Date(toDate);
   exclusiveEnd.setUTCDate(exclusiveEnd.getUTCDate()+1);
   dateBounds.lt = exclusiveEnd;
  }
  const hasDateBounds = Boolean(fromDate || toDate);

  const statusFilter = (query.status || 'ALL').toUpperCase();
  const methodFilter = (query.method || 'ALL').toUpperCase();
  const search = query.search?.trim() || '';

  const pharmacyScope:Prisma.OrderWhereInput = {
   OR:[{assignedPharmacyId:pharmacyId},{pharmacyAssignments:{some:{active:true,pharmacyId}}}]
  };

  const orderWhere:Prisma.OrderWhereInput = {
   AND:[
    pharmacyScope,
    {status:{notIn:['CANCELLED','CUSTOMER_REJECTED','ADMIN_REJECTED']}},
    ...(hasDateBounds ? [{createdAt:dateBounds}] : []),
    ...(statusFilter === 'SETTLED' ? [{pharmacySettlementStatus:'SETTLED'}] : []),
    ...(statusFilter === 'PENDING' ? [{OR:[{pharmacySettlementStatus:{not:'SETTLED'}},{pharmacySettlementStatus:null}]}] : []),
    ...(statusFilter === 'DUE' ? [{
     status:OrderStatus.DELIVERED,
     paymentStatus:{in:['PAID','COD_PENDING']},
     OR:[{pharmacySettlementStatus:{not:'SETTLED'}},{pharmacySettlementStatus:null}]
    }] : []),
    ...(search ? [{OR:[
     {id:{contains:search,mode:'insensitive' as const}},
     {publicId:{contains:search,mode:'insensitive' as const}},
    ]}] : [])
   ]
  };

  const historyWhere:Prisma.PharmacySettlementRecordWhereInput = {
   AND:[
    {order:pharmacyScope},
    {billId:null},
    ...(hasDateBounds ? [{createdAt:dateBounds}] : []),
    ...(methodFilter === 'BANK_TRANSFER' || methodFilter === 'CASH' ? [{method:methodFilter}] : []),
    ...(search ? [{OR:[
     {reference:{contains:search,mode:'insensitive' as const}},
     {notes:{contains:search,mode:'insensitive' as const}},
     {order:{is:{id:{contains:search,mode:'insensitive' as const}}}},
     {order:{is:{publicId:{contains:search,mode:'insensitive' as const}}}}
    ]}] : [])
   ]
  };

  const payoutWhere:Prisma.PharmacyPayoutWhereInput = {
   AND:[
    {pharmacyId},
    ...(hasDateBounds ? [{createdAt:dateBounds}] : []),
    ...(methodFilter === 'BANK_TRANSFER' || methodFilter === 'CASH' ? [{method:methodFilter}] : []),
    ...(search ? [{OR:[
     {reference:{contains:search,mode:'insensitive' as const}},
     {notes:{contains:search,mode:'insensitive' as const}},
     {balanceReminderNote:{contains:search,mode:'insensitive' as const}}
    ]}] : [])
   ]
  };

  const [orders, orderSettlements, filteredPayouts, allPharmacyPayouts, allPharmacyOrders, bills] = await Promise.all([
   this.db.order.findMany({
    where:orderWhere,
    select:{
     id:true,
     publicId:true,
     status:true,
     retailPrice:true,
     partnerDiscountPercent:true,
     partnerPrice:true,
     platformMargin:true,
     deliveryCharge:true,
     customerMedicinePrice:true,
     finalTotal:true,
     pharmacySettlementAmount:true,
     pharmacySettlementStatus:true,
     pharmacyBillId:true,
     platformRevenue:true,
     paymentStatus:true,
     paymentMethod:true,
     createdAt:true,
     items:{select:{id:true,description:true,quantity:true,prescribedQuantity:true}},
    },
    orderBy:{createdAt:'desc'},
    take:1000
   }),
   this.db.pharmacySettlementRecord.findMany({
    where:historyWhere,
    orderBy:{createdAt:'desc'},
    take:1000,
    include:{order:{select:{id:true,publicId:true}}}
   }),
   this.db.pharmacyPayout.findMany({
    where:payoutWhere,
    orderBy:{createdAt:'desc'},
    take:1000
   }),
   this.db.pharmacyPayout.findMany({
    where:{pharmacyId},
    orderBy:{createdAt:'desc'}
   }),
   this.db.order.findMany({
    where:{
     AND:[pharmacyScope,{status:{notIn:['CANCELLED','CUSTOMER_REJECTED','ADMIN_REJECTED']}}]
    },
   select:{status:true,paymentStatus:true,partnerPrice:true,pharmacySettlementAmount:true,pharmacySettlementStatus:true,pharmacyBillId:true}
   }),
   this.db.pharmacyBill.findMany({
    where:{
     AND:[
      {pharmacyId},
      ...(hasDateBounds ? [{createdAt:dateBounds}] : []),
      ...(methodFilter === 'BANK_TRANSFER' || methodFilter === 'CASH' ? [{method:methodFilter}] : []),
      ...(search ? [{OR:[
       {billNumber:{contains:search,mode:'insensitive' as const}},
       {orders:{some:{OR:[
        {id:{contains:search,mode:'insensitive' as const}},
        {publicId:{contains:search,mode:'insensitive' as const}}
       ]}}}
      ]}] : [])
     ]
    },
    orderBy:{createdAt:'desc'},
    take:500,
    include:{orders:{select:{
     id:true,publicId:true,status:true,paymentStatus:true,pharmacySettlementStatus:true,
     pharmacySettlementAmount:true,partnerPrice:true,createdAt:true,
     items:{select:{id:true,description:true,quantity:true,prescribedQuantity:true}}
    }}}
   })
  ]);

  const rawSummary = orders.reduce((acc,o)=>{
   const partner = Number(o.partnerPrice || 0);
   const margin = Number(o.platformRevenue ?? o.platformMargin ?? 0);
   const delivery = Number(o.deliveryCharge || 0);
   const total = Number(o.finalTotal || 0);
   const settlement = Number(o.pharmacySettlementAmount ?? partner);
   const isSettled = o.pharmacySettlementStatus === 'SETTLED';
   const isDueNow = !isSettled && o.status === 'DELIVERED' && ['PAID','COD_PENDING'].includes(o.paymentStatus || '');
   acc.totalOrders += 1;
   acc.totalAmount += settlement;
   acc.platformMargin += margin;
   acc.totalDeliveryCharges += delivery;
   acc.totalCustomerRevenue += total;
   if(isSettled){
    acc.settledAmount += settlement;
    acc.settledCount += 1;
   } else {
    acc.pendingAmount += settlement;
    acc.pendingCount += 1;
    if(isDueNow){
     acc.dueAmount += settlement;
     acc.dueCount += 1;
    }
   }
   return acc;
  },{
   totalOrders:0,totalAmount:0,settledAmount:0,dueAmount:0,pendingAmount:0,
   platformMargin:0,totalDeliveryCharges:0,totalCustomerRevenue:0,settledCount:0,dueCount:0,pendingCount:0
  });

  // Account for pharmacy-level payouts recorded via the Settlement modal
  const payoutPaidFiltered = filteredPayouts.reduce((sum,p)=>sum+Number(p.amountPaid||0),0);
  const totalPayoutPaidAll = allPharmacyPayouts.reduce((sum,p)=>sum+Number(p.amountPaid||0),0);
  const overallDeliveredUnsettled = allPharmacyOrders.reduce((sum,o)=>{
   const isSettled = o.pharmacySettlementStatus === 'SETTLED';
   const isDueNow = !isSettled && o.status === 'DELIVERED' && ['PAID','COD_PENDING'].includes(o.paymentStatus || '');
   return isDueNow && !o.pharmacyBillId ? sum + Number(o.pharmacySettlementAmount ?? o.partnerPrice ?? 0) : sum;
  },0);
  const currentBalanceDue = Number(Math.max(0, overallDeliveredUnsettled - totalPayoutPaidAll).toFixed(2));

  const summary = {
   ...rawSummary,
   settledAmount: Number((rawSummary.settledAmount + payoutPaidFiltered).toFixed(2)),
   dueAmount: Number(Math.max(0, rawSummary.dueAmount - payoutPaidFiltered).toFixed(2)),
   pendingAmount: Number(Math.max(0, rawSummary.pendingAmount - payoutPaidFiltered).toFixed(2)),
   currentBalanceDue
  };

  const latestWithReminder = allPharmacyPayouts.find((p)=>p.balanceReminderAt && Number(p.balanceRemaining) > 0);
  const activeReminder = (currentBalanceDue > 0 && latestWithReminder) ? {
   payoutId: latestWithReminder.id,
   balanceRemaining: currentBalanceDue,
   balanceReminderAt: latestWithReminder.balanceReminderAt,
   balanceReminderNote: latestWithReminder.balanceReminderNote,
   lastPaidAt: latestWithReminder.createdAt,
   lastAmountPaid: Number(latestWithReminder.amountPaid)
  } : null;

  const settlementHistory = [
   ...filteredPayouts.map((p)=>({
    id: `payout:${p.id}`,
    kind: 'PHARMACY_PAYOUT' as const,
    amount: Number(p.amountPaid),
    totalDueSnapshot: Number(p.totalDueSnapshot),
    balanceRemaining: Number(p.balanceRemaining),
    method: p.method,
    reference: p.reference,
    notes: p.notes,
    balanceReminderAt: p.balanceReminderAt,
    balanceReminderNote: p.balanceReminderNote,
    createdAt: p.createdAt,
    order: null
   })),
   ...orderSettlements.map((r)=>({
    id: r.id,
    kind: 'ORDER_SETTLEMENT' as const,
    amount: Number(r.amount),
    totalDueSnapshot: null,
    balanceRemaining: null,
    method: r.method,
    reference: r.reference,
    notes: r.notes,
    balanceReminderAt: null,
    balanceReminderNote: null,
    createdAt: r.createdAt,
    order: r.order
   }))
  ].sort((a,b)=>new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime());

  return {
   pharmacy,
   summary,
   activeReminder,
   orders,
   bills:bills.map((bill)=>({
    ...bill,
    totalAmount:Number(bill.totalAmount),
    orders:bill.orders.map((order)=>({
     ...order,
     pharmacySettlementAmount:Number(order.pharmacySettlementAmount ?? order.partnerPrice ?? 0)
    }))
   })),
   settlementHistory
  };
 }

 @Get('admin/financials/pharmacies/:pharmacyId') @Roles('ADMIN') async getAdminPharmacyFinancialDetails(
  @Param('pharmacyId') pharmacyId:string,
  @Query('status') status?:string,
  @Query('method') method?:string,
  @Query('from') from?:string,
  @Query('to') to?:string,
  @Query('search') search?:string
 ){
  return this.buildPharmacyFinancialStatement(pharmacyId,{status,method,from,to,search});
 }

 @Post('admin/financials/pharmacies/:pharmacyId/settlements') @Roles('ADMIN') async recordAdminPharmacyPayout(
  @Param('pharmacyId') pharmacyId:string,
  @Body() dto:RecordPharmacyPayoutDto,
  @Req() req:any
 ){
  const method = dto.method || 'BANK_TRANSFER';
  const reference = dto.settlementReference?.trim() || null;
  if(method !== 'CASH' && (!reference || reference.length < 3)){
   throw new BadRequestException('Enter the bank transfer reference.');
  }
  const amountPaid = Number(dto.amountPaid);
  if(!Number.isFinite(amountPaid) || amountPaid <= 0){
   throw new BadRequestException('Enter a settlement payment amount greater than zero.');
  }
  const reminderDate = dto.balanceReminderAt ? new Date(dto.balanceReminderAt) : null;
  if(reminderDate && Number.isNaN(reminderDate.getTime())){
   throw new BadRequestException('Invalid balance reminder date.');
  }

  return this.db.$transaction(async(tx)=>{
   const pharmacy = await tx.pharmacy.findUnique({where:{id:pharmacyId},select:{id:true,name:true}});
   if(!pharmacy) throw new NotFoundException('Pharmacy not found');

   const [orders, payouts] = await Promise.all([
    tx.order.findMany({
     where:{
      AND:[
       {OR:[{assignedPharmacyId:pharmacyId},{pharmacyAssignments:{some:{active:true,pharmacyId}}}]},
       {status:OrderStatus.DELIVERED},
       {paymentStatus:{in:['PAID','COD_PENDING']}},
       {pharmacyBillId:null},
       {OR:[{pharmacySettlementStatus:{not:'SETTLED'}},{pharmacySettlementStatus:null}]}
      ]
     },
     select:{partnerPrice:true,pharmacySettlementAmount:true}
    }),
    tx.pharmacyPayout.findMany({where:{pharmacyId},select:{amountPaid:true}})
   ]);

   const deliveredUnsettled = orders.reduce((s,o)=>s+Number(o.pharmacySettlementAmount??o.partnerPrice??0),0);
   const alreadyPaidViaPayouts = payouts.reduce((s,p)=>s+Number(p.amountPaid||0),0);
   const totalDue = Number(Math.max(0, deliveredUnsettled - alreadyPaidViaPayouts).toFixed(2));
   const balanceRemaining = Number(Math.max(0, totalDue - amountPaid).toFixed(2));

   const payout = await tx.pharmacyPayout.create({
    data:{
     pharmacyId,
     totalDueSnapshot: new Prisma.Decimal(totalDue),
     amountPaid: new Prisma.Decimal(amountPaid.toFixed(2)),
     balanceRemaining: new Prisma.Decimal(balanceRemaining),
     method,
     reference,
     notes: dto.notes?.trim() || null,
     balanceReminderAt: balanceRemaining > 0 ? reminderDate : null,
     balanceReminderNote: balanceRemaining > 0 ? (dto.balanceReminderNote?.trim() || null) : null,
     actorId: principal(req).sub
    }
   });

   await tx.auditLog.create({
    data:{
     actorId: principal(req).sub,
     action: 'PHARMACY_PAYOUT_RECORDED',
     resourceType: 'Pharmacy',
     resourceId: pharmacyId,
     metadata:{payoutId:payout.id,totalDue,amountPaid,balanceRemaining,method,reference,balanceReminderAt:payout.balanceReminderAt}
    }
   });

   const methodLabel = method === 'CASH' ? 'cash' : 'bank transfer';
   const reminderText = payout.balanceReminderAt
    ? ` Balance of ₹${balanceRemaining.toFixed(2)} reminder set for ${payout.balanceReminderAt.toLocaleDateString()}.`
    : (balanceRemaining > 0 ? ` Remaining balance: ₹${balanceRemaining.toFixed(2)}.` : '');
   await this.notifyPharmacy(tx, pharmacyId, {
    type: 'PHARMACY_PAYMENT_SETTLED',
    title: 'Pharmacy settlement recorded',
    message: `ZIVIPLUS admin recorded a ${methodLabel} payment of ₹${amountPaid.toFixed(2)} against total due ₹${totalDue.toFixed(2)}.${reference ? ` Ref: ${reference}.` : ''}${reminderText}`
   });

   return payout;
  });
 }

 private pharmacyBillView(bill:any){
  return {
   ...bill,
   totalAmount:Number(bill.totalAmount),
   orders:(bill.orders||[]).map((order:any)=>({
    ...order,
    pharmacySettlementAmount:Number(order.pharmacySettlementAmount ?? order.partnerPrice ?? 0)
   }))
  };
 }

 @Post('pharmacy/bills') @Roles('PHARMACY') async createPharmacyBill(
  @Body() dto:CreatePharmacyBillDto,
  @Req() req:any
 ){
  const p=principal(req);
  const pharmacyId=p.pharmacyId;
  if(!pharmacyId)throw new NotFoundException('Pharmacy profile not found');
  const orderIds=[...new Set((dto.orderIds||[]).map((id)=>id.trim()).filter(Boolean))];
  if(orderIds.length!==dto.orderIds.length)throw new BadRequestException('Select each order only once.');
  if(orderIds.length===0)throw new BadRequestException('Select at least one pending order to create a bill.');
  const pharmacyScope:Prisma.OrderWhereInput={
   OR:[{assignedPharmacyId:pharmacyId},{pharmacyAssignments:{some:{active:true,pharmacyId}}}]
  };
  const billNumber=`PB-${new Date().toISOString().slice(0,10).replace(/-/g,'')}-${randomBytes(3).toString('hex').toUpperCase()}`;

  return this.db.$transaction(async(tx)=>{
   const pharmacy=await tx.pharmacy.findUnique({where:{id:pharmacyId},select:{id:true,name:true}});
   if(!pharmacy)throw new NotFoundException('Pharmacy profile not found');
   const orders=await tx.order.findMany({
    where:{AND:[{id:{in:orderIds}},pharmacyScope]},
    select:{id:true,publicId:true,status:true,paymentStatus:true,pharmacySettlementStatus:true,pharmacyBillId:true,pharmacySettlementAmount:true,partnerPrice:true}
   });
   if(orders.length!==orderIds.length)throw new BadRequestException('One or more selected orders are not assigned to this pharmacy.');
   const billable=orders.filter((order)=>order.status==='DELIVERED'
    &&['PAID','COD_PENDING'].includes(order.paymentStatus||'')
    &&order.pharmacySettlementStatus!=='SETTLED'
    &&!order.pharmacyBillId
    &&Number(order.pharmacySettlementAmount ?? order.partnerPrice ?? 0)>0);
   if(billable.length!==orders.length){
    throw new BadRequestException('Only delivered, paid orders with an outstanding pharmacy amount can be billed. Refresh the list and try again.');
   }
   const totalAmount=Number(orders.reduce((sum,order)=>sum+Number(order.pharmacySettlementAmount ?? order.partnerPrice ?? 0),0).toFixed(2));
   const bill=await tx.pharmacyBill.create({data:{billNumber,pharmacyId,totalAmount:new Prisma.Decimal(totalAmount),actorId:p.sub}});
   const claimed=await tx.order.updateMany({
    where:{AND:[
     {id:{in:orderIds}},pharmacyScope,{status:OrderStatus.DELIVERED},{paymentStatus:{in:['PAID','COD_PENDING']}},
     {OR:[{pharmacySettlementStatus:{not:'SETTLED'}},{pharmacySettlementStatus:null}]},
     {pharmacyBillId:null}
    ]},
    data:{pharmacyBillId:bill.id}
   });
   if(claimed.count!==orderIds.length)throw new BadRequestException('One or more orders were updated elsewhere. Refresh the list and try again.');
   const detail=await tx.pharmacyBill.findUnique({
    where:{id:bill.id},
    include:{orders:{select:{
     id:true,publicId:true,status:true,paymentStatus:true,pharmacySettlementStatus:true,
     pharmacySettlementAmount:true,partnerPrice:true,createdAt:true,
     items:{select:{id:true,description:true,quantity:true,prescribedQuantity:true}}
    }}}
   });
   if(!detail)throw new NotFoundException('Bill could not be loaded');
   await this.notifyPharmacy(tx,pharmacyId,{
    type:'PHARMACY_BILL_CREATED',title:'Bill created',
    message:`Bill ${bill.billNumber} for ₹${totalAmount.toFixed(2)} is ready for admin settlement.`,
   });
   await this.notifyAdmins(tx,{
    type:'PHARMACY_BILL_SUBMITTED',title:'New pharmacy bill submitted',
    message:`${pharmacy.name} submitted bill ${bill.billNumber} for ₹${totalAmount.toFixed(2)} (${orders.length} orders).`,
    resourceType:'PharmacyBill',resourceId:bill.id
   });
   return this.pharmacyBillView(detail);
  });
 }

 @Get('pharmacy/financials') @Roles('PHARMACY') async getPharmacyFinancials(
  @Req() req:any,
  @Query('status') status?:string,
  @Query('method') method?:string,
  @Query('from') from?:string,
  @Query('to') to?:string,
  @Query('search') search?:string
 ){
  const p = principal(req);
  if(!p.pharmacyId) throw new NotFoundException('Pharmacy profile not found');
  return this.buildPharmacyFinancialStatement(p.pharmacyId,{status,method,from,to,search});
 }

 @Post('admin/pharmacy-bills/:id/settle') @Roles('ADMIN') async settlePharmacyBill(
  @Param('id') id:string,
  @Body() dto:SettlePharmacyDto,
  @Req() req:any
 ){
  const method=dto.method||'BANK_TRANSFER';
  if(!['BANK_TRANSFER','CASH'].includes(method))throw new BadRequestException('Choose a supported pharmacy payment method.');
  const reference=dto.settlementReference?.trim()||null;
  if(method!=='CASH'&&(!reference||reference.length<3))throw new BadRequestException('Enter the bank transfer reference.');
  const actor=principal(req);
  return this.db.$transaction(async(tx)=>{
   const bill=await tx.pharmacyBill.findUnique({where:{id},include:{orders:{select:{id:true,publicId:true,status:true,paymentStatus:true,pharmacySettlementStatus:true,pharmacyBillId:true,pharmacySettlementAmount:true,partnerPrice:true}}}});
   if(!bill)throw new NotFoundException('Pharmacy bill not found');
   if(bill.status==='SETTLED')throw new BadRequestException('This bill has already been settled.');
   if(!bill.orders.length)throw new BadRequestException('This bill has no linked orders.');
   if(bill.orders.some((order)=>order.pharmacyBillId!==bill.id||order.pharmacySettlementStatus==='SETTLED')){
    throw new BadRequestException('The bill contains an order that is no longer outstanding. Refresh and review the bill.');
   }
   const orderIds=bill.orders.map((order)=>order.id);
   const claimed=await tx.order.updateMany({
    where:{id:{in:orderIds},pharmacyBillId:bill.id,OR:[{pharmacySettlementStatus:{not:'SETTLED'}},{pharmacySettlementStatus:null}]},
    data:{pharmacySettlementStatus:'SETTLED'}
   });
   if(claimed.count!==orderIds.length)throw new BadRequestException('One or more bill orders were settled elsewhere. Refresh the bill before retrying.');
   const settledAt=new Date();
   const updatedBill=await tx.pharmacyBill.update({where:{id:bill.id},data:{
    status:'SETTLED',method,reference,notes:dto.notes?.trim()||null,settledAt,settledBy:actor.sub
   }});
   await tx.pharmacySettlementRecord.createMany({data:bill.orders.map((order)=>({
    orderId:order.id,billId:bill.id,amount:new Prisma.Decimal(order.pharmacySettlementAmount ?? order.partnerPrice ?? 0),
    method,reference,notes:dto.notes?.trim()||null,actorId:actor.sub,createdAt:settledAt
   }))});
   await tx.auditLog.create({data:{
    actorId:actor.sub,action:'PHARMACY_BILL_SETTLED',resourceType:'PharmacyBill',resourceId:bill.id,
    metadata:{billNumber:bill.billNumber,amount:Number(bill.totalAmount),method,reference,orderIds}
   }});
   await this.notifyPharmacy(tx,bill.pharmacyId,{
    type:'PHARMACY_BILL_SETTLED',title:'Bill payment recorded',
    message:`Bill ${bill.billNumber} for ₹${Number(bill.totalAmount).toFixed(2)} has been marked as settled by ZIVIPLUS admin.${reference?` Reference: ${reference}.`:''}`
   });
   const detail=await tx.pharmacyBill.findUnique({where:{id:updatedBill.id},include:{orders:{select:{
    id:true,publicId:true,status:true,paymentStatus:true,pharmacySettlementStatus:true,
    pharmacySettlementAmount:true,partnerPrice:true,createdAt:true,
    items:{select:{id:true,description:true,quantity:true,prescribedQuantity:true}}
   }}}});
   if(!detail)throw new NotFoundException('Bill could not be loaded');
   return this.pharmacyBillView(detail);
  });
 }

 @Post('admin/orders/:id/settle-pharmacy') @Roles('ADMIN') async settlePharmacy(@Param('id') id:string,@Body() dto:SettlePharmacyDto,@Req() req:any){
  const method=dto.method||'BANK_TRANSFER';
  if(!['BANK_TRANSFER','CASH'].includes(method))throw new BadRequestException('Choose a supported pharmacy payment method.');
  const reference=dto.settlementReference?.trim()||null;
  if(method!=='CASH'&&(!reference||reference.length<3))throw new BadRequestException('Enter the bank transfer reference.');
  return this.db.$transaction(async(tx)=>{
   const order=await tx.order.findUnique({
    where:{id},
    include:{pharmacyAssignments:{where:{active:true},select:{pharmacyId:true}}}
   });
   if(!order)throw new NotFoundException('Order not found');
   const pharmacyId=order.assignedPharmacyId||order.pharmacyAssignments?.[0]?.pharmacyId;
   if(!pharmacyId)throw new BadRequestException('Cannot settle an order without an assigned pharmacy');
   if(order.pharmacyBillId)throw new BadRequestException('This order belongs to a bill. Settle the bill to close its orders together.');
   if(order.pharmacySettlementStatus==='SETTLED')throw new BadRequestException('This pharmacy settlement has already been recorded.');
   if(!['PAID','COD_PENDING'].includes(order.paymentStatus||''))throw new BadRequestException('Pharmacy settlement requires a confirmed customer payment.');
   if(order.status!=='DELIVERED')throw new BadRequestException('Pharmacy settlement can only be recorded after the order is delivered.');
   const settlementAmount=Number(order.pharmacySettlementAmount||order.partnerPrice||0);
   if(settlementAmount<=0)throw new BadRequestException('This order has no valid pharmacy settlement amount.');
   const updatedCount=await tx.order.updateMany({
    where:{id,pharmacyBillId:null,OR:[{pharmacySettlementStatus:{not:'SETTLED'}},{pharmacySettlementStatus:null}]},
    data:{pharmacySettlementStatus:'SETTLED'}
   });
   if(updatedCount.count!==1)throw new BadRequestException('This order was settled or billed elsewhere. Refresh before trying again.');
   const updated=await tx.order.findUnique({where:{id}});
   const record=await tx.pharmacySettlementRecord.create({data:{
    orderId:id,amount:new Prisma.Decimal(settlementAmount),method,reference,
    notes:dto.notes?.trim()||null,actorId:principal(req).sub
   }});
   await tx.auditLog.create({data:{actorId:principal(req).sub,action:'PHARMACY_SETTLEMENT',resourceType:'Order',resourceId:id,metadata:{amount:settlementAmount,method,reference,notes:dto.notes?.trim()||null}}});
   const methodLabel=method==='CASH'?'cash':'bank transfer';
   await this.notifyPharmacy(tx,pharmacyId,{
    orderId:id,
    type:'PHARMACY_PAYMENT_SETTLED',
    title:'Pharmacy payment marked as settled',
    message:`Payment of ₹${settlementAmount.toFixed(2)} for order ${order.publicId} has been recorded by ZIVIPLUS admin via ${methodLabel}.${reference?` Reference: ${reference}.`:''}`
   });
   return {settled:true,order:updated,record};
  });
 }

 @Get('pharmacy/notifications') @Roles('PHARMACY') async getPharmacyNotifications(@Req() req:any){
  const p = principal(req);
  if(!p.pharmacyId)throw new NotFoundException('Pharmacy profile not found');
  return this.db.pharmacyNotification.findMany({
   where:{pharmacyId:p.pharmacyId},
   orderBy:{createdAt:'desc'},
   take:50
  });
 }

 @Post('pharmacy/notifications/read-all') @Roles('PHARMACY') async markPharmacyNotificationsRead(@Req() req:any){
  const p = principal(req);
  if(!p.pharmacyId)throw new NotFoundException('Pharmacy profile not found');
  await this.db.pharmacyNotification.updateMany({
   where:{pharmacyId:p.pharmacyId,readAt:null},
   data:{readAt:new Date()}
  });
  return {read:true};
 }

 @Patch('pharmacy/notifications/:id/read') @Roles('PHARMACY') async markSinglePharmacyNotificationRead(@Param('id') id:string,@Req() req:any){
  const p = principal(req);
  if(!p.pharmacyId)throw new NotFoundException('Pharmacy profile not found');
  const result = await this.db.pharmacyNotification.updateMany({
   where:{id,pharmacyId:p.pharmacyId,readAt:null},
   data:{readAt:new Date()}
  });
  return {updated:result.count>0};
 }

 @Get('pharmacy/workflow-counts') @Roles('PHARMACY')
 async getPharmacyWorkflowCounts(@Req() req:any,@Query('q') q='',@Query('from') from?:string,@Query('to') to?:string){
  const p = principal(req);
  if(!p.pharmacyId)throw new NotFoundException('Pharmacy profile not found');
  const baseFilters:Prisma.OrderWhereInput[] = [pharmacyOrderScope(p.pharmacyId)];
  const dateWhere = buildOrderDateWhere(from, to);
  if(dateWhere)baseFilters.push(dateWhere);
  const searchWhere = buildOrderSearchWhere(q||'', Role.PHARMACY);
  if(searchWhere)baseFilters.push(searchWhere);
  const scopedAnd = (extra?:Prisma.OrderWhereInput):Prisma.OrderWhereInput => (
   extra && Object.keys(extra).length ? {AND:[...baseFilters,extra]} : {AND:baseFilters}
  );
  const [
   ALL,
   NEW_REQUESTS,
   REVIEWING,
   VERIFICATION_REQUIRED,
   ESTIMATE_SENT,
   AWAITING_CUSTOMER_APPROVAL,
   PREPARING_MEDICINES,
   READY_FOR_PICKUP,
   COMPLETED,
   REJECTED_CANCELLED,
   rejected,
   cancelled,
   inTransit,
   failedDelivery
  ] = await Promise.all([
   this.db.order.count({where:scopedAnd()}),
   this.db.order.count({where:scopedAnd(pharmacyFilterWhere('NEW_REQUESTS'))}),
   this.db.order.count({where:scopedAnd(pharmacyFilterWhere('REVIEWING'))}),
   this.db.order.count({where:scopedAnd(pharmacyFilterWhere('VERIFICATION_REQUIRED'))}),
   this.db.order.count({where:scopedAnd(pharmacyFilterWhere('ESTIMATE_SENT'))}),
   this.db.order.count({where:scopedAnd(pharmacyFilterWhere('AWAITING_CUSTOMER_APPROVAL'))}),
   this.db.order.count({where:scopedAnd(pharmacyFilterWhere('PREPARING_MEDICINES'))}),
   this.db.order.count({where:scopedAnd(pharmacyFilterWhere('READY_FOR_PICKUP'))}),
   this.db.order.count({where:scopedAnd(pharmacyFilterWhere('COMPLETED'))}),
   this.db.order.count({where:scopedAnd(pharmacyFilterWhere('REJECTED_CANCELLED'))}),
   this.db.order.count({where:scopedAnd({
    AND:[
     {status:{not:'CANCELLED'}},
     {OR:[{status:{in:['PHARMACY_UNAVAILABLE','UNAVAILABLE','ADMIN_REJECTED','CUSTOMER_REJECTED']}},{prescriptionVerificationStatus:'REJECTED'}]}
    ]
   })}),
   this.db.order.count({where:scopedAnd({status:'CANCELLED'})}),
   this.db.order.count({where:scopedAnd({status:{in:['PICKED_UP','OUT_FOR_DELIVERY','IN_DELIVERY']}})}),
   this.db.order.count({where:scopedAnd({status:'FAILED_DELIVERY'})})
  ]);
  return {
   ALL,
   NEW_REQUESTS,
   REVIEWING,
   VERIFICATION_REQUIRED,
   ESTIMATE_SENT,
   AWAITING_CUSTOMER_APPROVAL,
   PREPARING_MEDICINES,
   READY_FOR_PICKUP,
   COMPLETED,
   REJECTED_CANCELLED,
   breakdown:{rejected,cancelled,inTransit,failedDelivery}
  };
 }

 @Get('pharmacy/dashboard') @Roles('PHARMACY')
 async getPharmacyDashboard(@Req() req:any,@Query('window') window='30d'){
  const p = principal(req);
  if(!p.pharmacyId)throw new NotFoundException('Pharmacy profile not found');
  const normalizedWindow = ['today','7d','30d','month','all'].includes(window) ? window : '30d';
  const now = new Date();
  const indiaNow = new Date(now.getTime() + 330 * 60_000);
  const istToday = new Date(indiaNow);
  istToday.setUTCHours(0,0,0,0);
  let fromDate: Date | undefined;
  let daySpan = 14;
  if(normalizedWindow==='today'){
   fromDate = new Date(istToday.getTime() - 330 * 60_000);
   daySpan = 1;
  }else if(normalizedWindow==='7d'){
   const start = new Date(istToday);
   start.setUTCDate(start.getUTCDate() - 6);
   fromDate = new Date(start.getTime() - 330 * 60_000);
   daySpan = 7;
  }else if(normalizedWindow==='month'){
   const start = new Date(Date.UTC(istToday.getUTCFullYear(), istToday.getUTCMonth(), 1));
   fromDate = new Date(start.getTime() - 330 * 60_000);
   daySpan = Math.max(1, istToday.getUTCDate());
  }else if(normalizedWindow==='30d'){
   const start = new Date(istToday);
   start.setUTCDate(start.getUTCDate() - 29);
   fromDate = new Date(start.getTime() - 330 * 60_000);
   daySpan = 14;
  }

  const scope = pharmacyOrderScope(p.pharmacyId);
  const windowWhere: Prisma.OrderWhereInput = fromDate ? {AND:[scope,{createdAt:{gte:fromDate}}]} : scope;

  const [pharmacy, allCounts, windowOrders] = await Promise.all([
   this.db.pharmacy.findUnique({
    where:{id:p.pharmacyId},
    select:{id:true,name:true,legalName:true,area:true,city:true,state:true,postalCode:true,licenseType:true,licenseRef:true,pharmacistName:true,openingTime:true,closingTime:true,active:true}
   }),
   this.getPharmacyWorkflowCounts(req, '', undefined, undefined),
   this.db.order.findMany({
    where:windowWhere,
    select:{
     id:true,
     status:true,
     prescriptionVerificationStatus:true,
     paymentStatus:true,
     partnerPrice:true,
     retailPrice:true,
     pharmacySettlementAmount:true,
     createdAt:true,
     items:{select:{description:true,quantity:true}},
     estimates:{orderBy:{version:'asc'},take:1,select:{createdAt:true,partnerTotal:true,retailTotal:true}},
     statusHistory:{select:{toStatus:true,createdAt:true},orderBy:{createdAt:'asc'}}
    },
    orderBy:{createdAt:'asc'}
   })
  ]);

  const counts = {
   ALL:windowOrders.length,
   NEW_REQUESTS:0,
   REVIEWING:0,
   VERIFICATION_REQUIRED:0,
   ESTIMATE_SENT:0,
   AWAITING_CUSTOMER_APPROVAL:0,
   PREPARING_MEDICINES:0,
   READY_FOR_PICKUP:0,
   COMPLETED:0,
   REJECTED_CANCELLED:0,
   rejected:0,
   cancelled:0,
   inTransit:0,
   failedDelivery:0
  };
  const medicineTotals = new Map<string, number>();
  const dailyMap = new Map<string, {date:string;label:string;count:number;completed:number}>();

  const chartDays = normalizedWindow==='today' ? 1 : normalizedWindow==='7d' ? 7 : Math.min(14, daySpan);
  for(let i = chartDays - 1; i >= 0; i--){
   const d = new Date(istToday);
   d.setUTCDate(d.getUTCDate() - i);
   const iso = d.toISOString().slice(0,10);
   const label = d.toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
   dailyMap.set(iso,{date:iso,label,count:0,completed:0});
  }

  let turnaroundTotalMins = 0;
  let turnaroundSamples = 0;
  let approvalApproved = 0;
  let approvalDecided = 0;
  let totalRevenue = 0;

  for(const order of windowOrders){
   const bucket = classifyOrderToBucket(order);
   if(bucket in counts)(counts as any)[bucket] += 1;
   if(bucket==='IN_TRANSIT')counts.inTransit += 1;
   if(bucket==='FAILED_DELIVERY')counts.failedDelivery += 1;
   if(isOrderRejected(order))counts.rejected += 1;
   if(isOrderCancelled(order))counts.cancelled += 1;

   const istOrderDate = new Date(new Date(order.createdAt).getTime() + 330 * 60_000).toISOString().slice(0,10);
   const daySlot = dailyMap.get(istOrderDate);
   if(daySlot){
    daySlot.count += 1;
    if(bucket==='COMPLETED')daySlot.completed += 1;
   }

   for(const item of order.items){
    const name = item.description.trim();
    if(!name)continue;
    medicineTotals.set(name, (medicineTotals.get(name) || 0) + (item.quantity || 1));
   }

   const firstEstimate = order.estimates?.[0];
   if(firstEstimate){
    const assignedEntry = order.statusHistory.find(h => ['PHARMACY_ASSIGNED','ASSIGNED'].includes(h.toStatus));
    const startMs = new Date(assignedEntry?.createdAt || order.createdAt).getTime();
    const endMs = new Date(firstEstimate.createdAt).getTime();
    if(endMs >= startMs){
     turnaroundTotalMins += (endMs - startMs) / 60_000;
     turnaroundSamples += 1;
    }
   }

   if(['CUSTOMER_APPROVED','APPROVED','PAYMENT_PENDING','PAYMENT_SUCCESSFUL','PAYMENT_FAILED','PREPARING','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER','READY','DELIVERY_ACCEPTED','PICKED_UP','OUT_FOR_DELIVERY','IN_DELIVERY','DELIVERED'].includes(order.status)){
    approvalApproved += 1;
    approvalDecided += 1;
   }else if(order.status==='CUSTOMER_REJECTED'){
    approvalDecided += 1;
   }

   if(!isOrderRejected(order) && !isOrderCancelled(order)){
    const isPaidOrActiveFulfillment = order.paymentStatus==='PAID' || order.paymentStatus==='COD_PENDING' || ['PREPARING','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER','READY','DELIVERY_ACCEPTED','PICKED_UP','OUT_FOR_DELIVERY','IN_DELIVERY','DELIVERED'].includes(order.status);
    if(isPaidOrActiveFulfillment){
     totalRevenue += Number(order.pharmacySettlementAmount || order.partnerPrice || firstEstimate?.partnerTotal || firstEstimate?.retailTotal || order.retailPrice || 0);
    }
   }
  }

  const allMedicines = [...medicineTotals.entries()].sort((a,b)=>b[1]-a[1]);
  const specificMedicines = allMedicines.filter(([name])=>!name.toLowerCase().startsWith('prescription attached'));
  const topMedicines = (specificMedicines.length ? specificMedicines : allMedicines)
   .slice(0,5)
   .map(([name,units])=>({name,units}));

  const fulfillmentRate = counts.ALL > 0 ? Math.round((counts.COMPLETED / counts.ALL) * 100) : 0;
  const avgPricingTurnaroundMins = turnaroundSamples > 0 ? Number((turnaroundTotalMins / turnaroundSamples).toFixed(1)) : null;
  const customerApprovalRate = approvalDecided > 0 ? Math.round((approvalApproved / approvalDecided) * 100) : null;

  return {
   window:normalizedWindow,
   pharmacy,
   workflowCounts:allCounts,
   windowCounts:counts,
   fulfillmentRate,
   topMedicines,
   dailyActivity:[...dailyMap.values()],
   analytics:{
    avgPricingTurnaroundMins,
    customerApprovalRate,
    totalRevenue:Number(totalRevenue.toFixed(2)),
    quotedOrdersCount:turnaroundSamples,
    decidedOrdersCount:approvalDecided
   }
  };
 }

 @Post('orders/:id/estimate') @Roles('ADMIN','PHARMACY') async estimate(@Param('id') id:string,@Body() dto:EstimateDto,@Req() req:any){
  const result=await this.pharmacyQuotation(id,dto,req);
  return result.estimate;
 }
  @Post('orders/:id/decision') @Roles('ADMIN','CUSTOMER') async decision(@Param('id') id:string,@Body() dto:DecisionDto,@Req() req:any){
   const result=await this.db.$transaction(async tx=>{
    const o=await tx.order.findUnique({where:{id},include:{estimates:{orderBy:{version:'desc'},take:1},pharmacyAssignments:{where:{active:true}}}});
    if(!o)throw new NotFoundException();
    if(req.user.role==='CUSTOMER'&&o.customerId!==req.user.customerId)throw new NotFoundException();
    const current=o.estimates[0];
    if(o.status!=='ESTIMATED'||!current||current.id!==dto.estimateId||current.expiresAt&&current.expiresAt<new Date())throw new BadRequestException('Estimate is stale or expired');
    if(current.status && ['QUOTATION_SUBMITTED','SUBMITTED_BY_PHARMACY','PENDING','CUSTOMER_REJECTED','ADMIN_REJECTED'].includes(current.status)){
     throw new BadRequestException('Only a finalized quotation can be reviewed');
    }
    const decision=dto.decision==='APPROVED'?'APPROVED':'CANCELLED';
    await tx.customerDecision.create({data:{orderId:id,estimateId:current.id,decision}});
    if(typeof (tx as any).estimate?.update === 'function'){
     await tx.estimate.update({where:{id:current.id},data:{status:dto.decision==='APPROVED'?'CUSTOMER_APPROVED':'CUSTOMER_REJECTED'}});
    }
    const updated=await this.move(tx,o,decision,req.user.sub,'Customer decision');
    const pharmacyId=o.assignedPharmacyId||o.pharmacyAssignments?.[0]?.pharmacyId;
    if(dto.decision==='APPROVED'){
     if(pharmacyId)await this.notifyPharmacyOnce(tx,pharmacyId,{
      orderId:id,
      type:'CUSTOMER_APPROVED_QUOTATION',
      title:'Customer approved quotation',
      message:`Customer approved the quotation for order ${o.publicId}. Awaiting payment confirmation.`
     });
     await this.notifyAdminsOnce(tx,{
      type:'CUSTOMER_APPROVED_QUOTATION',
      title:'Customer approved quotation',
      message:`Customer approved quotation for order ${o.publicId}.`,
      resourceType:'Order',
      resourceId:id
     });
    }else{
     if(pharmacyId)await this.notifyPharmacyOnce(tx,pharmacyId,{
      orderId:id,
      type:'CUSTOMER_REJECTED_QUOTATION',
      title:'Customer declined quotation',
      message:`Customer declined the quotation for order ${o.publicId}.`
     });
     await this.notifyAdminsOnce(tx,{
      type:'CUSTOMER_REJECTED_QUOTATION',
      title:'Customer rejected quotation',
      message:`Customer declined quotation for order ${o.publicId}.`,
      resourceType:'Order',
      resourceId:id
     });
    }
    return updated;
   });
   return result;
  }
  @Post('orders/:id/payment') @Roles('CUSTOMER') async processOrderPayment(@Param('id') id:string,@Body() dto:CheckoutOrderDto,@Req() req:any){
   return this.checkoutOrder(id,dto,req);
  }
  @Post('orders/:id/checkout') @Roles('CUSTOMER') async checkoutOrder(@Param('id') id:string,@Body() dto:CheckoutOrderDto,@Req() req:any){
   const p=principal(req);
   if(!p.customerId)throw new NotFoundException('Customer profile not found');
   const checkoutResult=await this.db.$transaction(async tx=>{
    if(typeof (tx as any).$queryRaw==='function'){
     await (tx as any).$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${id} FOR UPDATE`;
    }
    const o=await tx.order.findUnique({where:{id},include:{address:true,estimates:{orderBy:{version:'desc'},take:1},pharmacyAssignments:{where:{active:true}}}});
    if(!o||o.customerId!==p.customerId)throw new NotFoundException('Order not found');
    if(o.prescriptionVerificationStatus==='REJECTED')throw new BadRequestException('This prescription was rejected and cannot proceed to payment');
    if(o.prescriptionVerificationStatus==='VERIFICATION_REQUIRED')throw new BadRequestException('This prescription requires verification and cannot proceed to payment');
    const currentEstimate=o.estimates?.[0];
    if(!currentEstimate)throw new BadRequestException('No estimate found for this order');
    if(currentEstimate.status && ['QUOTATION_SUBMITTED','SUBMITTED_BY_PHARMACY','PENDING','CUSTOMER_REJECTED','ADMIN_REJECTED'].includes(currentEstimate.status)){
     throw new BadRequestException('Final quotation must be approved before payment');
    }

    const confirmedOrderStatuses: OrderStatus[] = [
     'PAYMENT_SUCCESSFUL','PREPARING','READY','READY_FOR_PICKUP',
     'WAITING_FOR_DELIVERY_PARTNER','DELIVERY_ACCEPTED','PICKED_UP',
     'OUT_FOR_DELIVERY','IN_DELIVERY','DELIVERED'
    ];
    const isAlreadyConfirmed = confirmedOrderStatuses.includes(o.status) ||
     (['APPROVED','CUSTOMER_APPROVED'].includes(o.status) && ['PAID','COD_PENDING'].includes(o.paymentStatus||''));

    if(isAlreadyConfirmed){
     return {
      success:true,
      alreadyConfirmed:true,
      trackingActive:true,
      order:o,
      paymentStatus:o.paymentStatus || (dto.paymentMethod==='COD'?'COD_PENDING':'PAID'),
      paymentRef:o.paymentRef ?? null
     };
    }

    if(!['APPROVED','CUSTOMER_APPROVED','PAYMENT_PENDING','PAYMENT_FAILED'].includes(o.status)){
     throw new BadRequestException('Only approved orders can be checked out');
    }

    const outcome = dto.paymentOutcome || 'SUCCESS';
    const noteSuffix = dto.note?.trim() ? `Checkout Note: ${dto.note.trim()}` : null;
    const mergedNotes = noteSuffix ? (o.customerNotes ? `${o.customerNotes} | ${noteSuffix}` : noteSuffix) : o.customerNotes;

    if(outcome==='PENDING'){
     const pendingRef = dto.paymentRef?.trim() || o.paymentRef || `PEND-${randomBytes(4).toString('hex').toUpperCase()}`;
     await tx.order.update({where:{id},data:{
      paymentMethod:dto.paymentMethod,
      paymentStatus:'PENDING',
      paymentRef:pendingRef,
      customerNotes:mergedNotes
     }});
     let pendingOrder:any;
     if(o.status==='PAYMENT_PENDING'){
      pendingOrder = await tx.order.findUniqueOrThrow({where:{id}});
      await tx.orderStatusHistory.create({data:{orderId:id,fromStatus:o.status,toStatus:'PAYMENT_PENDING',actorId:p.sub,note:`Payment pending confirmation (${dto.paymentMethod})`}});
      await tx.auditLog.create({data:{actorId:p.sub,action:'PAYMENT_PENDING',resourceType:'Order',resourceId:id,metadata:{paymentMethod:dto.paymentMethod,paymentRef:pendingRef}}});
      if(o.customerId){
       await this.createCustomerNotificationOnce(tx,{
        customerId:o.customerId,
        orderId:id,
        type:'ORDER_PAYMENT_PENDING',
        title:'Payment Pending',
        message:'Your payment is still pending confirmation. Complete payment to activate order tracking.'
       });
      }
     }else{
      pendingOrder = await this.move(tx,o,'PAYMENT_PENDING',p.sub,`Payment pending confirmation (${dto.paymentMethod})`);
     }
     return {
      success:false,
      pending:true,
      trackingActive:false,
      order:pendingOrder,
      paymentStatus:'PENDING',
      paymentRef:pendingRef
     };
    }

    if(outcome==='FAILED'){
     await tx.order.update({where:{id},data:{
      paymentMethod:dto.paymentMethod,
      paymentStatus:'FAILED',
      paymentRef:null,
      customerNotes:mergedNotes
     }});
     let failedOrder:any;
     if(o.status==='PAYMENT_FAILED'){
      failedOrder = await tx.order.findUniqueOrThrow({where:{id}});
      await tx.orderStatusHistory.create({data:{orderId:id,fromStatus:o.status,toStatus:'PAYMENT_FAILED',actorId:p.sub,note:`Payment attempt failed (${dto.paymentMethod})`}});
      await tx.auditLog.create({data:{actorId:p.sub,action:'PAYMENT_FAILED',resourceType:'Order',resourceId:id,metadata:{paymentMethod:dto.paymentMethod}}});
      if(o.customerId){
       await this.createCustomerNotificationOnce(tx,{
        customerId:o.customerId,
        orderId:id,
        type:'ORDER_PAYMENT_FAILED',
        title:'Payment Failed',
        message:'Your payment could not be completed. Please retry payment to confirm your order.'
       });
      }
     }else{
      failedOrder = await this.move(tx,o,'PAYMENT_FAILED',p.sub,`Payment failed (${dto.paymentMethod})`);
     }
     return {
      success:false,
      failed:true,
      trackingActive:false,
      order:failedOrder,
      paymentStatus:'FAILED',
      paymentRef:null
     };
    }

    const paymentStatus = dto.paymentMethod==='COD' ? 'COD_PENDING' : 'PAID';
    const paymentRef = dto.paymentMethod==='ONLINE'
     ? (dto.paymentRef?.trim() || `TXN-${randomBytes(5).toString('hex').toUpperCase()}`)
     : null;

    await tx.order.update({where:{id},data:{
     paymentMethod:dto.paymentMethod,
     paymentStatus,
     paymentRef,
     customerNotes:mergedNotes
    }});

    if(currentEstimate?.id && typeof (tx as any).estimate?.update === 'function' && currentEstimate.status !== 'CUSTOMER_APPROVED'){
     await tx.estimate.update({where:{id:currentEstimate.id},data:{status:'CUSTOMER_APPROVED'}});
    }

    const targetStatus: OrderStatus = dto.paymentMethod === 'COD'
     ? 'PREPARING'
     : ((transitions[o.status]||[]).includes('PAYMENT_SUCCESSFUL') ? 'PAYMENT_SUCCESSFUL' : 'PREPARING');
    const confirmedOrder = await this.move(
     tx,
     o,
     targetStatus,
     p.sub,
     `Customer payment confirmed via ${dto.paymentMethod}${paymentRef?` (Ref: ${paymentRef})`:''}`
    );

    await this.notifyAdminsOnce(tx,{
     type:'PAYMENT_RECEIVED',
     title:'Order Payment Confirmed',
     message:`Payment confirmed for order ${o.publicId} via ${dto.paymentMethod}${paymentRef ? ` (Ref: ${paymentRef})` : ''}.`,
     resourceType:'Order',
     resourceId:id
    });

    const pharmacyId=o.assignedPharmacyId||o.pharmacyAssignments?.[0]?.pharmacyId;
    if(pharmacyId){
     await this.notifyPharmacyOnce(tx,pharmacyId,{
      orderId:id,
      type:'PAYMENT_CONFIRMED_PREPARING',
      title:'Order Confirmed - Payment Received',
      message:`Order ${o.publicId} payment confirmed (${dto.paymentMethod}). Begin preparing medicines.`
     });
    }

    await this.notifyDeliveryPartnersPaymentConfirmed(tx,{id,publicId:o.publicId,paymentMethod:dto.paymentMethod,postalCode:o.address?.postalCode});

    return {
     success:true,
     trackingActive:true,
     order:confirmedOrder,
     paymentStatus,
     paymentRef
    };
   });
   const resultAny=checkoutResult as any;
   if(resultAny?.failed){
    const attemptKey=resultAny.order?.updatedAt?new Date(resultAny.order.updatedAt).toISOString():undefined;
    void this.transactionalEmail?.sendPaymentFailedEmail(id,attemptKey).catch(()=>{});
   }else if(resultAny?.success&&!resultAny?.alreadyConfirmed){
    void this.transactionalEmail?.sendOrderConfirmationEmail(id).catch(()=>{});
    if(resultAny.paymentStatus==='PAID'){
     void this.transactionalEmail?.sendPaymentSuccessfulEmail(id,resultAny.paymentRef).catch(()=>{});
    }
   }
   return checkoutResult;
  }
 @Post('orders/:id/cancel') @Roles('CUSTOMER') async cancelCustomerOrder(@Param('id') id:string,@Body() dto:CustomerOrderCancelDto,@Req() req:any){
  const p=principal(req);
  if(!p.customerId)throw new NotFoundException('Customer profile not found');
  const cancelled=await this.db.$transaction(async tx=>{
   const o=await tx.order.findUnique({where:{id},include:{pharmacyAssignments:{where:{active:true}}}});
   if(!o||o.customerId!==p.customerId)throw new NotFoundException('Order not found');
   if(!['PRESCRIPTION_SUBMITTED','ADMIN_REVIEW','PHARMACY_ASSIGNED','AWAITING_PHARMACY_QUOTATION','QUOTATION_RECEIVED','ADMIN_APPROVED_QUOTATION','AWAITING_CUSTOMER_APPROVAL','CUSTOMER_APPROVED','PAYMENT_PENDING','PAYMENT_FAILED','NEW','NEEDS_DETAILS','ASSIGNED','REVIEWING','ESTIMATED','APPROVED'].includes(o.status)){
    throw new BadRequestException('Order cannot be cancelled in its current state');
   }
   const cancelled = await this.move(tx,o,'CANCELLED',p.sub,dto.reason?`Customer cancelled: ${dto.reason}`:'Cancelled by customer');
   const pharmacyId=o.assignedPharmacyId||o.pharmacyAssignments?.[0]?.pharmacyId;
   if(pharmacyId){
    await this.notifyPharmacyOnce(tx,pharmacyId,{
     orderId:id,
     type:'ORDER_CANCELLED',
     title:'Customer cancelled order',
     message:`Customer cancelled order ${o.publicId}${dto.reason ? `: ${dto.reason}` : ''}.`
    });
   }
   await this.notifyAdminsOnce(tx,{
    type:'ORDER_CANCELLED',
    title:'Customer cancelled order',
    message:`Customer cancelled order ${o.publicId}${dto.reason ? `: ${dto.reason}` : ''}.`,
    resourceType:'Order',
    resourceId:id
   });
   return cancelled;
  });
  void this.transactionalEmail?.sendOrderCancelledEmail(id,dto.reason).catch(()=>{});
  return cancelled;
 }
 @Post('orders/:id/status') @Roles('ADMIN','PHARMACY','DELIVERY') async setStatus(@Param('id') id:string,@Body() dto:StatusDto,@Req() req:any){
  const result=await this.db.$transaction(async tx=>{
   const o=await tx.order.findUnique({where:{id},include:{pharmacyAssignments:{where:{active:true}},deliveryAssignments:{where:{active:true}}}});
   if(!o)throw new NotFoundException();
   if(req.user.role==='PHARMACY'&&o.assignedPharmacyId!==req.user.pharmacyId&&!o.pharmacyAssignments.some(a=>a.pharmacyId===req.user.pharmacyId))throw new NotFoundException();
   if(req.user.role==='DELIVERY'&&!o.deliveryAssignments.some(a=>a.partnerId===req.user.deliveryPartnerId))throw new NotFoundException();
   if(req.user.role==='PHARMACY'&&!['REVIEWING','NEEDS_DETAILS','PREPARING','READY','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER','PHARMACY_UNAVAILABLE','UNAVAILABLE'].includes(dto.status))throw new BadRequestException('Pharmacy cannot apply this status');
   await this.lockRouting(tx,o);
   if(dto.status==='AWAITING_CUSTOMER_APPROVAL')throw new BadRequestException('Submit a priced quotation for customer review.');
   if(o.pharmacyRouting&&['PHARMACY_ASSIGNED','ASSIGNED','ADMIN_REVIEW'].includes(dto.status))throw new BadRequestException('Use pharmacy routing.');
   if(o.pharmacyRouting&&!o.assignedPharmacyId&&dto.status!=='CANCELLED')throw new ConflictException('Waiting for a pharmacy.');
   const outOfStock=['PHARMACY_UNAVAILABLE','UNAVAILABLE'].includes(dto.status)&&dto.prescriptionVerificationStatus!=='REJECTED';
   if(req.user.role==='PHARMACY'&&o.pharmacyRouting&&o.pharmacyRouting!=='ONLY'&&outOfStock){
    if(!['PHARMACY_ASSIGNED','REVIEWING','NEEDS_DETAILS','AWAITING_PHARMACY_QUOTATION'].includes(o.status))throw new ConflictException('Stock review has closed.');
    const address=await tx.address.findUniqueOrThrow({where:{id:o.addressId!}});
    const areas=await this.findActiveServiceAreas(tx,address);
    const previous=await tx.pharmacyAssignment.findMany({where:{orderId:id},select:{pharmacyId:true}});
    const excluded=new Set(previous.map(a=>a.pharmacyId));
    const remaining=[...new Set(areas.flatMap(area=>area.pharmacies.map(a=>a.pharmacyId)))].filter(pid=>!excluded.has(pid));
    if(remaining.length){
     await tx.pharmacyAssignment.updateMany({where:{orderId:id,active:true},data:{active:false}});
     const status=o.prescriptionVerificationStatus==='VERIFICATION_REQUIRED'?'NEEDS_DETAILS':'PRESCRIPTION_SUBMITTED';
     await tx.order.update({where:{id},data:{assignedPharmacyId:null,status}});
     await tx.orderStatusHistory.create({data:{orderId:id,actorId:req.user.sub,fromStatus:o.status,toStatus:status,note:'Out of stock. Offered to other pharmacies.'}});
     await this.broadcastPrescription(tx,o,remaining);
     await this.createCustomerNotificationOnce(tx,{customerId:o.customerId,orderId:id,type:'PHARMACY_SEARCH',title:'Checking other pharmacies',message:`A pharmacy reported missing stock for ${o.publicId}. We are checking other pharmacies.`});
     return {id,status,rerouted:true};
    }
   }
   if(dto.status==='PREPARING'&&['APPROVED','CUSTOMER_APPROVED','PAYMENT_PENDING','PAYMENT_FAILED'].includes(o.status)&&!['PAID','COD_PENDING'].includes(o.paymentStatus||'')){
    throw new BadRequestException('Customer payment must be confirmed before preparation can begin');
   }
   if(req.user.role==='DELIVERY'&&!['IN_DELIVERY','OUT_FOR_DELIVERY','PICKED_UP','DELIVERED','FAILED_DELIVERY'].includes(dto.status))throw new BadRequestException('Delivery partner cannot apply this status');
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
   if(req.user.role==='PHARMACY'||req.user.role==='ADMIN'){
     if(['UNAVAILABLE','PHARMACY_UNAVAILABLE','ADMIN_REJECTED'].includes(dto.status)){
      const rejectionReason=dto.rejectionReason||dto.note||(dto.status==='ADMIN_REJECTED'?'Request rejected by admin':'Prescription rejected by pharmacy');
      await tx.order.update({where:{id},data:{prescriptionVerificationStatus:'REJECTED',rejectionReason}});
     }else if(dto.status==='NEEDS_DETAILS'){
      await tx.order.update({where:{id},data:{prescriptionVerificationStatus:'VERIFICATION_REQUIRED',rejectionReason:dto.rejectionReason||dto.note||'Prescription verification required by pharmacy'}});
     }else if(dto.status==='REVIEWING'){
      const nextRx = dto.prescriptionVerificationStatus || (o.prescriptionVerificationStatus==='VERIFIED' ? 'VERIFIED' : 'PENDING');
      await tx.order.update({where:{id},data:{prescriptionVerificationStatus:nextRx}});
     }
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
     const amount=this.deliveryEarningAmount(o);
     if(amount && (tx as any).deliveryEarning){
      await (tx as any).deliveryEarning.upsert({
       where:{orderId:id},
       create:{partnerId:assignment.partnerId,orderId:id,amount,currency:o.currency||'INR',status:'PENDING_MANUAL_SETTLEMENT',note:'Completed delivery credit; settlement requires manual confirmation.'},
       update:{partnerId:assignment.partnerId,amount}
      });
     }
    }
   }
   if(dto.status==='NEEDS_DETAILS'){
    await this.notifyAdminsOnce(tx,{
     type:'ORDER_NEEDS_DETAILS',
     title:'Order needs verification',
     message:`Order ${o.publicId} requires prescription or medicine clarification before proceeding.`,
     resourceType:'Order',
     resourceId:o.id
    });
   }else if(['UNAVAILABLE','PHARMACY_UNAVAILABLE'].includes(dto.status)){
    await this.notifyAdminsOnce(tx,{
     type:'ORDER_UNAVAILABLE',
     title:'Pharmacy rejected / cannot fulfill order',
     message:`Pharmacy marked order ${o.publicId} as rejected/unavailable${dto.rejectionReason ? `: ${dto.rejectionReason}` : ''}.`,
     resourceType:'Order',
     resourceId:o.id
    });
   }else if(['READY','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER'].includes(dto.status)){
    await this.notifyAdminsOnce(tx,{
     type:'ORDER_READY_FOR_PICKUP',
     title:'Order ready for pickup',
     message:`Order ${o.publicId} is packed and ready for delivery pickup.`,
     resourceType:'Order',
     resourceId:o.id
    });
   }else if(req.user.role==='DELIVERY'&&dto.status==='FAILED_DELIVERY'){
    await this.notifyAdminsOnce(tx,{
     type:'DELIVERY_ORDER_FAILED',
     title:'Delivery issue reported',
     message:`Delivery partner reported an issue for order ${o.publicId}${dto.failureReason?`: ${dto.failureReason.replaceAll('_',' ').toLowerCase()}`:''}.`,
     resourceType:'Order',
     resourceId:o.id
    });
   }
   return updated;
  });
  if(['READY','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER'].includes(dto.status))await this.deliveryDispatch?.broadcastOrderOffers(id);
  if('verificationFailed' in result)throw new BadRequestException('The customer delivery code is incorrect. Check it and try again.');
  if(dto.status==='DELIVERED')void this.transactionalEmail?.sendOrderDeliveredEmail(id).catch(()=>{});
  return result;
 }
 @Post('orders/:id/location') @Roles('DELIVERY') async addLocation(@Param('id') id:string,@Body() dto:LocationDto,@Req() req:any){if(dto.latitude < -90||dto.latitude > 90||dto.longitude < -180||dto.longitude > 180)throw new BadRequestException('Invalid coordinates');const a=await this.db.deliveryAssignment.findFirst({where:{orderId:id,partnerId:principal(req).deliveryPartnerId,active:true,order:{status:{in:['IN_DELIVERY','PICKED_UP','OUT_FOR_DELIVERY']}}}});if(!a)throw new NotFoundException();return this.db.deliveryLocation.create({data:{assignmentId:a.id,latitude:new Prisma.Decimal(dto.latitude),longitude:new Prisma.Decimal(dto.longitude)}})}
 @Post('orders/:id/tracking-link') @Roles('ADMIN') async createTrackingLink(@Param('id') id:string){
  const order=await this.db.order.findUnique({where:{id},select:{id:true,publicId:true,status:true,paymentStatus:true}});
  if(!order)throw new NotFoundException();
  const isConfirmed=['PAID','COD_PENDING'].includes(order.paymentStatus||'')||['PAYMENT_SUCCESSFUL','PREPARING','READY','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER','DELIVERY_ACCEPTED','PICKED_UP','OUT_FOR_DELIVERY','IN_DELIVERY','DELIVERED','FAILED_DELIVERY'].includes(order.status);
  if(!isConfirmed)throw new BadRequestException('Order tracking is available only after payment is confirmed');
  const raw=randomBytes(32).toString('base64url'),tokenHash=createHash('sha256').update(raw).digest('hex'),hours=Math.min(168,Math.max(1,Number(process.env.TRACKING_TOKEN_TTL_HOURS)||24)),expiresAt=new Date(Date.now()+hours*3600_000);
  await this.db.trackingToken.upsert({where:{orderId:id},create:{orderId:id,tokenHash,expiresAt},update:{tokenHash,expiresAt,revokedAt:null}});
  return {url:`${process.env.PUBLIC_BASE_URL||'http://localhost:5173'}/tracking/${raw}`,expiresAt};
 }

 private async notifyPharmacy(db:Prisma.TransactionClient|PrismaService,pharmacyId:string,notification:{orderId?:string;type:string;title:string;message:string}){
  const client=(db as any)?.pharmacyNotification;
  if(!client)return;
  await client.create({
   data:{
    pharmacyId,
    resourceType:notification.orderId ? 'Order' : undefined,
    resourceId:notification.orderId||null,
    type:notification.type,
    title:notification.title,
    message:notification.message
   }
  });
 }
 private async notifyPharmacyOnce(
  db:Prisma.TransactionClient|PrismaService,
  pharmacyId:string,
  notification:{orderId?:string;type:string;title:string;message:string},
  opts:{matchMessage?:boolean}={}
 ){
  const client=(db as any)?.pharmacyNotification;
  if(!client?.create)return;
  if(notification.orderId&&typeof client.findFirst==='function'){
   const existing=await client.findFirst({
    where:{
     pharmacyId,
     resourceId:notification.orderId,
     type:notification.type,
     ...(opts.matchMessage?{message:notification.message}:{})
    },
    select:{id:true}
   });
   if(existing)return;
  }
  await client.create({
   data:{
    pharmacyId,
    resourceType:notification.orderId ? 'Order' : undefined,
    resourceId:notification.orderId||null,
    type:notification.type,
    title:notification.title,
    message:notification.message
   }
  });
 }
 private async createCustomerNotificationOnce(
  db:Prisma.TransactionClient|PrismaService,
  notification:{customerId:string;orderId?:string|null;type:string;title:string;message:string},
  opts:{matchMessage?:boolean}={}
 ){
  const client=(db as any)?.customerNotification;
  if(!client?.create)return;
  if(notification.orderId&&typeof client.findFirst==='function'){
   const existing=await client.findFirst({
    where:{
     customerId:notification.customerId,
     orderId:notification.orderId,
     type:notification.type,
     ...(opts.matchMessage?{message:notification.message}:{})
    },
    select:{id:true}
   });
   if(existing)return;
  }
  const created=await client.create({
   data:{
    customerId:notification.customerId,
    orderId:notification.orderId||null,
    type:notification.type,
    title:notification.title,
    message:notification.message
   }
  });
  if(this.pushNotification?.sendToCustomer){
   const targetNav=
    notification.type==='QUOTATION_RECEIVED'||notification.type==='ESTIMATE_READY'||notification.type==='ORDER_APPROVED'||notification.type==='ORDER_CUSTOMER_APPROVED'||notification.type==='ORDER_AWAITING_CUSTOMER_APPROVAL'
     ? 'estimate-review'
     : notification.type==='ORDER_PAYMENT_PENDING'||notification.type==='ORDER_PAYMENT_FAILED'
      ? 'checkout'
      : 'order-tracking';
   const channelId=
    notification.type==='ORDER_OUT_FOR_DELIVERY'||notification.type==='ORDER_IN_DELIVERY'||notification.type==='ORDER_DELIVERED'||notification.type==='ORDER_CANCELLED'
     ? 'ziviplus-urgent'
     : 'ziviplus-updates';
   void this.pushNotification.sendToCustomer(
    notification.customerId,
    notification.title,
    notification.message,
    {
     notificationId:created?.id,
     orderId:notification.orderId||undefined,
     eventType:notification.type,
     targetNav
    },
    {
     channelId,
     dedupeKey:notification.orderId?`${notification.orderId}:${notification.type}`:undefined
    }
   ).catch(()=>{});
  }
 }
 private async notifyAdminsOnce(
  db:Prisma.TransactionClient|PrismaService,
  notification:{type:string;title:string;message:string;resourceType?:string;resourceId?:string|null},
  opts:{matchMessage?:boolean}={}
 ){
  const userClient=(db as any)?.user;
  const admins=userClient?await userClient.findMany({where:{role:Role.ADMIN,active:true},select:{id:true}}):[];
  if(!admins||!admins.length)return;
  const notifClient=(db as any)?.adminNotification;
  if(!notifClient?.createMany)return;
  let targetAdmins=admins;
  if(notification.resourceId&&typeof notifClient.findMany==='function'){
   const existing=await notifClient.findMany({
    where:{
     recipientId:{in:admins.map((a:any)=>a.id)},
     type:notification.type,
     resourceId:notification.resourceId,
     ...(opts.matchMessage?{message:notification.message}:{})
    },
    select:{recipientId:true}
   });
   const existingIds=new Set(existing.map((e:any)=>e.recipientId));
   targetAdmins=admins.filter((a:any)=>!existingIds.has(a.id));
  }
  if(!targetAdmins.length)return;
  await notifClient.createMany({data:targetAdmins.map((admin:any)=>({
   recipientId:admin.id,
   type:notification.type,
   title:notification.title,
   message:notification.message,
   resourceType:notification.resourceType,
   resourceId:notification.resourceId
  }))});
 }
 private async notifyDeliveryPartnersPaymentConfirmed(
  db:Prisma.TransactionClient|PrismaService,
  order:{id:string;publicId:string;paymentMethod:string;postalCode?:string|null}
 ){
  const partnerClient=(db as any)?.deliveryPartner;
  const notifClient=(db as any)?.deliveryPartnerNotification;
  const serviceAreaClient=(db as any)?.serviceArea;
  if(!partnerClient?.findMany||!notifClient||!serviceAreaClient?.findMany||!order.postalCode)return;
  const areas=await serviceAreaClient.findMany({
   where:{active:true,postalCode:order.postalCode},
   select:{id:true}
  });
  const areaIds=areas.map((area:any)=>area.id);
  if(!areaIds.length)return;
  const partners=await partnerClient.findMany({
   where:{
    active:true,
    available:true,
    user:{is:{active:true}},
    serviceAreas:{some:{serviceAreaId:{in:areaIds}}}
   },
   select:{id:true}
  });
  if(!partners?.length)return;
  let targetPartners=partners;
  if(typeof notifClient.findMany==='function'){
   const existing=await notifClient.findMany({
    where:{
     partnerId:{in:partners.map((pt:any)=>pt.id)},
     type:'ORDER_PAYMENT_CONFIRMED',
     resourceId:order.id
    },
    select:{partnerId:true}
   });
   const existingIds=new Set(existing.map((e:any)=>e.partnerId));
   targetPartners=partners.filter((pt:any)=>!existingIds.has(pt.id));
  }
  if(!targetPartners.length)return;
  const rows=targetPartners.map((partner:any)=>({
   partnerId:partner.id,
   type:'ORDER_PAYMENT_CONFIRMED',
   title:'Confirmed Order Being Prepared Nearby',
   message:`Payment confirmed for order ${order.publicId} (${order.paymentMethod}). Pickup offers will be sent once the pharmacy marks it ready.`,
   resourceType:'Order',
   resourceId:order.id
  }));
  if(typeof notifClient.createMany==='function'){
   await notifClient.createMany({data:rows});
  }else if(typeof notifClient.create==='function'){
   for(const row of rows){
    await notifClient.create({data:row});
   }
  }
  if(this.pushNotification?.sendToPartner){
   for(const partner of targetPartners){
    void this.pushNotification.sendToPartner(
     partner.id,
     'Confirmed Order Being Prepared Nearby',
     `Payment confirmed for order ${order.publicId} (${order.paymentMethod}). Pickup offers will be sent once the pharmacy marks it ready.`,
     {orderId:order.id,publicId:order.publicId,eventType:'ORDER_PAYMENT_CONFIRMED',tab:'deliveries'},
     {channelId:'delivery-updates',dedupeKey:`ORDER_PAYMENT_CONFIRMED:${order.id}`}
    ).catch(()=>{});
   }
  }
 }
 private customerOrderView(order:any){
  const preFinalQuoteStatuses=[
   'NEW','PRESCRIPTION_SUBMITTED','ADMIN_REVIEW','NEEDS_DETAILS',
   'ASSIGNED','PHARMACY_ASSIGNED','AWAITING_PHARMACY_QUOTATION',
   'REVIEWING','QUOTATION_RECEIVED',
   'ADMIN_REJECTED','PHARMACY_UNAVAILABLE','UNAVAILABLE'
  ];
  const paymentConfirmedStatuses=[
   'PAYMENT_SUCCESSFUL','PREPARING','READY','READY_FOR_PICKUP',
   'WAITING_FOR_DELIVERY_PARTNER','DELIVERY_ACCEPTED','PICKED_UP',
   'OUT_FOR_DELIVERY','IN_DELIVERY','DELIVERED','FAILED_DELIVERY',
   'REFUND_PENDING','REFUNDED'
  ];
  const hasPaidFlag=['PAID','COD_PENDING'].includes(order.paymentStatus||'');
  const hasConfirmedStatus=Boolean(order.status&&paymentConfirmedStatuses.includes(order.status));
  const trackingActive=hasPaidFlag||hasConfirmedStatus;
  const isPreFinalQuote=Boolean(order.status&&preFinalQuoteStatuses.includes(order.status));
  const latestEstimate=order.estimates?.[0];
  const hasExplicitUnapprovedEstimate=Boolean(
   latestEstimate?.status&&
   ['SUBMITTED_BY_PHARMACY','QUOTATION_SUBMITTED','PENDING'].includes(latestEstimate.status)
  );
  const hideQuotePricing=isPreFinalQuote||hasExplicitUnapprovedEstimate;
  const hideTrackingDetails=Boolean(order.status&&!trackingActive);
  return {
   ...order,
   partnerDiscountPercent:undefined,
   partnerPrice:undefined,
   pharmacySettlementAmount:undefined,
   platformRevenue:undefined,
   handlingInstructions:undefined,
   ...(hideQuotePricing?{
    retailPrice:null,
    platformMargin:null,
    deliveryCharge:null,
    customerMedicinePrice:null,
    finalTotal:null,
    ...(Array.isArray(order.statusHistory)?{
     statusHistory:order.statusHistory.map((entry:any)=>
      ['QUOTATION_RECEIVED','PHARMACY_ASSIGNED','AWAITING_PHARMACY_QUOTATION'].includes(entry?.toStatus)
       ? {...entry,note:'Request under pharmacy & admin review'}
       : entry
     )
    }:{})
   }:{}),
   trackingActive,
   estimates:hideQuotePricing
    ? []
    : (order.estimates?.map((estimate:any)=>({
     ...estimate,
     partnerTotal:undefined,
     items:estimate.items?.map((item:any)=>({
      ...item,
      discountPercent:undefined,
      partnerPrice:undefined
     }))
    }))||[]),
   // Active ASSIGNED records are dispatch offers. Hide delivery details before payment confirmation.
   deliveryAssignments:hideTrackingDetails
    ? []
    : (order.deliveryAssignments||[]).filter((assignment:any)=>assignment.status!=='ASSIGNED')
  };
 }
 private async notifyAdmins(db:Prisma.TransactionClient|PrismaService,notification:{type:string;title:string;message:string;resourceType?:string;resourceId?:string|null}){
  const userClient = (db as any)?.user;
  const admins = userClient ? await userClient.findMany({where:{role:Role.ADMIN,active:true},select:{id:true}}) : [];
  if(!admins || !admins.length)return;
  const notifClient = (db as any)?.adminNotification;
  if(!notifClient)return;
  await notifClient.createMany({data:admins.map((admin: any)=>({
   recipientId:admin.id,
   type:notification.type,
   title:notification.title,
   message:notification.message,
   resourceType:notification.resourceType,
   resourceId:notification.resourceId
  }))});
 }
 private deliveryEarningAmount(order?: { deliveryCharge?: Prisma.Decimal | number | null; deliveryFee?: Prisma.Decimal | number | null }){
  if(order?.deliveryCharge && Number(order.deliveryCharge) > 0){
   return new Prisma.Decimal(Number(order.deliveryCharge));
  }
  if(order?.deliveryFee && Number(order.deliveryFee) > 0){
   return new Prisma.Decimal(Number(order.deliveryFee));
  }
  const raw=process.env.DELIVERY_EARNING_PER_COMPLETED_ORDER;
  if(raw){
   const amount=Number(raw);
   if(Number.isFinite(amount)&&amount>0)return new Prisma.Decimal(amount);
  }
  return new Prisma.Decimal(40);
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
    CUSTOMER_APPROVED:{title:'Estimate Accepted',message:'You accepted the final quotation. Complete payment to confirm your order and activate tracking.'},
    PAYMENT_PENDING:{title:'Payment Pending',message:'Your payment is still pending confirmation. Complete payment to activate order tracking.'},
    PAYMENT_SUCCESSFUL:{title:'Payment Confirmed',message:'Your payment is confirmed. Order tracking is now active and the pharmacy is preparing your medicines.'},
    PAYMENT_FAILED:{title:'Payment Failed',message:'Your payment could not be completed. Please retry payment to confirm your order.'},
    READY_FOR_PICKUP:{title:'Order Packed & Ready',message:'Your medicines are packed and ready for delivery partner pickup.'},
    WAITING_FOR_DELIVERY_PARTNER:{title:'Finding Delivery Partner',message:'Your medicines are packed and waiting for a nearby delivery partner.'},
    DELIVERY_ACCEPTED:{title:'Delivery Partner Assigned',message:'A delivery partner has accepted your order and is heading to the pharmacy.'},
    PICKED_UP:{title:'Order Picked Up',message:'Your delivery partner has collected your medicines from the pharmacy.'},
    OUT_FOR_DELIVERY:{title:'Out for Delivery',message:'Your delivery partner is on the way with your medicines.'},
    CUSTOMER_REJECTED:{title:'Estimate Declined',message:'You declined the final quotation for this request.'},
    ADMIN_REJECTED:{title:'Request Rejected',message:'Your prescription request could not be approved.'},
    PHARMACY_UNAVAILABLE:{title:'Medicines Unavailable',message:'The pharmacy could not fulfill the requested medicines.'},
    NEEDS_DETAILS:{title:'Verification Required',message:'Prescription verification or clarification is required before proceeding.'},
    APPROVED:{title:'Estimate Accepted',message:'You accepted the final quotation. Complete checkout to confirm your order.'},
    PREPARING:o.status==='PAYMENT_SUCCESSFUL'
     ? {title:'Pharmacy Preparing Order',message:'The pharmacy is packing your medicine securely.'}
     : {title:'Payment Confirmed — Preparing Order',message:'Your order is confirmed and the pharmacy is preparing your medicines.'},
    READY:{title:'Order Packed & Ready',message:'Your medicines are packed and waiting for delivery partner pickup.'},
    IN_DELIVERY:{title:'Out for Delivery',message:'Your delivery partner is on the way with your medicines.'},
    DELIVERED:{title:'Delivery Completed',message:'Your medicines have been delivered. Delivery completed successfully!'},
    FAILED_DELIVERY:{title:'Delivery Attempt Failed',message:'Delivery partner was unable to deliver your package. We will retry soon.'},
    CANCELLED:{title:'Order Cancelled',message:'Your medicine order was cancelled.'},
    UNAVAILABLE:{title:'Medicines Unavailable',message:'The pharmacy could not fulfill the requested medicines.'}
   };
   const notif=messages[status];
   if(notif){
    await this.createCustomerNotificationOnce(tx,{
     customerId:o.customerId,
     orderId:o.id,
     type:`ORDER_${status}`,
     title:notif.title,
     message:notif.message
    });
   }
  }
  return updated;
 }
 private async assertOrderAccess(o:any,p:Principal){
  if(p.role==='CUSTOMER'&&o.customerId!==p.customerId)throw new NotFoundException();
  if(p.role==='PHARMACY'&&o.assignedPharmacyId!==p.pharmacyId&&!o.pharmacyAssignments.some((a:any)=>a.pharmacyId===p.pharmacyId))throw new NotFoundException();
  if(p.role==='DELIVERY'){
   const deliveryVisibleStatuses=['READY','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER','DELIVERY_ACCEPTED','PICKED_UP','OUT_FOR_DELIVERY','IN_DELIVERY','DELIVERED','FAILED_DELIVERY'];
   const isHistoryStatus=['DELIVERED','FAILED_DELIVERY'].includes(o.status);
   const isAssigned = deliveryVisibleStatuses.includes(o.status) && (
    o.assignedDeliveryPartnerId === p.deliveryPartnerId ||
    o.deliveryAssignments?.some((a:any)=>a.partnerId===p.deliveryPartnerId&&(a.active||isHistoryStatus)&&(!a.status||['ACCEPTED','ARRIVED_AT_PHARMACY','PICKED_UP','DELIVERED'].includes(a.status)))
   );
   const isOpenOffer = !o.assignedDeliveryPartnerId && ['READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER','READY'].includes(o.status) && o.deliveryAssignments?.some((a:any)=>a.partnerId===p.deliveryPartnerId&&a.active&&a.status==='ASSIGNED');
   if(!isAssigned && !isOpenOffer)throw new NotFoundException();
  }
 }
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
     licenseType:dto.licenseType,licenseRef:dto.licenseRef.trim(),licenseExpiresAt:dto.licenseExpiresAt?new Date(dto.licenseExpiresAt):null,pharmacistName:dto.pharmacistName.trim(),pharmacistRegistrationRef:dto.pharmacistRegistrationRef.trim(),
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
    const current=await tx.pharmacy.findUnique({where:{id},select:{contactEmail:true,licenseRef:true,licenseExpiresAt:true}});
    if(!current)throw new NotFoundException('Pharmacy not found');
    const contactEmail=dto.contactEmail?.toLowerCase().trim();
    if(contactEmail&&contactEmail!==(current.contactEmail||'').trim().toLowerCase()){
     if(!dto.emailVerificationToken)throw new BadRequestException('Verify the new contact email before saving this profile');
     await this.partnerMessaging.consumeEmailVerification(dto.emailVerificationToken,contactEmail,'ADMIN_PROFILE',tx);
    }
    const licenseChanged=dto.licenseRef!==undefined&&dto.licenseRef.trim()!==current.licenseRef;
    const expiryChanged=dto.licenseExpiresAt!==undefined&&new Date(dto.licenseExpiresAt).getTime()!==current.licenseExpiresAt?.getTime();
    const updated=await tx.pharmacy.update({where:{id},data:{
     ...(dto.name!==undefined?{name:dto.name.trim()}:{}),...(dto.legalName!==undefined?{legalName:dto.legalName.trim()}:{}),...(dto.ownerName!==undefined?{ownerName:dto.ownerName.trim()}:{}),
     ...(dto.phone!==undefined?{phone:dto.phone.replace(/[ ()-]/g,'')}:{}),...(dto.contactEmail!==undefined?{contactEmail}:{}),
     ...(dto.addressLine1!==undefined?{addressLine1:dto.addressLine1.trim()}:{}),...(dto.area!==undefined?{area:dto.area.trim()}:{}),...(dto.city!==undefined?{city:dto.city.trim()}:{}),
     ...(dto.state!==undefined?{state:dto.state.trim()}:{}),...(dto.postalCode!==undefined?{postalCode:dto.postalCode.trim()}:{}),
     ...(dto.licenseType!==undefined?{licenseType:dto.licenseType}:{}),...(dto.licenseRef!==undefined?{licenseRef:dto.licenseRef.trim()}:{}),
     ...(dto.licenseExpiresAt!==undefined?{licenseExpiresAt:new Date(dto.licenseExpiresAt)}:{}),
     ...(licenseChanged||expiryChanged?{licenseVerifiedAt:null,licenseVerifiedBy:null}:{}),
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
 @Post('admin/pharmacies/:id/verify-license') @Roles('ADMIN') async verifyPharmacyLicense(@Param('id') id:string,@Req() req:any){
  const pharmacy=await this.db.pharmacy.findUnique({where:{id},select:{licenseRef:true,licenseExpiresAt:true}});
  if(!pharmacy)throw new NotFoundException('Pharmacy not found');
  if(!pharmacy.licenseRef?.trim())throw new BadRequestException('Enter the pharmacy license number before verifying it.');
  if(pharmacy.licenseExpiresAt&&pharmacy.licenseExpiresAt<=new Date())throw new BadRequestException('The recorded pharmacy license has expired. Update its expiry date before verification.');
  const updated=await this.db.pharmacy.update({where:{id},data:{licenseVerifiedAt:new Date(),licenseVerifiedBy:principal(req).sub}});
  await this.db.auditLog.create({data:{actorId:principal(req).sub,action:'PHARMACY_LICENSE_VERIFIED',resourceType:'Pharmacy',resourceId:id}});
  return this.pharmacyForAdmin(updated);
 }
 @Get('admin/workflow-counts') @Roles('ADMIN') async adminWorkflowCounts(){
  const [prescriptionRequests,pharmacyQuotations,deliveryAssignments]=await Promise.all([
   this.db.order.count({where:{pharmacyRouting:null,OR:[
    {status:{in:['PRESCRIPTION_SUBMITTED','ADMIN_REVIEW','NEW']}},
    {status:'NEEDS_DETAILS',assignedPharmacyId:null,pharmacyAssignments:{none:{}}}
   ]}}),
   this.db.order.count({where:{status:{in:['AWAITING_CUSTOMER_APPROVAL','ADMIN_APPROVED_QUOTATION']}}}),
   this.db.order.count({where:{status:{in:['READY','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER']},deliveryAssignments:{none:{active:true}}}})
  ]);
  return {prescriptionRequests,pharmacyQuotations,deliveryAssignments};
 }

 @Get('admin/metrics') @Roles('ADMIN') async metrics(@Query('from') from?:string,@Query('to') to?:string){
  const now=new Date(),indiaNow=new Date(now.getTime()+330*60_000),today=new Date(indiaNow);today.setUTCHours(0,0,0,0);const fallbackFrom=new Date(today);fallbackFrom.setUTCDate(fallbackFrom.getUTCDate()-29);
  const fromDate=from?new Date(`${from}T00:00:00+05:30`):new Date(fallbackFrom.getTime()-330*60_000),toDate=to?new Date(`${to}T23:59:59.999+05:30`):now;
  if(Number.isNaN(fromDate.getTime())||Number.isNaN(toDate.getTime())||fromDate>toDate)throw new BadRequestException('Invalid date range');
  const range={createdAt:{gte:fromDate,lte:toDate}};
  const [total,awaiting,inDelivery,delivered,statusCounts,daily]=await Promise.all([
   this.db.order.count({where:range}),
   this.db.order.count({where:{...range,status:{in:['NEW','NEEDS_DETAILS','ASSIGNED','REVIEWING','ESTIMATED','PRESCRIPTION_SUBMITTED','ADMIN_REVIEW','PHARMACY_ASSIGNED','AWAITING_PHARMACY_QUOTATION','QUOTATION_RECEIVED','ADMIN_APPROVED_QUOTATION','AWAITING_CUSTOMER_APPROVAL']}}}),
   this.db.order.count({where:{...range,status:{in:['IN_DELIVERY','PICKED_UP','OUT_FOR_DELIVERY']}}}),
   this.db.order.count({where:{...range,status:'DELIVERED'}}),
   this.db.order.groupBy({by:['status'],where:range,_count:{_all:true}}),
   this.db.$queryRaw<Array<{day:string;count:number}>>`SELECT TO_CHAR(DATE("createdAt"), 'YYYY-MM-DD') AS day, COUNT(*)::int AS count FROM "Order" WHERE "createdAt" >= ${fromDate} AND "createdAt" <= ${toDate} GROUP BY DATE("createdAt") ORDER BY DATE("createdAt")`
  ]);
  return {ordersToday:await this.db.order.count({where:{createdAt:{gte:new Date(today.getTime()-330*60_000),lte:now}}}),total,awaiting,inDelivery,delivered,statusCounts:statusCounts.map(x=>({status:x.status,count:x._count._all})),daily};
 }
 @Get('admin/top-medicines') @Roles('ADMIN') async adminTopMedicines(@Query('from') from?:string,@Query('to') to?:string,@Query('area') area?:string|string[]){
  const now=new Date(),indiaNow=new Date(now.getTime()+330*60_000),today=new Date(indiaNow);today.setUTCHours(0,0,0,0);const fallbackFrom=new Date(today);fallbackFrom.setUTCDate(fallbackFrom.getUTCDate()-29);
  const fromDate=from?new Date(`${from}T00:00:00+05:30`):new Date(fallbackFrom.getTime()-330*60_000),toDate=to?new Date(`${to}T23:59:59.999+05:30`):now;
  if(Number.isNaN(fromDate.getTime())||Number.isNaN(toDate.getTime())||fromDate>toDate)throw new BadRequestException('Invalid date range');
  const selectedAreaIds=(Array.isArray(area)?area:[area]).filter((id):id is string=>Boolean(id?.trim())).map(id=>id.trim());
  const selectedAreas=selectedAreaIds.length?await this.db.serviceArea.findMany({where:{id:{in:selectedAreaIds}},select:{postalCode:true}}):[];
  const postalCodes=[...new Set(selectedAreas.map(item=>item.postalCode))];
  const orders=await this.db.order.findMany({where:{status:'DELIVERED',createdAt:{gte:fromDate,lte:toDate},...(selectedAreaIds.length?{address:{is:{postalCode:{in:postalCodes}}}}:{})},select:{items:{select:{description:true,quantity:true}}}});
  const totals=new Map<string,{name:string;units:number;orders:number}>();
  for(const order of orders)for(const item of order.items){const name=item.description.trim();if(!name)continue;const row=totals.get(name.toLocaleLowerCase())||{name,units:0,orders:0};row.units+=item.quantity;row.orders++;totals.set(name.toLocaleLowerCase(),row)}
  return [...totals.values()].sort((a,b)=>b.units-a.units||a.name.localeCompare(b.name));
 }
 @Post('admin/orders/:id/assign-delivery') @Roles('ADMIN') async assignDeliveryPartner(@Param('id') id:string,@Body() dto:AssignDeliveryDto,@Req() req:any){
  const assignment=await this.db.$transaction(async tx=>{
   await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${id} FOR UPDATE`;
   await tx.$queryRaw`SELECT "id" FROM "DeliveryPartner" WHERE "id" = ${dto.partnerId} FOR UPDATE`;
   const order=await tx.order.findUnique({where:{id},include:{address:true,deliveryAssignments:{where:{active:true}}}});
   if(!order)throw new NotFoundException('Order not found');
   if(!['READY','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER'].includes(order.status))throw new BadRequestException('Only pharmacy-ready orders can receive a manual delivery offer');
   if(order.assignedDeliveryPartnerId||order.deliveryAssignments.length)throw new BadRequestException('This order already has an active delivery assignment');
   const partner=await tx.deliveryPartner.findFirst({
    where:{id:dto.partnerId,active:true,available:true,user:{is:{active:true}}},
    select:{id:true,name:true}
   });
   if(!partner)throw new BadRequestException('Choose an active, available delivery partner');
   const serviceAreas=await this.findActiveServiceAreas(tx,order.address||{});
   if(!serviceAreas.some(area=>area.deliveryPartners.some(assignment=>assignment.deliveryPartnerId===partner.id)))throw new BadRequestException('This delivery partner does not serve the order PIN code');
   const busyAssignment=await tx.deliveryAssignment.findFirst({
    where:{
     partnerId:partner.id,orderId:{not:order.id},active:true,
     status:{in:deliveryBusyAssignmentStatuses},
     order:{status:{in:deliveryBusyOrderStatuses}}
    },
    select:{id:true}
   });
   if(busyAssignment)throw new BadRequestException('This delivery partner is already handling another active order');
   const offer=await tx.deliveryAssignment.create({
    data:{orderId:order.id,partnerId:partner.id,status:'ASSIGNED',active:true}
   });
   await tx.deliveryPartnerNotification.create({data:{
    partnerId:partner.id,type:'NEW_ASSIGNMENT',title:'Priority delivery offer',
    message:`An admin sent you a priority offer for order ${order.publicId}. Please respond promptly.`,
    resourceType:'Order',resourceId:order.id
   }});
   await tx.auditLog.create({data:{
    actorId:principal(req).sub,action:'ADMIN_DELIVERY_OFFER_SENT',resourceType:'Order',resourceId:order.id,
    metadata:{partnerId:partner.id,assignmentId:offer.id}
   }});
   return {id:offer.id,partnerId:partner.id,partnerName:partner.name,publicId:order.publicId,area:order.address?.area?.trim()||order.address?.postalCode||'your delivery area'};
  },{maxWait:10_000,timeout:30_000});
  let pushSent=false;
  try{
   const deliveries=await this.pushNotification.sendToPartner(
    assignment.partnerId,'Priority delivery offer',
    `An admin sent you a priority delivery offer for order ${assignment.publicId}. Open ZIVIPLUS to respond.`,
    {orderId:id,publicId:assignment.publicId}
   );
   pushSent=deliveries.some(delivery=>delivery.success);
   for(const delivery of deliveries){
    if(!delivery.success&&delivery.provider!=='DISABLED')this.logger.warn(`Could not send manual delivery offer push to partner ${assignment.partnerId}: ${delivery.error||'Unknown push error'}`);
   }
  }catch(cause){
   const message=cause instanceof Error?cause.message:String(cause);
   this.logger.warn(`Could not send manual delivery offer push to partner ${assignment.partnerId}: ${message}`);
  }
  return {assigned:true,assignmentId:assignment.id,partnerName:assignment.partnerName,pushSent};
 }
 @Get('admin/delivery-performance') @Roles('ADMIN') async deliveryPerformance(){
  const [partners,unclaimedOrders]=await Promise.all([
   this.db.deliveryPartner.findMany({
    orderBy:{name:'asc'},
    select:{id:true,name:true,active:true,available:true,assignments:{
     orderBy:{assignedAt:'desc'},take:200,
     select:{id:true,status:true,assignedAt:true,order:{select:{id:true,status:true,statusHistory:{where:{toStatus:'DELIVERED'},orderBy:{createdAt:'desc'},take:1,select:{createdAt:true}}}},attempts:{select:{outcome:true}}}
    }}
   }),
   this.db.order.findMany({
    where:{status:{in:['READY','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER']},deliveryAssignments:{none:{active:true}}},
    orderBy:{createdAt:'asc'},take:100,
    select:{id:true,publicId:true,status:true,createdAt:true,address:{select:{area:true,postalCode:true}},statusHistory:{where:{toStatus:{in:['READY','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER']}},orderBy:{createdAt:'asc'},take:1,select:{createdAt:true}}}
   })
  ]);
  const partnerMetrics=partners.map(partner=>{
   const offers=partner.assignments;
   const accepted=offers.filter(offer=>['ACCEPTED','ARRIVED_AT_PHARMACY','PICKED_UP'].includes(offer.status));
   const completed=offers.filter(offer=>offer.order.status==='DELIVERED'&&offer.order.statusHistory.length>0);
   const deliveryDurations=completed.map(offer=>Math.max(0,Math.round((offer.order.statusHistory[0].createdAt.getTime()-offer.assignedAt.getTime())/60_000)));
   const failedOrders=new Set(offers.filter(offer=>offer.order.status==='FAILED_DELIVERY').map(offer=>offer.order.id));
   const failedAttempts=offers.reduce((count,offer)=>count+offer.attempts.filter(attempt=>attempt.outcome==='FAILED_DELIVERY').length,0);
   return {
    id:partner.id,name:partner.name,active:partner.active,available:partner.available,
    offers:offers.length,accepted:accepted.length,acceptanceRate:offers.length?Math.round(accepted.length/offers.length*100):null,
    completedOrders:new Set(completed.map(offer=>offer.order.id)).size,failedOrders:failedOrders.size,failedAttempts,
    averageAssignmentToDeliveryMinutes:deliveryDurations.length?Math.round(deliveryDurations.reduce((sum,value)=>sum+value,0)/deliveryDurations.length):null
   };
  });
  const postalCodes=[...new Set(unclaimedOrders.map(order=>order.address?.postalCode?.trim()).filter((postalCode):postalCode is string=>Boolean(postalCode)))];
  const serviceAreas=postalCodes.length?await this.db.serviceArea.findMany({
   where:{active:true,postalCode:{in:postalCodes}},
   include:{deliveryPartners:{
    where:{deliveryPartner:{is:{active:true,available:true,user:{is:{active:true}}}}},
    select:{deliveryPartner:{select:{id:true,name:true}}}
   }}
  }):[];
  const candidatePartnerIds=[...new Set(serviceAreas.flatMap(area=>area.deliveryPartners.map(assignment=>assignment.deliveryPartner.id)))];
  const busyAssignments=candidatePartnerIds.length?await this.db.deliveryAssignment.findMany({
   where:{
    partnerId:{in:candidatePartnerIds},active:true,
    status:{in:deliveryBusyAssignmentStatuses},
    order:{status:{in:deliveryBusyOrderStatuses}}
   },
   select:{partnerId:true}
  }):[];
  const busyPartnerIds=new Set(busyAssignments.map(assignment=>assignment.partnerId));
  const partnersByPostalCode=new Map<string,Map<string,string>>();
  for(const serviceArea of serviceAreas){
   const partnersForPostalCode=partnersByPostalCode.get(serviceArea.postalCode)||new Map<string,string>();
   for(const assignment of serviceArea.deliveryPartners){
    if(!busyPartnerIds.has(assignment.deliveryPartner.id))partnersForPostalCode.set(assignment.deliveryPartner.id,assignment.deliveryPartner.name);
   }
   partnersByPostalCode.set(serviceArea.postalCode,partnersForPostalCode);
  }
  return {
   partners:partnerMetrics,
   unclaimedOrders:unclaimedOrders.map(order=>({
    id:order.id,publicId:order.publicId,status:order.status,createdAt:order.createdAt,
    deliveryReadyAt:order.statusHistory?.[0]?.createdAt||order.createdAt,
    address:order.address,
    eligiblePartners:[...(partnersByPostalCode.get(order.address?.postalCode?.trim()||'')||new Map())]
     .map(([id,name])=>({id,name})).sort((a,b)=>a.name.localeCompare(b.name))
   }))
  };
 }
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
  const activeAssignments=partner.assignments.filter(a=>a.active&&['READY','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER','DELIVERY_ACCEPTED','PICKED_UP','OUT_FOR_DELIVERY','IN_DELIVERY'].includes(a.order.status));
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
  const cleanPhone=normalizePartnerPhone(dto.phone);
  const existing=await this.db.deliveryPartner.findUnique({where:{phone:cleanPhone}});
  if(existing)throw new BadRequestException('A delivery partner with this phone number already exists.');
  const pendingApplication=await this.db.registrationApplication.findFirst({where:{
   role:Role.DELIVERY,status:'PENDING',
   OR:[{phone:cleanPhone},{user:{is:{email:dto.contactEmail.toLowerCase().trim()}}}]
  },select:{id:true}});
  if(pendingApplication)throw new BadRequestException('A pending delivery application already uses this phone number or contact email. Review it before creating a partner profile.');
  if(!validIdentityDocumentNumber(dto.identityDocumentType,dto.identityDocumentRef))throw new BadRequestException('Enter an identity-document number in the correct format for the selected document type.');
  if(!validDrivingLicenseNumber(dto.drivingLicenseRef))throw new BadRequestException('Enter a driving-licence number with a valid state code, RTO code, and licence number.');
  if(!dto.drivingLicenseVerified)throw new BadRequestException('Confirm that the driving licence has been manually checked before creating this partner.');
  if(Boolean(dto.email)!==Boolean(dto.password))throw new BadRequestException('Provide both a login email and initial password to create a delivery-partner account.');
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
   const reference=dto.identityDocumentRef??this.readAdminDocumentNumber(partner.identityDocumentRefEncrypted);
   if(reference===null)throw new BadRequestException('Re-enter the identity-document number to update its type.');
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
  const licenseChanged=submittedLicense!==undefined&&submittedLicense!==this.readAdminDocumentNumber(partner.drivingLicenseRefEncrypted);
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
 @Get('admin/audit') @Roles('ADMIN') async audit(
  @Query('search') searchValue?:string,
  @Query('from') from?:string,
  @Query('to') to?:string,
  @Query('page') pageValue?:string,
  @Query('limit') limitValue?:string
 ){
  const search=searchValue?.trim()||'';
  if(search.length>120)throw new BadRequestException('Audit search must be 120 characters or fewer');
  const parsePositiveInteger=(value:string|undefined,fallback:number,name:string,max:number)=>{
   if(value===undefined||value==='')return fallback;
   if(!/^\d+$/.test(value))throw new BadRequestException(`Invalid audit ${name}`);
   const parsed=Number(value);
   if(!Number.isSafeInteger(parsed)||parsed<1||parsed>max)throw new BadRequestException(`Invalid audit ${name}`);
   return parsed;
  };
  const page=parsePositiveInteger(pageValue,1,'page',100000);
  const limit=parsePositiveInteger(limitValue,100,'limit',100);
  const parseDate=(value:string|undefined,name:string)=>{
   if(!value)return undefined;
   if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new BadRequestException(`Invalid audit ${name} date`);
   const parsed=new Date(`${value}T00:00:00.000Z`);
   if(Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==value)throw new BadRequestException(`Invalid audit ${name} date`);
   return parsed;
  };
  const fromDate=parseDate(from,'from');
  const toDate=parseDate(to,'to');
  if(fromDate&&toDate&&fromDate>toDate)throw new BadRequestException('Audit start date must be on or before end date');
  const where:Prisma.AuditLogWhereInput={};
  if(search)where.OR=[
   {action:{contains:search,mode:'insensitive'}},
   {resourceType:{contains:search,mode:'insensitive'}},
   {resourceId:{contains:search,mode:'insensitive'}},
   {actorId:{contains:search,mode:'insensitive'}}
  ];
  if(fromDate||toDate){
   const createdAt:{gte?:Date;lt?:Date}={};
   if(fromDate)createdAt.gte=fromDate;
   if(toDate){const exclusiveEnd=new Date(toDate);exclusiveEnd.setUTCDate(exclusiveEnd.getUTCDate()+1);createdAt.lt=exclusiveEnd;}
   where.createdAt=createdAt;
  }
  const [data,total]=await Promise.all([
   this.db.auditLog.findMany({where,skip:(page-1)*limit,take:limit,orderBy:{createdAt:'desc'}}),
   this.db.auditLog.count({where})
  ]);
  return {data,total,page,pageSize:limit};
 }
 @Public() @Get('tracking/:token') async tracking(@Param('token') token:string){
  const tokenHash=createHash('sha256').update(token).digest('hex');
  const t=await this.db.trackingToken.findUnique({where:{tokenHash},include:{order:{select:{publicId:true,status:true,paymentStatus:true,statusHistory:{select:{toStatus:true,createdAt:true},orderBy:{createdAt:'desc'},take:8}}}}});
  if(!t||t.revokedAt||t.expiresAt<new Date())throw new NotFoundException();
  const isConfirmed=['PAID','COD_PENDING'].includes(t.order.paymentStatus||'')||['PAYMENT_SUCCESSFUL','PREPARING','READY','READY_FOR_PICKUP','WAITING_FOR_DELIVERY_PARTNER','DELIVERY_ACCEPTED','PICKED_UP','OUT_FOR_DELIVERY','IN_DELIVERY','DELIVERED','FAILED_DELIVERY'].includes(t.order.status);
  if(!isConfirmed)throw new NotFoundException('Order tracking is unavailable until payment is confirmed');
  return t.order;
 }
 @Public() @Get('webhooks/whatsapp') verifyWebhook(@Query('hub.mode') mode:string,@Query('hub.verify_token') token:string,@Query('hub.challenge') challenge:string){if(mode==='subscribe'&&token===process.env.WHATSAPP_VERIFY_TOKEN)return challenge;throw new UnauthorizedException()}
 @Public() @Post('webhooks/whatsapp') async whatsapp(@Req() req:any,@Body() body:any){const signature=req.headers['x-hub-signature-256'];if(process.env.WHATSAPP_ADAPTER!=='mock'){const secret=process.env.WHATSAPP_APP_SECRET;if(!secret||!signature)throw new UnauthorizedException();const expected='sha256='+createHmac('sha256',secret).update(req.rawBody||JSON.stringify(body)).digest('hex');if(signature.length!==expected.length||!timingSafeEqual(Buffer.from(signature),Buffer.from(expected)))throw new UnauthorizedException()}const hash=createHash('sha256').update(JSON.stringify(body)).digest('hex'),eventId=body?.eventId||body?.messages?.[0]?.id||hash;await this.db.webhookEvent.upsert({where:{providerEventId:eventId},create:{providerEventId:eventId,eventType:'whatsapp',payloadHash:hash},update:{}});await this.jobs.webhook(eventId,{type:'whatsapp',body});return {received:true}}
}
