# Waygrid — Fleet Management & Logistics Operations Platform

<p align="center">
  <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Laravel-11-FF2D20?logo=laravel&logoColor=white" alt="Laravel 11" />
  <img src="https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white" alt="MySQL 8" />
  <img src="https://img.shields.io/badge/Redis-Cache%20%26%20Queues-DC382D?logo=redis&logoColor=white" alt="Redis" />
  <img src="https://img.shields.io/badge/WebSockets-Laravel%20Reverb-7C3AED" alt="Laravel Reverb" />
  <img src="https://img.shields.io/badge/Tests-Pest%20%7C%20Vitest%20%7C%20Playwright-22C55E" alt="Tests" />
</p>

Waygrid is a full-stack fleet and logistics operations platform for managing vehicles, drivers, shipments, dispatch, trailer load planning, live GPS/OBD-II tracking, customer tracking portals, maintenance, fuel analytics, reports, and third-party integrations.

It ships with a public marketing site (`/`), an authenticated operations workspace (`/app`), and tokenized unauthenticated customer shipment portals (`/track/:token`), powered by a **React 18 + TypeScript** frontend and a **Laravel 11** REST API backed by **MySQL 8**, **Redis**, and **Laravel Reverb**.

> **Related Documentation:** [Landing Page Guide](LANDING_README.md) · [Backend API Guide](backend/README.md)

---

## Table of Contents

