import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Link } from "@adobe/react-spectrum";
import AuthLayout from "../../layouts/AuthLayout.jsx";
import Btn from "../../components/ui/Btn.jsx";
import PasswordField from "../../components/ui/PasswordField.jsx";
import { resetPasswordRequest } from "../../services/authApi.js";
import "./AuthForm.css";

/** Tujuan link di email: buat password baru. */
export default function ResetPasswordPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("Password minimal 8 karakter.");
    if (password !== confirm) return setError("Konfirmasi password tidak sama.");

    setLoading(true);
    try {
      await resetPasswordRequest(token, password);
      navigate("/masuk", { replace: true, state: { passwordReset: true } });
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <AuthLayout imageSide="left" pageLabel="Password Baru">
      <div className="auth-heading">
        <p className="auth-heading__eyebrow">Parakarsa</p>
        <h1 className="auth-heading__title">Buat Password Baru</h1>
      </div>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <PasswordField label="Password baru (min. 8 karakter)" name="password" value={password} onChange={setPassword} autoComplete="new-password" />
        <PasswordField label="Ulangi password baru" name="confirm" value={confirm} onChange={setConfirm} autoComplete="new-password" />

        {error && <p className="auth-form__error">{error}</p>}

        <Btn type="submit" block isDisabled={loading} UNSAFE_className="auth-form__submit">
          {loading ? "Memproses..." : "Simpan Password Baru"}
        </Btn>
      </form>

      <p className="auth-form__switch">
        Link tidak berfungsi? <Link href="/lupa-password">Minta link baru</Link>
      </p>
    </AuthLayout>
  );
}
