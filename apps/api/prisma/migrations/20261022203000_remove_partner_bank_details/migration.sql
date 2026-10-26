ALTER TABLE "Pharmacy"
DROP COLUMN "bankName",
DROP COLUMN "bankAccountHolder",
DROP COLUMN "bankAccountNumberEncrypted",
DROP COLUMN "bankIfsc";

ALTER TABLE "DeliveryPartner"
DROP COLUMN "bankName",
DROP COLUMN "bankAccountHolder",
DROP COLUMN "bankAccountNumberEncrypted",
DROP COLUMN "bankIfsc";
