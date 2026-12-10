CREATE TABLE "ServiceZone" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "anchorPostalCode" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceZone_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "ServiceArea" ADD COLUMN "zoneId" TEXT;

CREATE INDEX "ServiceZone_active_idx" ON "ServiceZone"("active");
CREATE INDEX "ServiceArea_zoneId_idx" ON "ServiceArea"("zoneId");

ALTER TABLE "ServiceArea"
ADD CONSTRAINT "ServiceArea_zoneId_fkey"
FOREIGN KEY ("zoneId") REFERENCES "ServiceZone"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

DO $$
DECLARE
    coverage_batch RECORD;
    zone_id TEXT;
BEGIN
    FOR coverage_batch IN
        SELECT
            audit."actorId" AS actor_id,
            audit."metadata" ->> 'originPostalCode' AS origin_postal_code,
            audit."createdAt" AS created_at
        FROM "AuditLog" AS audit
        WHERE audit."action" = 'SERVICE_AREA_CREATE'
          AND audit."resourceType" = 'ServiceArea'
          AND audit."metadata" ->> 'source' = 'NEARBY_PIN_SUGGESTION'
          AND audit."metadata" ->> 'originPostalCode' IS NOT NULL
          AND audit."resourceId" IS NOT NULL
        GROUP BY audit."actorId", audit."metadata" ->> 'originPostalCode', audit."createdAt"
        HAVING COUNT(DISTINCT audit."resourceId") > 1
    LOOP
        zone_id := gen_random_uuid()::TEXT;

        INSERT INTO "ServiceZone" ("id", "name", "anchorPostalCode", "active", "createdAt", "updatedAt")
        SELECT
            zone_id,
            LEFT(MIN(area."name") || ' Zone', 120),
            coverage_batch.origin_postal_code,
            BOOL_AND(area."active"),
            coverage_batch.created_at,
            CURRENT_TIMESTAMP
        FROM "AuditLog" AS audit
        JOIN "ServiceArea" AS area ON area."id" = audit."resourceId"
        WHERE audit."action" = 'SERVICE_AREA_CREATE'
          AND audit."resourceType" = 'ServiceArea'
          AND audit."metadata" ->> 'source' = 'NEARBY_PIN_SUGGESTION'
          AND audit."metadata" ->> 'originPostalCode' = coverage_batch.origin_postal_code
          AND audit."createdAt" = coverage_batch.created_at
          AND audit."actorId" IS NOT DISTINCT FROM coverage_batch.actor_id;

        UPDATE "ServiceArea" AS area
        SET "zoneId" = zone_id
        WHERE area."id" IN (
            SELECT audit."resourceId"
            FROM "AuditLog" AS audit
            WHERE audit."action" = 'SERVICE_AREA_CREATE'
              AND audit."resourceType" = 'ServiceArea'
              AND audit."metadata" ->> 'source' = 'NEARBY_PIN_SUGGESTION'
              AND audit."metadata" ->> 'originPostalCode' = coverage_batch.origin_postal_code
              AND audit."createdAt" = coverage_batch.created_at
              AND audit."actorId" IS NOT DISTINCT FROM coverage_batch.actor_id
              AND audit."resourceId" IS NOT NULL
        );
    END LOOP;
END $$;
