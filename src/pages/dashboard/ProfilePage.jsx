import { useEffect, useState } from "react";
import { TextField } from "@adobe/react-spectrum";
import { useAuth } from "../../context/AuthContext.jsx";
import Btn from "../../components/ui/Btn.jsx";
import PasswordField from "../../components/ui/PasswordField.jsx";
import "./ProfilePage.css";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const fromUser = (user) => ({
  fullName: user?.name || "",
  email: user?.email || "",
  address: user?.address || "",
  businessType: user?.businessType || "",
});

function formatDate(value) {
  const d = value ? new Date(value) : null;
  if (!d || Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

/** Halaman "Profil Saya": ubah data diri dan ganti password. */
export default function ProfilePage() {
  const { user, updateProfile, updateRecoveryPin, changePassword } = useAuth();

  // ---- Data diri
  const [form, setForm] = useState(() => fromUser(user));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  // Samakan form dengan data terbaru dari server (mis. setelah disimpan / refresh).
  useEffect(() => {
    setForm(fromUser(user));
  }, [user?.name, user?.email, user?.address, user?.businessType]); // eslint-disable-line react-hooks/exhaustive-deps

  const setField = (name) => (value) => {
    setMessage({ type: "", text: "" });
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const saved = fromUser(user);
  const dirty = Object.keys(form).some((k) => form[k].trim() !== saved[k]);

  const initials = (user?.name || "P")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const handleSubmit = async (e) => {
    e.preventDefault();
    const fullName = form.fullName.trim();
    const email = form.email.trim();
    const address = form.address.trim();
    const businessType = form.businessType.trim();

    if (fullName.length < 2) return setMessage({ type: "error", text: "Nama lengkap minimal 2 karakter." });
    if (email && !EMAIL_RE.test(email)) return setMessage({ type: "error", text: "Format email tidak valid." });
    if (address.length < 5) return setMessage({ type: "error", text: "Alamat minimal 5 karakter." });
    if (businessType.length > 100) return setMessage({ type: "error", text: "Jenis usaha maksimal 100 karakter." });

    setSaving(true);
    try {
      await updateProfile({ fullName, email, address, businessType });
      setMessage({ type: "success", text: "Profil berhasil disimpan." });
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  };

  // ---- Ganti password
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMessage, setPwMessage] = useState({ type: "", text: "" });

  const setPwField = (name) => (value) => {
    setPwMessage({ type: "", text: "" });
    setPw((prev) => ({ ...prev, [name]: value }));
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!pw.current || !pw.next || !pw.confirm) return setPwMessage({ type: "error", text: "Semua kolom password wajib diisi." });
    if (pw.next.length < 8) return setPwMessage({ type: "error", text: "Password baru minimal 8 karakter." });
    if (pw.next !== pw.confirm) return setPwMessage({ type: "error", text: "Konfirmasi password baru tidak sama." });
    if (pw.next === pw.current) return setPwMessage({ type: "error", text: "Password baru harus berbeda dari password saat ini." });

    setPwSaving(true);
    try {
      await changePassword(pw.current, pw.next);
      setPw({ current: "", next: "", confirm: "" });
      setPwMessage({ type: "success", text: "Password berhasil diganti. Perangkat lain akan diminta masuk lagi." });
    } catch (err) {
      setPwMessage({ type: "error", text: err.message });
    } finally {
      setPwSaving(false);
    }
  };

  // ---- PIN pemulihan
  const [pin, setPin] = useState({ current: "", next: "", confirm: "" });
  const [pinSaving, setPinSaving] = useState(false);
  const [pinMessage, setPinMessage] = useState({ type: "", text: "" });

  const setPinField = (name, digitsOnly) => (value) => {
    setPinMessage({ type: "", text: "" });
    setPin((prev) => ({ ...prev, [name]: digitsOnly ? value.replace(/\D/g, "").slice(0, 6) : value }));
  };

  const handlePinSubmit = async (e) => {
    e.preventDefault();
    if (!pin.current || !pin.next || !pin.confirm) return setPinMessage({ type: "error", text: "Semua kolom wajib diisi." });
    if (!/^\d{6}$/.test(pin.next)) return setPinMessage({ type: "error", text: "PIN pemulihan harus 6 digit angka." });
    if (pin.next !== pin.confirm) return setPinMessage({ type: "error", text: "Konfirmasi PIN tidak sama." });

    setPinSaving(true);
    try {
      await updateRecoveryPin(pin.current, pin.next);
      setPin({ current: "", next: "", confirm: "" });
      setPinMessage({ type: "success", text: "PIN pemulihan berhasil disimpan." });
    } catch (err) {
      setPinMessage({ type: "error", text: err.message });
    } finally {
      setPinSaving(false);
    }
  };

  return (
    <div className="profile">
      <aside className="profile__summary">
        <span className="profile__avatar">{initials}</span>
        <h2 className="profile__name">{user?.name}</h2>
        <p className="profile__role">{user?.role}</p>
        <dl className="profile__meta">
          <div><dt>Nomor Anggota</dt><dd>{user?.memberNumber || "-"}</dd></div>
          <div><dt>Bergabung</dt><dd>{formatDate(user?.createdAt)}</dd></div>
        </dl>
      </aside>

      <div className="profile__main">
        <form className="profile__card" onSubmit={handleSubmit} noValidate>
          <h2 className="profile__title">Data Diri</h2>
          <p className="profile__hint">Perubahan di sini langsung tampil di Kartu Anggota.</p>

          <div className="profile__fields">
            <TextField label="Nama Lengkap" value={form.fullName} onChange={setField("fullName")} width="100%" />
            <TextField
              label={user?.identifierType || "NIK/NIB"}
              value={user?.identifier || ""}
              isReadOnly
              description="Tidak bisa diubah. Hubungi pengurus kalau ada kesalahan."
              width="100%"
            />
            <TextField
              label="Email"
              type="email"
              value={form.email}
              onChange={setField("email")}
              description="Opsional."
              width="100%"
            />
            <TextField label="Alamat" value={form.address} onChange={setField("address")} width="100%" />
            <TextField
              label="Jenis Usaha"
              value={form.businessType}
              onChange={setField("businessType")}
              description="Contoh: Kuliner, Fashion, Kerajinan, Jasa"
              width="100%"
            />
          </div>

          {message.text && (
            <p className={`profile__msg profile__msg--${message.type}`} role="status">
              {message.text}
            </p>
          )}

          <div className="profile__actions">
            <Btn type="submit" isDisabled={!dirty || saving}>
              {saving ? "Menyimpan..." : "Simpan Perubahan"}
            </Btn>
          </div>
        </form>

        <form className="profile__card" onSubmit={handlePasswordSubmit} noValidate>
          <h2 className="profile__title">Ganti Password</h2>
          <p className="profile__hint">Gunakan minimal 8 karakter yang sulit ditebak.</p>

          <div className="profile__fields">
            <PasswordField label="Password saat ini" name="currentPassword" value={pw.current} onChange={setPwField("current")} autoComplete="current-password" />
            <PasswordField label="Password baru" name="newPassword" value={pw.next} onChange={setPwField("next")} autoComplete="new-password" />
            <PasswordField label="Ulangi password baru" name="confirmPassword" value={pw.confirm} onChange={setPwField("confirm")} autoComplete="new-password" />
          </div>

          {pwMessage.text && (
            <p className={`profile__msg profile__msg--${pwMessage.type}`} role="status">
              {pwMessage.text}
            </p>
          )}

          <div className="profile__actions">
            <Btn type="submit" isDisabled={pwSaving}>
              {pwSaving ? "Menyimpan..." : "Ganti Password"}
            </Btn>
          </div>
        </form>

        <form className="profile__card" onSubmit={handlePinSubmit} noValidate>
          <h2 className="profile__title">PIN Pemulihan</h2>
          <p className="profile__hint">
            {user?.hasRecoveryPin
              ? "PIN sudah diatur. Isi di bawah kalau mau menggantinya. PIN dipakai saat Lupa Password."
              : "PIN belum diatur. Tanpa PIN kamu tidak bisa mengatur ulang password kalau lupa. Buat sekarang."}
          </p>

          <div className="profile__fields">
            <PasswordField label="Password saat ini" name="pinCurrentPassword" value={pin.current} onChange={setPinField("current")} autoComplete="current-password" />
            <PasswordField label="PIN baru (6 digit angka)" name="newPin" value={pin.next} onChange={setPinField("next", true)} autoComplete="off" inputMode="numeric" maxLength={6} />
            <PasswordField label="Ulangi PIN baru" name="confirmPin" value={pin.confirm} onChange={setPinField("confirm", true)} autoComplete="off" inputMode="numeric" maxLength={6} />
          </div>

          {pinMessage.text && (
            <p className={`profile__msg profile__msg--${pinMessage.type}`} role="status">
              {pinMessage.text}
            </p>
          )}

          <div className="profile__actions">
            <Btn type="submit" isDisabled={pinSaving}>
              {pinSaving ? "Menyimpan..." : user?.hasRecoveryPin ? "Ganti PIN" : "Simpan PIN"}
            </Btn>
          </div>
        </form>
      </div>
    </div>
  );
}
