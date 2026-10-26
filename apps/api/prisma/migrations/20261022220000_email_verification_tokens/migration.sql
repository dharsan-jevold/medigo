ALTER TABLE "PhoneVerification" RENAME TO "EmailVerification";
ALTER TABLE "EmailVerification" RENAME COLUMN "phone" TO "email";
DELETE FROM "EmailVerification";

ALTER TABLE "EmailVerification" RENAME CONSTRAINT "PhoneVerification_pkey" TO "EmailVerification_pkey";
ALTER INDEX "PhoneVerification_tokenHash_key" RENAME TO "EmailVerification_tokenHash_key";
ALTER INDEX "PhoneVerification_phone_purpose_expiresAt_idx" RENAME TO "EmailVerification_email_purpose_expiresAt_idx";
