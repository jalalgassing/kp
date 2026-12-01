import crypto from "node:crypto";

/** Nomor anggota, mis. SAH-2026-001 (tahun daftar + urutan id). */
export function memberNumber(row) {
  const year = new Date(row.created_at).getFullYear();
  return `SAH-${year}-${String(row.id).padStart(3, "0")}`;
}

// Tanda tangan HMAC dari id anggota memakai JWT_SECRET. Tanpa kunci rahasia,
// orang tidak bisa membuat kode verifikasi milik anggota lain.
function sign(id) {
  return crypto
    .createHmac("sha256", process.env.JWT_SECRET)
    .update(`member-verify:${id}`)
    .digest("hex")
    .slice(0, 16);
}

/** Kode untuk isi QR, mis. "12-9f3a1c0b7e5d2a44". Tanpa titik supaya aman di URL. */
export function createVerifyToken(id) {
  return `${id}-${sign(id)}`;
}

/** Kembalikan id anggota kalau kode valid, selain itu null. */
export function readVerifyToken(token) {
  const m = /^(\d{1,12})-([a-f0-9]{16})$/.exec(typeof token === "string" ? token : "");
  if (!m) return null;
  const id = Number(m[1]);
  const given = Buffer.from(m[2]);
  const expected = Buffer.from(sign(id));
  return given.length === expected.length && crypto.timingSafeEqual(given, expected) ? id : null;
}
