# Waygrid Fleet Management Platform

Waygrid is a full-stack fleet and logistics operations platform for managing vehicles, drivers, shipments, dispatch, load planning, live tracking, maintenance, fuel, reports, and organization settings.

It includes a public marketing landing page at `/` and an authenticated React 18 operations dashboard at `/app`, powered by a Laravel 11 REST API and a MySQL data store. The repository supports both a local mock-data mode for frontend-only development and a live MySQL/Sanctum mode for end-to-end operation.

> Brand asset: `public/Waygrid.jpeg` · See also [LANDING_README.md](LANDING_README.md), [backend/README.md](backend/README.md), and [WHAT_IS_LEFT.md](WHAT_IS_LEFT.md).

## Table of Contents

- [Platform Overview](#platform-overview)
- [Feature Areas](#feature-areas)
- [Architecture](#architecture)
- [Technology Stack](#technology-stack)
- [Repository Layout](#repository-layout)
- [Quick Start](#quick-start)
- [Frontend Configuration](#frontend-configuration)
- [Backend Configuration](#backend-configuration)
- [Demo Accounts](#demo-accounts)
- [API Overview](#api-overview)
- [Authentication and Authorization](#authentication-and-authorization)
- [Data and Domain Model](#data-and-domain-model)
- [Realtime Behavior](#realtime-behavior)
- [Commands and Validation](#commands-and-validation)
- [Production Considerations](#production-considerations)
- [Troubleshooting](#troubleshooting)

## Platform Overview

```mermaid
flowchart LR
    U[Operations staff] --> F[React + TypeScript dashboard]
    F -->|Bearer token / JSON| A[Laravel 11 REST API]
    A -->|Eloquent ORM| D[(MySQL 8)]
    A --> Q[(Database queue)]
    A --> C[(Database cache)]
    A --> R[Laravel Reverb]
    G[GPS device] -->|API key + JSON| A
    R -->|Event channels| F
```

The frontend is the primary application shell. It provides responsive desktop and mobile navigation, route-level permission guards, React Query server state, Zustand session/UI state, map and chart views, and reusable operational components.

The backend exposes versioned REST resources under `/api/v1`, validates requests through Form Requests, applies policies and Spatie roles/permissions, and returns consistent JSON envelopes and structured errors.

## Feature Areas

| Area | Capabilities |
| --- | --- |
| Marketing Landing (`/`) | Public Waygrid landing page with interactive UI previews, pricing, FAQ, newsletter, and demo lead modal (`POST /api/v1/leads`) |
| Dashboard (`/app`) | Fleet KPIs (EU/US filterable), shipment status, weekly volume, activity and operational alerts |
| Fleet | Vehicle inventory, detail views, documents, trips, fuel, telemetry and vehicle lifecycle actions |
| Drivers | Driver profiles, licenses, availability, hours of service, trips and violation resolution |
| Transportations | Shipment list/detail, dynamic origin/destination locations, timeline, freight units, documents, status transitions and proof of delivery |
| Trucks / load planning | Bay layouts, freight assignment, load balance, Gantt view, clear and duplicate plans |
| Dispatch | Kanban board, vehicle/driver assignment, conflict detection and driver notification resend |
| Live tracking | Vehicle locations, route history, map visualization and geofences |
| Maintenance | Work orders, schedules, dynamic monthly service calendar, reminders and cost per vehicle |
| Fuel | Fuel logs, cost-per-kilometre trends and anomaly review |
| Reports | Utilization, on-time rate, cost breakdown, driver ranking (EU/US filterable) and CSV/PDF exports |
| Settings | Company profile, depots, users/roles, per-channel notification rules and integrations |

## Screenshots

### Product landing page

![Waygrid landing page](docs/screenshots/landing.png)

### Dashboard

![Fleet operations dashboard](docs/screenshots/dashboard.png)

### Fleet and vehicles

<table>
  <tr>
    <td align="center"><strong>Fleet directory</strong></td>
    <td align="center"><strong>Vehicle detail</strong></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/fleet.png" alt="Fleet directory"></td>
    <td><img src="docs/screenshots/vehicle-detail.png" alt="Vehicle detail"></td>
  </tr>
</table>

### Drivers and transportations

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

### Load planning and tracking

<table>
  <tr>
    <td align="center"><strong>Trucks management</strong></td>
    <td align="center"><strong>Live tracking</strong></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/trucks-management.png" alt="Truck bay load planning"></td>
    <td><img src="docs/screenshots/live-tracking.png" alt="Live fleet tracking"></td>
  </tr>
</table>

### Shipment, fuel and analytics

<table>
  <tr>
    <td align="center"><strong>Shipment detail</strong></td>
    <td align="center"><strong>Fuel</strong></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/shipment-detail.png" alt="Shipment detail"></td>
    <td><img src="docs/screenshots/fuel.png" alt="Fuel management"></td>
  </tr>
</table>

![Reports and analytics](docs/screenshots/reports.png)

## Architecture

### Frontend request flow

```mermaid
sequenceDiagram
    participant Page as React page
    participant Hook as Query hook
    participant API as Frontend API module
    participant Axios
    participant Laravel

    Page->>Hook: Read or mutate domain data
    Hook->>API: Call typed operation
    API->>Axios: Send JSON request
    Axios->>Laravel: Authorization: Bearer <token>
    Laravel-->>Axios: Laravel envelope or structured error
    Axios-->>API: Convert snake_case to camelCase
    API-->>Hook: Typed result
    Hook-->>Page: Render data or error state
```

### Backend processing flow

```mermaid
flowchart TD
    R[HTTP request] --> RT[api/v1 route]
    RT --> TH[Sanctum auth / throttle]
    TH --> FR[Form Request validation]
    FR --> PC[Policy authorization]
    PC --> CT[API controller]
    CT --> SV[Domain service]
    SV --> MD[Eloquent model]
    MD --> DB[(MySQL)]
    SV --> EV[Domain event]
    EV --> JO[Database queue job]
    EV --> BR[Reverb broadcast]
    CT --> RS[API resource envelope]
```

### Frontend state model

```mermaid
flowchart LR
    PF[Pages and feature hooks] --> TQ[TanStack Query]
    PF --> Z1[Zustand auth store]
    PF --> Z2[Zustand UI store]
    TQ --> AP[Frontend API modules]
    Z1 --> AP
    Z2 --> AP
    AP -->|Mock switch| MD[(In-memory mock store)]
    AP -->|REST| AX[Axios client]
    AX --> LB[Laravel API]
```

## Technology Stack

### Frontend

- React 18 and React DOM
- TypeScript 5
- Vite 6
- React Router 6
- TanStack Query 5
- Zustand 5
- Axios
- React Hook Form and Zod
- Tailwind CSS 3
- Framer Motion 15
- Recharts
- Leaflet and React Leaflet
- Lucide React
- `date-fns`

### Backend

- Laravel 11
- PHP 8.2+
- MySQL 8
- Laravel Sanctum
- Spatie Laravel Permission
- Spatie Activity Log
- Laravel Reverb
- Database-backed cache, sessions and queues
- Dedoc Scramble OpenAPI
- Maatwebsite Excel
- Laravel DomPDF
- Pest 3 and PHPUnit 11
- Laravel Pint

The backend README contains additional API operations and database setup details: [backend/README.md](backend/README.md).

## Repository Layout

```text
Fleet_Management/
├── public/
│   └── Waygrid.jpeg         # Brand logo & favicon
├── src/
│   ├── api/                 # Typed Axios/mock API modules (incl. leads)
│   ├── components/landing/  # Modular marketing landing page sections (/)
│   ├── components/layout/   # Application shell and route guards (/app)
│   ├── components/shared/   # Tables, maps, charts, modals and reusable UI
│   ├── config/              # Navigation and role-permission maps
│   ├── content/landing.ts   # Centralized Waygrid landing page copy
│   ├── features/            # Domain hooks and create/edit workflows
│   ├── hooks/               # Generic UI hooks
│   ├── lib/                 # Query client, formatting and realtime bridge
│   ├── mocks/               # Cross-linked frontend demo datasets
│   ├── pages/               # Landing, Auth, and /app operational pages
│   ├── router/              # Browser routes (/, /login, /app/*) and guards
│   ├── stores/              # Zustand authentication and UI state
│   ├── styles/              # Tailwind and design-system styles
│   └── types/               # Domain and API TypeScript types
├── backend/
│   ├── app/
│   │   ├── Console/         # Scheduled compliance command
│   │   ├── Events/         # Realtime domain events
│   │   ├── Http/           # Controllers, middleware, requests and resources
│   │   ├── Jobs/           # Queue jobs
│   │   ├── Models/         # Eloquent domain models
│   │   ├── Policies/       # Resource authorization rules
│   │   └── Services/       # Domain/business operations
│   ├── database/
│   │   ├── migrations/     # Schema migrations
│   │   └── seeders/        # Demo users and logistics data
│   ├── routes/
│   │   ├── api.php         # Versioned REST API
│   │   ├── channels.php    # Reverb private-channel authorization
│   │   └── console.php     # Scheduled tasks
│   ├── tests/              # Pest feature and unit tests
│   └── sql/haulora.sql     # Portable database dump
├── postman/                 # Postman API collection
├── package.json
├── pnpm-lock.yaml
└── vite.config.ts
```

## Quick Start

### Prerequisites

- Node.js 20 or newer
- pnpm 9 or newer
- PHP 8.2 or newer
- Composer 2
- MySQL 8
- A local MySQL manager such as phpMyAdmin, XAMPP, Laragon or WAMP

### 1. Frontend-only demo mode

```bash
pnpm install
pnpm dev
```

Open `http://localhost:5173` for the Waygrid landing page, or `http://localhost:5173/app` (via **Log in**) for the operations dashboard.

To switch to frontend-only demo mode, create or edit the root `.env`:

```dotenv
VITE_API_URL=http://127.0.0.1:8000/api/v1
VITE_USE_MOCKS=true
VITE_REVERB_ENABLED=false
```

### 2. Full-stack local mode

Create the `haulora` database, then configure and migrate the backend:

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate

# Update DB_* values in .env for MySQL
php artisan migrate --seed
```

Start the backend services:

```bash
composer run dev
```

This starts:

- Laravel HTTP server on `http://127.0.0.1:8000`
- Database queue worker
- Task scheduler
- Reverb WebSocket server on `ws://127.0.0.1:8080`

In the project root, start the frontend:

```bash
pnpm install
pnpm dev
```

For full-stack mode, ensure the root `.env` contains:

```dotenv
VITE_API_URL=http://127.0.0.1:8000/api/v1
VITE_USE_MOCKS=false
```

API documentation is available at `http://127.0.0.1:8000/docs` after the backend starts.

## Frontend Configuration

The frontend reads these environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | `http://127.0.0.1:8000/api/v1` | Laravel API base URL |
| `VITE_API_BASE_URL` | none | Fallback API base variable |
| `VITE_USE_MOCKS` | `false` | Use the in-memory mock store instead of HTTP |
| `VITE_REVERB_ENABLED` | `false` | Enable the Reverb client integration |
| `VITE_REVERB_APP_KEY` | `haulora-reverb-key` | Reverb application key |
| `VITE_REVERB_HOST` | `127.0.0.1` | Reverb WebSocket host |
| `VITE_REVERB_PORT` | `8080` | Reverb WebSocket port |
| `VITE_REVERB_SCHEME` | `http` | Reverb HTTP/HTTPS scheme |

Vite environment variables are compile-time values. Restart `pnpm dev` after changing `.env`.

## Backend Configuration

At minimum, configure the MySQL connection in `backend/.env`:

```dotenv
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=haulora
DB_USERNAME=root
DB_PASSWORD=

QUEUE_CONNECTION=database
CACHE_STORE=database
SESSION_DRIVER=database
BROADCAST_CONNECTION=reverb
REVERB_SCALING_ENABLED=false

FRONTEND_URL=http://localhost:5173
SANCTUM_STATEFUL_DOMAINS=localhost:5173,127.0.0.1:5173,127.0.0.1:8000,localhost:8000

GPS_INGEST_API_KEY=haulora-gps-device-secret-key
```

Database setup alternatives:

```bash
# Create schema and demo data
php artisan migrate --seed

# Reset and re-seed only when the local data can be discarded
php artisan migrate:fresh --seed

# Import a portable dump
mysql -u root --default-character-set=utf8mb4 haulora < sql/haulora.sql
```

## Demo Accounts

All seeded demo accounts use password `password`:

| Role | Email |
| --- | --- |
| Admin | `admin@haulora.io` |
| Fleet Manager | `fleet@haulora.io` |
| Dispatcher | `dispatcher@haulora.io` |
| Driver | `driver@haulora.io` |

The seed creates 6 EU/US depots, 30 vehicles, 20 drivers, 100 shipments and 300 freight units.

## API Overview

The API base URL is `/api/v1`. Except for health, authentication and GPS ingestion endpoints, routes use Sanctum authentication and API throttling.

| Resource group | Main operations |
| --- | --- |
| Leads (public) | Demo requests and newsletter signups (`POST /api/v1/leads`) |
| Auth | Login, logout, current user, forgot/reset password |
| Dashboard | KPIs, shipment status, weekly shipments (all support `?region=EU|US`), activity and alerts |
| Vehicles | CRUD, documents, trips, maintenance, fuel, telemetry and next-service metadata |
| Drivers | CRUD, trips, hours of service and violation resolution (`PATCH /drivers/{id}/violations/{violation}/resolve`) |
| Shipments & Locations | CRUD (with dynamic city/address location resolution), `GET /locations`, status, timeline, documents (`POST /shipments/{id}/documents`), proof of delivery and freight units |
| Dispatch | Board (with live conflict detection), assignment, movement and resend-to-driver |
| Load planning | Bay layouts, load plans, assignments, balance, clear and duplicate |
| Tracking | Live vehicles, history and API-key authenticated GPS ingest |
| Geofences | CRUD |
| Maintenance | Work orders, maintenance schedules, calendar, reminders and costs |
| Fuel | Fuel-log CRUD, cost-per-km and anomalies |
| Reports | Utilization, on-time rate, cost breakdown, rankings (`?region=EU|US`) and exports |
| Settings | Company, depots, users/roles and notification rules |

List endpoints support Laravel QueryFilter conventions:

```text
?q=search
&sort=-created_at
&page=1
&per_page=25
&filter[status]=in_transit
&filter[depot_id]=1
```

API responses use Laravel JSON resources with `data`, optional `meta`, and optional `links`. Validation and domain conflicts return structured HTTP errors suitable for the frontend Axios interceptor.

GPS devices should send:

```text
POST /api/v1/tracking/positions
Header: X-GPS-API-Key: <GPS_INGEST_API_KEY>
```

## Authentication and Authorization

`POST /api/v1/auth/login` returns a Sanctum bearer token. The frontend stores it in its persistent auth store and sends it through the Axios Authorization interceptor.

Roles:

- `admin`
- `fleet_manager`
- `dispatcher`
- `driver`

The permission model maps frontend permissions such as `fleet:view` and `reports:export` to Spatie dot permissions such as `vehicles.view` and `reports.export`. Route-level `ProtectedRoute` guards and backend policies both enforce access.

The frontend demo role switcher is only intended for UI/RBAC preview. In live mode, role switching uses actual demo credentials and backend authorization.

## Data and Domain Model

```mermaid
erDiagram
    USER ||--o| DRIVER : profile
    DEPOT ||--o{ VEHICLE : houses
    DEPOT ||--o{ DRIVER : based-at
    VEHICLE ||--o| BAY_LAYOUT : uses
    VEHICLE ||--o{ LOAD_PLAN : planned-for
    VEHICLE ||--o{ GPS_POSITION : emits
    VEHICLE ||--o{ FUEL_LOG : consumes
    VEHICLE ||--o{ WORK_ORDER : requires
    DRIVER ||--o{ DISPATCH_ASSIGNMENT : receives
    SHIPMENT ||--o{ FREIGHT_UNIT : contains
    SHIPMENT ||--o{ PROOF_OF_DELIVERY : confirms
    SHIPMENT }o--|| LOCATION : origin
    SHIPMENT }o--|| LOCATION : destination
    LOAD_PLAN ||--o{ LOAD_PLAN_ASSIGNMENT : includes
```

Core models include users, depots, locations, vehicles, bay layouts, load plans, drivers, shipments, freight units, proof of delivery, dispatch assignments, GPS positions, maintenance schedules, work orders, fuel logs, geofences, alerts and notification rules.

The backend also maintains `vehicle_latest_positions` for O(1) live vehicle lookups and `gps_positions` for position history and queued batch ingestion.

## Realtime Behavior

The backend defines Reverb broadcast events for:

- Vehicle position updates
- Dispatch board updates
- Alerts
- Shipment status changes

Private broadcast channels are authorized in `backend/routes/channels.php`.

At present, the frontend active live update mechanism is TanStack Query polling every 10 seconds. The Reverb bridge is scaffolded in `src/lib/realtime.ts`; WebSocket subscription wiring can be enabled with `laravel-echo` and `pusher-js` plus `VITE_REVERB_ENABLED=true`.

## Commands and Validation

### Frontend

```bash
pnpm dev
pnpm run typecheck
pnpm run build
pnpm run preview
```

The production build runs `tsc -b` before Vite compilation.

### Backend

```bash
php artisan serve
php artisan migrate --seed
php artisan route:list --path=api/v1
php artisan test
./vendor/bin/pint --test
./vendor/bin/pint
php artisan reverb:start
php artisan queue:work database --tries=3
php artisan schedule:work
php artisan haulora:run-compliance-checks
```

The compliance command checks daily operational exceptions such as expiring documents and maintenance/fuel concerns. It is scheduled for 06:00 and uses an overlap lock.

`php artisan test` runs against an isolated in-memory SQLite database (configured in `backend/phpunit.xml`), so running tests never modifies your local MySQL `haulora` database.

## Production Considerations

- Set `APP_ENV=production`, `APP_DEBUG=false` and a strong `APP_KEY`.
- Replace local MySQL and demo credentials with managed secrets.
- Configure a production queue worker, cache and scheduler supervisor.
- Use HTTPS and matching CORS/Stateful-domain settings.
- Configure the Reverb host, TLS certificates and private channel authentication.
- Protect the GPS ingest key as a device/secret credential.
- Add object storage for vehicle documents and proof-of-delivery attachments.
- Use signed URLs or private storage for compliance documents.
- Set backups and retention policies for MySQL, GPS history and audit logs.
- Configure logging, metrics and alerts for queue, API, database and Reverb health.
- Run migrations with a deployment process that supports safe rollbacks.

## Troubleshooting

### Frontend cannot reach the backend

Confirm `VITE_API_URL` and that Laravel is listening on port 8000:

```bash
curl http://127.0.0.1:8000/api/v1/health
```

Restart Vite after any environment-file change.

### Database connection fails

Verify the MySQL service and `DB_*` values, then test:

```bash
cd backend
php artisan migrate:status
```

### Unauthorized or logged-out repeatedly

- Confirm the bearer token exists after login.
- Confirm the token belongs to the same backend and database.
- Confirm the user has the required Spatie roles and permissions.
- Confirm CORS and Sanctum stateful domains for browser access.

### Queue or scheduled jobs do not run

The default queue connection is `database`. Start a worker and scheduler:

```bash
php artisan queue:work database --tries=3
php artisan schedule:work
```

### Reverb does not connect

Verify matching values in `backend/.env` and the frontend `.env`, start `php artisan reverb:start`, and ensure ports 8080 and 8000 are permitted through local firewalls.

### Reset local demo data

```bash
cd backend
php artisan migrate:fresh --seed
```

This is destructive for local MySQL data and should not be used on production.

# waygrid-fleet-logistics-os
