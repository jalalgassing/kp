// Shared Workforce untuk anggota: lihat talent, kirim permintaan diskusi, pantau permintaan sendiri.
import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { perUserLimiter } from "../utils/limits.js";
import { str, toLines } from "../utils/validate.js";

const router = Router();
router.use(requireAuth);

export const INQUIRY_STATUSES = ["baru", "dihubungi", "selesai"];

export const toTalent = (r) => ({
  id: r.id,
  name: r.name,
  role: r.role,
  tag: r.tag,
  price: r.price,
  priceUnit: r.price_unit,
  experience: r.experience,
  bio: r.bio,
  skills: toLines(r.skills),
  photoKey: r.photo_key || null,
  photoUrl: r.photo_url || null,
  isActive: Boolean(r.is_active),
  sortOrder: r.sort_order,
});

export const toInquiry = (r) => ({
  id: r.id,
  talentId: r.talent_id,
  talentName: r.talent_name,
  message: r.message,
  contact: r.contact,
  status: r.status,
  adminNote: r.admin_note || "",
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const inquiryLimiter = perUserLimiter(10, 60 * 60 * 1000, "Terlalu banyak permintaan dalam satu jam. Coba lagi nanti.");

router.get("/talents", async (_req, res, next) => {
  try {
    const [rows] = await pool.query("SELECT * FROM talents WHERE is_active = 1 ORDER BY sort_order, id");
    res.json({ items: rows.map(toTalent) });
  } catch (err) {
    next(err);
  }
});

router.get("/inquiries", async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT q.*, t.name AS talent_name FROM talent_inquiries q JOIN talents t ON t.id = q.talent_id
        WHERE q.user_id = ? ORDER BY q.created_at DESC, q.id DESC`,
      [req.user.id]
    );
    res.json({ items: rows.map(toInquiry) });
  } catch (err) {
    next(err);
  }
});

router.post("/inquiries", inquiryLimiter, async (req, res, next) => {
  try {
    const talentId = Number(req.body.talentId);
    const message = str(req.body.message);
    const contact = str(req.body.contact);

    if (!Number.isInteger(talentId) || talentId < 1) return res.status(400).json({ message: "Pilih talent terlebih dahulu." });
    if (message.length < 10 || message.length > 1000) {
      return res.status(400).json({ message: "Ceritakan kebutuhanmu (10–1000 karakter)." });
    }
    if (contact.length < 5 || contact.length > 100) {
      return res.status(400).json({ message: "Isi kontak yang bisa dihubungi, misalnya nomor WhatsApp atau email." });
    }

    const [talents] = await pool.query("SELECT id, name FROM talents WHERE id = ? AND is_active = 1", [talentId]);
    if (!talents[0]) return res.status(404).json({ message: "Talent tidak ditemukan." });

    // Satu permintaan aktif per talent, supaya admin tidak dibanjiri.
    const [open] = await pool.query(
      "SELECT id FROM talent_inquiries WHERE user_id = ? AND talent_id = ? AND status <> 'selesai' LIMIT 1",
      [req.user.id, talentId]
    );
    if (open[0]) return res.status(409).json({ message: "Permintaanmu ke talent ini masih diproses. Tunggu tim kami menghubungimu." });

    const [result] = await pool.query(
      "INSERT INTO talent_inquiries (user_id, talent_id, message, contact) VALUES (?, ?, ?, ?)",
      [req.user.id, talentId, message, contact]
    );
    const [rows] = await pool.query(
      "SELECT q.*, t.name AS talent_name FROM talent_inquiries q JOIN talents t ON t.id = q.talent_id WHERE q.id = ?",
      [result.insertId]
    );
    res.status(201).json({ message: "Permintaan terkirim.", inquiry: toInquiry(rows[0]) });
  } catch (err) {
    next(err);
  }
});

export default router;
