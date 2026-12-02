// Admin: kelola katalog layanan HAKI dan proses pengajuan anggota.
import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { memberNumber } from "../utils/memberCard.js";
import { logAdmin } from "../utils/adminLog.js";
import { bool, int, lines, oneOf, parseFields, str, text } from "../utils/validate.js";
import { HAKI_STATUSES, STATUS_LABEL, hakiCode, toApplication, toService } from "./haki.js";

const router = Router();
router.use(requireAuth, requireRole("admin"));

const PAGE_SIZE = 15;
const SERVICE_SPEC = {
  name: { col: "name", label: "Nama layanan", required: true, parse: text("Nama layanan", 3, 150) },
  tag: { col: "tag", label: "Kategori", required: true, parse: oneOf("Kategori", ["Merek", "Hak Cipta", "Desain Industri", "Paten"]) },
  duration: { col: "duration", label: "Estimasi durasi", required: true, parse: text("Estimasi durasi", 1, 60) },
  price: { col: "price", label: "Harga", required: true, parse: int("Harga", 0, 1_000_000_000) },
  badge: { col: "badge", label: "Label", parse: text("Label", 0, 40, { optional: true }) },
  tone: { col: "tone", label: "Warna kartu", parse: oneOf("Warna kartu", ["green", "amber", "teal", "navy"]) },
  description: { col: "description", label: "Deskripsi", required: true, parse: text("Deskripsi", 10, 2000) },
  includes: { col: "includes", label: "Yang termasuk", required: true, parse: lines("Yang termasuk", 10, 150) },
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

// ---------------------------------------------------------------- LAYANAN
router.get("/services", async (_req, res, next) => {
  try {
    const [rows] = await pool.query("SELECT * FROM haki_services ORDER BY sort_order, id");
    res.json({ items: rows.map(toService) });
  } catch (err) {
    next(err);
  }
});

router.post("/services", async (req, res, next) => {
  try {
    const parsed = parseFields(req.body, SERVICE_SPEC, { requireAll: true });
    if (parsed.error) return res.status(400).json({ message: parsed.error });

    const cols = Object.keys(parsed.values);
    const [result] = await pool.query(`INSERT INTO haki_services (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`, Object.values(parsed.values));
    await logAdmin(req.user, "haki_layanan_baru", null, parsed.values.name);
    const [rows] = await pool.query("SELECT * FROM haki_services WHERE id = ?", [result.insertId]);
    res.status(201).json({ message: "Layanan ditambahkan.", item: toService(rows[0]) });
  } catch (err) {
    next(err);
  }
});

router.patch("/services/:id", async (req, res, next) => {
  try {
    const id = idParam(req, res);
    if (!id) return;
    const [found] = await pool.query("SELECT * FROM haki_services WHERE id = ?", [id]);
    if (!found[0]) return res.status(404).json({ message: "Layanan tidak ditemukan." });

    const parsed = parseFields(req.body, SERVICE_SPEC);
    if (parsed.error) return res.status(400).json({ message: parsed.error });
    const cols = Object.keys(parsed.values);
    if (cols.length) {
      await pool.query(`UPDATE haki_services SET ${cols.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`, [...Object.values(parsed.values), id]);
      await logAdmin(req.user, "haki_layanan_ubah", null, `${found[0].name}: ${parsed.keys.join(", ")}`);
    }
    const [rows] = await pool.query("SELECT * FROM haki_services WHERE id = ?", [id]);
    res.json({ message: "Layanan disimpan.", item: toService(rows[0]) });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------- PENGAJUAN
const toAdminApplication = (r) => ({
  ...toApplication(r),
  applicant: {
    id: r.user_id,
    name: r.full_name,
    email: r.email || "",
    memberNumber: memberNumber({ id: r.user_id, created_at: r.user_created_at }),
  },
});

router.get("/applications", async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const status = str(req.query.status);
    const search = str(req.query.search).slice(0, 100);

    const where = [];
    const params = [];
    if (HAKI_STATUSES.includes(status)) {
      where.push("a.status = ?");
      params.push(status);
    }
    if (search) {
      const like = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
      where.push("(a.title LIKE ? OR u.full_name LIKE ?)");
      params.push(like, like);
    }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const from = `FROM haki_applications a JOIN haki_services s ON s.id = a.service_id JOIN users u ON u.id = a.user_id ${whereSql}`;

    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total ${from}`, params);
    const [rows] = await pool.query(
      `SELECT a.*, s.name AS service_name, s.tag AS service_tag, u.full_name, u.email, u.created_at AS user_created_at
       ${from} ORDER BY a.created_at DESC, a.id DESC LIMIT ? OFFSET ?`,
      [...params, PAGE_SIZE, (page - 1) * PAGE_SIZE]
    );
    const [counts] = await pool.query("SELECT status, COUNT(*) AS n FROM haki_applications GROUP BY status");
    res.json({
      items: rows.map(toAdminApplication),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      counts: Object.fromEntries(counts.map((c) => [c.status, c.n])),
    });
  } catch (err) {
    next(err);
  }
});

router.patch("/applications/:id", async (req, res, next) => {
  try {
    const id = idParam(req, res);
    if (!id) return;
    const [found] = await pool.query(
      `SELECT a.*, u.full_name FROM haki_applications a JOIN users u ON u.id = a.user_id WHERE a.id = ?`,
      [id]
    );
    const app = found[0];
    if (!app) return res.status(404).json({ message: "Pengajuan tidak ditemukan." });

    const sets = [];
    const params = [];
    const logs = [];
    const target = { id: app.user_id, full_name: app.full_name };

    if (req.body.status !== undefined) {
      if (!HAKI_STATUSES.includes(req.body.status)) return res.status(400).json({ message: "Status tidak valid." });
      if (req.body.status !== app.status) {
        sets.push("status = ?");
        params.push(req.body.status);
        logs.push(["haki_status", `${hakiCode(app)}: ${STATUS_LABEL[app.status]} → ${STATUS_LABEL[req.body.status]}`]);
      }
    }
    if (req.body.adminNote !== undefined) {
      const note = str(req.body.adminNote);
      if (note.length > 500) return res.status(400).json({ message: "Catatan maksimal 500 karakter." });
      if (note !== (app.admin_note || "")) {
        sets.push("admin_note = ?");
        params.push(note || null);
        logs.push(["haki_catatan", `${hakiCode(app)}: catatan untuk anggota diperbarui`]);
      }
    }

    if (sets.length) {
      await pool.query(`UPDATE haki_applications SET ${sets.join(", ")} WHERE id = ?`, [...params, id]);
      for (const [action, detail] of logs) await logAdmin(req.user, action, target, detail);
    }
    const [rows] = await pool.query(
      `SELECT a.*, s.name AS service_name, s.tag AS service_tag, u.full_name, u.email, u.created_at AS user_created_at
         FROM haki_applications a JOIN haki_services s ON s.id = a.service_id JOIN users u ON u.id = a.user_id WHERE a.id = ?`,
      [id]
    );
    res.json({ message: sets.length ? "Perubahan disimpan." : "Tidak ada yang berubah.", item: toAdminApplication(rows[0]) });
  } catch (err) {
    next(err);
  }
});

export default router;
