CREATE TABLE "DeliveryPartnerSupportAttachment" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DeliveryPartnerSupportAttachment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DeliveryPartnerSupportAttachment_storageKey_key" ON "DeliveryPartnerSupportAttachment"("storageKey");
CREATE INDEX "DeliveryPartnerSupportAttachment_ticketId_idx" ON "DeliveryPartnerSupportAttachment"("ticketId");

ALTER TABLE "DeliveryPartnerSupportAttachment"
ADD CONSTRAINT "DeliveryPartnerSupportAttachment_ticketId_fkey"
FOREIGN KEY ("ticketId") REFERENCES "DeliveryPartnerSupportTicket"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
