# Waygrid REST API Backend (Laravel 11 / PHP 8.3 — Local MySQL, No Docker / No Redis)

Production-grade REST API backend for **Waygrid — Fleet Management & Logistics Operations Platform**, designed to run locally on **PHP 8.3+, Composer, and MySQL 8 managed via phpMyAdmin (XAMPP / Laragon / WAMP / LAMPP)** with **zero Docker and zero Redis dependencies**.

## Tech Stack
- **Laravel 11** + **PHP 8.3+** + **MySQL 8** (InnoDB + `utf8mb4_unicode_ci`)
- **Database-backed Infrastructure**: `QUEUE_CONNECTION=database`, `CACHE_STORE=database`, `SESSION_DRIVER=database` (includes `jobs`, `cache`, `cache_locks`, `sessions`, and `personal_access_tokens` migrations)
- **Live Map Storage (No Redis)**: Latest vehicle position is upserted directly into `vehicle_latest_positions` (`vehicle_id` unique) for instant O(1) live map queries, while historical breadcrumbs are batch-inserted into `gps_positions` (indexed on `(vehicle_id, recorded_at)`) via the queued `StoreGpsPositionsBatchJob`
- **Authentication**: Laravel Sanctum stateless Bearer tokens (`api/*` exempted from CSRF token verification in `bootstrap/app.php`) + API-key auth (`X-GPS-API-Key`) for GPS telemetry ingest + public rate-limited `POST /api/v1/leads` for marketing demo/newsletter forms
- **RBAC & Audit**: `spatie/laravel-permission` (`admin`, `dispatcher`, `fleet_manager`, `driver`), per-model Policies, and `spatie/laravel-activitylog`
- **Realtime Broadcasting**: Laravel Reverb (`REVERB_SCALING_ENABLED=false`, no Redis required)
- **Exports & OpenAPI**: `maatwebsite/excel` (CSV), `barryvdh/laravel-dompdf` (PDF), `dedoc/scramble` at `/docs`
- **Testing & Formatting**: Pest 3 + Laravel Pint

---

## Local Setup (XAMPP / Laragon / WAMP / LAMPP + phpMyAdmin)

### 1. Create the Database in phpMyAdmin
1. Start **Apache** and **MySQL** in XAMPP / Laragon / WAMP / LAMPP and open **phpMyAdmin** (`http://localhost/phpmyadmin`).
2. Click **New** in the left sidebar.
3. Enter database name: `haulora`.
4. Select collation: **`utf8mb4_unicode_ci`** and click **Create** *(alternatively, import [`sql/haulora.sql`](./sql/haulora.sql) via the **Import** tab)*.

### 2. Configure `.env` and Install Dependencies

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
```

Verify your `.env` matches your local MySQL credentials (default XAMPP/Laragon/WAMP settings):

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
```

### 3. Run Migrations & Seeders

```bash
php artisan migrate --seed
```

This creates all 30+ InnoDB `utf8mb4` tables (including `jobs`, `cache`, `cache_locks`, `sessions`, `personal_access_tokens`, `gps_positions`, `vehicle_latest_positions`, `shipment_documents`, and `leads`) and seeds **6 EU/US depots, 30 vehicles, 20 drivers, 100 shipments, 300 freight units** (`NYK-LDN`, `CHI-DAL`, `LAX-SEA`, `MIA-ATL`, `DEN-PHX`, `SLO_MADRID`, `SLO_BERLIN`), **300 GPS history points**, **30 latest positions**, **60 fuel logs**, and **18 work orders**.

---

## Exporting & Re-Importing `sql/haulora.sql` (phpMyAdmin)

Once `php artisan migrate --seed` has populated your local `haulora` database, you can export a portable SQL dump to [`sql/haulora.sql`](./sql/haulora.sql):

- **Via phpMyAdmin**: Select the `haulora` database → **Export** tab → Format **SQL** → click **Export** and save as `backend/sql/haulora.sql`.
- **Via CLI (`mysqldump`)**:
  ```bash
  mysqldump -u root --default-character-set=utf8mb4 haulora > sql/haulora.sql
  ```

### How to Re-Import `sql/haulora.sql` Later
1. Open **phpMyAdmin** → select (or recreate) the `haulora` database with collation `utf8mb4_unicode_ci`.
2. If resetting an existing database, select all tables → **With selected: Drop** (or run `DROP DATABASE haulora; CREATE DATABASE haulora CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`).
3. Open the **Import** tab → choose `backend/sql/haulora.sql` → click **Import**.
4. *(Or from terminal)*:
   ```bash
   mysql -u root --default-character-set=utf8mb4 haulora < sql/haulora.sql
   ```

---

## Running Locally

### Option A: Single Command (`composer run dev`)
Starts the HTTP API server, database queue worker, task scheduler, and Reverb WebSocket server concurrently in one terminal:

```bash
composer run dev
```

### Option B: Separate Terminals
Run each process individually if you prefer dedicated terminal panes:

```bash
php artisan serve
php artisan queue:work
php artisan schedule:work
php artisan reverb:start
```

- **API Base URL**: `http://127.0.0.1:8000/api/v1`
- **OpenAPI Docs (Scramble)**: `http://127.0.0.1:8000/docs`
- **Reverb WebSockets**: `ws://127.0.0.1:8080`

---

## Seeded Demo Accounts (`password` for all)

| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@haulora.io` | `password` |
| **Fleet Manager** | `fleet@haulora.io` | `password` |
| **Dispatcher** | `dispatcher@haulora.io` | `password` |
| **Driver** | `driver@haulora.io` | `password` |

---

## Testing, Code Style & Scheduled Commands

```bash
# Run Pest feature & unit test suite
php artisan test

# Check / format code style with Laravel Pint
./vendor/bin/pint --test

# Trigger daily compliance & fuel anomaly scan manually
php artisan haulora:run-compliance-checks
```

## Query Conventions & Postman Collection
- Collection endpoints support `?filter[status]=in_transit,delayed`, `?q=search`, `?sort=-scheduled_start`, and `?page=1&per_page=25`.
- Import [`postman/Haulora_API_v1.postman_collection.json`](./postman/Haulora_API_v1.postman_collection.json) into Postman; **Auth → Login** automatically saves `{{token}}`.
