import { pool } from "../db.js";

/** Pengaturan global AI (diatur admin di tabel app_settings). */
export async function getAiSettings() {
  const [rows] = await pool.query("SELECT setting_key, setting_value FROM app_settings WHERE setting_key IN ('ai_enabled','ai_monthly_quota')");
  const map = Object.fromEntries(rows.map((r) => [r.setting_key, r.setting_value]));
  const quota = parseInt(map.ai_monthly_quota, 10);
  return { enabled: map.ai_enabled !== "0", defaultQuota: Number.isInteger(quota) && quota >= 0 ? quota : 30 };
}

export async function setSetting(key, value) {
  await pool.query(
    "INSERT INTO app_settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)",
    [key, String(value)]
  );
}

export const monthStart = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), 1);
export const nextMonthStart = (d = new Date()) => new Date(d.getFullYear(), d.getMonth() + 1, 1);
