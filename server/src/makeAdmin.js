// Menjadikan akun yang SUDAH terdaftar sebagai admin.
// Cara pakai (di folder server):  npm run make-admin -- 3201010101010001
// (angka di belakang = NIK/NIB akun tersebut)
import "dotenv/config";
import { pool } from "./db.js";

const identifier = (process.argv[2] || "").trim();
if (!/^(\d{16}|\d{13})$/.test(identifier)) {
  console.log("✗ Tulis NIK (16 digit) atau NIB (13 digit) akun yang mau dijadikan admin.");
  console.log("  Contoh: npm run make-admin -- 3201010101010001");
  process.exit(1);
}

const [rows] = await pool.query("SELECT id, full_name, role FROM users WHERE identifier = ? LIMIT 1", [identifier]);
if (!rows[0]) {
  console.log("✗ Akun dengan NIK/NIB itu belum terdaftar. Daftar dulu lewat halaman Daftar, lalu jalankan perintah ini lagi.");
  process.exit(1);
}

await pool.query("UPDATE users SET role = 'admin', is_active = 1 WHERE id = ?", [rows[0].id]);
console.log(`✓ ${rows[0].full_name} sekarang berperan admin (sebelumnya: ${rows[0].role}).`);
console.log("  Minta dia keluar lalu masuk lagi supaya menu Admin muncul.");
await pool.end();
