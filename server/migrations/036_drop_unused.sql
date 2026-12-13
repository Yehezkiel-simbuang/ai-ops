-- Pembersihan: fitur yang sudah dihapus dari aplikasi (lab arsitektur, dokumentasi/inventaris server).
-- Kolom purpose, environment, tags, dan location di servers tetap dipakai (Monitor dan Server).
DROP TABLE IF EXISTS lab_designs;
DROP TABLE IF EXISTS server_dependencies;
DROP TABLE IF EXISTS server_services;
DROP TABLE IF EXISTS server_addresses;
ALTER TABLE servers DROP COLUMN IF EXISTS owner, DROP COLUMN IF EXISTS runbook, DROP COLUMN IF EXISTS facts, DROP COLUMN IF EXISTS facts_at, DROP COLUMN IF EXISTS doc_updated;
