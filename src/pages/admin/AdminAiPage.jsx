import { useCallback, useEffect, useState } from "react";
import { adminAiOverviewRequest, adminAiSettingsSave } from "../../services/appApi.js";
import { Msg, TableState } from "./adminUi.jsx";
import "./AdminPages.css";

const nf = (n) => Number(n || 0).toLocaleString("id-ID");

/** Admin: pengaturan AI Studio + ringkasan pemakaian bulan ini. */
export default function AdminAiPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [quota, setQuota] = useState("30");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  const load = useCallback(async () => {
    setError("");
    try {
      const d = await adminAiOverviewRequest();
      setData(d);
      setEnabled(d.settings.enabled);
      setQuota(String(d.settings.defaultQuota));
    } catch (err) {
      setError(err.message);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const dirty = data && (enabled !== data.settings.enabled || quota.trim() !== String(data.settings.defaultQuota));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg({ type: "", text: "" });
    try {
      const res = await adminAiSettingsSave({ enabled, defaultQuota: Number(quota) });
      setMsg({ type: "ok", text: res.message });
      load();
    } catch (err) {
      setMsg({ type: "err", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const since = data ? new Date(data.month.since).toLocaleDateString("id-ID", { month: "long", year: "numeric" }) : "";

  return (
    <div className="adm">
      {error && <p className="adm-msg adm-msg--err">{error}</p>}

      {data && !data.configured && (
        <p className="adm-secret" role="alert">
          <strong>Kunci API belum diisi.</strong> Anggota belum bisa memakai AI. Isi <code style={{ display: "inline", fontSize: 13, letterSpacing: 0 }}>ANTHROPIC_API_KEY</code> di file <code style={{ display: "inline", fontSize: 13, letterSpacing: 0 }}>server/.env</code>, lalu restart backend.
        </p>
      )}

      <div className="adm-stats">
        <div className="adm-stat"><span>Permintaan {since}</span><strong>{data ? nf(data.month.requests) : "–"}</strong></div>
        <div className="adm-stat"><span>Anggota aktif memakai</span><strong>{data ? nf(data.month.activeUsers) : "–"}</strong></div>
        <div className="adm-stat"><span>Token masuk</span><strong>{data ? nf(data.month.tokensIn) : "–"}</strong></div>
        <div className="adm-stat"><span>Token keluar</span><strong>{data ? nf(data.month.tokensOut) : "–"}</strong></div>
      </div>

      <form className="adm-card adm-section" style={{ padding: 18 }} onSubmit={save} noValidate>
        <h3>Pengaturan</h3>
        <label className="adm-field adm-field--check">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} disabled={!data || busy} />
          Fitur AI Studio aktif untuk semua anggota
        </label>
        <label className="adm-field" style={{ maxWidth: 260 }}>
          Kuota standar per anggota per bulan
          <input type="number" min="0" max="1000" value={quota} onChange={(e) => setQuota(e.target.value)} disabled={!data || busy} />
        </label>
        <p className="adm-hint">Kuota khusus untuk satu anggota diatur di Kelola Anggota → Kelola. Tiap pertanyaan yang dijawab AI mengurangi 1 kuota, dan kuota diperbarui setiap tanggal 1.</p>
        <Msg msg={msg} />
        <div className="adm-row">
          <button type="submit" className="adm-link adm-link--strong" disabled={!dirty || busy}>{busy ? "Menyimpan…" : "Simpan pengaturan"}</button>
        </div>
      </form>

      <div className="adm-card">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Anggota</th>
                <th>Terpakai bulan ini</th>
                <th>Kuota</th>
              </tr>
            </thead>
            <tbody>
              {data?.users.map((u) => (
                <tr key={u.id}>
                  <td>
                    {u.name}
                    <small>{u.memberNumber}</small>
                  </td>
                  <td>{u.used}</td>
                  <td>
                    {u.quota} {u.custom && <span className="adm-badge adm-badge--pengurus">Khusus</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <TableState loading={!data && !error} error="" empty={Boolean(data) && data.users.length === 0} emptyText="Belum ada anggota yang memakai AI bulan ini." />
        </div>
      </div>
      <p className="adm-hint">Admin hanya melihat jumlah pemakaian. Isi pertanyaan dan jawaban anggota tidak disimpan di server.</p>
    </div>
  );
}
