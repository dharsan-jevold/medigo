# Architecture migration status

## Existing functionality and destination

| Existing capability | Current implementation | Migration destination | Status |
| --- | --- | --- | --- |
| Authentication, signup, roles | NestJS JWT and role guards | NestJS auth module; React and Expo API clients | API exists; cookie sessions and MFA remain outstanding |
| Orders and status history | NestJS controller, Prisma transactions | NestJS orders module | Existing workflows retained; controller modularization remains |
| Pharmacy assignment and estimates | NestJS controller, pharmacy-scoped checks | NestJS pharmacy module and pharmacy-web | API and dedicated React workflows exist; controller modularization remains |
| Customer order entry and tracking | NestJS endpoints and customer portal | customer-web and mobile/customer | Web and Expo apps support medicine/pharmacy selection, prescription upload, order history, tracking, and estimate decisions |
| Delivery assignment, pickup, verification, GPS, support, and earnings | NestJS endpoints and delivery portals | delivery-web and mobile/delivery | Shared assignment actions, separate pharmacy arrival and package pickup, failure attempts/reasons, package return and pharmacy disposition, server-verified customer OTP, persisted notifications, support tickets, profile availability, and optional auditable earnings credits are implemented. Android retains SecureStore, offline indication, and active-order background GPS. Push delivery, an SMS/WhatsApp OTP provider, and payout-provider settlement are not configured. |
| Prescription access | PostgreSQL blobs and authorization endpoint | private storage service and authorized API endpoint | New uploads use private filesystem; legacy blobs remain readable |
| WhatsApp webhook | NestJS verification/signature checks and event record | webhook module and background worker | Event acceptance exists; parsing, media, order creation, and outbound messaging remain |
| Background jobs | In-process logger | local memory adapter / production BullMQ worker | Adapter selection and retry configuration implemented; handlers remain placeholders |
| Admin operations | NestJS endpoints and admin portal | admin-web React/Vite | Order queue/search/filter, order history and assignment, pharmacy and delivery-partner management, medicine catalog, customer lookup, date/status reports, audit log, and persisted operational notifications; exports and detailed fulfillment analytics remain outstanding |
| Pharmacy operations | NestJS endpoints and pharmacy portal | pharmacy-web React/Vite | Assigned orders, prescription access, estimates, and preparation statuses |
| Database | PostgreSQL and Prisma migrations | PostgreSQL and Prisma | Existing schema and checked-in migrations retained |

## Execution environments

Local commands use the checked-in npm workspace and the in-process `memory` jobs adapter. PostgreSQL remains the only required external local service. This adapter is not durable and is not shared across API processes.

Production Compose runs PostgreSQL, Redis, a one-shot migration service, the NestJS API, a separate BullMQ worker, and the four React web portals behind Nginx TLS. Only Nginx publishes host ports. PostgreSQL, Redis, and prescription files use named volumes. Production requires `JOB_ADAPTER=bullmq`; missing Redis configuration fails startup instead of selecting the memory adapter. Mobile Android artifacts are built separately.

New prescription uploads are written with restrictive filesystem permissions under `UPLOAD_STORAGE_PATH`. The record's random storage key is validated before resolving a path. Existing records with database blob contents remain downloadable during the transition. The PostgreSQL backup therefore remains necessary for historical files, and the prescription volume must be included in operational backups.

## Remaining migration work

- Add admin-web integration and end-to-end tests for order operations, directory/catalog management, customer lookup, and reporting.
- Add report exports and fulfillment-time/performance analytics if required by operations.
- Verify customer and delivery Expo flows end to end with seeded accounts; test background location, offline recovery, permissions, and battery impact on real devices.
- Integrate an outbound SMS/WhatsApp provider for customer delivery codes and push delivery for notifications if those channels are required.
- Split the current broad API controller into feature modules without changing route contracts or weakening access checks.
- Implement durable webhook processing, provider message/media handling, outbound notifications, and idempotent customer-order creation.
- Add the missing permission, order, webhook, retry, delivery, and storage integration tests before connecting production messaging.
- Adopt production browser sessions with CSRF protection, administrator MFA, private object-storage/key-management review, retention controls, and tested off-host restore procedures.

Delivery workflow changes use reviewed Prisma migrations under `apps/api/prisma/migrations/`, including verification, attempts, notifications, support tickets, and earnings ledger records. Future schema changes must include a reviewed migration in the same location.
