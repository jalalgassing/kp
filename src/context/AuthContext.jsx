import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  TOKEN_KEY,
  changePasswordRequest,
  getToken,
  loginRequest,
  meRequest,
  registerRequest,
  updateProfileRequest,
} from "../services/authApi.js";

/**
 * Sesi login sungguhan: login/daftar dicek ke backend (Express + MySQL).
 * Token JWT disimpan di localStorage, dikirim ke server lewat header
 * Authorization. Data user di localStorage hanya cache supaya tampilan
 * tidak berkedip saat refresh; keabsahannya dicek ulang ke server (/auth/me).
 */

const AuthContext = createContext(null);
const USER_KEY = "parakarsa_session";

function loadSession() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const raw = localStorage.getItem(USER_KEY);
    // Sesi lama (simulasi) tidak punya token -> dianggap tidak valid.
    if (!token || !raw) {
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem(TOKEN_KEY);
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
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  }, [user]);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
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
    localStorage.setItem(TOKEN_KEY, data.token);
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

  /** Ganti password. Server memberi token baru (token lama otomatis tidak berlaku). */
  const changePassword = async (currentPassword, newPassword) => {
    const data = await changePasswordRequest(getToken(), currentPassword, newPassword);
    localStorage.setItem(TOKEN_KEY, data.token);
  };

  const value = { user, isLoggedIn: Boolean(user), login, register, updateProfile, changePassword, logout };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam <AuthProvider>");
  return ctx;
}
