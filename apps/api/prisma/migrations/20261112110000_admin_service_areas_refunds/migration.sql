CREATE TABLE "ServiceArea" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "locality" TEXT NOT NULL,
    "postalCode" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceArea_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PharmacyServiceArea" (
    "serviceAreaId" TEXT NOT NULL,
    "pharmacyId" TEXT NOT NULL,

    CONSTRAINT "PharmacyServiceArea_pkey" PRIMARY KEY ("serviceAreaId", "pharmacyId")
);

CREATE TABLE "DeliveryPartnerServiceArea" (
    "serviceAreaId" TEXT NOT NULL,
    "deliveryPartnerId" TEXT NOT NULL,

    CONSTRAINT "DeliveryPartnerServiceArea_pkey" PRIMARY KEY ("serviceAreaId", "deliveryPartnerId")
);

CREATE TABLE "HomeNurseServiceArea" (
    "serviceAreaId" TEXT NOT NULL,
    "homeNurseId" TEXT NOT NULL,

    CONSTRAINT "HomeNurseServiceArea_pkey" PRIMARY KEY ("serviceAreaId", "homeNurseId")
);

CREATE UNIQUE INDEX "ServiceArea_city_locality_postalCode_key" ON "ServiceArea"("city", "locality", "postalCode");
CREATE INDEX "ServiceArea_active_city_locality_idx" ON "ServiceArea"("active", "city", "locality");
CREATE INDEX "PharmacyServiceArea_pharmacyId_idx" ON "PharmacyServiceArea"("pharmacyId");
CREATE INDEX "DeliveryPartnerServiceArea_deliveryPartnerId_idx" ON "DeliveryPartnerServiceArea"("deliveryPartnerId");
CREATE INDEX "HomeNurseServiceArea_homeNurseId_idx" ON "HomeNurseServiceArea"("homeNurseId");

ALTER TABLE "PharmacyServiceArea" ADD CONSTRAINT "PharmacyServiceArea_serviceAreaId_fkey" FOREIGN KEY ("serviceAreaId") REFERENCES "ServiceArea"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PharmacyServiceArea" ADD CONSTRAINT "PharmacyServiceArea_pharmacyId_fkey" FOREIGN KEY ("pharmacyId") REFERENCES "Pharmacy"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeliveryPartnerServiceArea" ADD CONSTRAINT "DeliveryPartnerServiceArea_serviceAreaId_fkey" FOREIGN KEY ("serviceAreaId") REFERENCES "ServiceArea"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeliveryPartnerServiceArea" ADD CONSTRAINT "DeliveryPartnerServiceArea_deliveryPartnerId_fkey" FOREIGN KEY ("deliveryPartnerId") REFERENCES "DeliveryPartner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HomeNurseServiceArea" ADD CONSTRAINT "HomeNurseServiceArea_serviceAreaId_fkey" FOREIGN KEY ("serviceAreaId") REFERENCES "ServiceArea"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HomeNurseServiceArea" ADD CONSTRAINT "HomeNurseServiceArea_homeNurseId_fkey" FOREIGN KEY ("homeNurseId") REFERENCES "HomeNurse"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Order" ADD COLUMN "refundReference" TEXT;
ALTER TABLE "Order" ADD COLUMN "refundNote" TEXT;
