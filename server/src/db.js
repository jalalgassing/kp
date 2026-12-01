import mysql from "mysql2/promise";

export const pool = mysql.createPool({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD ?? "",
  database: process.env.DB_NAME || "koperasi_parakarsa",
  waitForConnections: true,
  connectionLimit: 10,
  charset: "utf8mb4",
});

/** Tambah kolom/tabel baru otomatis kalau database lama belum punya. */
async function ensureColumn(name, ddl) {
  const [cols] = await pool.query("SHOW COLUMNS FROM users LIKE ?", [name]);
  if (cols.length === 0) {
    await pool.query(`ALTER TABLE users ADD COLUMN ${ddl}`);
    console.log(`✓ Kolom '${name}' ditambahkan ke tabel users.`);
  }
}

async function ensureSchema() {
  await ensureColumn("business_type", "business_type VARCHAR(100) NULL AFTER address");
  await ensureColumn("email", "email VARCHAR(150) NULL AFTER business_type");
  await ensureColumn("password_changed_at", "password_changed_at DATETIME NULL AFTER last_login_at");
  await pool.query(`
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

/** Dipanggil saat server start supaya error koneksi langsung terlihat jelas. */
export async function checkConnection() {
  try {
    await pool.query("SELECT 1 FROM users LIMIT 1");
    console.log("✓ Terhubung ke MySQL, tabel 'users' ditemukan.");

    await ensureSchema();
  } catch (err) {
    console.error("\n✗ Gagal terhubung ke database.");
    if (err.code === "ECONNREFUSED") {
      console.error("  → MySQL belum jalan. Buka XAMPP lalu klik Start pada MySQL.");
    } else if (err.code === "ER_BAD_DB_ERROR") {
      console.error("  → Database belum ada. Import file koperasi_db.sql lewat phpMyAdmin.");
    } else if (err.code === "ER_NO_SUCH_TABLE") {
      console.error("  → Tabel 'users' belum ada. Import ulang file koperasi_db.sql.");
    } else if (err.code === "ER_ACCESS_DENIED_ERROR") {
      console.error("  → User/password MySQL salah. Cek DB_USER dan DB_PASSWORD di file .env.");
    } else {
      console.error("  →", err.message);
    }
    process.exit(1);
  }
}
