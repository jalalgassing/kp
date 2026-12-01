import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Link, TextField } from "@adobe/react-spectrum";
import AuthLayout from "../../layouts/AuthLayout.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import Btn from "../../components/ui/Btn.jsx";
import PasswordField from "../../components/ui/PasswordField.jsx";
import "./AuthForm.css";

const INITIAL_FORM = {
  fullName: "",
  identifier: "",
  email: "",
  address: "",
  businessType: "",
  password: "",
  recoveryPin: "",
  recoveryPinConfirm: "",
};

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const setField = (name) => (value) => setForm((prev) => ({ ...prev, [name]: value }));
  // Kolom angka saja: huruf/simbol langsung dibuang, panjang dibatasi.
  const setDigits = (name, max) => (value) => setField(name)(value.replace(/\D/g, "").slice(0, max));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const fullName = form.fullName.trim();
    const identifier = form.identifier.trim();
    const address = form.address.trim();
    const email = form.email.trim();
    const businessType = form.businessType.trim();
    const { password, recoveryPin, recoveryPinConfirm } = form;

    if (!fullName || !identifier || !address || !password.trim() || !recoveryPin) {
      setError("Semua kolom wajib diisi (email dan jenis usaha boleh kosong).");
      return;
    }
    if (!/^(\d{16}|\d{13})$/.test(identifier)) {
      setError("NIK harus 16 digit atau NIB 13 digit (angka saja).");
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Format email tidak valid.");
      return;
    }
    if (password.length < 8) {
      setError("Password minimal 8 karakter.");
      return;
    }
    if (!/^\d{6}$/.test(recoveryPin)) {
      setError("PIN pemulihan harus 6 digit angka.");
      return;
    }
    if (recoveryPin !== recoveryPinConfirm) {
      setError("Konfirmasi PIN pemulihan tidak sama.");
      return;
    }

    if (businessType.length > 100) {
      setError("Jenis usaha maksimal 100 karakter.");
      return;
    }

    setLoading(true);
    try {
      await register({ fullName, identifier, email, address, businessType, password, recoveryPin });
      navigate("/masuk", { state: { registered: true } });
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <AuthLayout imageSide="right" pageLabel="Daftar">
      <div className="auth-heading">
        <p className="auth-heading__eyebrow">Parakarsa</p>
        <h1 className="auth-heading__title">Smart Aggregator Hub</h1>
      </div>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <TextField label="Nama Lengkap" name="fullName" value={form.fullName} onChange={setField("fullName")} autoComplete="name" width="100%" />
        <TextField label="NIK/NIB (NIK 16 digit, NIB 13 digit, angka saja)" name="identifier" value={form.identifier} onChange={setDigits("identifier", 16)} autoComplete="username" inputMode="numeric" maxLength={16} width="100%" />
        <TextField label="Email (opsional)" name="email" type="email" value={form.email} onChange={setField("email")} autoComplete="email" width="100%" />
        <TextField label="Alamat" name="address" value={form.address} onChange={setField("address")} autoComplete="street-address" width="100%" />
        <TextField label="Jenis Usaha (opsional)" name="businessType" value={form.businessType} onChange={setField("businessType")} description="Contoh: Kuliner, Fashion, Kerajinan, Jasa" width="100%" />
        <PasswordField label="Password (min. 8 karakter)" name="password" value={form.password} onChange={setField("password")} autoComplete="new-password" />

        <PasswordField label="PIN Pemulihan (6 digit angka)" name="recoveryPin" value={form.recoveryPin} onChange={setDigits("recoveryPin", 6)} autoComplete="off" inputMode="numeric" maxLength={6} description="Dipakai kalau kamu lupa password. Ingat baik-baik, jangan dibagikan." />
        <PasswordField label="Ulangi PIN Pemulihan" name="recoveryPinConfirm" value={form.recoveryPinConfirm} onChange={setDigits("recoveryPinConfirm", 6)} autoComplete="off" inputMode="numeric" maxLength={6} />

        {error && <p className="auth-form__error">{error}</p>}

        <Btn type="submit" block isDisabled={loading} UNSAFE_className="auth-form__submit">
          {loading ? "Memproses..." : "Daftar"}
        </Btn>
      </form>

      <p className="auth-form__switch">
        Sudah memiliki akun? <Link href="/masuk">Masuk</Link>
      </p>
    </AuthLayout>
  );
}
