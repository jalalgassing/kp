import crypto from "node:crypto";
import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { pool } from "../db.js";
import { requireAuth, toPublicUser } from "../middleware/auth.js";
import { sendResetEmail } from "../mailer.js";

const router = Router();

// Hash palsu untuk membuat waktu respons login sama, baik akun ada maupun tidak
// (mencegah orang menebak NIK/NIB mana yang sudah terdaftar dari kecepatan respons).
const DUMMY_HASH = bcrypt.hashSync("dummy-password-tidak-dipakai", 10);

const limiter = (limit, message) =>
  rateLimit({ windowMs: 15 * 60 * 1000, limit, standardHeaders: true, legacyHeaders: false, message: { message } });

const loginLimiter = limiter(10, "Terlalu banyak percobaan login. Coba lagi dalam 15 menit.");
const forgotLimiter = limiter(5, "Terlalu banyak permintaan reset password. Coba lagi dalam 15 menit.");
const resetLimiter = limiter(10, "Terlalu banyak percobaan. Coba lagi dalam 15 menit.");
const passwordLimiter = limiter(10, "Terlalu banyak percobaan ganti password. Coba lagi dalam 15 menit.");

const str = (v) => (typeof v === "string" ? v.trim() : "");
const pw = (v) => (typeof v === "string" ? v : "");
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");
// Waktu dipotong ke detik supaya perbandingan dengan "iat" token JWT akurat.
const nowSeconds = () => new Date(Math.floor(Date.now() / 1000) * 1000);

const appUrl = () =>
  (process.env.APP_URL || (process.env.CLIENT_ORIGIN || "http://localhost:5173").split(",")[0]).trim().replace(/\/$/, "");

