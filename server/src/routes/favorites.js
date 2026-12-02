// Hati/favorit anggota untuk talent (Shared Workforce) dan layanan (HAKI Studio).
import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

const SOURCE = { talent: "talents", haki: "haki_services" }; // nama tabel tetap (bukan dari input pengguna)

router.get("/", async (req, res, next) => {
  try {
    const [rows] = await pool.query("SELECT kind, ref_id FROM favorites WHERE user_id = ?", [req.user.id]);
    res.json({
      talent: rows.filter((r) => r.kind === "talent").map((r) => r.ref_id),
      haki: rows.filter((r) => r.kind === "haki").map((r) => r.ref_id),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/toggle", async (req, res, next) => {
  try {
    const kind = req.body.kind;
    const refId = Number(req.body.refId);
    if (!Object.hasOwn(SOURCE, kind) || !Number.isInteger(refId) || refId < 1) {
      return res.status(400).json({ message: "Data favorit tidak valid." });
    }

    const [del] = await pool.query("DELETE FROM favorites WHERE user_id = ? AND kind = ? AND ref_id = ?", [req.user.id, kind, refId]);
    if (del.affectedRows > 0) return res.json({ favorited: false });

    const [exists] = await pool.query(`SELECT id FROM ${SOURCE[kind]} WHERE id = ? AND is_active = 1`, [refId]);
    if (!exists[0]) return res.status(404).json({ message: "Item tidak ditemukan." });

    await pool.query("INSERT IGNORE INTO favorites (user_id, kind, ref_id) VALUES (?, ?, ?)", [req.user.id, kind, refId]);
    res.json({ favorited: true });
  } catch (err) {
    next(err);
  }
});

export default router;
