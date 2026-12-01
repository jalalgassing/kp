// Tes pengaturan email tanpa harus lewat alur "Lupa password".
// Cara pakai (di folder server):
//   npm run test-email                      -> kirim ke SMTP_USER sendiri
//   npm run test-email -- tujuan@gmail.com  -> kirim ke alamat lain
import "dotenv/config";
import { getTransport } from "./mailer.js";

if (!process.env.SMTP_HOST) {
  console.log("✗ SMTP_HOST di file server/.env masih kosong, jadi email belum aktif.");
  console.log("  Isi SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, dan MAIL_FROM, lalu jalankan ulang perintah ini.");
  process.exit(1);
}

const to = process.argv[2] || process.env.SMTP_USER;
if (!to) {
  console.log("✗ Tidak ada alamat tujuan. Isi SMTP_USER di .env atau tulis: npm run test-email -- tujuan@gmail.com");
  process.exit(1);
}

try {
  const transport = await getTransport();
  await transport.verify();
  console.log(`✓ Terhubung dan berhasil login ke ${process.env.SMTP_HOST}.`);

  await transport.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject: "Tes email Parakarsa",
    text: "Kalau kamu menerima email ini, pengaturan email backend Parakarsa sudah benar.",
  });
  console.log(`✓ Email tes terkirim ke ${to}. Cek inbox (dan folder spam).`);
} catch (err) {
  console.error("✗ Gagal:", err.message);
  if (err.code === "EAUTH") {
    console.error("  → Email atau password salah. Untuk Gmail harus pakai App Password (bukan password biasa),");
    console.error("    dan Verifikasi 2 Langkah harus aktif. Tulis SMTP_PASS tanpa tanda kutip.");
  } else if (["ECONNECTION", "ETIMEDOUT", "ESOCKET", "EDNS"].includes(err.code)) {
    console.error("  → Tidak bisa terhubung ke server email. Cek SMTP_HOST/SMTP_PORT dan koneksi internet.");
  }
  process.exit(1);
}
