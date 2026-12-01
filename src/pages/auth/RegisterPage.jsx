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
};

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const setField = (name) => (value) => setForm((prev) => ({ ...prev, [name]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const fullName = form.fullName.trim();
    const identifier = form.identifier.trim();
    const address = form.address.trim();
    const email = form.email.trim();
    const businessType = form.businessType.trim();
    const { password } = form;

    if (!fullName || !identifier || !email || !address || !password.trim()) {
      setError("Semua kolom wajib diisi.");
      return;
    }
    if (!/^(\d{16}|\d{13})$/.test(identifier)) {
      setError("NIK harus 16 digit atau NIB 13 digit (angka saja).");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Format email tidak valid.");
      return;
    }
    if (password.length < 8) {
      setError("Password minimal 8 karakter.");
      return;
    }

    if (businessType.length > 100) {
      setError("Jenis usaha maksimal 100 karakter.");
      return;
    }

    setLoading(true);
    try {
      await register({ fullName, identifier, email, address, businessType, password });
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
        <TextField label="NIK/NIB" name="identifier" value={form.identifier} onChange={setField("identifier")} autoComplete="username" inputMode="numeric" width="100%" />
        <TextField label="Email" name="email" type="email" value={form.email} onChange={setField("email")} autoComplete="email" description="Dipakai untuk reset password" width="100%" />
        <TextField label="Alamat" name="address" value={form.address} onChange={setField("address")} autoComplete="street-address" width="100%" />
        <TextField label="Jenis Usaha (opsional)" name="businessType" value={form.businessType} onChange={setField("businessType")} description="Contoh: Kuliner, Fashion, Kerajinan, Jasa" width="100%" />
        <PasswordField label="Password (min. 8 karakter)" name="password" value={form.password} onChange={setField("password")} autoComplete="new-password" />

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
