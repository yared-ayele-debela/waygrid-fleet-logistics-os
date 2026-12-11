-- ============================================================================
-- Haulora Fleet Management — MySQL 8 / phpMyAdmin Bootstrap Script
-- ============================================================================
-- 1. Import this file in phpMyAdmin (or run in MySQL CLI) to create the
--    `haulora` database with utf8mb4_unicode_ci collation and InnoDB defaults.
-- 2. Then run `php artisan migrate --seed` inside `backend/` to create all
--    tables (including jobs, cache, cache_locks, sessions, personal_access_tokens,
--    gps_positions, and vehicle_latest_positions) and populate the demo dataset.
-- 3. To snapshot your seeded database for sharing or re-importing later:
--    mysqldump -u root --default-character-set=utf8mb4 haulora > sql/haulora.sql
--    (or use phpMyAdmin -> haulora -> Export -> Quick -> SQL -> Save as sql/haulora.sql)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `haulora`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `haulora`;

SET NAMES utf8mb4;
SET default_storage_engine = InnoDB;
