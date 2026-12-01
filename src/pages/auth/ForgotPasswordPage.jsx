import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Link, TextField } from "@adobe/react-spectrum";
import AuthLayout from "../../layouts/AuthLayout.jsx";
import Btn from "../../components/ui/Btn.jsx";
import PasswordField from "../../components/ui/PasswordField.jsx";
import { resetWithPinRequest } from "../../services/authApi.js";
import "./AuthForm.css";

const INITIAL_FORM = { identifier: "", pin: "", password: "", confirm: "" };

/** Lupa password tanpa email: NIK/NIB + PIN pemulihan (dibuat saat daftar) + password baru. */
export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const setField = (name) => (value) => setForm((prev) => ({ ...prev, [name]: value }));
  const setDigits = (name, max) => (value) => setField(name)(value.replace(/\D/g, "").slice(0, max));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const identifier = form.identifier.trim();
    if (!identifier || !form.pin || !form.password || !form.confirm) {
      setError("Semua kolom wajib diisi.");
      return;
    }
    if (!/^(\d{16}|\d{13})$/.test(identifier)) {
      setError("NIK harus 16 digit atau NIB 13 digit (angka saja).");
      return;
    }
    if (!/^\d{6}$/.test(form.pin)) {
      setError("PIN pemulihan harus 6 digit angka.");
      return;
    }
    if (form.password.length < 8) {
      setError("Password baru minimal 8 karakter.");
      return;
    }
    if (form.password !== form.confirm) {
      setError("Konfirmasi password baru tidak sama.");
      return;
    }

    setLoading(true);
    try {
      await resetWithPinRequest(identifier, form.pin, form.password);
      navigate("/masuk", { replace: true, state: { passwordReset: true } });
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <AuthLayout imageSide="left" pageLabel="Lupa Password">
      <div className="auth-heading">
        <p className="auth-heading__eyebrow">Parakarsa</p>
        <h1 className="auth-heading__title">Atur Ulang Password</h1>
      </div>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <p>
          Masukkan NIK/NIB dan PIN pemulihan yang kamu buat saat mendaftar, lalu buat password baru. Jika PIN salah 3 kali,
          akun dikunci sementara selama 30 menit (tidak bisa Lupa Password maupun Masuk).
        </p>

        <TextField
          label="NIK/NIB (NIK 16 digit, NIB 13 digit, angka saja)"
          name="identifier"
          value={form.identifier}
          onChange={setDigits("identifier", 16)}
          autoComplete="username"
          inputMode="numeric"
          maxLength={16}
          width="100%"
        />
        <PasswordField
          label="PIN Pemulihan (6 digit angka)"
          name="pin"
          value={form.pin}
          onChange={setDigits("pin", 6)}
          autoComplete="off"
          inputMode="numeric"
          maxLength={6}
        />
        <PasswordField
          label="Password baru (min. 8 karakter)"
          name="password"
          value={form.password}
          onChange={setField("password")}
          autoComplete="new-password"
        />
        <PasswordField
          label="Ulangi password baru"
          name="confirm"
          value={form.confirm}
          onChange={setField("confirm")}
          autoComplete="new-password"
        />

        {error && <p className="auth-form__error">{error}</p>}

        <Btn type="submit" block isDisabled={loading} UNSAFE_className="auth-form__submit">
          {loading ? "Memproses..." : "Simpan Password Baru"}
        </Btn>
      </form>

      <p className="auth-form__switch">
        Ingat password? <Link href="/masuk">Masuk</Link>
      </p>
    </AuthLayout>
  );
}
