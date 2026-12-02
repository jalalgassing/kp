// AI Generative Studio: asisten AI untuk anggota (memakai Claude dari Anthropic).
//  - Kunci API (ANTHROPIC_API_KEY) hanya ada di server, tidak pernah dikirim ke browser.
//  - Ada kuota per bulan per anggota. Pemakaian dicatat, ISI percakapan TIDAK disimpan.
import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { perUserLimiter } from "../utils/limits.js";
import { getAiSettings, monthStart, nextMonthStart } from "../utils/settings.js";

const router = Router();
router.use(requireAuth);

const OUTPUTS = {
  bebas: { label: "Teks bebas", hint: "" },
  "deskripsi-produk": {
    label: "Deskripsi produk",
    hint: "Tulis deskripsi produk yang menarik dan jujur untuk marketplace/katalog: judul singkat, satu paragraf deskripsi, dan 3–5 poin keunggulan.",
  },
  caption: {
    label: "Caption media sosial",
    hint: "Buat 3 pilihan caption pendek untuk Instagram/TikTok, masing-masing dengan 5–8 hashtag yang relevan.",
  },
  "nama-usaha": {
    label: "Ide nama & slogan usaha",
    hint: "Berikan 5 ide nama usaha beserta slogan singkat dan satu kalimat alasan untuk tiap ide.",
  },
  "balasan-pelanggan": {
    label: "Balasan ke pelanggan",
    hint: "Tulis balasan pesan pelanggan yang sopan, ramah, dan solutif.",
  },
};

// Model bisa diganti lewat server/.env tanpa mengubah kode.
const MODELS = {
  cepat: { label: "Cepat (hemat kuota waktu)", id: () => process.env.AI_MODEL_FAST || "claude-haiku-5-5" },
  pintar: { label: "Pintar (lebih teliti)", id: () => process.env.AI_MODEL_SMART || "claude-sonnet-5-5" },
};

const SYSTEM_PROMPT =
  "Kamu adalah asisten AI Parakarsa, platform koperasi digital untuk pelaku UMKM Indonesia. " +
  "Bantu pengguna mengembangkan usahanya: penulisan materi promosi, ide produk, strategi pemasaran sederhana, dan administrasi usaha. " +
  "Jawab dalam Bahasa Indonesia yang jelas, praktis, dan ringkas, kecuali pengguna meminta bahasa lain. " +
  "Jangan mengarang fakta, harga, atau aturan hukum; kalau tidak yakin, katakan terus terang. " +
  "Untuk topik hukum, pajak, atau keuangan, beri gambaran umum saja dan sarankan berkonsultasi dengan ahlinya, " +
  "misalnya talent Legal/Accountant di Shared Workforce atau tim HAKI Parakarsa. " +
  "Tolak dengan sopan permintaan yang berbahaya atau melanggar hukum.";

const MAX_MESSAGES = 7;
const MAX_CONTENT = 2000;
const chatLimiter = perUserLimiter(8, 60 * 1000, "Terlalu cepat. Tunggu sebentar lalu coba lagi.");

async function usageThisMonth(userId) {
  const [rows] = await pool.query("SELECT COUNT(*) AS n FROM ai_usage WHERE user_id = ? AND created_at >= ?", [userId, monthStart()]);
  return rows[0].n;
}

async function callClaude({ model, system, messages }) {
  const base = (process.env.ANTHROPIC_API_URL || "https://api.anthropic.com").replace(/\/$/, "");
  const res = await fetch(`${base}/v1/messages`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({ model, max_tokens: 1000, system, messages }),
    signal: AbortSignal.timeout(60_000),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.error?.message || `HTTP ${res.status}`);
    err.upstreamStatus = res.status;
    throw err;
  }
  const textOut = (data?.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
  return { text: textOut, tokensIn: data?.usage?.input_tokens ?? null, tokensOut: data?.usage?.output_tokens ?? null };
}

