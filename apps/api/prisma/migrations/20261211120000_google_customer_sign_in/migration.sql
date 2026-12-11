ALTER TABLE "User" ADD COLUMN "googleSub" TEXT;
CREATE UNIQUE INDEX "User_googleSub_key" ON "User"("googleSub");

ALTER TABLE "AuthSession" ADD COLUMN "refreshTokenHash" TEXT;
CREATE UNIQUE INDEX "AuthSession_refreshTokenHash_key" ON "AuthSession"("refreshTokenHash");

ALTER TABLE "Customer" ALTER COLUMN "phone" DROP NOT NULL;
