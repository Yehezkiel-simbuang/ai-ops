-- Laporan korelasi AI antar-server (JSON terbersih: ringkasan, rantai sebab-akibat, langkah pemulihan). Hanya yang terbaru ditampilkan.
CREATE TABLE fleet_reports (id bigserial PRIMARY KEY, ts bigint NOT NULL, text text NOT NULL);
CREATE INDEX fleet_reports_ts ON fleet_reports(ts DESC);
