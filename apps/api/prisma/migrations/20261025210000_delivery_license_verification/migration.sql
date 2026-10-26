ALTER TABLE "RegistrationApplication"
ADD COLUMN "drivingLicenseVerifiedAt" TIMESTAMP(3),
ADD COLUMN "drivingLicenseVerifiedBy" TEXT;

ALTER TABLE "DeliveryPartner"
ADD COLUMN "drivingLicenseVerifiedAt" TIMESTAMP(3),
ADD COLUMN "drivingLicenseVerifiedBy" TEXT;
