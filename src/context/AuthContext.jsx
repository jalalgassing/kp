import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  TOKEN_KEY,
  changePasswordRequest,
  getToken,
  loginRequest,
  meRequest,
  registerRequest,
  updateProfileRequest,
  updateRecoveryPinRequest,
} from "../services/authApi.js";

/**
 * Sesi login sungguhan: login/daftar dicek ke backend (Express + MySQL).
 * Token JWT disimpan di sessionStorage, dikirim ke server lewat header
 * Authorization. sessionStorage hilang saat tab/browser ditutup, jadi membuka
 * web di lain waktu tidak otomatis masuk ke akun siapa pun. Refresh di tab yang
 * sama tetap login. Data user di sini hanya cache supaya tampilan tidak berkedip
 * saat refresh; keabsahannya dicek ulang ke server (/auth/me).
 */

const AuthContext = createContext(null);
const USER_KEY = "parakarsa_session";

// Versi lama menyimpan sesi di localStorage (bertahan berhari-hari). Hapus sisa sesi itu
// supaya orang yang pernah login tidak otomatis masuk lagi saat membuka web.
try {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
} catch {
  /* abaikan */
}

function loadSession() {
  try {
    const token = sessionStorage.getItem(TOKEN_KEY);
    const raw = sessionStorage.getItem(USER_KEY);
    // Sesi lama (simulasi) tidak punya token -> dianggap tidak valid.
    if (!token || !raw) {
      sessionStorage.removeItem(USER_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
      return null;
    }
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadSession);

  useEffect(() => {
    if (user) sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    else sessionStorage.removeItem(USER_KEY);
  }, [user]);

  const logout = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  // Cek ke server apakah token masih berlaku (mis. sudah kedaluwarsa / akun dinonaktifkan).
  useEffect(() => {
    const token = getToken();
    if (!token) return;
    meRequest(token)
      .then((data) => setUser(data.user))
      .catch((err) => {
        if (err.status === 401 || err.status === 403) logout();
        // Gagal jaringan: biarkan sesi tetap, jangan paksa keluar.
      });
  }, [logout]);

  /** Lempar Error (dengan pesan siap tampil) kalau gagal. */
  const login = async (identifier, password) => {
    const data = await loginRequest(identifier, password);
    sessionStorage.setItem(TOKEN_KEY, data.token);
    setUser(data.user);
    return data.user;
  };

  const register = (form) => registerRequest(form);

  /** Simpan perubahan profil (nama, alamat, jenis usaha) lalu perbarui data user di layar. */
  const updateProfile = async (form) => {
    const data = await updateProfileRequest(getToken(), form);
    setUser(data.user);
    return data.user;
  };

  /** Atur / ganti PIN pemulihan (wajib password saat ini). */
  const updateRecoveryPin = async (currentPassword, pin) => {
    const data = await updateRecoveryPinRequest(getToken(), currentPassword, pin);
    setUser(data.user);
    return data.user;
  };

  /** Ganti password. Server memberi token baru (token lama otomatis tidak berlaku). */
  const changePassword = async (currentPassword, newPassword) => {
    const data = await changePasswordRequest(getToken(), currentPassword, newPassword);
    sessionStorage.setItem(TOKEN_KEY, data.token);
  };

  const value = { user, isLoggedIn: Boolean(user), login, register, updateProfile, updateRecoveryPin, changePassword, logout };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam <AuthProvider>");
  return ctx;
}
