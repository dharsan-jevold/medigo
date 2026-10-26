-- AlterTable
ALTER TABLE "Address" ADD COLUMN "receiverName" TEXT,
ADD COLUMN "receiverPhone" TEXT,
ADD COLUMN "street" TEXT,
ADD COLUMN "state" TEXT DEFAULT 'Tamil Nadu',
ADD COLUMN "landmark" TEXT,
ADD COLUMN "latitude" DECIMAL(9,6),
ADD COLUMN "longitude" DECIMAL(9,6),
ADD COLUMN "isDefault" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Medicine" ADD COLUMN "category" TEXT DEFAULT 'Other Medicines',
ADD COLUMN "genericName" TEXT,
ADD COLUMN "packSize" TEXT DEFAULT '10 Tablets',
ADD COLUMN "requiresPrescription" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "price" DECIMAL(10,2),
ADD COLUMN "image" TEXT;

-- CreateIndex
CREATE INDEX "Medicine_category_active_idx" ON "Medicine"("category", "active");

-- AlterTable
ALTER TABLE "Order" ADD COLUMN "paymentMethod" TEXT,
ADD COLUMN "paymentStatus" TEXT DEFAULT 'PENDING',
ADD COLUMN "paymentRef" TEXT,
ADD COLUMN "customerNotes" TEXT;

-- CreateTable
CREATE TABLE "CustomerNotification" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "orderId" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerNotification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerSupportMessage" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "orderId" TEXT,
    "category" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerSupportMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CustomerNotification_customerId_readAt_createdAt_idx" ON "CustomerNotification"("customerId", "readAt", "createdAt");

-- CreateIndex
CREATE INDEX "CustomerSupportMessage_customerId_createdAt_idx" ON "CustomerSupportMessage"("customerId", "createdAt");

-- AddForeignKey
ALTER TABLE "CustomerNotification" ADD CONSTRAINT "CustomerNotification_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerSupportMessage" ADD CONSTRAINT "CustomerSupportMessage_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
