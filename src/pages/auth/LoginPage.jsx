import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Link, TextField } from "@adobe/react-spectrum";
import AuthLayout from "../../layouts/AuthLayout.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import Btn from "../../components/ui/Btn.jsx";
import PasswordField from "../../components/ui/PasswordField.jsx";
import "./AuthForm.css";

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [form, setForm] = useState({ identifier: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const setField = (name) => (value) => setForm((prev) => ({ ...prev, [name]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.identifier.trim() || !form.password.trim()) {
      setError("NIK/NIB dan password wajib diisi.");
      return;
    }

    setLoading(true);
    try {
      await login(form.identifier.trim(), form.password);
      // Kalau datang dari halaman yang butuh login, kembali ke sana setelah masuk.
      const from = location.state?.from;
      navigate(from?.pathname?.startsWith("/main") ? `${from.pathname}${from.search || ""}` : "/main", { replace: true });
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <AuthLayout imageSide="left" pageLabel="Masuk">
      <div className="auth-heading">
        <p className="auth-heading__eyebrow">Parakarsa</p>
        <h1 className="auth-heading__title">Smart Aggregator Hub</h1>
      </div>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {location.state?.registered && (
          <p className="auth-form__success">Akun berhasil dibuat. Silakan masuk.</p>
        )}
        {location.state?.passwordReset && (
          <p className="auth-form__success">Password berhasil diatur ulang. Silakan masuk dengan password baru.</p>
        )}

        <TextField
          label="NIK/NIB"
          name="identifier"
          value={form.identifier}
          onChange={setField("identifier")}
          autoComplete="username"
          inputMode="numeric"
          width="100%"
        />

        <PasswordField
          label="Password"
          name="password"
          value={form.password}
          onChange={setField("password")}
          autoComplete="current-password"
        />

        {error && <p className="auth-form__error">{error}</p>}

        <Link href="/lupa-password" isQuiet variant="secondary" UNSAFE_className="auth-form__forgot">
          Lupa password?
        </Link>

        <Btn type="submit" block isDisabled={loading} UNSAFE_className="auth-form__submit">
          {loading ? "Memproses..." : "Masuk"}
        </Btn>
      </form>

      <p className="auth-form__switch">
        Belum memiliki akun? <Link href="/daftar">Daftar</Link>
      </p>
    </AuthLayout>
  );
}
