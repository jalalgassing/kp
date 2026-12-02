// Pemanggil API fitur anggota (HAKI, Shared Workforce, Favorit, AI) dan fitur admin-nya.
// Semua butuh login; server menolak (403) permintaan admin dari akun non-admin.
import { getToken, request } from "./authApi.js";

const authed = () => ({ token: getToken() });
const qs = (params = {}) =>
  new URLSearchParams(Object.entries(params).filter(([, v]) => v !== "" && v != null)).toString();
const post = (path, body) => request(path, { method: "POST", body, ...authed() });
const patch = (path, body) => request(path, { method: "PATCH", body, ...authed() });
const get = (path, params) => request(`${path}${params ? `?${qs(params)}` : ""}`, authed());

// ---- anggota
export const hakiServicesRequest = () => get("/haki/services");
export const hakiApplicationsRequest = () => get("/haki/applications");
export const hakiApplyRequest = (body) => post("/haki/applications", body);

export const talentsRequest = () => get("/workforce/talents");
export const inquiriesRequest = () => get("/workforce/inquiries");
export const inquiryCreateRequest = (body) => post("/workforce/inquiries", body);

export const favoritesRequest = () => get("/favorites");
export const favoriteToggleRequest = (kind, refId) => post("/favorites/toggle", { kind, refId });

export const aiStatusRequest = () => get("/ai/status");
export const aiChatRequest = (body) => post("/ai/chat", body);

// ---- admin
export const adminHakiServicesRequest = () => get("/admin/haki/services");
export const adminHakiServiceSave = (id, body) => (id ? patch(`/admin/haki/services/${id}`, body) : post("/admin/haki/services", body));
export const adminHakiApplicationsRequest = (params) => get("/admin/haki/applications", params);
export const adminHakiApplicationUpdate = (id, body) => patch(`/admin/haki/applications/${id}`, body);

export const adminTalentsRequest = () => get("/admin/workforce/talents");
export const adminTalentSave = (id, body) => (id ? patch(`/admin/workforce/talents/${id}`, body) : post("/admin/workforce/talents", body));
export const adminInquiriesRequest = (params) => get("/admin/workforce/inquiries", params);
export const adminInquiryUpdate = (id, body) => patch(`/admin/workforce/inquiries/${id}`, body);

export const adminAiOverviewRequest = () => get("/admin/ai/overview");
export const adminAiSettingsSave = (body) => request("/admin/ai/settings", { method: "PUT", body, ...authed() });
