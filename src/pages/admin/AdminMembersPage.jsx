import { useCallback, useEffect, useState } from "react";
import ModalDialog from "../../components/ui/ModalDialog.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import {
  adminMembersRequest,
  adminResetPasswordRequest,
  adminStatsRequest,
  adminUnlockMemberRequest,
  adminUpdateMemberRequest,
} from "../../services/authApi.js";
import "./AdminPages.css";

const ROLE_LABEL = { admin: "Admin", pengurus: "Pengurus", anggota: "Anggota" };

const STATS = [
  { key: "total", label: "Total anggota" },
  { key: "active", label: "Aktif" },
  { key: "inactive", label: "Nonaktif", warn: true },
  { key: "locked", label: "Terkunci", warn: true },
  { key: "noPin", label: "Belum punya PIN" },
  { key: "newThisWeek", label: "Baru 7 hari" },
];

const fmtDate = (v) => {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "-";
};
const fmtDateTime = (v) => {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime())
    ? d.toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "Belum pernah";
};
// NIK/NIB disamarkan di tabel; lengkapnya hanya di jendela detail.
const mask = (id) => (id && id.length > 8 ? `${id.slice(0, 4)}••••••••${id.slice(-4)}` : id);

/** Admin: ringkasan + daftar anggota + kelola per anggota. */
export default function AdminMembersPage() {
  const [stats, setStats] = useState(null);
  const [filters, setFilters] = useState({ search: "", role: "", status: "" });
  const [query, setQuery] = useState(filters); // filters yang sudah "diam" (debounce)
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);

  // Tunggu pengguna berhenti mengetik sebentar sebelum mencari.
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(filters);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [filters]);

  const loadStats = useCallback(() => {
    adminStatsRequest().then(setStats).catch(() => {});
  }, []);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await adminMembersRequest({ ...query, page }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [query, page]);

  useEffect(loadStats, [loadStats]);
  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  // Setelah ada perubahan di jendela detail: segarkan baris, kartu ringkasan, dan daftar.
  const handleChanged = (member) => {
    setSelected(member);
    setData((prev) => ({ ...prev, items: prev.items.map((m) => (m.id === member.id ? member : m)) }));
    loadStats();
  };

  const setFilter = (name) => (e) => setFilters((prev) => ({ ...prev, [name]: e.target.value }));

  return (
    <div className="adm">
      <div className="adm-stats">
        {STATS.map((s) => (
          <div key={s.key} className={`adm-stat ${s.warn && stats?.[s.key] > 0 ? "adm-stat--warn" : ""}`}>
            <span>{s.label}</span>
            <strong>{stats ? stats[s.key] : "–"}</strong>
          </div>
        ))}
      </div>

      <div className="adm-filters">
        <input type="search" placeholder="Cari nama, NIK/NIB, email, jenis usaha…" value={filters.search} onChange={setFilter("search")} aria-label="Cari anggota" />
        <select value={filters.role} onChange={setFilter("role")} aria-label="Filter peran">
          <option value="">Semua peran</option>
          <option value="admin">Admin</option>
          <option value="pengurus">Pengurus</option>
          <option value="anggota">Anggota</option>
        </select>
        <select value={filters.status} onChange={setFilter("status")} aria-label="Filter status">
          <option value="">Semua status</option>
          <option value="aktif">Aktif</option>
          <option value="nonaktif">Nonaktif</option>
          <option value="terkunci">Terkunci</option>
          <option value="tanpa-pin">Belum punya PIN</option>
        </select>
      </div>

      <div className="adm-card">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Anggota</th>
                <th>NIK/NIB</th>
                <th>Peran</th>
                <th>Status</th>
                <th>Bergabung</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.items.map((m) => (
                <tr key={m.id}>
                  <td>
                    {m.name}
                    <small>{m.memberNumber}</small>
                  </td>
                  <td>{mask(m.identifier)}</td>
                  <td>
                    <span className={`adm-badge adm-badge--${m.role}`}>{ROLE_LABEL[m.role]}</span>
                    {m.jabatan && <small>{m.jabatan}</small>}
                  </td>
                  <td>
                    <span className={`adm-badge ${m.isActive ? "adm-badge--ok" : "adm-badge--off"}`}>{m.isActive ? "Aktif" : "Nonaktif"}</span>
                    {m.isLocked && <span className="adm-badge adm-badge--lock">Terkunci</span>}
                    {!m.hasRecoveryPin && <span className="adm-badge">Tanpa PIN</span>}
                  </td>
                  <td>{fmtDate(m.createdAt)}</td>
                  <td>
                    <button type="button" className="adm-link adm-link--strong" onClick={() => setSelected(m)}>
                      Kelola
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && !error && data.items.length === 0 && <p className="adm-empty">Tidak ada anggota yang cocok.</p>}
          {loading && <p className="adm-empty">Memuat…</p>}
          {error && <p className="adm-empty adm-msg--err">{error}</p>}
        </div>

        <div className="adm-pager">
          <span>
            {data.total} anggota · halaman {data.page ?? page} dari {data.pages}
          </span>
          <div>
            <button type="button" className="adm-link" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
              Sebelumnya
            </button>
            <button type="button" className="adm-link" disabled={page >= data.pages || loading} onClick={() => setPage((p) => p + 1)}>
              Berikutnya
            </button>
          </div>
        </div>
      </div>

      {selected && <MemberDialog member={selected} onClose={() => setSelected(null)} onChanged={handleChanged} />}
    </div>
  );
}

