// Helper validasi input supaya route tidak berulang-ulang menulis cek yang sama.
export const str = (v) => (typeof v === "string" ? v.trim() : "");

/** Pecah teks "satu poin per baris" jadi array. */
export const toLines = (text) =>
  String(text || "")
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

// Setiap parser mengembalikan { value } atau { error }.
export const text = (label, min, max, { optional = false } = {}) => (raw) => {
  if (typeof raw !== "string") return { error: `${label} tidak valid.` };
  const v = raw.trim().replace(/[ \t]+/g, " ");
  if (!v && optional) return { value: null };
  if (v.length < min) return { error: min <= 1 ? `${label} wajib diisi.` : `${label} minimal ${min} karakter.` };
  if (v.length > max) return { error: `${label} maksimal ${max} karakter.` };
  return { value: v };
};
export const int = (label, min, max) => (raw) => {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && /^-?\d+$/.test(raw.trim()) ? Number(raw) : NaN;
  if (!Number.isInteger(n) || n < min || n > max) return { error: `${label} harus angka bulat ${min}–${max}.` };
  return { value: n };
};
export const oneOf = (label, list) => (raw) =>
  list.includes(raw) ? { value: raw } : { error: `${label} tidak valid.` };
export const bool = (label) => (raw) =>
  typeof raw === "boolean" ? { value: raw ? 1 : 0 } : { error: `${label} tidak valid.` };
export const lines = (label, maxItems, maxLen) => (raw) => {
  const items = (Array.isArray(raw) ? raw : toLines(raw)).map((s) => (typeof s === "string" ? s.trim() : "")).filter(Boolean);
  if (items.length < 1) return { error: `${label} minimal 1 poin.` };
  if (items.length > maxItems) return { error: `${label} maksimal ${maxItems} poin.` };
  if (items.some((s) => s.length > maxLen)) return { error: `Tiap poin ${label} maksimal ${maxLen} karakter.` };
  return { value: items.join("\n") };
};
export const httpsUrl = (label) => (raw) => {
  const v = typeof raw === "string" ? raw.trim() : "";
  if (!v) return { value: null };
  if (v.length > 500 || !/^https:\/\/[^\s]+$/i.test(v)) return { error: `${label} harus berupa alamat https://… yang valid.` };
  return { value: v };
};

/**
 * Terapkan `spec` ({ namaField: { col, label, required, parse } }) ke body request.
 * requireAll=true (membuat data baru): semua field `required` wajib ada.
 * Mengembalikan { values: {kolom: nilai}, keys: [namaField yang diisi] } atau { error }.
 */
export function parseFields(body, spec, { requireAll = false } = {}) {
  const values = {};
  const keys = [];
  for (const [key, def] of Object.entries(spec)) {
    const raw = body?.[key];
    if (raw === undefined) {
      if (requireAll && def.required) return { error: `${def.label} wajib diisi.` };
      continue;
    }
    const r = def.parse(raw);
    if (r.error) return { error: r.error };
    values[def.col] = r.value;
    keys.push(key);
  }
  return { values, keys };
}
