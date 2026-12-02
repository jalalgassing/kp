// Admin: pengaturan AI (aktif/nonaktif, kuota standar) dan ringkasan pemakaian bulan ini.
// Admin hanya melihat JUMLAH pemakaian, bukan isi percakapan anggota (isinya memang tidak disimpan).
import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { memberNumber } from "../utils/memberCard.js";
import { logAdmin } from "../utils/adminLog.js";
import { getAiSettings, monthStart, setSetting } from "../utils/settings.js";
import { int } from "../utils/validate.js";

const router = Router();
router.use(requireAuth, requireRole("admin"));

router.get("/overview", async (_req, res, next) => {
  try {
    const settings = await getAiSettings();
    const since = monthStart();

    const [[totals]] = await pool.query(
      `SELECT COUNT(*) AS requests, COUNT(DISTINCT user_id) AS activeUsers,
              COALESCE(SUM(tokens_in), 0) AS tokensIn, COALESCE(SUM(tokens_out), 0) AS tokensOut
         FROM ai_usage WHERE created_at >= ?`,
      [since]
    );
    const [rows] = await pool.query(
      `SELECT u.id, u.full_name, u.created_at, u.ai_quota, COUNT(a.id) AS used
         FROM ai_usage a JOIN users u ON u.id = a.user_id
        WHERE a.created_at >= ? GROUP BY u.id ORDER BY used DESC, u.id LIMIT 50`,
      [since]
    );

    res.json({
      settings,
      configured: Boolean(process.env.ANTHROPIC_API_KEY),
      month: { since, ...Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, Number(v)])) },
      users: rows.map((r) => ({
        id: r.id,
        name: r.full_name,
        memberNumber: memberNumber(r),
        used: Number(r.used),
        quota: r.ai_quota ?? settings.defaultQuota,
        custom: r.ai_quota !== null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.put("/settings", async (req, res, next) => {
  try {
    if (typeof req.body.enabled !== "boolean") return res.status(400).json({ message: "Status AI tidak valid." });
    const quota = int("Kuota standar", 0, 1000)(req.body.defaultQuota);
    if (quota.error) return res.status(400).json({ message: quota.error });

    const before = await getAiSettings();
    await setSetting("ai_enabled", req.body.enabled ? "1" : "0");
    await setSetting("ai_monthly_quota", quota.value);

    const changes = [];
    if (before.enabled !== req.body.enabled) changes.push(`AI ${req.body.enabled ? "diaktifkan" : "dinonaktifkan"}`);
    if (before.defaultQuota !== quota.value) changes.push(`kuota standar ${before.defaultQuota} → ${quota.value}`);
    if (changes.length) await logAdmin(req.user, "ai_pengaturan", null, changes.join("; "));

    res.json({ message: "Pengaturan AI disimpan.", settings: await getAiSettings() });
  } catch (err) {
    next(err);
  }
});

export default router;
