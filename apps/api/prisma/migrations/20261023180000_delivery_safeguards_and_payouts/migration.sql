-- AlterTable Medicine
ALTER TABLE "Medicine" ADD COLUMN "requiresTemperatureControl" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable Order
ALTER TABLE "Order" ADD COLUMN "requiresTemperatureControl" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Order" ADD COLUMN "handlingInstructions" TEXT;
ALTER TABLE "Order" ADD COLUMN "packageIntegrityConfirmed" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Order" ADD COLUMN "handoverTemperature" DECIMAL(5,2);

-- AlterTable DeliveryAssignment
ALTER TABLE "DeliveryAssignment" ADD COLUMN "packageIntegrityConfirmed" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "DeliveryAssignment" ADD COLUMN "handoverTemperature" DECIMAL(5,2);

-- CreateTable DeliveryPayout
CREATE TABLE "DeliveryPayout" (
    "id" TEXT NOT NULL,
    "payoutReference" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "settlementReference" TEXT,
    "periodStart" TIMESTAMP(3),
    "periodEnd" TIMESTAMP(3),
    "notes" TEXT,
    "failureReason" TEXT,
    "processedAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeliveryPayout_pkey" PRIMARY KEY ("id")
);

-- AlterTable DeliveryEarning
ALTER TABLE "DeliveryEarning" ADD COLUMN "payoutId" TEXT;

-- CreateTable DeliveryEarningsDispute
CREATE TABLE "DeliveryEarningsDispute" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "earningId" TEXT,
    "payoutId" TEXT,
    "reason" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "resolutionNotes" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "resolvedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeliveryEarningsDispute_pkey" PRIMARY KEY ("id")
);

-- CreateTable PushSubscription
CREATE TABLE "PushSubscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "partnerId" TEXT,
    "customerId" TEXT,
    "token" TEXT NOT NULL,
    "platform" TEXT NOT NULL DEFAULT 'expo',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryPayout_payoutReference_key" ON "DeliveryPayout"("payoutReference");
CREATE INDEX "DeliveryPayout_partnerId_createdAt_idx" ON "DeliveryPayout"("partnerId", "createdAt");
CREATE INDEX "DeliveryPayout_partnerId_status_idx" ON "DeliveryPayout"("partnerId", "status");

-- CreateIndex
CREATE INDEX "DeliveryEarning_payoutId_idx" ON "DeliveryEarning"("payoutId");

-- CreateIndex
CREATE INDEX "DeliveryEarningsDispute_partnerId_status_createdAt_idx" ON "DeliveryEarningsDispute"("partnerId", "status", "createdAt");
CREATE INDEX "DeliveryEarningsDispute_earningId_idx" ON "DeliveryEarningsDispute"("earningId");
CREATE INDEX "DeliveryEarningsDispute_payoutId_idx" ON "DeliveryEarningsDispute"("payoutId");

-- CreateIndex
CREATE UNIQUE INDEX "PushSubscription_token_key" ON "PushSubscription"("token");
CREATE INDEX "PushSubscription_partnerId_idx" ON "PushSubscription"("partnerId");
CREATE INDEX "PushSubscription_customerId_idx" ON "PushSubscription"("customerId");
CREATE INDEX "PushSubscription_userId_idx" ON "PushSubscription"("userId");

-- AddForeignKey
ALTER TABLE "DeliveryPayout" ADD CONSTRAINT "DeliveryPayout_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "DeliveryPartner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryEarning" ADD CONSTRAINT "DeliveryEarning_payoutId_fkey" FOREIGN KEY ("payoutId") REFERENCES "DeliveryPayout"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryEarningsDispute" ADD CONSTRAINT "DeliveryEarningsDispute_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "DeliveryPartner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeliveryEarningsDispute" ADD CONSTRAINT "DeliveryEarningsDispute_earningId_fkey" FOREIGN KEY ("earningId") REFERENCES "DeliveryEarning"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DeliveryEarningsDispute" ADD CONSTRAINT "DeliveryEarningsDispute_payoutId_fkey" FOREIGN KEY ("payoutId") REFERENCES "DeliveryPayout"("id") ON DELETE SET NULL ON UPDATE CASCADE;

