CREATE TABLE "DeliveryPartnerNotification" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "resourceType" TEXT,
    "resourceId" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DeliveryPartnerNotification_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "DeliveryPartnerNotification_partnerId_readAt_createdAt_idx" ON "DeliveryPartnerNotification"("partnerId", "readAt", "createdAt");
ALTER TABLE "DeliveryPartnerNotification" ADD CONSTRAINT "DeliveryPartnerNotification_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "DeliveryPartner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
