import { useState } from "react";
import { ActionButton, TextField } from "@adobe/react-spectrum";
import Visibility from "@spectrum-icons/workflow/Visibility";
import VisibilityOff from "@spectrum-icons/workflow/VisibilityOff";

/** Kolom password = Spectrum <TextField type="password"> + tombol lihat/sembunyikan. */
export default function PasswordField({ label, value, onChange, name, autoComplete, description, inputMode, maxLength }) {
  const [show, setShow] = useState(false);
  return (
    <div className="auth-field auth-field--password">
      <TextField
        label={label}
        name={name}
        type={show ? "text" : "password"}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        description={description}
        inputMode={inputMode}
        maxLength={maxLength}
        width="100%"
      />
      <ActionButton
        isQuiet
        UNSAFE_className="auth-field__toggle"
        onPress={() => setShow((v) => !v)}
        aria-label={show ? "Sembunyikan password" : "Tampilkan password"}
      >
        {show ? <VisibilityOff /> : <Visibility />}
      </ActionButton>
    </div>
  );
}
