# Graph Report - medigo  (2026-10-24)

## Corpus Check
- 122 files · ~437,499 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 14 file(s) not represented in the graph (top: .css 6, (none) 2, .Dockerfile 2)

## Summary
- 1424 nodes · 2680 edges · 107 communities (77 shown, 15 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 45 edges (avg confidence: 0.81)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `f7cbd54f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- AppController
- CustomerPortal.tsx
- pharmacy-web/src/pages/DashboardApp.tsx
- app.controller.ts
- DeliveryPortal
- customer/src/components/Icons.tsx
- customer/src/App.tsx
- customer/package.json
- 20261020000000_init/migration.sql
- api/package.json
- admin-web/package.json
- DashboardApp
- customer-web/package.json
- delivery-web/package.json
- App
- delivery/src/App.tsx
- pharmacy-web/package.json
- admin-web/src/pages/DashboardApp.tsx
- scripts
- NetworkDirectory
- 20261023180000_delivery_safeguards_and_payouts/migration.sql
- compilerOptions
- dependencies
- CustomerPortal
- compilerOptions
- compilerOptions
- compilerOptions
- compilerOptions
- admin-web/src/pages/AdminOperations.tsx
- app.module.ts
- delivery/package.json
- devDependencies
- scripts
- PushNotificationService
- JobsService
- OutboundOtpService
- DeliveryApp
- "User"
- expo
- dependencies
- shared-types/src/index.ts
- PartnerMessagingService
- expo
- ensure-db.mjs
- DashboardApp
- main.ts
- DeliveryDispatchService
- MediGo Platform
- package.json
- AdminSignInPage
- "Customer"
- "DeliveryAssignment"
- "DeliveryPartner"
- .constructor
- PrismaService
- allowScripts
- overrides
- customer/plugins/withApiNetworkSecurity.js
- customer/tsconfig.json
- delivery/plugins/withApiNetworkSecurity.js
- delivery/tsconfig.json
- shared-types/package.json
- pharmacy-web/src/pages/AdminOperations.tsx
- metro.config.js
- withGradleWrapperTimeout.js
- api.ts
- dependencies
- getPharmacyReadNotificationIds
- "Conversation"
- load
- 20261022210000_phone_verification_tokens/migration.sql
- "DeliveryVerification"
- @prisma/client
- tsconfig.build.json
- vite-env.d.ts
- devDependencies
- scripts
- formatOrderStatus
- dev-all.mjs
- dev-portals.mjs
- admin-web/src/env.d.ts
- nest-cli.json
- delivery/app.config.js
- pharmacy-web/src/env.d.ts
- Prisma Migration Enforcement Rule
- Email OTP Verification and Notification
- "EmailVerification"
- "PharmacyAssignment"
- "Medicine"
- rules/graphify.md
- workflows/graphify.md
- getPharmacyReadNotificationIds

## God Nodes (most connected - your core abstractions)
1. `AppController` - 111 edges
2. `Roles()` - 86 edges
3. `principal` - 66 edges
4. `DeliveryPortal()` - 32 edges
5. `scripts` - 23 edges
6. `DashboardApp()` - 22 edges
7. `App()` - 21 edges
8. `CustomerPortal()` - 20 edges
9. `DeliveryApp()` - 20 edges
10. `"Order"` - 18 edges

## Surprising Connections (you probably didn't know these)
- `JWT Authentication and Role Guards` --implements--> `MediGo Platform`  [INFERRED]
  docs/IMPLEMENTATION.md → README.md
- `6-Digit Customer Delivery Completion Code` --conceptually_related_to--> `Delivery Partner Workflow`  [INFERRED]
  docs/IMPLEMENTATION.md → README.md
- `Delivery Partner Earnings Ledger` --conceptually_related_to--> `Delivery Partner Workflow`  [INFERRED]
  docs/IMPLEMENTATION.md → README.md
- `Prisma Migration Enforcement Rule` --rationale_for--> `PostgreSQL Container Setup`  [INFERRED]
  AGENTS.md → docker-compose.yml
- `Reports()` --calls--> `formatOrderStatus()`  [EXTRACTED]
  apps/admin-web/src/pages/AdminOperations.tsx → apps/admin-web/src/services/order-statuses.ts

## Import Cycles
- None detected.

## Communities (107 total, 15 thin omitted)

### Community 0 - "AppController"
Cohesion: 0.07
Nodes (19): AppController, normalizePartnerPhone(), profileImageMime(), principal, Public(), Roles(), Body, Controller (+11 more)

### Community 1 - "CustomerPortal.tsx"
Cohesion: 0.05
Nodes (87): Activity(), AlertTriangle(), ArrowRight(), Bandage(), Bell(), Building2(), Check(), CheckCircle2() (+79 more)

### Community 2 - "pharmacy-web/src/pages/DashboardApp.tsx"
Cohesion: 0.11
Nodes (18): AdminNotification, adminPages, Choice, generateSmoothPath(), Order, OrderFilters, PharmacyDashboard(), setPreset() (+10 more)

### Community 3 - "app.controller.ts"
Cohesion: 0.13
Nodes (59): AssignDto, CheckoutOrderDto, CreateAddressDto, CreateCustomerOrderDto, CreateDeliveryPartnerDto, CreateDeliveryRegistrationDto, CreateDisputeDto, CreateOrderDto (+51 more)

### Community 4 - "DeliveryPortal"
Cohesion: 0.06
Nodes (43): dateTime(), DeliveryNotification, DeliveryPortal(), completeHandoverPickup(), confirmAssignmentStage(), decideAssignment(), load(), loadSupportTickets() (+35 more)

### Community 5 - "customer/src/components/Icons.tsx"
Cohesion: 0.05
Nodes (36): Activity(), Bandage(), Bell(), Check(), CheckCircle2(), ChevronDown(), ChevronRight(), ClipboardList() (+28 more)

### Community 6 - "customer/src/App.tsx"
Cohesion: 0.06
Nodes (32): Address, apiBase, CATEGORIES, CustomerNotification, DEFAULT_ADDRESSES, DeliveryAssignment, DeliveryLocation, DeliveryPartner (+24 more)

### Community 7 - "customer/package.json"
Cohesion: 0.06
Nodes (30): dependencies, expo, expo-build-properties, expo-constants, expo-document-picker, expo-secure-store, react, react-native (+22 more)

### Community 8 - "20261020000000_init/migration.sql"
Cohesion: 0.13
Nodes (28): "Address", Address_customerId_idx, "AuditLog", AuditLog_resourceType_resourceId_createdAt_idx, "CustomerDecision", CustomerDecision_orderId_estimateId_key, "Estimate", Estimate_orderId_version_key (+20 more)

### Community 9 - "api/package.json"
Cohesion: 0.08
Nodes (24): dotenv, @nestjs/common, @nestjs/core, @nestjs/platform-express, typescript, name, private, version (+16 more)

### Community 10 - "admin-web/package.json"
Cohesion: 0.08
Nodes (23): dependencies, react, react-dom, devDependencies, @types/react, @types/react-dom, typescript, vite (+15 more)

### Community 11 - "DashboardApp"
Cohesion: 0.12
Nodes (19): clearStoredAuth(), DashboardApp(), downloadPrescription(), login(), markAllNotificationsRead(), mutate(), navigateToPage(), openNotification() (+11 more)

### Community 12 - "customer-web/package.json"
Cohesion: 0.08
Nodes (23): dependencies, react, react-dom, devDependencies, @types/react, @types/react-dom, typescript, vite (+15 more)

### Community 13 - "delivery-web/package.json"
Cohesion: 0.08
Nodes (23): dependencies, react, react-dom, devDependencies, @types/react, @types/react-dom, typescript, vite (+15 more)

### Community 14 - "App"
Cohesion: 0.11
Nodes (14): api(), App(), decideEstimate(), handleCancelRequest(), handleConfirmCheckout(), handleLoginSuccess(), loadData(), removePrescription() (+6 more)

### Community 15 - "delivery/src/App.tsx"
Cohesion: 0.07
Nodes (21): App(), C, DeliveryNotification, DisputeRecord, EarningsRecord, EarningsStatus, Filter, IdentityDocumentType (+13 more)

### Community 16 - "pharmacy-web/package.json"
Cohesion: 0.08
Nodes (23): dependencies, react, react-dom, devDependencies, @types/react, @types/react-dom, typescript, vite (+15 more)

### Community 17 - "admin-web/src/pages/DashboardApp.tsx"
Cohesion: 0.13
Nodes (19): adminInternalPages, AdminNotification, AdminOverview(), adminPages, Choice, openOrder(), Order, OrderFilters (+11 more)

### Community 18 - "scripts"
Cohesion: 0.09
Nodes (23): scripts, android:customer, android:delivery, build, db:generate, db:migrate, db:seed, db:setup (+15 more)

### Community 19 - "NetworkDirectory"
Cohesion: 0.19
Nodes (17): AuditLog(), load(), DeliverySupport(), update(), MedicineCatalog(), save(), toggleActive(), NetworkDirectory() (+9 more)

### Community 20 - "20261023180000_delivery_safeguards_and_payouts/migration.sql"
Cohesion: 0.18
Nodes (18): "DeliveryEarning", DeliveryEarning_orderId_key, DeliveryEarning_partnerId_createdAt_idx, DeliveryEarning_partnerId_status_idx, DeliveryEarning_payoutId_idx, "DeliveryEarningsDispute", DeliveryEarningsDispute_earningId_idx, DeliveryEarningsDispute_partnerId_status_createdAt_idx (+10 more)

### Community 21 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowSyntheticDefaultImports, declaration, emitDecoratorMetadata, esModuleInterop, experimentalDecorators, incremental, module (+10 more)

### Community 22 - "dependencies"
Cohesion: 0.11
Nodes (18): dependencies, bcrypt, bullmq, class-transformer, class-validator, dotenv, helmet, @nestjs/common (+10 more)

### Community 23 - "CustomerPortal"
Cohesion: 0.16
Nodes (10): CustomerPortal(), decideEstimate(), handleAuth(), handleCancelRequest(), handleConfirmCheckout(), loadData(), removePrescription(), submitMedicineRequest() (+2 more)

### Community 24 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+8 more)

### Community 25 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+8 more)

### Community 26 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+8 more)

### Community 27 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+8 more)

### Community 28 - "admin-web/src/pages/AdminOperations.tsx"
Cohesion: 0.12
Nodes (11): AddMedicinePage(), AdminOperations(), AuditEvent, Customer, CustomerDirectory(), DeliverySupportTicket, DirectoryRecord, Medicine (+3 more)

### Community 29 - "app.module.ts"
Cohesion: 0.15
Nodes (9): JwtGuard, RolesGuard, Injectable, MessageResult, VerificationPurpose, @nestjs/config, @nestjs/jwt, @nestjs/throttler (+1 more)

### Community 30 - "delivery/package.json"
Cohesion: 0.10
Nodes (19): dotenv, expo, expo-build-properties, expo-constants, expo-secure-store, react, react-native, @types/react (+11 more)

### Community 31 - "devDependencies"
Cohesion: 0.14
Nodes (14): devDependencies, jest, @nestjs/cli, @nestjs/schematics, @nestjs/testing, prisma, ts-jest, ts-node (+6 more)

### Community 32 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, predev, preprisma:migrate, preprisma:migrate:deploy, preprisma:seed, prisma:generate (+6 more)

### Community 33 - "PushNotificationService"
Cohesion: 0.20
Nodes (5): PushDeliveryResult, PushMessage, PushNotificationProvider, PushNotificationService, Injectable

### Community 34 - "JobsService"
Cohesion: 0.21
Nodes (6): BullMq, BullQueue, BullWorker, JobsService, Injectable, WebhookJob

### Community 35 - "OutboundOtpService"
Cohesion: 0.21
Nodes (5): OtpDeliveryResult, OutboundOtpService, SmsOtpProvider, Injectable, WhatsAppOtpProvider

### Community 36 - "DeliveryApp"
Cohesion: 0.14
Nodes (13): api(), dateTime(), DeliveryApp(), removeProfilePhoto(), returnDamagedPackage(), saveProfilePhoto(), sendRegistrationCode(), signOut() (+5 more)

### Community 37 - ""User""
Cohesion: 0.24
Nodes (9): "User", User_customerId_key, User_deliveryPartnerId_key, User_email_key, "RegistrationApplication", RegistrationApplication_status_createdAt_idx, RegistrationApplication_userId_key, "AdminNotification" (+1 more)

### Community 38 - "expo"
Cohesion: 0.17
Nodes (11): package, permissions, softwareKeyboardLayoutMode, expo, android, name, orientation, plugins (+3 more)

### Community 39 - "dependencies"
Cohesion: 0.17
Nodes (12): dependencies, expo, expo-build-properties, expo-constants, expo-image-picker, expo-location, expo-secure-store, expo-task-manager (+4 more)

### Community 40 - "shared-types/src/index.ts"
Cohesion: 0.18
Nodes (10): DISPUTE_REASONS, DISPUTE_STATUSES, DisputeReason, DisputeStatus, ORDER_STATUSES, OrderStatus, PAYOUT_STATUSES, PayoutStatus (+2 more)

### Community 42 - "expo"
Cohesion: 0.20
Nodes (9): package, expo, android, name, orientation, plugins, scheme, slug (+1 more)

### Community 43 - "ensure-db.mjs"
Cohesion: 0.33
Nodes (9): __dirname, __filename, getDatabaseConfig(), isPortOpen(), main(), probePort(), rootDir, startLocalPostgres() (+1 more)

### Community 44 - "DashboardApp"
Cohesion: 0.22
Nodes (9): DashboardApp(), markAllNotificationsRead(), navigateToPage(), openNotification(), signOut(), pageFromLocation(), pageSlug(), pharmacyNavIcon() (+1 more)

### Community 45 - "main.ts"
Cohesion: 0.25
Nodes (5): AppModule, Module, helmet, @nestjs/swagger, reflect-metadata

### Community 47 - "MediGo Platform"
Cohesion: 0.14
Nodes (13): AES-256-GCM PII Data Encryption, 6-Digit Customer Delivery Completion Code, Delivery Partner Earnings Ledger, JWT Authentication and Role Guards, Architecture migration status, Execution environments, Existing functionality and destination, Remaining migration work (+5 more)

### Community 48 - "package.json"
Cohesion: 0.22
Nodes (8): @nestjs/common, @nestjs/core, @nestjs/platform-express, name, private, version, workspaces, js-yaml

### Community 49 - "AdminSignInPage"
Cohesion: 0.29
Nodes (4): AdminSignInPage(), requestResetCode(), sendResetCode(), AdminSignInPageProps

### Community 50 - ""Customer""
Cohesion: 0.36
Nodes (7): "Customer", Customer_phone_key, "CustomerNotification", CustomerNotification_customerId_readAt_createdAt_idx, "CustomerSupportMessage", CustomerSupportMessage_customerId_createdAt_idx, Medicine_category_active_idx

### Community 51 - ""DeliveryAssignment""
Cohesion: 0.32
Nodes (7): "DeliveryAssignment", DeliveryAssignment_partnerId_active_idx, "DeliveryLocation", DeliveryLocation_assignmentId_recordedAt_idx, "DeliveryAttempt", DeliveryAttempt_assignmentId_createdAt_idx, DeliveryAttempt_orderId_attemptNumber_key

### Community 52 - ""DeliveryPartner""
Cohesion: 0.32
Nodes (6): "DeliveryPartner", DeliveryPartner_phone_key, "DeliveryPartnerNotification", DeliveryPartnerNotification_partnerId_readAt_createdAt_idx, "DeliveryPartnerSupportTicket", DeliveryPartnerSupportTicket_partnerId_status_createdAt_idx

### Community 53 - ".constructor"
Cohesion: 0.24
Nodes (4): OnboardingDataService, PrescriptionStorageService, Injectable, Optional

### Community 55 - "allowScripts"
Cohesion: 0.29
Nodes (7): allowScripts, bcrypt@6.0.0, esbuild@0.25.12, prisma@6.19.3, @prisma/client@6.19.3, @prisma/engines@6.19.3, vue-demi@0.14.10

### Community 56 - "overrides"
Cohesion: 0.29
Nodes (7): overrides, js-yaml, multer, @nestjs/common, @nestjs/core, @nestjs/platform-express, qs

### Community 57 - "customer/plugins/withApiNetworkSecurity.js"
Cohesion: 0.40
Nodes (5): escapeXml(), fs, path, { withAndroidManifest, withDangerousMod }, withApiNetworkSecurity()

### Community 58 - "customer/tsconfig.json"
Cohesion: 0.33
Nodes (5): compilerOptions, noEmit, strict, extends, expo/tsconfig.base

### Community 59 - "delivery/plugins/withApiNetworkSecurity.js"
Cohesion: 0.40
Nodes (5): escapeXml(), fs, path, { withAndroidManifest, withDangerousMod }, withApiNetworkSecurity()

### Community 60 - "delivery/tsconfig.json"
Cohesion: 0.33
Nodes (5): compilerOptions, noEmit, strict, extends, expo/tsconfig.base

### Community 61 - "shared-types/package.json"
Cohesion: 0.33
Nodes (5): main, name, private, type, version

### Community 62 - "pharmacy-web/src/pages/AdminOperations.tsx"
Cohesion: 0.17
Nodes (9): AdminOperations(), AuditEvent, Customer, CustomerDirectory(), DirectoryRecord, Medicine, Metrics, Request (+1 more)

### Community 63 - "metro.config.js"
Cohesion: 0.40
Nodes (4): config, { getDefaultConfig }, path, workspaceRoot

### Community 64 - "withGradleWrapperTimeout.js"
Cohesion: 0.40
Nodes (3): fs, path, { withDangerousMod }

### Community 66 - "dependencies"
Cohesion: 0.40
Nodes (5): dependencies, js-yaml, @nestjs/common, @nestjs/core, @nestjs/platform-express

### Community 67 - "getPharmacyReadNotificationIds"
Cohesion: 0.83
Nodes (4): markAllPharmacyNotificationsRead(), markPharmacyNotificationRead(), getPharmacyReadNotificationIds(), pharmacyReadNotificationsKey()

### Community 68 - ""Conversation""
Cohesion: 0.50
Nodes (4): "Conversation", Conversation_waId_key, "WhatsAppMessage", WhatsAppMessage_providerId_key

### Community 69 - "load"
Cohesion: 0.31
Nodes (8): AuditLog(), load(), MedicineCatalog(), save(), toggleActive(), NetworkDirectory(), save(), toggleActive()

### Community 70 - "20261022210000_phone_verification_tokens/migration.sql"
Cohesion: 0.83
Nodes (3): "PhoneVerification", PhoneVerification_phone_purpose_expiresAt_idx, PhoneVerification_tokenHash_key

### Community 71 - ""DeliveryVerification""
Cohesion: 0.83
Nodes (3): "DeliveryVerification", DeliveryVerification_expiresAt_idx, DeliveryVerification_orderId_key

### Community 72 - "@prisma/client"
Cohesion: 0.40
Nodes (3): db, bcrypt, @prisma/client

### Community 73 - "tsconfig.build.json"
Cohesion: 0.50
Nodes (3): exclude, extends, ./tsconfig.json

### Community 74 - "vite-env.d.ts"
Cohesion: 0.50
Nodes (3): *.jpg, *.png, *.svg

### Community 75 - "devDependencies"
Cohesion: 0.50
Nodes (4): devDependencies, dotenv, @types/react, typescript

### Community 76 - "scripts"
Cohesion: 0.50
Nodes (4): scripts, android, start, typecheck

### Community 77 - "formatOrderStatus"
Cohesion: 0.22
Nodes (9): Reports(), AdminOverview(), mutate(), openOrder(), OrderDetails(), OrdersPanel(), PharmacyEstimateForm(), PharmacyWorkspacePage() (+1 more)

### Community 101 - ""PharmacyAssignment""
Cohesion: 0.40
Nodes (5): "Pharmacy", Pharmacy_area_active_idx, "PharmacyAssignment", PharmacyAssignment_orderId_active_idx, PharmacyAssignment_pharmacyId_active_idx

### Community 102 - ""Medicine""
Cohesion: 0.83
Nodes (3): "Medicine", Medicine_name_active_idx, Medicine_name_strength_dosageForm_key

### Community 106 - "getPharmacyReadNotificationIds"
Cohesion: 0.83
Nodes (4): markAllPharmacyNotificationsRead(), markPharmacyNotificationRead(), getPharmacyReadNotificationIds(), pharmacyReadNotificationsKey()

## Knowledge Gaps
- **530 isolated node(s):** `name`, `version`, `private`, `type`, `dev` (+525 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 657 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `AppController` connect `AppController` to `PushNotificationService`, `OutboundOtpService`, `app.controller.ts`, `.constructor`, `app.module.ts`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Why does `dependencies` connect `dependencies` to `api/package.json`?**
  _High betweenness centrality (0.011) - this node is a cross-community bridge._
- **Why does `Roles()` connect `AppController` to `app.controller.ts`, `app.module.ts`?**
  _High betweenness centrality (0.009) - this node is a cross-community bridge._
- **What connects `name`, `version`, `private` to the rest of the system?**
  _530 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `AppController` be split into smaller, more focused modules?**
  _Cohesion score 0.07167561121049493 - nodes in this community are weakly interconnected._
- **Should `CustomerPortal.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05448774466584377 - nodes in this community are weakly interconnected._
- **Should `pharmacy-web/src/pages/DashboardApp.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11428571428571428 - nodes in this community are weakly interconnected._