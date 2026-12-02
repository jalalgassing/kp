// Admin: kelola daftar talent dan permintaan diskusi dari anggota.
import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { memberNumber } from "../utils/memberCard.js";
import { logAdmin } from "../utils/adminLog.js";
import { bool, httpsUrl, int, lines, oneOf, parseFields, str, text } from "../utils/validate.js";
import { INQUIRY_STATUSES, toInquiry, toTalent } from "./workforce.js";

const router = Router();
router.use(requireAuth, requireRole("admin"));

const PAGE_SIZE = 15;
const INQUIRY_LABEL = { baru: "Baru", dihubungi: "Sudah dihubungi", selesai: "Selesai" };
const TALENT_SPEC = {
  name: { col: "name", label: "Nama", required: true, parse: text("Nama", 2, 100) },
  role: { col: "role", label: "Posisi", required: true, parse: text("Posisi", 2, 100) },
  tag: { col: "tag", label: "Kategori", required: true, parse: oneOf("Kategori", ["Designer", "Legal Team", "Accountant", "Programming"]) },
  price: { col: "price", label: "Harga", required: true, parse: int("Harga", 0, 1_000_000_000) },
  priceUnit: { col: "price_unit", label: "Satuan harga", parse: oneOf("Satuan harga", ["Project", "Jam", "Hari", "Bulan"]) },
  experience: { col: "experience", label: "Pengalaman", required: true, parse: text("Pengalaman", 1, 60) },
  bio: { col: "bio", label: "Bio", required: true, parse: text("Bio", 10, 2000) },
  skills: { col: "skills", label: "Keahlian", required: true, parse: lines("Keahlian", 10, 60) },
  photoUrl: { col: "photo_url", label: "Foto", parse: httpsUrl("Foto") },
  isActive: { col: "is_active", label: "Status", parse: bool("Status") },
  sortOrder: { col: "sort_order", label: "Urutan", parse: int("Urutan", -1000, 1000) },
};

const idParam = (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    res.status(400).json({ message: "ID tidak valid." });
    return null;
  }
  return id;
};

// ---------------------------------------------------------------- TALENT
router.get("/talents", async (_req, res, next) => {
  try {
    const [rows] = await pool.query("SELECT * FROM talents ORDER BY sort_order, id");
    res.json({ items: rows.map(toTalent) });
  } catch (err) {
    next(err);
  }
});

router.post("/talents", async (req, res, next) => {
  try {
    const parsed = parseFields(req.body, TALENT_SPEC, { requireAll: true });
    if (parsed.error) return res.status(400).json({ message: parsed.error });
    const cols = Object.keys(parsed.values);
    const [result] = await pool.query(`INSERT INTO talents (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`, Object.values(parsed.values));
    await logAdmin(req.user, "talent_baru", null, parsed.values.name);
    const [rows] = await pool.query("SELECT * FROM talents WHERE id = ?", [result.insertId]);
    res.status(201).json({ message: "Talent ditambahkan.", item: toTalent(rows[0]) });
  } catch (err) {
    next(err);
  }
});

router.patch("/talents/:id", async (req, res, next) => {
  try {
    const id = idParam(req, res);
    if (!id) return;
    const [found] = await pool.query("SELECT * FROM talents WHERE id = ?", [id]);
    if (!found[0]) return res.status(404).json({ message: "Talent tidak ditemukan." });

    const parsed = parseFields(req.body, TALENT_SPEC);
    if (parsed.error) return res.status(400).json({ message: parsed.error });
    const cols = Object.keys(parsed.values);
    if (cols.length) {
      await pool.query(`UPDATE talents SET ${cols.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`, [...Object.values(parsed.values), id]);
      await logAdmin(req.user, "talent_ubah", null, `${found[0].name}: ${parsed.keys.join(", ")}`);
    }
    const [rows] = await pool.query("SELECT * FROM talents WHERE id = ?", [id]);
    res.json({ message: "Talent disimpan.", item: toTalent(rows[0]) });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------- PERMINTAAN DISKUSI
const toAdminInquiry = (r) => ({
  ...toInquiry(r),
  member: {
    id: r.user_id,
    name: r.full_name,
    email: r.email || "",
    memberNumber: memberNumber({ id: r.user_id, created_at: r.user_created_at }),
  },
});

const INQUIRY_SELECT = `SELECT q.*, t.name AS talent_name, u.full_name, u.email, u.created_at AS user_created_at
  FROM talent_inquiries q JOIN talents t ON t.id = q.talent_id JOIN users u ON u.id = q.user_id`;

router.get("/inquiries", async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const status = str(req.query.status);
    const where = INQUIRY_STATUSES.includes(status) ? "WHERE q.status = ?" : "";
    const params = where ? [status] : [];

    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM talent_inquiries q ${where}`, params);
    const [rows] = await pool.query(`${INQUIRY_SELECT} ${where} ORDER BY q.created_at DESC, q.id DESC LIMIT ? OFFSET ?`, [
      ...params,
      PAGE_SIZE,
      (page - 1) * PAGE_SIZE,
    ]);
    const [counts] = await pool.query("SELECT status, COUNT(*) AS n FROM talent_inquiries GROUP BY status");
    res.json({
      items: rows.map(toAdminInquiry),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      counts: Object.fromEntries(counts.map((c) => [c.status, c.n])),
    });
  } catch (err) {
    next(err);
  }
});

router.patch("/inquiries/:id", async (req, res, next) => {
  try {
    const id = idParam(req, res);
    if (!id) return;
    const [found] = await pool.query(`${INQUIRY_SELECT} WHERE q.id = ?`, [id]);
    const q = found[0];
    if (!q) return res.status(404).json({ message: "Permintaan tidak ditemukan." });

    const sets = [];
    const params = [];
    const logs = [];
    const target = { id: q.user_id, full_name: q.full_name };

    if (req.body.status !== undefined) {
      if (!INQUIRY_STATUSES.includes(req.body.status)) return res.status(400).json({ message: "Status tidak valid." });
      if (req.body.status !== q.status) {
        sets.push("status = ?");
        params.push(req.body.status);
        logs.push(["diskusi_status", `${q.talent_name}: ${INQUIRY_LABEL[q.status]} → ${INQUIRY_LABEL[req.body.status]}`]);
      }
    }
    if (req.body.adminNote !== undefined) {
      const note = str(req.body.adminNote);
      if (note.length > 500) return res.status(400).json({ message: "Catatan maksimal 500 karakter." });
      if (note !== (q.admin_note || "")) {
        sets.push("admin_note = ?");
        params.push(note || null);
        logs.push(["diskusi_catatan", `${q.talent_name}: catatan untuk anggota diperbarui`]);
      }
    }

    if (sets.length) {
      await pool.query(`UPDATE talent_inquiries SET ${sets.join(", ")} WHERE id = ?`, [...params, id]);
      for (const [action, detail] of logs) await logAdmin(req.user, action, target, detail);
    }
    const [rows] = await pool.query(`${INQUIRY_SELECT} WHERE q.id = ?`, [id]);
    res.json({ message: sets.length ? "Perubahan disimpan." : "Tidak ada yang berubah.", item: toAdminInquiry(rows[0]) });
  } catch (err) {
    next(err);
  }
});

export default router;
