ALTER TABLE "RegistrationApplication"
ADD COLUMN "identityDocumentFileKey" TEXT,
ADD COLUMN "panDocumentFileKey" TEXT,
ADD COLUMN "drivingLicenseFileKey" TEXT,
ADD COLUMN "documentsVerifiedAt" TIMESTAMP(3),
ADD COLUMN "documentsVerifiedBy" TEXT;

ALTER TABLE "DeliveryPartner"
ADD COLUMN "identityDocumentFileKey" TEXT,
ADD COLUMN "panDocumentFileKey" TEXT,
ADD COLUMN "drivingLicenseFileKey" TEXT,
ADD COLUMN "documentsVerifiedAt" TIMESTAMP(3),
ADD COLUMN "documentsVerifiedBy" TEXT;
