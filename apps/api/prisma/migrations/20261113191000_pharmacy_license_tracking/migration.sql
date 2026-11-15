ALTER TABLE "Pharmacy"
ADD COLUMN "licenseExpiresAt" TIMESTAMP(3),
ADD COLUMN "licenseVerifiedAt" TIMESTAMP(3),
ADD COLUMN "licenseVerifiedBy" TEXT;

CREATE INDEX "Pharmacy_licenseExpiresAt_idx" ON "Pharmacy"("licenseExpiresAt");