const signToken = (user) =>
  jwt.sign({ sub: String(user.id), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

/** Pesan error kalau password baru tidak memenuhi syarat, atau null. */
function checkNewPassword(p) {
  if (p.length < 8) return "Password minimal 8 karakter.";
  if (p.length > 72) return "Password maksimal 72 karakter.";
  return null;
}

/** Validasi data diri (dipakai Daftar dan Edit Profil). Mengembalikan pesan error atau null. */
function checkProfileFields({ fullName, address, businessType, email }) {
  if (!fullName || !address) return "Nama lengkap dan alamat wajib diisi.";
  if (fullName.length < 2 || fullName.length > 150) return "Nama lengkap harus 2–150 karakter.";
  if (address.length < 5 || address.length > 500) return "Alamat harus 5–500 karakter.";
  if (businessType.length > 100) return "Jenis usaha maksimal 100 karakter.";
  if (email && (email.length > 150 || !EMAIL_RE.test(email))) return "Format email tidak valid.";
  return null;
}

// ---------------------------------------------------------------- DAFTAR
router.post("/register", async (req, res, next) => {
  try {
    const fullName = str(req.body.fullName);
    const identifier = str(req.body.identifier);
    const address = str(req.body.address);
    const businessType = str(req.body.businessType);
    const email = str(req.body.email).toLowerCase();
    const password = pw(req.body.password);

    if (!fullName || !identifier || !address || !email || !password) {
      return res.status(400).json({ message: "Nama, NIK/NIB, alamat, email, dan password wajib diisi." });
    }

    const fieldError = checkProfileFields({ fullName, address, businessType, email });
    if (fieldError) return res.status(400).json({ message: fieldError });

    let identifierType;
    if (/^\d{16}$/.test(identifier)) identifierType = "NIK";
    else if (/^\d{13}$/.test(identifier)) identifierType = "NIB";
    else {
      return res.status(400).json({ message: "NIK harus 16 digit atau NIB harus 13 digit (angka saja)." });
    }

    const passwordError = checkNewPassword(password);
    if (passwordError) return res.status(400).json({ message: passwordError });

    const passwordHash = await bcrypt.hash(password, 10);

    try {
      const [result] = await pool.query(
        `INSERT INTO users (full_name, identifier, identifier_type, address, business_type, email, password_hash)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [fullName, identifier, identifierType, address, businessType || null, email, passwordHash]
      );
      return res.status(201).json({
        message: "Akun berhasil dibuat. Silakan masuk.",
        user: { id: result.insertId, name: fullName },
      });
    } catch (err) {
      if (err.code === "ER_DUP_ENTRY") {
        return res.status(409).json({ message: `${identifierType} ini sudah terdaftar. Silakan masuk.` });
      }
      throw err;
    }
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------- MASUK
router.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const identifier = str(req.body.identifier);
    const password = pw(req.body.password);

    if (!identifier || !password) {
      return res.status(400).json({ message: "NIK/NIB dan password wajib diisi." });
    }

    const [rows] = await pool.query("SELECT * FROM users WHERE identifier = ? LIMIT 1", [identifier]);
    const user = rows[0];

    const ok = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
    if (!user || !ok) {
      return res.status(401).json({ message: "NIK/NIB atau password salah." });
    }
    if (!user.is_active) {
      return res.status(403).json({ message: "Akun ini dinonaktifkan. Hubungi pengurus koperasi." });
    }

    await pool.query("UPDATE users SET last_login_at = NOW() WHERE id = ?", [user.id]);

    return res.json({ token: signToken(user), user: toPublicUser(user) });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------- CEK SESI
router.get("/me", requireAuth, (req, res) => {
  res.json({ user: toPublicUser(req.user) });
});

// ---------------------------------------------------------------- EDIT PROFIL
// Hanya nama, alamat, jenis usaha, dan email yang boleh diubah. NIK/NIB, role,
// dan password sengaja TIDAK bisa diubah lewat endpoint ini.
router.patch("/me", requireAuth, async (req, res, next) => {
  try {
    const fullName = str(req.body.fullName);
    const address = str(req.body.address);
    const businessType = str(req.body.businessType);
    const email = str(req.body.email).toLowerCase();

    const fieldError = checkProfileFields({ fullName, address, businessType, email });
    if (fieldError) return res.status(400).json({ message: fieldError });

    await pool.query(
      "UPDATE users SET full_name = ?, address = ?, business_type = ?, email = ? WHERE id = ?",
      [fullName, address, businessType || null, email || null, req.user.id]
    );
    const [rows] = await pool.query("SELECT * FROM users WHERE id = ? LIMIT 1", [req.user.id]);

    res.json({ message: "Profil berhasil diperbarui.", user: toPublicUser(rows[0]) });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------- GANTI PASSWORD (sudah login)
router.patch("/password", requireAuth, passwordLimiter, async (req, res, next) => {
  try {
    const currentPassword = pw(req.body.currentPassword);
    const newPassword = pw(req.body.newPassword);

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: "Password saat ini dan password baru wajib diisi." });
    }
    const passwordError = checkNewPassword(newPassword);
    if (passwordError) return res.status(400).json({ message: passwordError });

    const ok = await bcrypt.compare(currentPassword, req.user.password_hash);
    if (!ok) return res.status(400).json({ message: "Password saat ini salah." });
    if (currentPassword === newPassword) {
      return res.status(400).json({ message: "Password baru harus berbeda dari password saat ini." });
    }

    const hash = await bcrypt.hash(newPassword, 10);
    await pool.query("UPDATE users SET password_hash = ?, password_changed_at = ? WHERE id = ?", [
      hash,
      nowSeconds(),
      req.user.id,
    ]);

    // Semua token lama jadi tidak berlaku (perangkat lain keluar); perangkat ini dapat token baru.
    res.json({ message: "Password berhasil diganti.", token: signToken(req.user) });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------- LUPA PASSWORD
// Jawabannya SELALU sama, apa pun hasilnya, supaya orang tidak bisa mengecek
// NIK/NIB mana yang terdaftar.
router.post("/forgot-password", forgotLimiter, async (req, res, next) => {
  try {
    const identifier = str(req.body.identifier);
    if (!identifier) return res.status(400).json({ message: "NIK/NIB wajib diisi." });

    const generic = {
      message: "Jika NIK/NIB terdaftar dan memiliki email, link reset password sudah dikirim. Cek inbox dan folder spam.",
    };

    const [rows] = await pool.query(
      "SELECT id, full_name, email, is_active FROM users WHERE identifier = ? LIMIT 1",
      [identifier]
    );
    const user = rows[0];

    if (user && user.is_active && user.email) {
      const token = crypto.randomBytes(32).toString("hex");
      await pool.query("DELETE FROM password_resets WHERE user_id = ?", [user.id]); // permintaan lama batal
      await pool.query("INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)", [
        user.id,
        sha256(token),
        new Date(Date.now() + 30 * 60 * 1000), // berlaku 30 menit
      ]);
      // Tidak di-await: supaya kecepatan respons tidak membocorkan apakah akunnya ada.
      sendResetEmail({ to: user.email, name: user.full_name, link: `${appUrl()}/reset-password/${token}` }).catch(
        (err) => console.error("✗ Gagal mengirim email reset:", err.message)
      );
    } else if (user && user.is_active) {
      console.log(`[reset] Akun ${identifier} belum punya email, link tidak dikirim.`);
    }

    return res.json(generic);
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------- RESET PASSWORD (dari link email)
router.post("/reset-password", resetLimiter, async (req, res, next) => {
  try {
    const token = str(req.body.token);
    const password = pw(req.body.password);
    const invalid = () =>
      res.status(400).json({ message: "Link reset tidak valid atau sudah kedaluwarsa. Minta link baru." });

    if (!/^[a-f0-9]{64}$/.test(token)) return invalid();
    const passwordError = checkNewPassword(password);
    if (passwordError) return res.status(400).json({ message: passwordError });

    const [rows] = await pool.query("SELECT * FROM password_resets WHERE token_hash = ? LIMIT 1", [sha256(token)]);
    const reset = rows[0];
    if (!reset || reset.used_at || new Date(reset.expires_at) < new Date()) return invalid();

    // Tandai terpakai lebih dulu (atomik): satu link hanya bisa dipakai sekali.
    const [claim] = await pool.query("UPDATE password_resets SET used_at = ? WHERE id = ? AND used_at IS NULL", [
      nowSeconds(),
      reset.id,
    ]);
    if (claim.affectedRows !== 1) return invalid();

    const hash = await bcrypt.hash(password, 10);
    await pool.query("UPDATE users SET password_hash = ?, password_changed_at = ? WHERE id = ?", [
      hash,
      nowSeconds(),
      reset.user_id,
    ]);
    await pool.query("DELETE FROM password_resets WHERE user_id = ?", [reset.user_id]);

    res.json({ message: "Password berhasil diatur ulang. Silakan masuk." });
  } catch (err) {
    next(err);
  }
});

export default router;
