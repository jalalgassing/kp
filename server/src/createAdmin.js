// Membuat 1 akun ADMIN khusus (terpisah dari akun anggota biasa).
// Cara pakai (di folder server):   npm run create-admin
//
// Password dan PIN dibuat ACAK oleh program lalu ditampilkan SEKALI di terminal.
// Catat/simpan, lalu ganti password-nya setelah masuk (menu Profil Saya).
//
// Pilihan (opsional):
//   npm run create-admin -- --nik=9999999999999999 --nama="Admin Koperasi"
//   npm run create-admin -- --reset      -> buat ulang password & PIN admin yang sudah ada
import "dotenv/config";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { pool } from "./db.js";

const arg = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3).trim() : fallback;
};
const reset = process.argv.includes("--reset");

const identifier = arg("nik", "9999999999999999"); // NIK/NIB khusus untuk login admin
const fullName = arg("nama", "Administrator");

if (!/^(\d{16}|\d{13})$/.test(identifier)) {
  console.log("✗ --nik harus 16 digit (NIK) atau 13 digit (NIB), angka saja.");
  process.exit(1);
}

const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"; // tanpa huruf/angka yang mirip
const password = Array.from({ length: 12 }, () => CHARS[crypto.randomInt(CHARS.length)]).join("");
const pin = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
const [passwordHash, pinHash] = await Promise.all([bcrypt.hash(password, 10), bcrypt.hash(pin, 10)]);

const [rows] = await pool.query("SELECT id, role FROM users WHERE identifier = ? LIMIT 1", [identifier]);

if (rows[0] && !reset) {
  console.log(`✗ Akun dengan NIK/NIB ${identifier} sudah ada (peran: ${rows[0].role}).`);
  console.log("  Kalau lupa password-nya, buat ulang dengan: npm run create-admin -- --reset");
  process.exit(1);
}

if (rows[0]) {
  await pool.query(
    `UPDATE users SET role = 'admin', is_active = 1, password_hash = ?, recovery_pin_hash = ?,
            password_changed_at = ?, pin_failed_attempts = 0, pin_locked_until = NULL WHERE id = ?`,
    [passwordHash, pinHash, new Date(Math.floor(Date.now() / 1000) * 1000), rows[0].id]
  );
} else {
  await pool.query(
    `INSERT INTO users (full_name, identifier, identifier_type, address, password_hash, recovery_pin_hash, role, jabatan)
     VALUES (?, ?, ?, 'Kantor Koperasi', ?, ?, 'admin', 'Administrator')`,
    [fullName, identifier, identifier.length === 16 ? "NIK" : "NIB", passwordHash, pinHash]
  );
}

console.log(`\n✓ Akun admin ${rows[0] ? "diperbarui" : "dibuat"}. CATAT SEKARANG (tidak akan ditampilkan lagi):\n`);
console.log(`  NIK/NIB       : ${identifier}`);
console.log(`  Password      : ${password}`);
console.log(`  PIN pemulihan : ${pin}`);
console.log("\n  Masuk lewat halaman Masuk seperti biasa, lalu ganti password di menu Profil Saya.\n");
await pool.end();
