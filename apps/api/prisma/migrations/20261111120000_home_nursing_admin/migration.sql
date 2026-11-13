-- CreateEnum
CREATE TYPE "NursingBookingStatus" AS ENUM ('REQUESTED', 'CONFIRMED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'HOME_NURSE';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "homeNurseId" TEXT;

-- CreateTable
CREATE TABLE "HomeNurse" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "licenseRef" TEXT,
    "specialties" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "serviceAreas" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HomeNurse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NursingBooking" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "homeNurseId" TEXT,
    "serviceType" TEXT NOT NULL,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "durationMinutes" INTEGER NOT NULL DEFAULT 60,
    "status" "NursingBookingStatus" NOT NULL DEFAULT 'REQUESTED',
    "customerNotes" TEXT,
    "addressSnapshot" JSONB NOT NULL,
    "quotedPrice" DECIMAL(10,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NursingBooking_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "HomeNurse_phone_key" ON "HomeNurse"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "HomeNurse_email_key" ON "HomeNurse"("email");

-- CreateIndex
CREATE INDEX "HomeNurse_active_verifiedAt_idx" ON "HomeNurse"("active", "verifiedAt");

-- CreateIndex
CREATE INDEX "NursingBooking_status_scheduledAt_idx" ON "NursingBooking"("status", "scheduledAt");

-- CreateIndex
CREATE INDEX "NursingBooking_customerId_createdAt_idx" ON "NursingBooking"("customerId", "createdAt");

-- CreateIndex
CREATE INDEX "NursingBooking_homeNurseId_scheduledAt_idx" ON "NursingBooking"("homeNurseId", "scheduledAt");

-- CreateIndex
CREATE UNIQUE INDEX "User_homeNurseId_key" ON "User"("homeNurseId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_homeNurseId_fkey" FOREIGN KEY ("homeNurseId") REFERENCES "HomeNurse"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NursingBooking" ADD CONSTRAINT "NursingBooking_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NursingBooking" ADD CONSTRAINT "NursingBooking_homeNurseId_fkey" FOREIGN KEY ("homeNurseId") REFERENCES "HomeNurse"("id") ON DELETE SET NULL ON UPDATE CASCADE;
