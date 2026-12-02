// API khusus ADMIN: kelola anggota + log aktivitas admin.
// Semua endpoint di sini wajib login DAN berperan "admin" (dicek di server, bukan hanya
// disembunyikan di tampilan). Peran dibaca dari database di setiap request, jadi kalau peran
// seseorang diturunkan / akunnya dinonaktifkan, efeknya langsung berlaku.
import crypto from "node:crypto";
import { Router } from "express";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import { pool } from "../db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { memberNumber } from "../utils/memberCard.js";
import { logAdmin } from "../utils/adminLog.js";

const router = Router();
router.use(requireAuth, requireRole("admin"));

const ROLES = ["admin", "pengurus", "anggota"];
const PAGE_SIZE = 15;
const LOG_PAGE_SIZE = 20;
const str = (v) => (typeof v === "string" ? v.trim() : "");
const nowSeconds = () => new Date(Math.floor(Date.now() / 1000) * 1000);

const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Terlalu banyak reset password. Coba lagi dalam 15 menit." },
});

/** Bentuk data anggota untuk admin (TANPA hash password / hash PIN). */
function toAdminMember(row) {
  const until = row.pin_locked_until ? new Date(row.pin_locked_until) : null;
  const lock = until && until > new Date() ? until : null;
  return {
    id: row.id,
    memberNumber: memberNumber(row),
    name: row.full_name,
    identifier: row.identifier,
    identifierType: row.identifier_type,
    email: row.email || "",
    address: row.address,
    businessType: row.business_type || "",
    role: row.role,
    jabatan: row.jabatan || "",
    isActive: Boolean(row.is_active),
    isLocked: Boolean(lock),
    lockedUntil: lock,
    hasRecoveryPin: Boolean(row.recovery_pin_hash),
    aiQuota: row.ai_quota ?? null,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at,
  };
}

async function findMember(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    res.status(400).json({ message: "ID anggota tidak valid." });
    return null;
  }
  const [rows] = await pool.query("SELECT * FROM users WHERE id = ? LIMIT 1", [id]);
  if (!rows[0]) {
    res.status(404).json({ message: "Anggota tidak ditemukan." });
    return null;
  }
  return rows[0];
}

