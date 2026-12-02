import "dotenv/config";
import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.js";
import verifyRoutes from "./routes/verify.js";
import adminRoutes from "./routes/admin.js";
import hakiRoutes from "./routes/haki.js";
import workforceRoutes from "./routes/workforce.js";
import favoritesRoutes from "./routes/favorites.js";
import aiRoutes from "./routes/ai.js";
import adminHakiRoutes from "./routes/adminHaki.js";
import adminWorkforceRoutes from "./routes/adminWorkforce.js";
import adminAiRoutes from "./routes/adminAi.js";
import { checkConnection } from "./db.js";

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.startsWith("GANTI_")) {
  console.error("✗ JWT_SECRET belum diisi dengan benar di file server/.env (minimal 32 karakter acak).");
  process.exit(1);
}

const app = express();

app.use(
  cors({
    origin: (process.env.CLIENT_ORIGIN || "http://localhost:5173").split(",").map((s) => s.trim()),
  })
);
app.use(express.json({ limit: "100kb" }));

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/auth", authRoutes);
app.use("/api/verify", verifyRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/admin/haki", adminHakiRoutes);
app.use("/api/admin/workforce", adminWorkforceRoutes);
app.use("/api/admin/ai", adminAiRoutes);
app.use("/api/haki", hakiRoutes);
app.use("/api/workforce", workforceRoutes);
app.use("/api/favorites", favoritesRoutes);
app.use("/api/ai", aiRoutes);

app.use("/api", (_req, res) => res.status(404).json({ message: "Endpoint tidak ditemukan." }));

// Penangkap error terakhir: jangan bocorkan detail internal ke pengguna.
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Format data tidak valid." });
  }
  console.error(err);
  res.status(500).json({ message: "Terjadi kesalahan pada server." });
});

const port = Number(process.env.PORT || 3001);
await checkConnection();
app.listen(port, () => console.log(`✓ API berjalan di http://localhost:${port}`));
