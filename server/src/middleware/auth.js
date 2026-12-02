import jwt from "jsonwebtoken";
import { pool } from "../db.js";
import { createVerifyToken, memberNumber } from "../utils/memberCard.js";

const ACCESS_LABEL = { admin: "Admin", pengurus: "Pengurus", anggota: "Anggota" };

/** Bentuk user yang dikirim ke frontend (TANPA password_hash). */
export function toPublicUser(row) {
  return {
    id: row.id,
    memberNumber: memberNumber(row),
    verifyToken: createVerifyToken(row.id), // isi QR kartu anggota
    createdAt: row.created_at,
    name: row.full_name,
    identifier: row.identifier,
    identifierType: row.identifier_type,
    address: row.address,
    businessType: row.business_type || "",
    email: row.email || "",
    hasRecoveryPin: Boolean(row.recovery_pin_hash),
    accessRole: row.role,
    // Dipakai UI sebagai label di bawah nama (mis. "Ketua Koperasi").
    role: row.jabatan || ACCESS_LABEL[row.role] || "Anggota",
  };
}

/** Wajib login: baca header "Authorization: Bearer <token>". */
export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: "Belum login." });

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({ message: "Sesi tidak valid atau sudah berakhir. Silakan masuk lagi." });
    }

    const [rows] = await pool.query("SELECT * FROM users WHERE id = ? LIMIT 1", [payload.sub]);
    const user = rows[0];
    if (!user || !user.is_active) {
      return res.status(401).json({ message: "Akun tidak ditemukan atau dinonaktifkan." });
    }
    // Token yang dibuat SEBELUM password diganti/direset tidak berlaku lagi.
    if (user.password_changed_at && payload.iat < Math.floor(new Date(user.password_changed_at).getTime() / 1000)) {
      return res.status(401).json({ message: "Password sudah diganti. Silakan masuk lagi." });
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

/** Batasi endpoint ke peran tertentu (pakai SETELAH requireAuth). Dicek di server, bukan di tampilan. */
export const requireRole =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user?.role) ? next() : res.status(403).json({ message: "Kamu tidak punya akses ke fitur ini." });