function MemberDialog({ member, onClose, onChanged }) {
  const { user } = useAuth();
  const isSelf = member.id === user?.id;
  const [role, setRole] = useState(member.role);
  const [jabatan, setJabatan] = useState(member.jabatan);
  const [aiQuota, setAiQuota] = useState(member.aiQuota == null ? "" : String(member.aiQuota));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [tempPassword, setTempPassword] = useState("");
  const [copied, setCopied] = useState(false);

  // Jalankan satu aksi ke server, lalu tampilkan hasilnya.
  const run = async (fn, successText) => {
    setBusy(true);
    setMsg({ type: "", text: "" });
    try {
      const res = await fn();
      onChanged(res.member);
      setRole(res.member.role);
      setJabatan(res.member.jabatan);
      setAiQuota(res.member.aiQuota == null ? "" : String(res.member.aiQuota));
      setMsg({ type: "ok", text: successText || res.message });
      return res;
    } catch (err) {
      setMsg({ type: "err", text: err.message });
      return null;
    } finally {
      setBusy(false);
    }
  };

  const dirty = role !== member.role || jabatan.trim() !== member.jabatan || aiQuota.trim() !== (member.aiQuota == null ? "" : String(member.aiQuota));
  const save = () => run(() => adminUpdateMemberRequest(member.id, { role, jabatan, aiQuota: aiQuota.trim() === "" ? null : Number(aiQuota) }), "Perubahan disimpan.");
  const toggleActive = () => {
    const next = !member.isActive;
    if (!next && !window.confirm(`Nonaktifkan akun ${member.name}? Dia tidak akan bisa masuk sampai diaktifkan lagi.`)) return;
    run(() => adminUpdateMemberRequest(member.id, { isActive: next }), next ? "Akun diaktifkan." : "Akun dinonaktifkan.");
  };
  const unlock = () => run(() => adminUnlockMemberRequest(member.id), "Kunci akun dibuka.");
  const resetPassword = async () => {
    if (!window.confirm(`Buat password sementara untuk ${member.name}? Password lamanya langsung tidak berlaku dan dia akan keluar dari semua perangkat.`)) return;
    const res = await run(() => adminResetPasswordRequest(member.id), "Password sementara dibuat.");
    if (res) setTempPassword(res.temporaryPassword);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(tempPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* abaikan: password tetap terlihat dan bisa disalin manual */
    }
  };

  return (
    <ModalDialog onClose={onClose} label={`Kelola ${member.name}`}>
      <div className="adm-modal">
        <h2>{member.name}</h2>

        <dl>
          <dt>No. Anggota</dt><dd>{member.memberNumber}</dd>
          <dt>{member.identifierType}</dt><dd>{member.identifier}</dd>
          <dt>Email</dt><dd>{member.email || "-"}</dd>
          <dt>Alamat</dt><dd>{member.address}</dd>
          <dt>Jenis usaha</dt><dd>{member.businessType || "-"}</dd>
          <dt>Bergabung</dt><dd>{fmtDate(member.createdAt)}</dd>
          <dt>Login terakhir</dt><dd>{fmtDateTime(member.lastLoginAt)}</dd>
          <dt>PIN pemulihan</dt><dd>{member.hasRecoveryPin ? "Sudah diatur" : "Belum diatur"}</dd>
        </dl>

        <div className="adm-section">
          <h3>Peran & jabatan</h3>
          <div className="adm-row">
            <label className="adm-field" style={{ flex: "1 1 150px" }}>
              Peran
              <select value={role} onChange={(e) => setRole(e.target.value)} disabled={isSelf || busy}>
                <option value="anggota">Anggota</option>
                <option value="pengurus">Pengurus</option>
                <option value="admin">Admin</option>
              </select>
            </label>
            <label className="adm-field" style={{ flex: "2 1 200px" }}>
              Jabatan (tampil di bawah nama)
              <input value={jabatan} onChange={(e) => setJabatan(e.target.value)} maxLength={100} placeholder="mis. Bendahara" disabled={busy} />
            </label>
          </div>
          <div className="adm-row">
            <label className="adm-field" style={{ flex: "1 1 100%" }}>
              Kuota AI per bulan (kosongkan = ikut kuota standar)
              <input type="number" min="0" max="1000" value={aiQuota} onChange={(e) => setAiQuota(e.target.value)} placeholder="Standar" disabled={busy} />
            </label>
          </div>
          {isSelf && <p className="adm-hint">Ini akunmu sendiri, jadi peran dan statusnya tidak bisa kamu ubah (supaya tidak terkunci).</p>}
          <div className="adm-row">
            <button type="button" className="adm-link adm-link--strong" onClick={save} disabled={!dirty || busy}>
              Simpan perubahan
            </button>
          </div>
        </div>

        <div className="adm-section">
          <h3>Status akun</h3>
          <div className="adm-row">
            <button type="button" className={`adm-link ${member.isActive ? "adm-danger" : ""}`} onClick={toggleActive} disabled={isSelf || busy}>
              {member.isActive ? "Nonaktifkan akun" : "Aktifkan akun"}
            </button>
            {member.isLocked && (
              <button type="button" className="adm-link" onClick={unlock} disabled={busy}>
                Buka kunci akun
              </button>
            )}
          </div>
          {member.isLocked && <p className="adm-hint">Akun ini terkunci sementara karena PIN pemulihan salah 3 kali.</p>}
        </div>

        {member.role !== "admin" && (
          <div className="adm-section">
            <h3>Lupa password & PIN</h3>
            <p className="adm-hint">Kalau anggota lupa keduanya, buat password sementara lalu berikan langsung kepadanya. Minta dia segera menggantinya di menu Profil.</p>
            <div className="adm-row">
              <button type="button" className="adm-link" onClick={resetPassword} disabled={busy}>
                Buat password sementara
              </button>
            </div>
            {tempPassword && (
              <div className="adm-secret" role="alert">
                Password sementara (hanya tampil sekali, tidak disimpan):
                <code>{tempPassword}</code>
                <button type="button" className="adm-link" onClick={copy}>
                  {copied ? "Tersalin!" : "Salin"}
                </button>
              </div>
            )}
          </div>
        )}

        {msg.text && <p className={`adm-msg adm-msg--${msg.type}`} role="status">{msg.text}</p>}
      </div>
    </ModalDialog>
  );
}
