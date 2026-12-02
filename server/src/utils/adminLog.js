import { pool } from "../db.js";

/** Catat tindakan admin (siapa, ke siapa, apa). Jangan pernah menulis password/PIN di `detail`. */
export async function logAdmin(admin, action, target, detail = null) {
  await pool.query(
    "INSERT INTO admin_logs (admin_id, admin_name, target_id, target_name, action, detail) VALUES (?, ?, ?, ?, ?, ?)",
    [admin.id, admin.full_name, target?.id ?? null, target?.full_name ?? null, action, detail ? String(detail).slice(0, 255) : null]
  );
}
