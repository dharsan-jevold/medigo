-- AlterTable
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "issueDateUnconfirmed" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "prescriptionExpiryDate" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "prescriptionIssueDate" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "prescriptionVerificationStatus" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "rejectionReason" TEXT;

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN IF NOT EXISTS "prescribedQuantity" INTEGER;
