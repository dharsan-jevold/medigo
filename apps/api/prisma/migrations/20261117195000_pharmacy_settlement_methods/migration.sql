ALTER TABLE "PharmacySettlementRecord"
ADD COLUMN "method" TEXT NOT NULL DEFAULT 'BANK_TRANSFER';

ALTER TABLE "PharmacySettlementRecord"
ALTER COLUMN "reference" DROP NOT NULL;
