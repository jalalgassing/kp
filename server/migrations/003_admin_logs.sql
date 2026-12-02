-- Jalankan SEKALI di phpMyAdmin (pilih database koperasi_parakarsa -> tab SQL).
-- Tabel catatan tindakan admin.
USE koperasi_parakarsa;

CREATE TABLE IF NOT EXISTS admin_logs (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  admin_id    BIGINT UNSIGNED NULL,
  admin_name  VARCHAR(150)    NOT NULL,
  target_id   BIGINT UNSIGNED NULL,
  target_name VARCHAR(150)    NULL,
  action      VARCHAR(40)     NOT NULL,
  detail      VARCHAR(255)    NULL,
  created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_admin_logs_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
