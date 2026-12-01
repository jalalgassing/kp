// Membuat 1 akun demo (opsional): npm run seed
import "dotenv/config";
import bcrypt from "bcryptjs";
import { pool } from "./db.js";

const DEMO = {
  fullName: "Andika Putra",
  identifier: "3201010101010001", // NIK 16 digit
  password: "Parakarsa123",
  address: "Jl. Contoh No. 1, Jakarta",
  role: "pengurus",
  jabatan: "Ketua Koperasi",
};

const hash = await bcrypt.hash(DEMO.password, 10);
const [r] = await pool.query(
  `INSERT INTO users (full_name, identifier, identifier_type, address, password_hash, role, jabatan)
   VALUES (?, ?, 'NIK', ?, ?, ?, ?)
   ON DUPLICATE KEY UPDATE full_name = VALUES(full_name)`,
  [DEMO.fullName, DEMO.identifier, DEMO.address, hash, DEMO.role, DEMO.jabatan]
);
console.log(r.affectedRows === 1 ? "✓ Akun demo dibuat." : "✓ Akun demo sudah ada.");
console.log(`  NIK      : ${DEMO.identifier}\n  Password : ${DEMO.password}`);
await pool.end();
