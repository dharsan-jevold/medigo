CREATE TABLE "DeliveryPartnerSupportTicket" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "resourceType" TEXT,
    "resourceId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "response" TEXT,
    "respondedAt" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DeliveryPartnerSupportTicket_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "DeliveryPartnerSupportTicket_partnerId_status_createdAt_idx" ON "DeliveryPartnerSupportTicket"("partnerId", "status", "createdAt");
ALTER TABLE "DeliveryPartnerSupportTicket" ADD CONSTRAINT "DeliveryPartnerSupportTicket_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "DeliveryPartner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