// ---------------------------------------------------------------- RINGKASAN
router.get("/stats", async (_req, res, next) => {
  try {
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const [rows] = await pool.query(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(is_active = 1), 0) AS active,
              COALESCE(SUM(is_active = 0), 0) AS inactive,
              COALESCE(SUM(role = 'admin'), 0) AS admins,
              COALESCE(SUM(role = 'pengurus'), 0) AS pengurus,
              COALESCE(SUM(recovery_pin_hash IS NULL), 0) AS noPin,
              COALESCE(SUM(pin_locked_until > ?), 0) AS locked,
              COALESCE(SUM(created_at >= ?), 0) AS newThisWeek
         FROM users`,
      [now, weekAgo]
    );
    const s = rows[0];
    res.json(Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Number(v)])));
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------- DAFTAR ANGGOTA
router.get("/members", async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const search = str(req.query.search).slice(0, 100);
    const role = str(req.query.role);
    const status = str(req.query.status);

    const where = [];
    const params = [];
    if (search) {
      const like = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
      where.push("(full_name LIKE ? OR identifier LIKE ? OR email LIKE ? OR business_type LIKE ?)");
      params.push(like, like, like, like);
    }
    if (ROLES.includes(role)) {
      where.push("role = ?");
      params.push(role);
    }
    if (status === "aktif") where.push("is_active = 1");
    else if (status === "nonaktif") where.push("is_active = 0");
    else if (status === "terkunci") {
      where.push("pin_locked_until > ?");
      params.push(new Date());
    } else if (status === "tanpa-pin") where.push("recovery_pin_hash IS NULL");

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM users ${whereSql}`, params);
    const [rows] = await pool.query(
      `SELECT * FROM users ${whereSql} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
      [...params, PAGE_SIZE, (page - 1) * PAGE_SIZE]
    );

    res.json({
      items: rows.map(toAdminMember),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------- UBAH PERAN / JABATAN / STATUS
// Aturan pengaman: admin TIDAK bisa mengubah peran atau menonaktifkan akunnya sendiri.
// Karena yang melakukan perubahan selalu admin aktif lain, sistem tidak pernah kehabisan admin.
router.patch("/members/:id", async (req, res, next) => {
  try {
    const target = await findMember(req, res);
    if (!target) return;
    const isSelf = target.id === req.user.id;

    const sets = [];
    const params = [];
    const logs = [];

    if (req.body.role !== undefined) {
      const role = str(req.body.role);
      if (!ROLES.includes(role)) return res.status(400).json({ message: "Peran tidak valid." });
      if (role !== target.role) {
        if (isSelf) return res.status(400).json({ message: "Kamu tidak bisa mengubah peran akunmu sendiri." });
        sets.push("role = ?");
        params.push(role);
        logs.push(["ubah_peran", `${target.role} → ${role}`]);
      }
    }

    if (req.body.isActive !== undefined) {
      if (typeof req.body.isActive !== "boolean") return res.status(400).json({ message: "Status tidak valid." });
      const next = req.body.isActive;
      if (next !== Boolean(target.is_active)) {
        if (isSelf) return res.status(400).json({ message: "Kamu tidak bisa menonaktifkan akunmu sendiri." });
        sets.push("is_active = ?");
        params.push(next ? 1 : 0);
        logs.push([next ? "aktifkan" : "nonaktifkan", null]);
      }
    }

    if (req.body.jabatan !== undefined) {
      const jabatan = str(req.body.jabatan);
      if (jabatan.length > 100) return res.status(400).json({ message: "Jabatan maksimal 100 karakter." });
      if (jabatan !== (target.jabatan || "")) {
        sets.push("jabatan = ?");
        params.push(jabatan || null);
        logs.push(["ubah_jabatan", `${target.jabatan || "-"} → ${jabatan || "-"}`]);
      }
    }

    if (req.body.aiQuota !== undefined) {
      let quota = null; // null = ikut kuota standar
      if (req.body.aiQuota !== null && req.body.aiQuota !== "") {
        const n = Number(req.body.aiQuota);
        if (!Number.isInteger(n) || n < 0 || n > 1000) return res.status(400).json({ message: "Kuota AI harus angka bulat 0–1000 (kosongkan untuk ikut standar)." });
        quota = n;
      }
      if (quota !== (target.ai_quota ?? null)) {
        sets.push("ai_quota = ?");
        params.push(quota);
        logs.push(["ai_kuota", `${target.ai_quota ?? "standar"} → ${quota ?? "standar"}`]);
      }
    }

    if (sets.length) {
      await pool.query(`UPDATE users SET ${sets.join(", ")} WHERE id = ?`, [...params, target.id]);
      for (const [action, detail] of logs) await logAdmin(req.user, action, target, detail);
    }

    const [rows] = await pool.query("SELECT * FROM users WHERE id = ? LIMIT 1", [target.id]);
    res.json({ message: sets.length ? "Perubahan disimpan." : "Tidak ada yang berubah.", member: toAdminMember(rows[0]) });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------- BUKA KUNCI AKUN
router.post("/members/:id/unlock", async (req, res, next) => {
  try {
    const target = await findMember(req, res);
    if (!target) return;

    await pool.query("UPDATE users SET pin_failed_attempts = 0, pin_locked_until = NULL WHERE id = ?", [target.id]);
    await logAdmin(req.user, "buka_kunci", target);

    const [rows] = await pool.query("SELECT * FROM users WHERE id = ? LIMIT 1", [target.id]);
    res.json({ message: "Kunci akun dibuka.", member: toAdminMember(rows[0]) });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------- RESET PASSWORD (sementara)
// Untuk anggota yang lupa password DAN PIN. Server membuat password sementara yang hanya
// ditampilkan SEKALI ke admin. Semua sesi login anggota itu otomatis berakhir.
// Tidak boleh untuk akun admin (diri sendiri maupun admin lain).
const TEMP_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"; // tanpa huruf/angka mirip
function makeTempPassword() {
  return Array.from({ length: 10 }, () => TEMP_CHARS[crypto.randomInt(TEMP_CHARS.length)]).join("");
}

router.post("/members/:id/reset-password", resetLimiter, async (req, res, next) => {
  try {
    const target = await findMember(req, res);
    if (!target) return;
    if (target.role === "admin") {
      return res.status(403).json({ message: "Password akun admin tidak bisa direset dari sini." });
    }

    const temporaryPassword = makeTempPassword();
    const hash = await bcrypt.hash(temporaryPassword, 10);
    await pool.query(
      "UPDATE users SET password_hash = ?, password_changed_at = ?, pin_failed_attempts = 0, pin_locked_until = NULL WHERE id = ?",
      [hash, nowSeconds(), target.id]
    );
    await logAdmin(req.user, "reset_password", target);

    const [rows] = await pool.query("SELECT * FROM users WHERE id = ? LIMIT 1", [target.id]);
    res.set("Cache-Control", "no-store");
    res.json({ temporaryPassword, member: toAdminMember(rows[0]) });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------- LOG AKTIVITAS ADMIN
router.get("/logs", async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const [[{ total }]] = await pool.query("SELECT COUNT(*) AS total FROM admin_logs");
    const [rows] = await pool.query("SELECT * FROM admin_logs ORDER BY id DESC LIMIT ? OFFSET ?", [
      LOG_PAGE_SIZE,
      (page - 1) * LOG_PAGE_SIZE,
    ]);
    res.json({
      items: rows.map((r) => ({
        id: r.id,
        at: r.created_at,
        adminName: r.admin_name,
        targetName: r.target_name,
        action: r.action,
        detail: r.detail,
      })),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / LOG_PAGE_SIZE)),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
