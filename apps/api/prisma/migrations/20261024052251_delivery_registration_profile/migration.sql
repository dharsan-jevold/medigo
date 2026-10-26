-- AlterTable
ALTER TABLE "DeliveryPartner" ADD COLUMN     "profilePhotoKey" TEXT,
ADD COLUMN     "profilePhotoUpdatedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "RegistrationApplication" ADD COLUMN     "addressLine1" TEXT,
ADD COLUMN     "ageConfirmed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "city" TEXT,
ADD COLUMN     "drivingLicenseRefEncrypted" TEXT,
ADD COLUMN     "identityDocumentRefEncrypted" TEXT,
ADD COLUMN     "identityDocumentType" TEXT,
ADD COLUMN     "panNumberEncrypted" TEXT,
ADD COLUMN     "postalCode" TEXT,
ADD COLUMN     "state" TEXT,
ADD COLUMN     "vehicleType" TEXT;
