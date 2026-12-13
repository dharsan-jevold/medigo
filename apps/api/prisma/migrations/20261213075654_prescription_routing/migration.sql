-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "acceptsAlternatives" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pharmacyRouting" TEXT;
