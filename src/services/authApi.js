// Pemanggil API autentikasi (backend Express di folder /server).
// Saat dev, "/api" diteruskan Vite ke http://localhost:3001 (lihat vite.config.js).
// Saat deploy, set VITE_API_URL ke alamat backend publik.
const BASE = import.meta.env.VITE_API_URL || "/api";

export const TOKEN_KEY = "parakarsa_token";
// Token disimpan di sessionStorage (bukan localStorage): sesi login hilang saat tab/browser
// ditutup, jadi membuka web di waktu lain selalu mulai dalam keadaan BELUM masuk.
export const getToken = () => sessionStorage.getItem(TOKEN_KEY);

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function request(path, { method = "GET", body, token } = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Tidak dapat terhubung ke server. Coba lagi sebentar.", 0);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* respons bukan JSON (mis. backend mati) */
  }

  if (!res.ok) {
    const fallback = res.status >= 500
      ? "Server tidak merespons. Pastikan backend sudah dijalankan."
      : "Terjadi kesalahan. Coba lagi.";
    throw new ApiError(data?.message || fallback, res.status);
  }
  return data;
}

export const registerRequest = (form) => request("/auth/register", { method: "POST", body: form });
export const loginRequest = (identifier, password) =>
  request("/auth/login", { method: "POST", body: { identifier, password } });
export const meRequest = (token) => request("/auth/me", { token });
export const updateProfileRequest = (token, data) => request("/auth/me", { method: "PATCH", body: data, token });

// Publik (tanpa login): hasil scan QR kartu anggota.
export const verifyRequest = (token) => request(`/verify/${encodeURIComponent(token)}`);

export const changePasswordRequest = (token, currentPassword, newPassword) =>
  request("/auth/password", { method: "PATCH", body: { currentPassword, newPassword }, token });

// Publik (tanpa login): lupa & atur ulang password.
export const forgotPasswordRequest = (identifier) => request("/auth/forgot-password", { method: "POST", body: { identifier } });
// Lupa password lewat PIN pemulihan (tanpa email).
export const resetWithPinRequest = (identifier, pin, password) =>
  request("/auth/reset-with-pin", { method: "POST", body: { identifier, pin, password } });
export const updateRecoveryPinRequest = (token, currentPassword, pin) =>
  request("/auth/recovery-pin", { method: "PATCH", body: { currentPassword, pin }, token });
export const resetPasswordRequest = (token, password) => request("/auth/reset-password", { method: "POST", body: { token, password } });

// Khusus admin (server menolak dengan 403 kalau bukan admin).
const authed = () => ({ token: getToken() });
const query = (params) =>
  new URLSearchParams(Object.entries(params).filter(([, v]) => v !== "" && v != null)).toString();
export const adminStatsRequest = () => request("/admin/stats", authed());
export const adminMembersRequest = (params) => request(`/admin/members?${query(params)}`, authed());
export const adminUpdateMemberRequest = (id, body) => request(`/admin/members/${id}`, { method: "PATCH", body, ...authed() });
export const adminUnlockMemberRequest = (id) => request(`/admin/members/${id}/unlock`, { method: "POST", body: {}, ...authed() });
export const adminResetPasswordRequest = (id) =>
  request(`/admin/members/${id}/reset-password`, { method: "POST", body: {}, ...authed() });
export const adminLogsRequest = (page) => request(`/admin/logs?${query({ page })}`, authed());
