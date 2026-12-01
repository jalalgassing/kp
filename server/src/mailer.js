// Pengiriman email reset password.
// - Kalau SMTP_HOST diisi di .env  -> dikirim lewat email sungguhan (nodemailer).
// - Kalau kosong (mode pengembangan) -> link dicetak di terminal backend.

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// App Password Gmail sering tersalin dengan spasi ("abcd efgh ijkl mnop"); spasinya dibuang.
function smtpPassword() {
  const pass = process.env.SMTP_PASS || "";
  return /gmail\.com$/i.test(process.env.SMTP_HOST || "") ? pass.replace(/\s+/g, "") : pass;
}

let transporter = null;
export async function getTransport() {
  if (!process.env.SMTP_HOST) return null;
  if (!transporter) {
    const { default: nodemailer } = await import("nodemailer"); // dimuat hanya kalau SMTP dipakai
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: smtpPassword() } : undefined,
    });
  }
  return transporter;
}

export async function sendResetEmail({ to, name, link }) {
  const transport = await getTransport();

  if (!transport) {
    console.log("\n┌─ [MODE PENGEMBANGAN] Email reset password tidak dikirim (SMTP belum diatur)");
    console.log(`│ Untuk : ${name} <${to}>`);
    console.log("│ Buka link ini di browser (berlaku 30 menit):");
    console.log(`│ ${link}`);
    console.log("└─\n");
    return;
  }

  await transport.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject: "Reset password akun Parakarsa",
    text:
      `Halo ${name},\n\nKami menerima permintaan reset password akun Parakarsa kamu.\n` +
      `Buka link berikut (berlaku 30 menit):\n${link}\n\n` +
      `Kalau bukan kamu yang meminta, abaikan email ini. Password kamu tidak berubah.`,
    html:
      `<p>Halo ${escapeHtml(name)},</p>` +
      `<p>Kami menerima permintaan reset password akun Parakarsa kamu.</p>` +
      `<p><a href="${escapeHtml(link)}">Atur password baru</a> (berlaku 30 menit)</p>` +
      `<p>Kalau bukan kamu yang meminta, abaikan email ini. Password kamu tidak berubah.</p>`,
  });
}
