-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "issueDateUnconfirmed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "prescriptionExpiryDate" TIMESTAMP(3),
ADD COLUMN     "prescriptionIssueDate" TIMESTAMP(3),
ADD COLUMN     "prescriptionVerificationStatus" TEXT,
ADD COLUMN     "rejectionReason" TEXT;

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "prescribedQuantity" INTEGER;
