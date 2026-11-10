-- AlterTable Order: add new workflow, pricing and assignment fields
ALTER TABLE "Order" ALTER COLUMN "status" SET DEFAULT 'PRESCRIPTION_SUBMITTED';
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "preferredPharmacy" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "specialInstructions" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "retailPrice" DECIMAL(12,2);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "partnerDiscountPercent" DECIMAL(5,2);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "partnerPrice" DECIMAL(12,2);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "platformMargin" DECIMAL(12,2);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "deliveryCharge" DECIMAL(12,2);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "customerMedicinePrice" DECIMAL(12,2);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "finalTotal" DECIMAL(12,2);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "pharmacySettlementAmount" DECIMAL(12,2);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "pharmacySettlementStatus" TEXT DEFAULT 'PENDING';
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "platformRevenue" DECIMAL(12,2);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "refundStatus" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "refundAmount" DECIMAL(12,2);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "assignedPharmacyId" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "assignedDeliveryPartnerId" TEXT;

-- Foreign key constraints for direct Order assignments
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Order_assignedPharmacyId_fkey') THEN
    ALTER TABLE "Order" ADD CONSTRAINT "Order_assignedPharmacyId_fkey" FOREIGN KEY ("assignedPharmacyId") REFERENCES "Pharmacy"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Order_assignedDeliveryPartnerId_fkey') THEN
    ALTER TABLE "Order" ADD CONSTRAINT "Order_assignedDeliveryPartnerId_fkey" FOREIGN KEY ("assignedDeliveryPartnerId") REFERENCES "DeliveryPartner"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "Order_assignedPharmacyId_idx" ON "Order"("assignedPharmacyId");
CREATE INDEX IF NOT EXISTS "Order_assignedDeliveryPartnerId_idx" ON "Order"("assignedDeliveryPartnerId");

-- AlterTable Pharmacy: add discount agreements, logo and coordinates
ALTER TABLE "Pharmacy" ADD COLUMN IF NOT EXISTS "defaultDiscountPercent" DECIMAL(5,2) DEFAULT 20.00;
ALTER TABLE "Pharmacy" ADD COLUMN IF NOT EXISTS "logoUrl" TEXT;
ALTER TABLE "Pharmacy" ADD COLUMN IF NOT EXISTS "latitude" DECIMAL(9,6);
ALTER TABLE "Pharmacy" ADD COLUMN IF NOT EXISTS "longitude" DECIMAL(9,6);

-- AlterTable DeliveryPartner: add coordinates and tracking
ALTER TABLE "DeliveryPartner" ADD COLUMN IF NOT EXISTS "latitude" DECIMAL(9,6);
ALTER TABLE "DeliveryPartner" ADD COLUMN IF NOT EXISTS "longitude" DECIMAL(9,6);
ALTER TABLE "DeliveryPartner" ADD COLUMN IF NOT EXISTS "lastLocationUpdate" TIMESTAMP(3);

-- AlterTable Estimate: add financial totals and approval state
ALTER TABLE "Estimate" ADD COLUMN IF NOT EXISTS "retailTotal" DECIMAL(12,2);
ALTER TABLE "Estimate" ADD COLUMN IF NOT EXISTS "partnerTotal" DECIMAL(12,2);
ALTER TABLE "Estimate" ADD COLUMN IF NOT EXISTS "platformMargin" DECIMAL(12,2);
ALTER TABLE "Estimate" ADD COLUMN IF NOT EXISTS "deliveryCharge" DECIMAL(12,2);
ALTER TABLE "Estimate" ADD COLUMN IF NOT EXISTS "customerTotal" DECIMAL(12,2);
ALTER TABLE "Estimate" ADD COLUMN IF NOT EXISTS "status" TEXT DEFAULT 'SUBMITTED_BY_PHARMACY';

-- AlterTable EstimateItem: add pricing details and availability
ALTER TABLE "EstimateItem" ADD COLUMN IF NOT EXISTS "retailPrice" DECIMAL(12,2);
ALTER TABLE "EstimateItem" ADD COLUMN IF NOT EXISTS "discountPercent" DECIMAL(5,2);
ALTER TABLE "EstimateItem" ADD COLUMN IF NOT EXISTS "partnerPrice" DECIMAL(12,2);
ALTER TABLE "EstimateItem" ADD COLUMN IF NOT EXISTS "availability" TEXT DEFAULT 'IN_STOCK';

-- CreateTable PharmacyNotification
CREATE TABLE IF NOT EXISTS "PharmacyNotification" (
    "id" TEXT NOT NULL,
    "pharmacyId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "resourceType" TEXT,
    "resourceId" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PharmacyNotification_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "PharmacyNotification_pharmacyId_readAt_createdAt_idx" ON "PharmacyNotification"("pharmacyId", "readAt", "createdAt");

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PharmacyNotification_pharmacyId_fkey') THEN
    ALTER TABLE "PharmacyNotification" ADD CONSTRAINT "PharmacyNotification_pharmacyId_fkey" FOREIGN KEY ("pharmacyId") REFERENCES "Pharmacy"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
