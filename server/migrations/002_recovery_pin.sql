-- Jalankan SEKALI di phpMyAdmin (pilih database koperasi_parakarsa -> tab SQL).
-- Menambah PIN pemulihan (untuk "Lupa password") dan penghitung kunci akun.
USE koperasi_parakarsa;

ALTER TABLE users
  ADD COLUMN recovery_pin_hash   VARCHAR(255) NULL AFTER password_hash,
  ADD COLUMN pin_failed_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER recovery_pin_hash,
  ADD COLUMN pin_locked_until    DATETIME NULL AFTER pin_failed_attempts;