- [Platform Overview](#platform-overview)
- [Core Capabilities](#core-capabilities)
- [Screenshots](#screenshots)
- [Architecture](#architecture)
- [Redis Caching, Queues & Locking](#redis-caching-queues--locking)
- [Technology Stack](#technology-stack)
- [Repository Layout](#repository-layout)
- [Quick Start](#quick-start)
- [Configuration](#configuration)
- [Demo Accounts](#demo-accounts)
- [API Overview](#api-overview)
- [Authentication & Authorization](#authentication--authorization)
- [Data & Domain Model](#data--domain-model)
- [Realtime WebSockets](#realtime-websockets)
- [Testing & Quality Checks](#testing--quality-checks)
- [Production Checklist](#production-checklist)
- [Troubleshooting](#troubleshooting)

---

## Platform Overview

```mermaid
flowchart LR
    U[Operations Team] --> F[React 18 + TypeScript App]
    C[External Customers] --> F
    F -->|Sanctum Bearer / JSON| A[Laravel 11 REST API]
    A -->|Eloquent ORM| D[(MySQL 8)]
    A <-->|Versioned Cache, Queues, Locks, Rate Limits| RD[(Redis)]
    A --> R[Laravel Reverb WebSockets]
    G[GPS & OBD-II Devices] -->|X-GPS-API-Key + JSON| A
    R -->|Private Event Channels| F
```

- **Frontend (`src/`)** — Responsive desktop and mobile application shell with route- and action-level RBAC guards, TanStack Query server state, Zustand session/UI state, Leaflet maps, Recharts analytics, HTML5 e-POD signature capture, and Laravel Echo WebSocket subscriptions. Supports both live API mode and an offline in-memory mock mode (`VITE_USE_MOCKS=true`).
- **Backend (`backend/`)** — Versioned REST API under `/api/v1` with Form Request validation, Eloquent policies, Spatie RBAC & activity logging, Redis caching and distributed locking, async queues for telemetry/exports/notifications, DomPDF/Excel generation, and OpenAPI docs via Dedoc Scramble.

---

## Core Capabilities

| Module | Capabilities |
| --- | --- |
| **Marketing Landing (`/`)** | Product overview, interactive feature previews, pricing, FAQ, newsletter, and demo lead capture (`POST /api/v1/leads`) |
| **Operations Dashboard (`/app`)** | EU/US region-filterable KPIs, shipment status breakdown, 7-day volume charts, live map preview, activity feed, and persistent alert resolution |
| **Fleet & Vehicles** | Vehicle directory with server-side filtering, detail views, compliance document uploads/downloads, trip history, maintenance, fuel, and live OBD-II telemetry gauges |
| **Drivers** | Driver directory with server-side license status filtering & sorting, Hours-of-Service (HOS) tracking, on-time rate & distance aggregates, and safety violation resolution |
| **Transportations & Shipments** | Full shipment lifecycle with state-transition validation, dynamic origin/destination creation, freight units, timeline, multipart documents, and e-POD (signature canvas + photo) |
| **Customer Tracking Portals (`/track/:token`)** | Shareable tokenized tracking links (rotate/revoke/expiry), live GPS ETA & route breadcrumbs, multi-stop progress, public BOL/POD PDF downloads, and automated Email, SMS, and HMAC-signed webhook milestone alerts |
| **Load Planning & Trucks Management** | Multi-row dynamic trailer bay layouts (`2×4`, `2×6`, `3×5`), freight assignment, lateral & axle weight-balance validation, Mark as Loaded workflow, and live vehicle Gantt schedules |
| **Dispatch Board** | 4-column Kanban board with automated compliance/HOS/capacity/schedule double-booking checks, distributed Redis assignment locks, and driver notification resend |
| **Live Tracking & Geofences** | Real-time fleet map, GPS + OBD-II sensor ingestion (`fuel_level_pct`, `engine_temp_c`, `battery_volts`, `tire_pressure_psi`), historical route playback, and full geofence CRUD |
| **Maintenance** | Work orders, recurring km/date maintenance schedules, combined monthly service calendar, due reminders, and cost-per-vehicle analytics |
| **Fuel & Costs** | Server-side paginated fuel logs, automatic burn-rate anomaly detection with alert triggers, and cost-per-kilometre trends |
| **Reports & Exports** | Fleet utilization multi-week time series, on-time SLA rate, operating cost breakdown, driver rankings, and queued downloadable CSV/PDF exports |
| **Settings & Integrations** | Company profile, depots CRUD, users & RBAC role management, notification rules, and encrypted third-party integrations (Samsara ELD, SAP TM, WEX/DKV, Customs EDI, Slack) with async sync jobs |

---

## Screenshots

### Landing Page & Dashboard

![Waygrid landing page](docs/screenshots/landing.png)

![Fleet operations dashboard](docs/screenshots/dashboard.png)

### Fleet & Vehicles

<table>
  <tr>
    <td align="center"><strong>Fleet Directory</strong></td>
    <td align="center"><strong>Vehicle Detail & Telemetry</strong></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/fleet.png" alt="Fleet directory"></td>
    <td><img src="docs/screenshots/vehicle-detail.png" alt="Vehicle detail"></td>
  </tr>
</table>

### Drivers & Transportations

<table>
  <tr>
    <td align="center"><strong>Drivers</strong></td>
    <td align="center"><strong>Transportations</strong></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/drivers.png" alt="Drivers directory"></td>
    <td><img src="docs/screenshots/transportations.png" alt="Transportations and shipments"></td>
  </tr>
</table>

### Load Planning & Live Tracking

<table>
  <tr>
    <td align="center"><strong>Trucks Management & Bay Load Planning</strong></td>
    <td align="center"><strong>Live Fleet Tracking</strong></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/trucks-management.png" alt="Truck bay load planning"></td>
    <td><img src="docs/screenshots/live-tracking.png" alt="Live fleet tracking"></td>
  </tr>
</table>

### Shipments, Fuel & Analytics

<table>
  <tr>
    <td align="center"><strong>Shipment Detail & e-POD</strong></td>
    <td align="center"><strong>Fuel Management</strong></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/shipment-detail.png" alt="Shipment detail"></td>
    <td><img src="docs/screenshots/fuel.png" alt="Fuel management"></td>
  </tr>
</table>

![Reports and analytics](docs/screenshots/reports.png)

---

## Architecture

### Request & Data Flow

```mermaid
sequenceDiagram
    participant UI as React Page / Hook
    participant API as Typed API Module
    participant Laravel as Laravel 11 API
    participant Redis as Redis Cache & Locks
    participant MySQL as MySQL 8

    UI->>API: Query or Mutate Domain Data
    API->>Laravel: JSON / FormData + Bearer Token
    Laravel->>Redis: Check Rate Limit, Permissions & FleetCache
    alt Cache Hit
        Redis-->>Laravel: Cached Payload (0 DB queries)
    else Cache Miss / Write
        Laravel->>MySQL: Execute Query / Transaction
        MySQL-->>Laravel: Result
        Laravel->>Redis: Store Payload or Bump Namespace Version
    end
    Laravel-->>API: JSON Envelope / Structured Error
    API-->>UI: camelCase Typed Result
```

### Backend Processing Pipeline

```mermaid
flowchart TD
    R[HTTP Request] --> RT["/api/v1 Route"]
    RT --> TH[Sanctum Auth & Redis Rate Limiter]
    TH --> FR[Form Request Validation]
    FR --> PC[Policy & Spatie RBAC Check]
    PC --> CT[API Controller]
    CT --> SV[Domain Service + FleetCache]
    SV --> MD[Eloquent Model]
    MD --> DB[(MySQL 8)]
    MD -.->|Saved / Deleted Hooks| INV[O(1) Redis Namespace Invalidation]
    SV --> EV[Domain Event]
    EV --> JO[Redis Queue Worker]
    EV --> BR[Laravel Reverb Broadcast]
    CT --> RS[API Resource Envelope]
```

---

## Redis Caching, Queues & Locking

Waygrid uses **Redis** (`predis/predis`) across four layers:

1. **Infrastructure Offload** — `CACHE_STORE=redis` and `QUEUE_CONNECTION=redis` move API rate limiters (5 named limiters), Spatie RBAC permission caching, and background jobs (`StoreGpsPositionsBatchJob`, `GenerateReportExportJob`, `SendShipmentNotificationJob`, `SendDispatchNotificationJob`, `SyncIntegrationJob`) off MySQL.
2. **Versioned Application Cache (`App\Support\FleetCache`)** — High-traffic read paths are cached under O(1) versioned namespaces (`haulora:{namespace}:v{N}:{key}`), with automatic Eloquent `saved`/`deleted` invalidation registered in `AppServiceProvider`:
   - **Dashboard KPIs & Charts** (`45s` TTL) — collapses 12+ aggregate queries per poll.
   - **Live Fleet Tracking Snapshot** (`5s` TTL) — absorbs concurrent map refreshes and WebSocket fan-out bursts; invalidated immediately on GPS ingest.
   - **Public Customer Tracking Portals** (`15s` TTL, per token) — skips 9 eager-loaded relations and disk checks on repeated 15s polls while still validating revocation/expiry and atomically incrementing `view_count`.
   - **Reports, Fuel & Maintenance Analytics** (`180s` TTL) — utilization time series, on-time SLA, cost breakdown, driver rankings, cost-per-km trends, service calendar, and reminders.
   - **Settings & Reference Data** (`900s–1800s` TTL) — company settings, integration catalog, geofences, depots, and locations.
3. **Distributed Dispatch Locks** — `DispatchService::assign()` acquires per-vehicle and per-driver Redis locks (`Cache::lock`) to prevent concurrent dispatchers from double-booking resources (`409 DISPATCH_RESOURCE_LOCKED`).
4. **Configurable & Toggleable** — Every TTL can be tuned via `.env`, and application caching can be toggled globally with `HAULORA_CACHE_ENABLED=false`.

---

## Technology Stack

### Frontend
- **Core:** React 18, TypeScript 5, Vite 6, React Router 6
- **State & Data:** TanStack Query 5, Zustand 5, Axios, React Hook Form + Zod
- **UI & Visualization:** Tailwind CSS 3, Framer Motion 15, Recharts, Leaflet + React Leaflet, Lucide React, `date-fns`
- **Realtime:** `laravel-echo`, `pusher-js`
- **Testing:** Vitest, Testing Library, Playwright (E2E)

### Backend
- **Core:** Laravel 11, PHP 8.2+, MySQL 8, Redis (`predis/predis`)
- **Auth & Audit:** Laravel Sanctum, Spatie Laravel Permission, Spatie Activity Log
- **Realtime & Docs:** Laravel Reverb, Dedoc Scramble (OpenAPI 3)
- **Exports & PDFs:** Maatwebsite Excel (CSV), Laravel DomPDF (BOL, POD, Reports)
- **Testing & Quality:** Pest 3, PHPUnit 11, Laravel Pint

---

## Repository Layout

```text
Fleet_Management/
├── public/                     # Static assets (Waygrid.jpeg, favicon.svg)
├── src/
│   ├── api/                    # Typed Axios & mock-mode API clients
│   ├── components/
│   │   ├── landing/            # Public landing page sections (/)
│   │   ├── layout/             # App shell, navigation & RBAC route guards
│   │   └── shared/             # DataTable, MapView, GanttChart, TruckBayView, SignaturePad
│   ├── config/                 # Navigation, feature flags & RBAC permission maps
│   ├── content/                # Landing page copy
│   ├── features/               # Domain TanStack Query hooks & modals/drawers
│   ├── lib/                    # QueryClient, formatting & Laravel Echo realtime bridge
│   ├── mocks/                  # Cross-linked offline demo datasets
│   ├── pages/                  # Landing, Auth, Public Tracking & /app operational pages
│   ├── router/                 # Route definitions & permission guards
│   ├── stores/                 # Zustand auth and UI state
│   └── types/                  # Domain & API TypeScript definitions
├── e2e/                        # Playwright end-to-end test specs
├── backend/
│   ├── app/
│   │   ├── Console/            # Scheduled compliance check command
│   │   ├── Enums/              # Backed domain enums
│   │   ├── Events/             # Reverb broadcast events
│   │   ├── Http/               # Controllers, Form Requests, Middleware, API Resources
│   │   ├── Jobs/               # Queued Redis jobs (GPS batch, exports, notifications, sync)
│   │   ├── Listeners/          # Shipment milestone notification triggers
│   │   ├── Mail/               # Transactional & digest mailables
│   │   ├── Models/             # Eloquent models
│   │   ├── Policies/           # Resource authorization policies
│   │   ├── Services/           # Domain business logic services
│   │   └── Support/            # FleetCache versioned Redis caching helper
│   ├── config/                 # Laravel + haulora.php configuration
│   ├── database/               # Migrations, factories & HauloraSeeder
│   ├── routes/                 # api.php, channels.php, console.php
│   ├── tests/                  # Pest feature & unit tests
│   └── sql/haulora.sql         # Portable MySQL dump
├── docs/screenshots/           # Application UI screenshots
├── playwright.config.ts
├── vitest.config.ts
└── vite.config.ts
```

---

## Quick Start

### Prerequisites

- **Node.js 20+** and **pnpm 9+**
- **PHP 8.2+** and **Composer 2**
- **MySQL 8**
- **Redis 6+** (`redis-server`)

### Option A: Frontend-Only Demo Mode

Run the UI immediately against the built-in in-memory mock dataset without starting MySQL or Laravel:

```bash
pnpm install
```

Create a root `.env`:

```dotenv
VITE_API_URL=http://127.0.0.1:8000/api/v1
VITE_USE_MOCKS=true
VITE_REVERB_ENABLED=false
```

```bash
pnpm dev
```

Visit `http://localhost:5173` (marketing page) or `http://localhost:5173/app` (operations dashboard).

### Option B: Full-Stack Local Mode (MySQL + Redis + Reverb)

1. **Start MySQL and Redis**, and create the `haulora` database:
   ```bash
   redis-cli ping   # Should return PONG
   ```

2. **Install and bootstrap the backend:**
   ```bash
   cd backend
   composer install
   cp .env.example .env
   php artisan key:generate
   # Update DB_* and REDIS_* credentials in backend/.env if needed
   php artisan migrate --seed
   php artisan storage:link
   ```

3. **Start all backend processes** (HTTP API, Redis queue worker, scheduler, and Reverb WebSocket server):
   ```bash
   composer run dev
   ```
   - API: `http://127.0.0.1:8000/api/v1`
   - OpenAPI Docs: `http://127.0.0.1:8000/docs/api`
   - Reverb WebSockets: `ws://127.0.0.1:8080`

4. **Start the frontend** from the repository root:
   ```bash
   pnpm install
   ```
   Ensure the root `.env` points to the live API:
   ```dotenv
   VITE_API_URL=http://127.0.0.1:8000/api/v1
   VITE_USE_MOCKS=false
   VITE_REVERB_ENABLED=true
   VITE_REVERB_APP_KEY=haulora-reverb-key
   VITE_REVERB_HOST=127.0.0.1
   VITE_REVERB_PORT=8080
   VITE_REVERB_SCHEME=http
   ```
   ```bash
   pnpm dev
   ```

---

## Configuration

### Frontend Environment Variables (`.env`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | `http://127.0.0.1:8000/api/v1` | Laravel API base URL |
| `VITE_USE_MOCKS` | `false` | Use offline mock store instead of live HTTP API |
| `VITE_REVERB_ENABLED` | `false` | Enable Laravel Echo + Reverb WebSockets (falls back to 10s polling when `false`) |
| `VITE_REVERB_APP_KEY` | `haulora-reverb-key` | Reverb application key |
| `VITE_REVERB_HOST` | `127.0.0.1` | Reverb WebSocket host |
| `VITE_REVERB_PORT` | `8080` | Reverb WebSocket port |
| `VITE_REVERB_SCHEME` | `http` | `http` or `https` |

> Vite reads environment variables at startup/build time. Restart `pnpm dev` after editing `.env`.

### Backend Environment Variables (`backend/.env`)

```dotenv
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=haulora
DB_USERNAME=root
DB_PASSWORD=

CACHE_STORE=redis
QUEUE_CONNECTION=redis
SESSION_DRIVER=database

REDIS_CLIENT=predis
REDIS_HOST=127.0.0.1
REDIS_PASSWORD=null
REDIS_PORT=6379
REDIS_DB=0
REDIS_CACHE_DB=1

BROADCAST_CONNECTION=reverb
REVERB_APP_ID=haulora-app
REVERB_APP_KEY=haulora-reverb-key
REVERB_APP_SECRET=haulora-reverb-secret
REVERB_HOST=127.0.0.1
REVERB_PORT=8080
REVERB_SCHEME=http
REVERB_SCALING_ENABLED=false

FRONTEND_URL=http://localhost:5173
SANCTUM_STATEFUL_DOMAINS=localhost:5173,127.0.0.1:5173,127.0.0.1:8000,localhost:8000
GPS_INGEST_API_KEY=haulora-gps-device-secret-key
```

Optional cache TTL overrides (defaults defined in `backend/config/haulora.php`):

```dotenv
HAULORA_CACHE_ENABLED=true
CACHE_TTL_DASHBOARD=45
CACHE_TTL_TRACKING_LIVE=5
CACHE_TTL_PUBLIC_TRACKING=15
CACHE_TTL_REPORTS=180
CACHE_TTL_FUEL_ANALYTICS=180
CACHE_TTL_MAINTENANCE_ANALYTICS=180
CACHE_TTL_SETTINGS=1800
CACHE_TTL_REFERENCE=900
```

---

## Demo Accounts

All seeded demo users share the password **`password`**:

| Role | Email | Access Scope |
| --- | --- | --- |
| **Admin** | `admin@haulora.io` | Full platform access, users/roles, settings, integrations |
| **Fleet Manager** | `fleet@haulora.io` | Fleet, drivers, maintenance, fuel, tracking, reports |
| **Dispatcher** | `dispatcher@haulora.io` | Shipments, dispatch board, load planning, customer portals |
| **Driver** | `driver@haulora.io` | Dashboard telemetry, live tracking, assigned trips |

`HauloraSeeder` provisions 6 EU/US depots, 30 vehicles, 20 drivers, 100 shipments, 300 freight units, GPS/OBD-II breadcrumbs, maintenance schedules, work orders, fuel logs, geofences, and sample alerts.

---

## API Overview

Base path: `/api/v1`. All responses follow a consistent `{ data, meta, links }` JSON envelope with structured error payloads (`{ message, code, status, errors }`).

| Resource Group | Key Endpoints |
| --- | --- |
| **Health & Leads (Public)** | `GET /health`, `POST /leads` |
| **Public Tracking (Tokenized)** | `GET /public/track/{token}`, `/documents/bol`, `/documents/pod`, `/documents/{doc}`, `/pod/signature`, `/pod/photo`, `POST /subscribe` |
| **GPS Telemetry Ingest** | `POST /tracking/positions` (`X-GPS-API-Key` header, single or batch with OBD-II sensors) |
| **Auth** | `POST /auth/login`, `/auth/logout`, `GET /auth/me`, `POST /auth/forgot-password`, `/auth/reset-password` |
| **Dashboard** | `GET /dashboard/kpis`, `/shipments-by-status`, `/weekly-shipments`, `/activity`, `/alerts`, `PATCH /alerts/{alert}/resolve` |
| **Vehicles** | CRUD `/vehicles`, nested `/documents`, `/trips`, `/maintenance`, `/fuel`, `/telemetry`, `/bays`, `/load-plans`, `/gantt` |
| **Drivers** | CRUD `/drivers`, nested `/trips`, `/hours-of-service`, `/violations`, `PATCH /violations/{violation}/resolve` |
| **Shipments & Portals** | CRUD `/shipments`, `GET /locations`, `/status`, `/timeline`, `/proof-of-delivery`, `/documents`, `/freight-units`, `/tracking-portal`, `/tracking-link`, `/stops`, `/notifications`, `GET /tracking-portals` |
| **Dispatch** | `GET /dispatch/board`, `POST /dispatch/assign`, `PATCH /dispatch/{id}/move`, `POST /dispatch/{id}/resend-to-driver` |
| **Load Planning** | CRUD `/load-plans`, `/assignments`, `/clear`, `/duplicate`, `/mark-loaded`, `/balance` |
| **Tracking & Geofences** | `GET /tracking/vehicles`, `/tracking/vehicles/{id}/history`, CRUD `/geofences` |
| **Maintenance** | CRUD `/work-orders` & `/maintenance-schedules`, `GET /maintenance/calendar`, `/reminders`, `/cost-per-vehicle` |
| **Fuel** | CRUD `/fuel-logs`, `GET /fuel/cost-per-km`, `/fuel/anomalies` |
| **Reports** | `GET /reports/utilization`, `/on-time-rate`, `/cost-breakdown`, `/driver-ranking`, `/{type}/export`, `/exports`, `/exports/{id}/download` |
| **Settings & Integrations** | `/settings/company`, CRUD `/depots`, `/users`, `/notification-rules`, `GET/PUT /integrations`, `POST /integrations/{provider}/sync` |

List endpoints support standardized query parameters:

```text
?q=search&sort=-scheduled_start&page=1&per_page=25&filter[status]=in_transit&filter[region]=EU
```

---

## Authentication & Authorization

- `POST /api/v1/auth/login` issues a **Laravel Sanctum** bearer token stored by the frontend auth store and attached automatically via Axios interceptors.
- Four roles (`admin`, `fleet_manager`, `dispatcher`, `driver`) are enforced on both frontend route/UI guards (`ProtectedRoute`, `RoleGuard`, `useCan`) and backend Policies + Spatie Permissions.
- Device telemetry ingestion authenticates independently via `X-GPS-API-Key` (`VerifyGpsApiKey` middleware) with a dedicated 180 req/min rate limiter.

---

## Data & Domain Model

```mermaid
erDiagram
    USER ||--o| DRIVER : profile
    DEPOT ||--o{ VEHICLE : houses
    DEPOT ||--o{ DRIVER : based-at
    VEHICLE ||--o| BAY_LAYOUT : uses
    VEHICLE ||--o{ LOAD_PLAN : planned-for
    VEHICLE ||--o| VEHICLE_LATEST_POSITION : current-telemetry
    VEHICLE ||--o{ GPS_POSITION : emits
    VEHICLE ||--o{ FUEL_LOG : consumes
    VEHICLE ||--o{ WORK_ORDER : requires
    VEHICLE ||--o{ MAINTENANCE_SCHEDULE : scheduled-for
    DRIVER ||--o{ DISPATCH_ASSIGNMENT : receives
    SHIPMENT ||--o{ FREIGHT_UNIT : contains
    SHIPMENT ||--o{ SHIPMENT_STOP : visits
    SHIPMENT ||--o{ SHIPMENT_TRACKING_LINK : shares
    SHIPMENT ||--o| PROOF_OF_DELIVERY : confirms
    SHIPMENT }o--|| LOCATION : origin
    SHIPMENT }o--|| LOCATION : destination
    LOAD_PLAN ||--o{ LOAD_PLAN_ASSIGNMENT : includes
```

---

## Realtime WebSockets

Laravel Reverb broadcasts authenticated domain events over private channels authorized in `backend/routes/channels.php` via Sanctum:

| Channel | Events | Subscribers |
| --- | --- | --- |
| `private-fleet.tracking` | `.VehiclePositionUpdated` | Authenticated fleet users |
| `private-alerts.feed` | `.AlertCreated` | Authenticated fleet users |
| `private-dispatch.board` | `.DispatchBoardUpdated`, `.ShipmentStatusChanged` | Admins, Fleet Managers, Dispatchers |
| `private-shipments.{publicId}` | `.ShipmentStatusChanged` | Active Shipment Detail viewers |

When `VITE_REVERB_ENABLED=true`, `src/lib/realtime.ts` subscribes via `laravel-echo` + `pusher-js` and selectively invalidates TanStack Query caches on push events. When disabled, hooks automatically fall back to 10-second polling.

---

## Testing & Quality Checks

### Frontend

```bash
pnpm run typecheck     # TypeScript strict check
pnpm run test          # Vitest unit & component tests
pnpm run build         # Production build (tsc -b && vite build)
pnpm run test:e2e      # Playwright end-to-end suite
```

### Backend

```bash
cd backend

# Full Pest suite (isolated in-memory SQLite; never touches local MySQL)
php artisan test

# Verify Redis caching & distributed locks against live Redis
CACHE_STORE=redis REDIS_CLIENT=predis php artisan test tests/Feature/Operations/RedisCachingTest.php

# Code style check / auto-fix
./vendor/bin/pint --test
./vendor/bin/pint

# Run daily compliance scan manually (scheduled at 06:00)
php artisan haulora:run-compliance-checks
```

---

## Production Checklist

- Set `APP_ENV=production`, `APP_DEBUG=false`, and generate a strong `APP_KEY`.
- Configure managed **MySQL 8** and password-protected **Redis** (`REDIS_PASSWORD`, TLS if required).
- Run `php artisan queue:work --tries=3`, `php artisan schedule:work` (or system cron), and `php artisan reverb:start` under Supervisor or systemd.
- Set `REVERB_SCALING_ENABLED=true` when running multiple Reverb instances behind a load balancer.
- Enforce HTTPS, tight CORS origins, and matching `SANCTUM_STATEFUL_DOMAINS`.
- Store vehicle compliance files and e-POD media on private object storage (S3 / GCS) with signed URLs.
- Rotate `GPS_INGEST_API_KEY` and configure production SMTP (`resend`, `postmark`, or SMTP) and SMS (`twilio` / `webhook`) credentials.
- Schedule regular MySQL backups and GPS telemetry retention/archival policies.

---

## Troubleshooting

### Frontend cannot reach the backend
Verify `VITE_API_URL` and test the backend health endpoint:
```bash
curl http://127.0.0.1:8000/api/v1/health
```
Restart `pnpm dev` after modifying `.env`.

### Redis cache or queue errors
Confirm Redis is running and check config:
```bash
redis-cli ping          # Expect PONG
cd backend && php artisan config:clear
```
To inspect live cache traffic on Redis DB `1`:
```bash
redis-cli -n 1 MONITOR
```

### Reverb WebSockets not connecting
Ensure `VITE_REVERB_ENABLED=true`, matching `REVERB_APP_KEY`/`HOST`/`PORT` in both `.env` files, and that `php artisan reverb:start` is running on port `8080`.

### Reset local MySQL demo data
```bash
cd backend
php artisan migrate:fresh --seed
```
*(Destructive — for local development only.)*
