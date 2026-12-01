// Membuat 1 akun demo (opsional): npm run seed
import "dotenv/config";
import bcrypt from "bcryptjs";
import { pool } from "./db.js";

const DEMO = {
  fullName: "Andika Putra",
  identifier: "3201010101010001", // NIK 16 digit
  password: "Parakarsa123",
  recoveryPin: "123456", // PIN pemulihan demo
  address: "Jl. Contoh No. 1, Jakarta",
  role: "pengurus",
  jabatan: "Ketua Koperasi",
};

const hash = await bcrypt.hash(DEMO.password, 10);
const pinHash = await bcrypt.hash(DEMO.recoveryPin, 10);
const [r] = await pool.query(
  `INSERT INTO users (full_name, identifier, identifier_type, address, password_hash, recovery_pin_hash, role, jabatan)
   VALUES (?, ?, 'NIK', ?, ?, ?, ?, ?)
   ON DUPLICATE KEY UPDATE full_name = VALUES(full_name)`,
  [DEMO.fullName, DEMO.identifier, DEMO.address, hash, pinHash, DEMO.role, DEMO.jabatan]
);
console.log(r.affectedRows === 1 ? "✓ Akun demo dibuat." : "✓ Akun demo sudah ada.");
console.log(`  NIK      : ${DEMO.identifier}\n  Password : ${DEMO.password}\n  PIN      : ${DEMO.recoveryPin}`);
await pool.end();
