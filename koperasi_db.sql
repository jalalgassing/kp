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
  ai_quota            INT UNSIGNED      NULL,                -- kuota AI bulanan khusus anggota ini (NULL = ikut standar)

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

-- ---------------------------------------------------------------------
-- Tabel admin_logs: catatan tindakan admin (siapa melakukan apa ke siapa).
-- Nama disimpan juga (snapshot) supaya log tetap terbaca walau data berubah.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS admin_logs (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  admin_id    BIGINT UNSIGNED NULL,
  admin_name  VARCHAR(150)    NOT NULL,
  target_id   BIGINT UNSIGNED NULL,
  target_name VARCHAR(150)    NULL,
  action      VARCHAR(40)     NOT NULL,   -- ubah_peran, aktifkan, nonaktifkan, ubah_jabatan, buka_kunci, reset_password
  detail      VARCHAR(255)    NULL,
  created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_admin_logs_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- HAKI Studio: katalog layanan (dikelola admin) + pengajuan anggota
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS haki_services (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name        VARCHAR(150) NOT NULL,
  tag         ENUM('Merek','Hak Cipta','Desain Industri','Paten') NOT NULL,
  duration    VARCHAR(60)  NOT NULL,
  price       INT UNSIGNED NOT NULL,                 -- rupiah
  badge       VARCHAR(40)  NULL,
  tone        ENUM('green','amber','teal','navy') NOT NULL DEFAULT 'green',
  description TEXT         NOT NULL,
  includes    TEXT         NOT NULL,                 -- satu poin per baris
  is_active   TINYINT(1)   NOT NULL DEFAULT 1,
  sort_order  INT          NOT NULL DEFAULT 0,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS haki_applications (
  id         INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  user_id    BIGINT UNSIGNED NOT NULL,
  service_id INT UNSIGNED    NOT NULL,
  title      VARCHAR(200)    NOT NULL,               -- nama merek / judul karya yang diajukan
  notes      TEXT            NULL,
  contact    VARCHAR(100)    NULL,                   -- WA / email yang bisa dihubungi admin
  status     ENUM('diajukan','pemeriksaan','pengumuman','terbit','ditolak') NOT NULL DEFAULT 'diajukan',
  admin_note VARCHAR(500)    NULL,                   -- catatan admin yang terlihat oleh anggota
  created_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_haki_app_user (user_id),
  KEY idx_haki_app_status (status),
  CONSTRAINT fk_haki_app_user    FOREIGN KEY (user_id)    REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_haki_app_service FOREIGN KEY (service_id) REFERENCES haki_services (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Shared Workforce: talent (dikelola admin) + permintaan diskusi anggota
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS talents (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name       VARCHAR(100) NOT NULL,
  role       VARCHAR(100) NOT NULL,
  tag        ENUM('Designer','Legal Team','Accountant','Programming') NOT NULL,
  price      INT UNSIGNED NOT NULL,                  -- rupiah
  price_unit VARCHAR(20)  NOT NULL DEFAULT 'Project',
  experience VARCHAR(60)  NOT NULL,
  bio        TEXT         NOT NULL,
  skills     TEXT         NOT NULL,                  -- satu skill per baris
  photo_key  VARCHAR(40)  NULL,                      -- foto bawaan aplikasi (data awal)
  photo_url  VARCHAR(500) NULL,                      -- atau alamat foto https
  is_active  TINYINT(1)   NOT NULL DEFAULT 1,
  sort_order INT          NOT NULL DEFAULT 0,
  created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS talent_inquiries (
  id         INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  user_id    BIGINT UNSIGNED NOT NULL,
  talent_id  INT UNSIGNED    NOT NULL,
  message    TEXT            NOT NULL,
  contact    VARCHAR(100)    NOT NULL,               -- WA / email yang bisa dihubungi admin
  status     ENUM('baru','dihubungi','selesai') NOT NULL DEFAULT 'baru',
  admin_note VARCHAR(500)    NULL,
  created_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_inquiry_user (user_id),
  KEY idx_inquiry_status (status),
  CONSTRAINT fk_inquiry_user   FOREIGN KEY (user_id)   REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_inquiry_talent FOREIGN KEY (talent_id) REFERENCES talents (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Hati/favorit anggota (talent & layanan HAKI)
CREATE TABLE IF NOT EXISTS favorites (
  user_id    BIGINT UNSIGNED NOT NULL,
  kind       ENUM('talent','haki') NOT NULL,
  ref_id     INT UNSIGNED    NOT NULL,
  created_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, kind, ref_id),
  CONSTRAINT fk_fav_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- AI Generative Studio: pengaturan + catatan pemakaian (isi percakapan TIDAK disimpan)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS app_settings (
  setting_key   VARCHAR(60)  NOT NULL,
  setting_value VARCHAR(255) NOT NULL,
  PRIMARY KEY (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_usage (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     BIGINT UNSIGNED NOT NULL,
  output_type VARCHAR(30)     NOT NULL,
  model       VARCHAR(60)     NOT NULL,
  tokens_in   INT UNSIGNED    NULL,
  tokens_out  INT UNSIGNED    NULL,
  created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_ai_usage_user_month (user_id, created_at),
  CONSTRAINT fk_ai_usage_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO app_settings (setting_key, setting_value) VALUES
  ('ai_enabled', '1'),
  ('ai_monthly_quota', '30');

-- ---------------------------------------------------------------------
-- Data awal (hanya diisi kalau tabelnya masih kosong)
-- ---------------------------------------------------------------------
INSERT INTO haki_services (name, tag, duration, price, badge, tone, description, includes, sort_order)
SELECT * FROM (
  SELECT 'Pendaftaran Merek Dagang' AS name, 'Merek' AS tag, '± 12–18 Bulan' AS duration, 1800000 AS price, 'Paling Dicari' AS badge, 'green' AS tone,
         'Lindungi nama, logo, dan identitas produk usaha Anda agar tidak dipakai atau ditiru pihak lain.' AS description,
         CONCAT_WS(CHAR(10), 'Pengecekan ketersediaan merek', 'Pengisian & pengajuan formulir DJKI', 'Pemantauan status pemeriksaan', 'Pendampingan tanggapan substantif') AS includes, 1 AS sort_order
  UNION ALL SELECT 'Pencatatan Hak Cipta', 'Hak Cipta', '± 1–2 Bulan', 650000, 'Cepat', 'amber',
         'Catatkan karya seperti desain kemasan, ilustrasi, konten, buku, dan perangkat lunak sebagai bukti kepemilikan.',
         CONCAT_WS(CHAR(10), 'Penyusunan uraian ciptaan', 'Unggah berkas karya', 'Pembayaran PNBP dibantu tim', 'Surat pencatatan resmi'), 2
  UNION ALL SELECT 'Pendaftaran Desain Industri', 'Desain Industri', '± 8–12 Bulan', 2400000, NULL, 'teal',
         'Amankan bentuk, pola, atau konfigurasi produk Anda yang punya nilai estetika dan dapat diproduksi massal.',
         CONCAT_WS(CHAR(10), 'Penyiapan gambar & uraian desain', 'Pengajuan ke DJKI', 'Pemantauan pemeriksaan formal', 'Sertifikat desain industri'), 3
  UNION ALL SELECT 'Paten Sederhana', 'Paten', '± 18–24 Bulan', 4500000, NULL, 'navy',
         'Perlindungan untuk inovasi produk atau alat yang baru dan punya nilai guna praktis bagi usaha Anda.',
         CONCAT_WS(CHAR(10), 'Konsultasi kelayakan invensi', 'Penyusunan deskripsi & klaim', 'Pengajuan & pemantauan', 'Pendampingan legal tim ahli'), 4
) seed WHERE NOT EXISTS (SELECT 1 FROM haki_services);

INSERT INTO talents (name, role, tag, price, price_unit, experience, bio, skills, photo_key, sort_order)
SELECT * FROM (
  SELECT 'Adit Putranto' AS name, 'Product Designer' AS role, 'Designer' AS tag, 1000000 AS price, 'Project' AS price_unit, '1+ Year Experience' AS experience,
         'Fokus membantu UMKM membangun identitas visual dan kemasan produk yang terlihat profesional, dari label produk sampai desain katalog digital.' AS bio,
         CONCAT_WS(CHAR(10), 'Packaging Design', 'Branding', 'Adobe Illustrator', 'Figma') AS skills, 'adit' AS photo_key, 1 AS sort_order
  UNION ALL SELECT 'Yusio Iando', 'Junior Legal Counsel', 'Legal Team', 8000000, 'Project', '10+ Year Experience',
         'Berpengalaman mendampingi koperasi dan UMKM dalam penyusunan kontrak kerja sama, perizinan usaha, dan pendaftaran badan hukum.',
         CONCAT_WS(CHAR(10), 'Kontrak Bisnis', 'Perizinan Usaha', 'Mediasi', 'Badan Hukum'), 'yusio', 2
  UNION ALL SELECT 'Grace', 'Accountant Staff', 'Accountant', 6000000, 'Project', '5+ Year Experience',
         'Membantu pembukuan, laporan keuangan bulanan, dan perhitungan pajak UMKM agar lebih rapi dan sesuai standar akuntansi.',
         CONCAT_WS(CHAR(10), 'Pembukuan', 'Laporan Keuangan', 'Pajak UMKM', 'Excel/Spreadsheet'), 'grace', 3
  UNION ALL SELECT 'Sumia adi', 'Product designer', 'Designer', 3000000, 'Project', '1+ Year Experience',
         'Terbiasa membuat sketsa dan ilustrasi desain produk fashion, mulai dari konsep awal hingga siap dipresentasikan ke klien.',
         CONCAT_WS(CHAR(10), 'Fashion Illustration', 'Sketching', 'Procreate', 'Mood Board'), 'sumia', 4
) seed WHERE NOT EXISTS (SELECT 1 FROM talents);
