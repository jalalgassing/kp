-- =====================================================================
-- Database Parakarsa (Koperasi Digital) - TAHAP 1: Akun & Login
-- Cocok untuk MySQL / MariaDB bawaan XAMPP (phpMyAdmin)
--
-- Cara pakai:
--   1. Start Apache + MySQL di XAMPP Control Panel
--   2. Buka http://localhost/phpmyadmin
--   3. Tab "Import" -> pilih file ini -> klik "Go/Kirim"
--      (atau tab "SQL" lalu paste seluruh isi file ini)
-- =====================================================================

CREATE DATABASE IF NOT EXISTS koperasi_parakarsa
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE koperasi_parakarsa;

-- ---------------------------------------------------------------------
-- Tabel users
-- Dipakai oleh halaman Daftar (/daftar) dan Masuk (/masuk)
--
--   Form Daftar : fullName, identifier (NIK/NIB), address, businessType (opsional), password
--   Form Masuk  : identifier + password
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,

  -- Data dari form Daftar
  full_name       VARCHAR(150)    NOT NULL,
  identifier      VARCHAR(20)     NOT NULL,            -- NIK (16 digit) atau NIB (13 digit)
  identifier_type ENUM('NIK','NIB') NOT NULL,          -- diisi backend dari panjang identifier
  address         TEXT            NOT NULL,
  business_type   VARCHAR(100)    NULL,                -- jenis usaha (opsional, diisi di Daftar/Profil)
  email           VARCHAR(150)    NULL,                -- untuk reset password

  -- Jangan PERNAH simpan password asli. Isinya hash bcrypt (~60 karakter).
  password_hash   VARCHAR(255)    NOT NULL,

  -- PIN pemulihan 6 digit (dibuat saat Daftar) untuk "Lupa password". Disimpan sebagai hash bcrypt.
  recovery_pin_hash   VARCHAR(255)      NULL,
  pin_failed_attempts TINYINT UNSIGNED  NOT NULL DEFAULT 0,  -- PIN salah berturut-turut
  pin_locked_until    DATETIME          NULL,                -- akun dikunci sampai waktu ini

  -- Hak akses di aplikasi
  role            ENUM('admin','pengurus','anggota') NOT NULL DEFAULT 'anggota',
  -- Label yang tampil di UI (sekarang hardcode "Ketua Koperasi" di AuthContext)
  jabatan         VARCHAR(100)    NULL,

  is_active       TINYINT(1)      NOT NULL DEFAULT 1,  -- 0 = akun dinonaktifkan
  last_login_at   DATETIME        NULL,
  password_changed_at DATETIME    NULL,                -- token login lama batal setelah password diganti
  created_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  -- UNIQUE: satu NIK/NIB hanya boleh punya satu akun
  UNIQUE KEY uq_users_identifier (identifier),

  -- Pastikan identifier hanya angka dan panjangnya sesuai tipe
  CONSTRAINT chk_users_identifier CHECK (
    identifier REGEXP '^[0-9]+$'
    AND (
      (identifier_type = 'NIK' AND CHAR_LENGTH(identifier) = 16) OR
      (identifier_type = 'NIB' AND CHAR_LENGTH(identifier) = 13)
    )
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Catatan:
--  * identifier sengaja VARCHAR (bukan angka) supaya angka 0 di depan
--    tidak hilang dan tidak terpotong.
--  * Belum ada data awal. Akun demo dibuat dari backend (tahap 2)
--    karena hash bcrypt harus dibuat oleh kode, bukan diketik manual.
--  * Tahap berikutnya (nanti): tabel members / member_cards, dll.
-- ---------------------------------------------------------------------

-- ---------------------------------------------------------------------
-- Tabel password_resets: link "Lupa password" (berlaku 30 menit, sekali pakai).
-- Yang disimpan hanya HASH token, bukan token aslinya.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS password_resets (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64)        NOT NULL,
  expires_at DATETIME        NOT NULL,
  used_at    DATETIME        NULL,
  created_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_resets_token (token_hash),
  KEY idx_resets_user (user_id),
  CONSTRAINT fk_resets_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
