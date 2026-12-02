import rateLimit from "express-rate-limit";

/** Pembatas per AKUN (bukan per alamat IP). Pakai SETELAH requireAuth. */
export const perUserLimiter = (limit, windowMs, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => `u${req.user.id}`,
    message: { message },
  });
