# MediGo --- WhatsApp-First Medicine Delivery Management System

MediGo is a WhatsApp-first medicine ordering and delivery management
platform designed to connect customers with participating licensed
pharmacies. Customers can submit prescriptions through WhatsApp without
installing a separate application, while administrators, pharmacy staff,
and delivery partners manage their respective workflows through secure,
mobile-friendly web dashboards.

> **Project status:** Development MVP implemented; production integrations and safeguards remain.
> **Initial deployment target:** Single VPS running Node.js and PostgreSQL natively\
> **Initial chatbot approach:** Rule-based workflows, with optional
> AI-based message understanding in a later phase

------------------------------------------------------------------------

## Table of Contents

-   [Overview](#overview)
-   [Goals](#goals)
-   [Key Features](#key-features)
-   [User Roles](#user-roles)
-   [Order Workflow](#order-workflow)
-   [Proposed Technology Stack](#proposed-technology-stack)
-   [High-Level Architecture](#high-level-architecture)
-   [Data and File Storage](#data-and-file-storage)
-   [Security and Privacy](#security-and-privacy)
-   [Regulatory Considerations](#regulatory-considerations)
-   [Deployment Plan](#deployment-plan)
-   [Configuration](#configuration)
-   [Development Roadmap](#development-roadmap)
-   [Testing](#testing)
-   [Project Structure](#project-structure)
-   [Contributing](#contributing)
-   [Disclaimer](#disclaimer)

------------------------------------------------------------------------

## Overview

MediGo aims to make medicine ordering as convenient as ordering food
through a delivery platform, using WhatsApp as the primary customer
communication channel.

The system automates order intake, pharmacy assignment workflows, price
approval, notifications, and delivery updates. A central backend
coordinates the customer conversation, admin dashboard, pharmacy
dashboard, and delivery interface.

MediGo does not replace a licensed pharmacy or a qualified pharmacist.
Prescription review, dispensing decisions, and other regulated
activities must remain with appropriately authorized professionals.

## Goals

-   Allow customers to submit prescriptions through WhatsApp.
-   Automatically create trackable orders from incoming messages.
-   Let administrators assign orders to participating pharmacies.
-   Let pharmacies review prescriptions, check availability, and submit
    estimates.
-   Obtain customer approval before proceeding with the quoted order.
-   Coordinate pickup and delivery through a mobile-friendly delivery
    interface.
-   Send relevant WhatsApp status notifications.
-   Provide a secure admin dashboard for monitoring the operation.
-   Support multiple simultaneous orders without losing or duplicating
    webhook events.
-   Keep customer and prescription data accessible only to authorized
    users.

## Key Features

### WhatsApp Customer Experience

-   Receive text messages, prescription images, and supported documents.
-   Identify a customer by their WhatsApp number and associate messages
    with the correct conversation.
-   Request missing customer details and delivery information.
-   Generate a unique order ID.
-   Send price estimates and request confirmation or cancellation.
-   Send order status updates and a tracking link.
-   Support a human handover for unusual requests or customer support.

### Admin Dashboard

-   View incoming orders in real time.
-   Inspect order details and, when authorized, view prescriptions.
-   Monitor customer-selected pharmacy routing and override or reassign
    pharmacies when needed.
-   Monitor pharmacy responses and customer decisions.
-   Monitor automatic delivery offers and manually assign partners only
    when an exception needs intervention.
-   Track order progress and delivery status.
-   Manage customers, pharmacies, delivery partners, and operational
    settings.
-   Review audit records and exception queues.
-   View operational reports and order history.

### Pharmacy Dashboard

-   View only orders assigned to the pharmacy.
-   Access prescriptions for authorized order processing.
-   Review prescriptions under the pharmacy's professional procedures.
-   Record medicine availability and itemized price estimates.
-   Submit estimates to the customer through the backend.
-   View customer approval or cancellation.
-   Update preparation and pickup-readiness status.
-   Maintain relevant order history.

### Delivery Partner Interface

-   Use a mobile-friendly web interface without requiring a dedicated
    app.
-   View assigned deliveries and required pickup/delivery details.
-   Open pharmacy and customer locations in a maps application.
-   Update arrival, pickup, and delivery statuses.
-   Share GPS location while an authorized delivery is active.
-   Support appropriate delivery verification.
-   View assigned delivery history.

### Backend Automation

-   Verify incoming WhatsApp webhooks and store event references in
    PostgreSQL.
-   Log mock webhook events in-process; incoming WhatsApp messages do not
    create orders in this MVP.
-   Enforce valid order-state transitions.

------------------------------------------------------------------------

## User Roles

  -----------------------------------------------------------------------
  Role                                Main permissions
  ----------------------------------- -----------------------------------
  Customer                            Submit orders, provide required
                                      details, approve/cancel estimates,
                                      view own order and tracking
                                      information

  Administrator                       Monitor operations, assign
                                      pharmacies and delivery partners,
                                      manage permitted records and
                                      resolve exceptions

  Pharmacy staff                      Access orders assigned to their
                                      pharmacy, review prescriptions as
                                      authorized, submit availability and
                                      pricing, update preparation status

  Delivery partner                    Access assigned delivery details,
                                      update delivery status, share
                                      location while on an active
                                      delivery

  -----------------------------------------------------------------------

Access must be enforced by the backend for every relevant request.
Hiding a button in the frontend is not a security control.

## Order Workflow

1.  **Prescription received:** A customer sends a message and
    prescription to the official MediGo WhatsApp number.
2.  **Webhook verified:** The backend validates the incoming webhook
    according to Meta's requirements.
3.  **Order created:** The system associates the message with the
    customer, securely stores the prescription, and creates a unique
    order ID. Missing information is requested from the customer.
4.  **Admin review:** The new order appears in the admin dashboard.
5.  **Pharmacy selection:** The customer chooses an active pharmacy,
    with options filtered to the delivery area's pharmacies by default.
    Admins can override the selection when needed.
6.  **Prescription and availability review:** Authorized pharmacy staff
    review the prescription and check medicine availability.
7.  **Estimate submitted:** The pharmacy submits an itemized estimate.
    The backend stores the authoritative estimate and its version.
8.  **Customer decision:** The customer receives the estimate through
    WhatsApp and confirms or cancels. The backend verifies that the
    response applies to the current estimate.
9.  **Preparation:** Following customer approval and the required
    professional checks, the pharmacy prepares the order and marks it
    ready for pickup.
10. **Delivery dispatch:** When the pharmacy marks an order ready, the
    system offers it to an available delivery partner in the delivery
    area. Each partner has 30 seconds to accept; a decline or timeout
    advances the offer to the next eligible partner. Admins can intervene
    if no partner is available.
11. **Pickup:** The delivery partner collects the prepared order and
    updates its status.
12. **Tracking and notifications:** The customer receives appropriate
    status messages and a tracking link.
13. **Delivery completion:** The delivery partner completes the approved
    verification procedure and marks the order delivered.
14. **Audit and retention:** Relevant events are recorded, and data is
    retained or deleted according to approved legal and operational
    policies.

Cancellations, unavailable medicines, reassignment, failed deliveries,
and customer-support cases must have explicit workflows rather than
being handled through arbitrary status edits.

## Proposed Technology Stack

The following is the proposed initial stack and can be adjusted during
implementation.

  -----------------------------------------------------------------------
  Layer                               Technology
  ----------------------------------- -----------------------------------
  Admin, pharmacy, customer, delivery web React, TypeScript, Vite
  web interfaces                      

  Backend API and webhook receiver    Node.js, NestJS

  Database                            PostgreSQL

  Webhook processing                  In-process mock handler

  WhatsApp integration                Official Meta WhatsApp Business
                                      Platform / Cloud API

  Prescription storage                Private VPS filesystem initially,
                                      or private S3-compatible object
                                      storage

  Maps and tracking                   Mapping provider plus browser
                                      geolocation where permission is
                                      granted

  Reverse proxy and HTTPS             Nginx

  Deployment                          Node.js services and PostgreSQL

  Version control                     Git
  -----------------------------------------------------------------------

AI-based natural-language understanding may be added later. The initial
ordering and status workflows should use deterministic backend logic.

## High-Level Architecture

``` text
Customer on WhatsApp
        |
        v
Meta WhatsApp Business Platform
        |
        | Verified webhook events
        v
NestJS API / Webhook Receiver
        |
        |
        v
PostgreSQL
Orders, users,
statuses, metadata
        |
        +-----------------------+
        |                       |
        v                       v
   Web portal             Private file storage

External services:
- WhatsApp Cloud API
- Maps / geolocation service
- Optional payment gateway
- Optional AI API
```

The current local MVP records mock webhook events directly in PostgreSQL.
It has no background worker or external queue service.

## Data and File Storage

PostgreSQL should store structured records such as:

-   Customer and role records.
-   Pharmacy and delivery partner records.
-   Orders and status history.
-   Pharmacy estimates and estimate versions.
-   Message and webhook event identifiers.
-   Prescription metadata and private storage keys.
-   Delivery assignments and location updates where necessary.
-   Audit records.

Actual prescription images and PDFs can be stored in a private directory
on the VPS during the initial phase, or in private object storage.
PostgreSQL should normally store the file reference and metadata rather
than the image bytes.

If the VPS filesystem is used:

-   Keep uploads outside the public web root.
-   Use generated storage keys rather than trusting user-provided
    filenames.
-   Validate file content and size.
-   Serve files only through an authorization-checking backend endpoint.
-   Back up files separately from the database.
-   Monitor disk usage and define retention/deletion rules.

A backup stored only on the same VPS is not sufficient protection
against server loss.

## Security and Privacy

Security is a core requirement because the system processes prescription
and delivery information.

### Required safeguards

-   Enforce authentication and backend role-based authorization.
-   Verify access to each order and file on every request.
-   Isolate pharmacy data so a pharmacy can access only authorized
    orders.
-   Restrict delivery partners to assigned delivery information.
-   Protect administrator accounts with strong authentication and, where
    possible, multi-factor authentication.
-   Verify WhatsApp webhook authenticity using Meta's documented
    signature mechanism.
-   Make webhook handling idempotent to avoid duplicate orders and
    notifications.
-   Validate all user inputs and uploaded files on the server.
-   Keep database ports private and restrict server access.
-   Store API tokens and database credentials in server-side
    secrets/environment configuration, never in frontend bundles or Git.
-   Use HTTPS for public endpoints.
-   Apply least-privilege database and service permissions.
-   Record sensitive administrative actions and relevant access events.
-   Rate-limit sensitive endpoints and monitor failures.
-   Maintain tested database and file backups.
-   Minimize GPS collection and stop active tracking when it is no
    longer needed.
-   Establish an incident-response and data-retention process.

Prescription access should be limited to authorized personnel who need
it to process the order. Delivery partners generally need
pickup/delivery information, not prescription images.

## Regulatory Considerations

Before accepting real orders, obtain qualified advice and confirm
applicable requirements with the relevant authorities in Tamil Nadu and
India.

Items to assess include:

-   Whether the platform's operating model requires any drug-sale or
    other licences.
-   Pharmacy licensing and registered-pharmacist requirements.
-   Prescription review, dispensing, and medicine-delivery rules.
-   Customer privacy, consent, data security, and retention obligations.
-   GST, invoicing, payments, and business-registration requirements.
-   WhatsApp Business Platform terms, template rules, and messaging
    policies.
-   Appropriate processes for cancellations, refunds, unavailable
    medicines, and complaints.

The exact obligations depend on the business model and how sales,
payments, dispensing, and delivery are structured. Do not assume that
being a technology marketplace automatically removes regulatory
obligations.

## Deployment Plan

### Initial VPS target

A reasonable initial deployment target is:

-   2 vCPU
-   8 GB RAM
-   100 GB NVMe storage
-   Ubuntu LTS
-   Node.js and PostgreSQL installed on the VPS

This is a starting configuration, not a guaranteed capacity limit.
Capacity must be validated with realistic load tests and monitoring.

### Deployment principles

-   Run the API, PostgreSQL, and reverse proxy as appropriately
    configured services.
-   Keep PostgreSQL off the public internet.
-   Expose only necessary public ports, typically HTTPS and restricted
    administrative access.
-   Configure a domain and TLS certificate.
-   Configure the Meta webhook URL and verify token/signature handling.
-   Use persistent volumes for database and required local files.
-   Back up database and uploads to separate storage.
-   Configure log rotation, health checks, restart policies, and
    monitoring.
-   Test restoration and webhook idempotency before launch.

Do not commit production secrets or real customer prescriptions to the
repository.

## Configuration

Use environment variables or a secure secrets mechanism for
deployment-specific settings. The checked-in `.env.example` documents
the implemented variables without containing real credentials.

Typical configuration categories include:

``` dotenv
# Application
NODE_ENV=development
PORT=3000
PUBLIC_BASE_URL=https://your-domain.example

# Database
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE

# WhatsApp Cloud API — use server-side secrets
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_BUSINESS_ACCOUNT_ID=
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_VERIFY_TOKEN=
WHATSAPP_APP_SECRET=

# Partner verification and registration email (Gmail SMTP)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-gmail-address@gmail.com
SMTP_PASSWORD=your-16-character-google-app-password
SMTP_FROM=your-gmail-address@gmail.com

# Prescription storage
UPLOAD_STORAGE_PATH=/var/medigo/uploads
MAX_UPLOAD_SIZE_MB=15

# Maps provider — optional
MAPS_API_KEY=
```

These are illustrative placeholders, not a complete production
configuration. Never commit real tokens, passwords, API keys, or
customer data. Configure upload limits and supported file types
according to the implementation and provider constraints.

Pharmacy and delivery-partner applications require a verified email
address. OTP and registration approval messages are sent by email through
Gmail SMTP. Set `SMTP_USER` and `SMTP_FROM` to the Gmail account and
`SMTP_PASSWORD` to a Google App Password (not the account password).
Generate an App Password from the Google Account Security settings after
enabling 2-Step Verification. Keep all SMTP credentials server-side and
out of source control. Production startup requires these settings. Public
applicants receive an email after admin approval; profiles created
directly by an admin receive an email after they are saved. Delivery
failures are shown to the admin and do not undo the saved registration.

Apply pending API database migrations with
`npm run prisma:migrate:deploy --workspace @medigo/api` before using the
registration flows. This includes the email-verification migration.

## Development Roadmap

### Phase 1 --- Foundation

-   Set up repository, frontend, backend, and PostgreSQL.
-   Implement authentication and role-based permissions.
-   Define database models and order state transitions.

### Phase 2 --- WhatsApp intake

-   Configure Meta Cloud API and webhook verification.
-   Receive messages and supported prescription files.
-   Store files privately.
-   Create orders idempotently and show them in the admin dashboard.

### Phase 3 --- Pharmacy workflow

-   Implement pharmacy accounts and access isolation.
-   Build prescription review, availability, and estimate submission.
-   Implement estimate versioning and customer approval/cancellation.

### Phase 4 --- Delivery workflow

-   Build delivery partner interface and assignment.
-   Implement pickup/delivery status updates.
-   Add permission-controlled location sharing and customer tracking.

### Phase 5 --- Reliability and operations

-   Add durable webhook processing, retries, monitoring, and audit logs.
-   Implement exception handling, cancellation, reassignment, and
    reports.
-   Configure database backups and test restoration.

### Phase 6 --- Pre-launch checks

-   Complete security and permission testing.
-   Load-test concurrent webhook events and order creation.
-   Validate WhatsApp templates, billing, and business settings.
-   Confirm regulatory readiness and pharmacy onboarding.
-   Run a limited pilot before wider rollout.

## Testing

At minimum, test:

-   Simultaneous incoming WhatsApp events.
-   Duplicate webhook delivery.
-   Failed file downloads and retry behavior.
-   Unauthorized access to another customer's order or prescription.
-   Pharmacy access to orders assigned to other pharmacies.
-   Delivery partner access to unassigned deliveries.
-   Price changes and stale customer confirmations.
-   Cancellation and unavailable-medicine workflows.
-   Database outages and recovery.
-   Large or malformed uploads.
-   Tracking-link expiration and location-access restrictions.
-   Backup restoration and disk-space alerts.
-   Realistic concurrent-user load and response times.

Use synthetic or properly anonymized data in development and testing.

## Project Structure

The current implementation uses these independent workspaces:

``` text
medigo/
├── apps/
│   ├── admin-web/           # Independent admin React portal
│   ├── pharmacy-web/        # Independent pharmacy React portal
│   ├── customer-web/        # Independent customer React portal
│   ├── delivery-web/        # Independent delivery React portal
│   ├── mobile/              # Customer and delivery Expo apps
│   └── api/                 # NestJS API and webhook handlers
├── packages/
│   └── shared-types/        # Shared TypeScript contracts
├── docs/                    # Architecture, workflows, API notes
├── .env.example             # Placeholder configuration only
└── README.md
```

The API remains NestJS under `apps/api`; each portal owns its UI source, and the two mobile apps live under `apps/mobile`.

## Contributing

1.  Create a feature branch from the agreed development branch.
2.  Keep changes focused and document important workflow changes.
3.  Add tests for business rules, permissions, and webhook handling.
4.  Never commit secrets, real prescriptions, or personal customer data.
5.  Open a pull request and review it before merging.
6.  Update the documentation when an API or order workflow changes.

## Disclaimer

MediGo is a proposed software platform, not a substitute for licensed
pharmacy operations or professional medical judgment. No prescription
should be approved or dispensed solely by an AI system. Production
launch depends on appropriate pharmacy participation, regulatory review,
secure implementation, and operational testing.

## Running the development MVP

The repository includes a NestJS API, Prisma schema, four independent web portals, and separate customer/delivery Expo apps. The only external service required for local development is PostgreSQL. See [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md) for the implemented scope and critical gaps. This build uses synthetic demo data only and is not ready to process real prescriptions.

### Prerequisites

- Node.js 22.13 or later and npm 10 or later.
- PostgreSQL installed and running locally.
- Copy `.env.example` to `.env` and replace the development secrets before sharing the environment.

### Configure local PostgreSQL

Create the development database and user in PostgreSQL. In PowerShell, connect as your PostgreSQL administrator:

```powershell
psql -U postgres
```

If PowerShell reports that `psql` is not recognized, add PostgreSQL's `bin` directory (for example, `C:\Program Files\PostgreSQL\18\bin`) to your Windows user `Path`, then open a new PowerShell window. You can also run `psql` directly using its full path, such as `& 'C:\Program Files\PostgreSQL\18\bin\psql.exe' -U postgres`.

Then run these SQL statements at the `psql` prompt:

```sql
CREATE ROLE medigo WITH LOGIN PASSWORD 'medigo_dev_only';
CREATE DATABASE medigo OWNER medigo;
```

If the `medigo` role already exists, use `ALTER ROLE medigo WITH LOGIN PASSWORD 'medigo_dev_only';` instead of `CREATE ROLE`.

In `.env`, set `DATABASE_URL` to the PostgreSQL user, password, and database you created.
Generate a separate key for encrypting pharmacy and delivery-partner identity numbers, then put it in `.env` as `ONBOARDING_DATA_KEY`. Keep it private and back it up separately from the database; losing it makes those encrypted fields unreadable.

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

### Install and run locally

```powershell
Copy-Item .env.example .env
npm install
npm run db:setup
npm run dev:all
```

`db:setup` applies the checked-in migration and seeds demo data; it does not require the database user to create databases. `npm run dev:all` starts the API and admin web app together. The API is at <http://localhost:3000/api> and Swagger is at <http://localhost:3000/api/docs>. Press Ctrl+C to stop both. The synthetic admin account is `admin@medigo.local` / `ChangeMe123!`; change or remove it before any shared deployment. PostgreSQL must already be running locally, and its connection URL and `ONBOARDING_DATA_KEY` must be set in `.env`.

To run the delivery portal locally, start `npm run dev --workspace @medigo/delivery-web` in another terminal and open <http://localhost:5177/delivery/>. The delivery sign-in is at `/delivery/`; the Register option submits a delivery partner application for administrator approval. After approval and signing in, Home, Deliveries, History, Notifications, and Profile have direct routes under `/delivery/` (for example, `/delivery/home` and `/delivery/deliveries`). The `/delivery-web` URL redirects to the canonical `/delivery/` path.

### React web apps

The admin and pharmacy portals are separate React + TypeScript Vite apps and call the NestJS API. Run the API in one terminal, then start either portal in another:

```powershell
npm run dev
npm run dev:admin
npm run dev:pharmacy
```

The admin portal is at <http://localhost:5173> and the pharmacy portal is at <http://localhost:5174>. Each app keeps portal code under its own `src/pages`, `src/components`, `src/services`, and `src/types` directories. The portals include sign-in, order lists and details, admin metrics and registration review, pharmacy assignment, pharmacy estimates and status updates, and authorized prescription downloads.

### Customer and delivery web apps

Run the API, then start either browser portal with `npm run dev:customer-web` or `npm run dev:delivery-web`. The customer portal opens at <http://localhost:5176> and supports customer sign-in, medicine/pharmacy selection, prescription upload, order history, and estimate decisions. The delivery portal opens at <http://localhost:5177> and supports delivery sign-in, assigned orders, status updates, map links, and foreground location sharing. Customer and delivery mobile apps are separate Expo workspaces under `apps/mobile/customer` and `apps/mobile/delivery`.

Both portals are responsive for desktop and mobile Safari. For iPhone testing on the same Wi-Fi, open `http://<your-computer-LAN-IP>:5176` or `:5177`; the Vite dev server proxies API requests to the local backend. Allow the ports through Windows Firewall if prompted. Browser geolocation generally requires a secure context: local HTTP supports login and order/status workflows, but location sharing from an iPhone requires HTTPS. Browser location sharing only runs while the page is open and is not a replacement for native background tracking. Production serves these portals under `/customer/` and `/delivery/` over HTTPS.

### Android apps

The customer and delivery apps use Expo SDK 58, React Native 0.88, and React 19.3. Configure `EXPO_PUBLIC_API_URL` in the root `.env`. Optional `EXPO_PUBLIC_LOCATION_INTERVAL_MS` (10,000–120,000; default 20,000) and `EXPO_PUBLIC_LOCATION_DISTANCE_METERS` (25–250; default 75) tune best-effort location update frequency. The Android emulator default is `http://10.0.2.2:3000/api`; use your development machine's LAN address for a physical device. For the customer app, `npm run android:customer` installs a standalone release build with its JavaScript bundle embedded, so it runs without Metro. For Metro-based customer development, run `npm run dev:customer-mobile` and install the debug build with `npm run android:customer:debug`; keep Metro running and reachable while using the app. Delivery development uses `npm run dev:delivery-mobile` and `npm run android:delivery`; its standalone release build is `npm run android:delivery:release`. A debug build cannot load JavaScript when Metro is stopped or unreachable. Android Studio and a configured Android SDK are required.

The delivery app refreshes offers when it returns to the foreground. To deliver offers while the app is closed, configure an Expo project ID in `EXPO_PUBLIC_EAS_PROJECT_ID`, set `PUSH_NOTIFICATION_PROVIDER=expo` for the API, and provide the Android push credentials for the Expo project. The app then registers its device token with the API after notification permission is granted. Push delivery requires a physical device and a configured release/development build; Metro polling alone works only while the app is running.

The customer app supports sign-in, medicine and pharmacy selection, prescription attachment, order history, and estimate decisions. The delivery web and Android apps share assigned-order retrieval, assignment time, pharmacy pickup and customer destination map handoffs, status filters, profile details, and the backend-supported `READY → IN_DELIVERY → DELIVERED / FAILED_DELIVERY` workflow. The Android app uses TanStack Query, SecureStore, network status indication, Expo Location background tasks, and an Android foreground-service notification. It queues at most 20 recent GPS points for up to one hour while offline; points are sent only while the server still authorizes the active assignment. Server-side location updates currently have no idempotency key, so a connection loss after server acceptance can produce a duplicate point when retried. Production API URLs must use HTTPS. For local Android emulator use `http://10.0.2.2:3000/api`; for a physical device use the development machine's LAN address. The Android network-security plugin permits cleartext only to that configured development host. The client requires foreground and background location permissions, and Android 13+ notification permission for tracking. Background location requires a development/release build; Expo Go does not support it. Android may stop updates after force-stop, reboot, permission revocation, GPS loss, or battery restrictions. Test those conditions on real devices. Delivery completion remains a manual handoff confirmation; arrival reporting, pickup verification codes/QR, OTP, push notifications, and a backend customer-unavailable workflow are not implemented by the current API.

### Build and tests

```powershell
npm run build
npm test
```

Automated tests cover order transition rules and frontend utilities. Database-backed API integration tests and browser end-to-end tests remain to be added. No Android APK is included in this MVP.

### External setup

Mock WhatsApp mode is the default. The webhook handshake endpoint is `/api/webhooks/whatsapp`; live signature validation uses `WHATSAPP_APP_SECRET`. A Meta app, phone-number ID, access token, webhook subscriptions, approved templates, service-window compliance, and outbound Cloud API adapter are still required before live messaging. Maps, payments, and Android background GPS are not connected.
## Local jobs and production containers

Local development defaults to `JOB_ADAPTER=memory`. It runs inside the API process, requires no Redis or Docker, and retries a failed job up to three times. This adapter is development-only: queued work is lost when the process stops and is not coordinated across processes. Set `JOB_ADAPTER=bullmq` and `REDIS_URL` only when using Redis.

The production API and worker require `JOB_ADAPTER=bullmq`; startup fails instead of falling back when Redis configuration is missing. The worker runs separately from the API and BullMQ retries failed jobs with exponential backoff. Production configuration also requires live WhatsApp adapter settings and a strong `JWT_SECRET`.

### Production setup

Provision a domain and TLS certificate, then place the certificate and private key at `infrastructure/nginx/certs/fullchain.pem` and `infrastructure/nginx/certs/privkey.pem`. Copy `.env.example` to `.env` and replace every placeholder with production secrets and the public HTTPS URL. Set `WHATSAPP_ADAPTER=meta`.

```powershell
docker compose up --build -d
docker compose ps
docker compose logs -f api worker
```

Only Nginx publishes ports 80 and 443. PostgreSQL and Redis have no host ports and use persistent Docker volumes. Compose waits for PostgreSQL and Redis health checks, runs committed Prisma migrations, then starts the API, worker, and built web assets. Admin, pharmacy, customer, and delivery portals are served at `/admin/`, `/pharmacy/`, `/customer/`, and `/delivery/`; `/` redirects to `/admin/`. Expo Android builds are performed separately.

Back up the database and prescription volume separately, then store both backups off the host:

```powershell
docker compose exec -T postgres pg_dump -U medigo -d medigo -Fc -f /tmp/medigo.dump
docker compose cp postgres:/tmp/medigo.dump .\medigo.dump
docker run --rm -v medigo_prescription_data:/data -v ${PWD}:/backup alpine tar -czf /backup/prescriptions.tar.gz -C /data .
```

The prescription volume contains new uploads; older prescription blobs remain in the PostgreSQL backup. Test restoration into a separate environment before production updates. Apply schema changes only through reviewed, committed migrations; never run `prisma db push` or reset production data.

## Architecture migration status

The NestJS API and PostgreSQL/Prisma schema preserve the order, account, estimate, assignment, tracking, audit, and webhook-event workflows. Independent React admin, pharmacy, customer, and delivery portals and separate Expo customer/delivery apps use the existing API. The WhatsApp handler validates and records events but does not create orders or send messages. See [docs/MIGRATION-STATUS.md](docs/MIGRATION-STATUS.md) for remaining feature work.
