-- CVE terbaru: pemberitahuan keamanan Ubuntu (USN) yang diambil berkala, dan daftar paket terpasang tiap server untuk dicocokkan.
CREATE TABLE usn_notice (
  id text NOT NULL,
  release text NOT NULL,
  title text NOT NULL,
  published bigint NOT NULL,
  cves jsonb NOT NULL DEFAULT '[]',
  packages jsonb NOT NULL DEFAULT '[]',   -- [{name: paket sumber, version: versi perbaikan}]
  PRIMARY KEY (id, release)
);
CREATE INDEX usn_notice_recent ON usn_notice (release, published DESC);

CREATE TABLE usn_server (
  server_id integer PRIMARY KEY REFERENCES servers(id) ON DELETE CASCADE,
  release text NOT NULL,
  kernel text,
  pkgs jsonb,                             -- {paket sumber: versi terpasang}; null bila belum pernah berhasil dibaca
  ts bigint,
  error text,
  needs integer NOT NULL DEFAULT 0,       -- jumlah pemberitahuan yang menimpa server ini pada pengecekan terakhir
  notified jsonb NOT NULL DEFAULT '[]'    -- id USN yang sudah pernah dikabarkan untuk server ini
);