router.get("/status", async (req, res, next) => {
  try {
    const settings = await getAiSettings();
    const quota = req.user.ai_quota ?? settings.defaultQuota;
    const used = await usageThisMonth(req.user.id);
    res.json({
      enabled: settings.enabled,
      configured: Boolean(process.env.ANTHROPIC_API_KEY),
      used,
      quota,
      remaining: Math.max(0, quota - used),
      resetsOn: nextMonthStart(),
      outputs: Object.entries(OUTPUTS).map(([value, o]) => ({ value, label: o.label })),
      models: Object.entries(MODELS).map(([value, m]) => ({ value, label: m.label })),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/chat", chatLimiter, async (req, res, next) => {
  let reservedId = null;
  try {
    const settings = await getAiSettings();
    if (!settings.enabled) return res.status(503).json({ message: "Fitur AI sedang dinonaktifkan oleh admin." });
    if (!process.env.ANTHROPIC_API_KEY) {
      return res.status(503).json({ message: "Fitur AI belum siap dipakai: admin belum mengisi kunci API di server." });
    }

    const output = req.body.output ?? "bebas";
    const modelKey = req.body.model ?? "cepat";
    if (!Object.hasOwn(OUTPUTS, output)) return res.status(400).json({ message: "Jenis output tidak valid." });
    if (!Object.hasOwn(MODELS, modelKey)) return res.status(400).json({ message: "Model tidak valid." });

    // Riwayat percakapan dari browser: dicek ketat (peran bergantian, mulai & berakhir dengan "user").
    const messages = req.body.messages;
    if (!Array.isArray(messages) || messages.length < 1 || messages.length > MAX_MESSAGES) {
      return res.status(400).json({ message: "Pesan tidak valid." });
    }
    for (let i = 0; i < messages.length; i++) {
      const m = messages[i];
      const wantRole = i % 2 === 0 ? "user" : "assistant";
      if (!m || m.role !== wantRole || typeof m.content !== "string" || !m.content.trim() || m.content.length > MAX_CONTENT) {
        return res.status(400).json({ message: `Pesan tidak valid (maksimal ${MAX_CONTENT} karakter per pesan).` });
      }
    }
    if (messages[messages.length - 1].role !== "user") return res.status(400).json({ message: "Pesan tidak valid." });

    // Pesan paling baru yang minta format tertentu: petunjuknya ditempel ke system prompt.
    const system = OUTPUTS[output].hint ? `${SYSTEM_PROMPT}\n\nFormat jawaban yang diminta: ${OUTPUTS[output].hint}` : SYSTEM_PROMPT;
    const model = MODELS[modelKey].id();
    const quota = req.user.ai_quota ?? settings.defaultQuota;

    // Pesan kuota DULU (insert), baru cek: dua permintaan serentak tidak bisa sama-sama lolos.
    const [ins] = await pool.query("INSERT INTO ai_usage (user_id, output_type, model) VALUES (?, ?, ?)", [req.user.id, output, model]);
    reservedId = ins.insertId;
    const used = await usageThisMonth(req.user.id);
    if (used > quota) {
      await pool.query("DELETE FROM ai_usage WHERE id = ?", [reservedId]);
      reservedId = null;
      return res.status(429).json({ message: `Kuota AI bulan ini sudah habis (${quota} dari ${quota}). Kuota diperbarui tiap tanggal 1.` });
    }

    let result;
    try {
      result = await callClaude({ model, system, messages: messages.map(({ role, content }) => ({ role, content: content.trim() })) });
    } catch (err) {
      // Permintaan gagal -> kuota dikembalikan.
      await pool.query("DELETE FROM ai_usage WHERE id = ?", [reservedId]);
      reservedId = null;
      console.error("✗ Gagal memanggil AI:", err.upstreamStatus || err.name, err.message);
      if (err.name === "TimeoutError") return res.status(504).json({ message: "AI terlalu lama menjawab. Coba lagi." });
      if (err.upstreamStatus === 429 || err.upstreamStatus === 529) {
        return res.status(503).json({ message: "AI sedang sibuk. Coba lagi sebentar lagi." });
      }
      return res.status(502).json({ message: "Layanan AI sedang bermasalah. Coba lagi nanti atau hubungi admin." });
    }

    if (!result.text) {
      await pool.query("DELETE FROM ai_usage WHERE id = ?", [reservedId]);
      reservedId = null;
      return res.status(502).json({ message: "AI tidak memberi jawaban. Coba ubah pertanyaanmu." });
    }

    await pool.query("UPDATE ai_usage SET tokens_in = ?, tokens_out = ? WHERE id = ?", [result.tokensIn, result.tokensOut, reservedId]);
    res.json({ reply: result.text, usage: { used, quota, remaining: Math.max(0, quota - used) } });
  } catch (err) {
    if (reservedId) await pool.query("DELETE FROM ai_usage WHERE id = ?", [reservedId]).catch(() => {});
    next(err);
  }
});

export default router;
