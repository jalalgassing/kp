// HAKI Studio untuk anggota: lihat layanan, ajukan, pantau status pengajuan sendiri.
import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { perUserLimiter } from "../utils/limits.js";
import { str, toLines } from "../utils/validate.js";

const router = Router();
router.use(requireAuth);

export const HAKI_STATUSES = ["diajukan", "pemeriksaan", "pengumuman", "terbit", "ditolak"];
export const STATUS_LABEL = {
  diajukan: "Diajukan",
  pemeriksaan: "Dalam Pemeriksaan",
  pengumuman: "Pengumuman",
  terbit: "Terbit",
  ditolak: "Ditolak",
};
const TRACK = ["diajukan", "pemeriksaan", "pengumuman", "terbit"];

export const toService = (r) => ({
  id: r.id,
  name: r.name,
  tag: r.tag,
  duration: r.duration,
  price: r.price,
  badge: r.badge || null,
  tone: r.tone,
  desc: r.description,
  includes: toLines(r.includes),
  isActive: Boolean(r.is_active),
  sortOrder: r.sort_order,
});

export const hakiCode = (r) => `HK-${new Date(r.created_at).getFullYear()}-${String(r.id).padStart(4, "0")}`;

export const toApplication = (r) => ({
  id: r.id,
  code: hakiCode(r),
  title: r.title,
  type: r.service_tag,
  serviceName: r.service_name,
  notes: r.notes || "",
  contact: r.contact || "",
  status: r.status,
  statusLabel: STATUS_LABEL[r.status],
  step: TRACK.indexOf(r.status), // -1 = ditolak (tidak ada di jalur progres)
  adminNote: r.admin_note || "",
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const submitLimiter = perUserLimiter(10, 60 * 60 * 1000, "Terlalu banyak pengajuan dalam satu jam. Coba lagi nanti.");

router.get("/services", async (_req, res, next) => {
  try {
    const [rows] = await pool.query("SELECT * FROM haki_services WHERE is_active = 1 ORDER BY sort_order, id");
    res.json({ items: rows.map(toService) });
  } catch (err) {
    next(err);
  }
});

router.get("/applications", async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT a.*, s.name AS service_name, s.tag AS service_tag
         FROM haki_applications a JOIN haki_services s ON s.id = a.service_id
        WHERE a.user_id = ? ORDER BY a.created_at DESC, a.id DESC`,
      [req.user.id]
    );
    res.json({ items: rows.map(toApplication) });
  } catch (err) {
    next(err);
  }
});

router.post("/applications", submitLimiter, async (req, res, next) => {
  try {
    const serviceId = Number(req.body.serviceId);
    const title = str(req.body.title);
    const notes = str(req.body.notes);
    const contact = str(req.body.contact);

    if (!Number.isInteger(serviceId) || serviceId < 1) return res.status(400).json({ message: "Pilih layanan terlebih dahulu." });
    if (title.length < 3 || title.length > 200) {
      return res.status(400).json({ message: "Nama merek / judul karya wajib diisi (3–200 karakter)." });
    }
    if (notes.length > 1000) return res.status(400).json({ message: "Catatan maksimal 1000 karakter." });
    if (contact.length > 100) return res.status(400).json({ message: "Kontak maksimal 100 karakter." });

    const [services] = await pool.query("SELECT id FROM haki_services WHERE id = ? AND is_active = 1", [serviceId]);
    if (!services[0]) return res.status(404).json({ message: "Layanan tidak ditemukan." });

    // Cegah pengajuan ganda yang sama persis selama masih berjalan.
    const [dups] = await pool.query(
      "SELECT id FROM haki_applications WHERE user_id = ? AND service_id = ? AND LOWER(title) = LOWER(?) AND status <> 'ditolak' LIMIT 1",
      [req.user.id, serviceId, title]
    );
    if (dups[0]) return res.status(409).json({ message: "Kamu sudah mengajukan layanan ini dengan nama/judul yang sama." });

    const [result] = await pool.query(
      "INSERT INTO haki_applications (user_id, service_id, title, notes, contact) VALUES (?, ?, ?, ?, ?)",
      [req.user.id, serviceId, title, notes || null, contact || null]
    );
    const [rows] = await pool.query(
      `SELECT a.*, s.name AS service_name, s.tag AS service_tag
         FROM haki_applications a JOIN haki_services s ON s.id = a.service_id WHERE a.id = ?`,
      [result.insertId]
    );
    res.status(201).json({ message: "Pengajuan terkirim.", application: toApplication(rows[0]) });
  } catch (err) {
    next(err);
  }
});

export default router;
