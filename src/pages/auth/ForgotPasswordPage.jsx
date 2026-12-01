import { useState } from "react";
import { Link, TextField } from "@adobe/react-spectrum";
import AuthLayout from "../../layouts/AuthLayout.jsx";
import Btn from "../../components/ui/Btn.jsx";
import { forgotPasswordRequest } from "../../services/authApi.js";
import "./AuthForm.css";

export default function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState("");
  const [error, setError] = useState("");
  const [sentMessage, setSentMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!identifier.trim()) {
      setError("NIK/NIB wajib diisi.");
      return;
    }
    setLoading(true);
    try {
      const data = await forgotPasswordRequest(identifier.trim());
      setSentMessage(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout imageSide="left" pageLabel="Lupa Password">
      <div className="auth-heading">
        <p className="auth-heading__eyebrow">Parakarsa</p>
        <h1 className="auth-heading__title">Atur Ulang Password</h1>
      </div>

      {sentMessage ? (
        <div className="auth-form">
          <p className="auth-form__success">{sentMessage}</p>
          <Btn to="/masuk" block UNSAFE_className="auth-form__submit">
            Kembali ke Masuk
          </Btn>
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <p>Masukkan NIK/NIB akunmu. Kami kirim link untuk membuat password baru ke email yang terdaftar.</p>

          <TextField
            label="NIK/NIB"
            name="identifier"
            value={identifier}
            onChange={setIdentifier}
            autoComplete="username"
            inputMode="numeric"
            width="100%"
          />

          {error && <p className="auth-form__error">{error}</p>}

          <Btn type="submit" block isDisabled={loading} UNSAFE_className="auth-form__submit">
            {loading ? "Memproses..." : "Kirim Link Reset"}
          </Btn>
        </form>
      )}

      <p className="auth-form__switch">
        Ingat password? <Link href="/masuk">Masuk</Link>
      </p>
    </AuthLayout>
  );
}
