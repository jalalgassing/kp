import { Router } from "express";
import rateLimit from "express-rate-limit";
import { pool } from "../db.js";
import { toPublicUser } from "../middleware/auth.js";
import { readVerifyToken } from "../utils/memberCard.js";

const router = Router();

const limiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30, // maks 30 pengecekan / menit / IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { valid: false, message: "Terlalu banyak permintaan. Coba lagi sebentar." },
});

// Halaman PUBLIK (tanpa login): hasil scan QR kartu anggota.
// Hanya menampilkan data dasar. NIK/NIB, alamat, dan password TIDAK pernah dikirim.
router.get("/:token", limiter, async (req, res, next) => {
  try {
    const notValid = () => res.status(404).json({ valid: false, message: "Kartu anggota tidak valid." });

    const id = readVerifyToken(req.params.token);
    if (!id) return notValid();

    const [rows] = await pool.query("SELECT * FROM users WHERE id = ? LIMIT 1", [id]);
    if (!rows[0]) return notValid();

    const u = toPublicUser(rows[0]);
    res.set("Cache-Control", "no-store");
    res.json({
      valid: true,
      member: {
        name: u.name,
        memberNumber: u.memberNumber,
        role: u.role,
        status: rows[0].is_active ? "Aktif" : "Tidak aktif",
        joinedAt: u.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
