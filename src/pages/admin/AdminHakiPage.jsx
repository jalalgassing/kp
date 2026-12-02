import { useCallback, useEffect, useState } from "react";
import ModalDialog from "../../components/ui/ModalDialog.jsx";
import {
  adminHakiApplicationUpdate,
  adminHakiApplicationsRequest,
  adminHakiServiceSave,
  adminHakiServicesRequest,
} from "../../services/appApi.js";
import { Msg, Pager, StatusChips, TableState, Tabs, fmtDate, fmtDateTime, rupiah } from "./adminUi.jsx";

const STATUS = [
  { value: "diajukan", label: "Diajukan" },
  { value: "pemeriksaan", label: "Dalam Pemeriksaan" },
  { value: "pengumuman", label: "Pengumuman" },
  { value: "terbit", label: "Terbit" },
  { value: "ditolak", label: "Ditolak" },
];
const STATUS_CLASS = { diajukan: "adm-badge--new", pemeriksaan: "adm-badge--proc", pengumuman: "adm-badge--proc", terbit: "adm-badge--ok", ditolak: "adm-badge--off" };

/** Admin: proses pengajuan HAKI anggota + kelola katalog layanan. */
export default function AdminHakiPage() {
  const [tab, setTab] = useState("pengajuan");
  return (
    <div className="adm">
      <Tabs
        tabs={[
          { value: "pengajuan", label: "Pengajuan Anggota" },
          { value: "layanan", label: "Katalog Layanan" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "pengajuan" ? <Applications /> : <Services />}
    </div>
  );
}

// ---------------------------------------------------------------- pengajuan
function Applications() {
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, pages: 1, counts: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await adminHakiApplicationsRequest({ status, search: query, page }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [status, query, page]);
  useEffect(() => {
    load();
  }, [load]);

  const changeStatus = (v) => {
    setStatus(v);
    setPage(1);
  };

  return (
    <>
      <StatusChips options={STATUS} counts={data.counts} value={status} onChange={changeStatus} />
      <div className="adm-filters">
        <input type="search" placeholder="Cari judul / nama merek atau nama pemohon…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Cari pengajuan" />
      </div>
      <div className="adm-card">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Kode</th>
                <th>Judul / merek</th>
                <th>Pemohon</th>
                <th>Status</th>
                <th>Diajukan</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.items.map((a) => (
                <tr key={a.id}>
                  <td>{a.code}</td>
                  <td>
                    {a.title}
                    <small>{a.serviceName}</small>
                  </td>
                  <td>
                    {a.applicant.name}
                    <small>{a.applicant.memberNumber}</small>
                  </td>
                  <td>
                    <span className={`adm-badge ${STATUS_CLASS[a.status]}`}>{a.statusLabel}</span>
                  </td>
                  <td>{fmtDate(a.createdAt)}</td>
                  <td>
                    <button type="button" className="adm-link adm-link--strong" onClick={() => setSelected(a)}>
                      Proses
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <TableState loading={loading} error={error} empty={data.items.length === 0} emptyText="Belum ada pengajuan." />
        </div>
        <Pager page={data.page ?? page} pages={data.pages} total={data.total} loading={loading} onPage={setPage} unit="pengajuan" />
      </div>
      {selected && (
        <ApplicationDialog
          app={selected}
          onClose={() => setSelected(null)}
          onSaved={(item) => {
            setSelected(item);
            load();
          }}
        />
      )}
    </>
  );
}

function ApplicationDialog({ app, onClose, onSaved }) {
  const [status, setStatus] = useState(app.status);
  const [note, setNote] = useState(app.adminNote);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const dirty = status !== app.status || note.trim() !== app.adminNote;

  const save = async () => {
    setBusy(true);
    setMsg({ type: "", text: "" });
    try {
      const res = await adminHakiApplicationUpdate(app.id, { status, adminNote: note });
      setMsg({ type: "ok", text: res.message });
      onSaved(res.item);
    } catch (err) {
      setMsg({ type: "err", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalDialog onClose={onClose} label={`Pengajuan ${app.code}`}>
      <div className="adm-modal adm-modal--wide">
        <h2>{app.title}</h2>
        <dl>
          <dt>Kode</dt><dd>{app.code}</dd>
          <dt>Layanan</dt><dd>{app.serviceName} ({app.type})</dd>
          <dt>Pemohon</dt><dd>{app.applicant.name} · {app.applicant.memberNumber}</dd>
          <dt>Email akun</dt><dd>{app.applicant.email || "-"}</dd>
          <dt>Kontak</dt><dd>{app.contact || "-"}</dd>
          <dt>Catatan pemohon</dt><dd className="adm-textcell">{app.notes || "-"}</dd>
          <dt>Diajukan</dt><dd>{fmtDateTime(app.createdAt)}</dd>
        </dl>
        <div className="adm-section">
          <h3>Proses</h3>
          <label className="adm-field">
            Status
            <select value={status} onChange={(e) => setStatus(e.target.value)} disabled={busy}>
              {STATUS.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </label>
          <label className="adm-field">
            Catatan untuk anggota (tampil di halaman HAKI Studio miliknya)
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} disabled={busy} placeholder="Mis. Mohon kirim logo resolusi tinggi lewat WhatsApp" />
          </label>
          <div className="adm-row">
            <button type="button" className="adm-link adm-link--strong" onClick={save} disabled={!dirty || busy}>
              Simpan
            </button>
          </div>
        </div>
        <Msg msg={msg} />
      </div>
    </ModalDialog>
  );
}

// ---------------------------------------------------------------- katalog layanan
function Services() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null); // null | "new" | item

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setItems((await adminHakiServicesRequest()).items);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <div className="adm-toolbar">
        <p className="adm-hint">Layanan yang dinonaktifkan tidak muncul di halaman HAKI Studio anggota, tapi pengajuan lamanya tetap tersimpan.</p>
        <button type="button" className="adm-link adm-link--strong" onClick={() => setEditing("new")}>
          + Tambah layanan
        </button>
      </div>
      <div className="adm-card">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Layanan</th>
                <th>Kategori</th>
                <th>Harga</th>
                <th>Durasi</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((s) => (
                <tr key={s.id}>
                  <td>
                    {s.name}
                    {s.badge && <small>{s.badge}</small>}
                  </td>
                  <td>{s.tag}</td>
                  <td>{rupiah(s.price)}</td>
                  <td>{s.duration}</td>
                  <td>
                    <span className={`adm-badge ${s.isActive ? "adm-badge--ok" : "adm-badge--off"}`}>{s.isActive ? "Tampil" : "Disembunyikan"}</span>
                  </td>
                  <td>
                    <button type="button" className="adm-link adm-link--strong" onClick={() => setEditing(s)}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <TableState loading={loading} error={error} empty={items.length === 0} emptyText="Belum ada layanan." />
        </div>
      </div>
      {editing && (
        <ServiceDialog
          item={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
    </>
  );
}

function ServiceDialog({ item, onClose, onSaved }) {
  const [f, setF] = useState({
    name: item?.name ?? "",
    tag: item?.tag ?? "Merek",
    duration: item?.duration ?? "",
    price: item ? String(item.price) : "",
    badge: item?.badge ?? "",
    tone: item?.tone ?? "green",
    description: item?.desc ?? "",
    includes: item ? item.includes.join("\n") : "",
    sortOrder: item ? String(item.sortOrder) : "0",
    isActive: item?.isActive ?? true,
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg({ type: "", text: "" });
    try {
      await adminHakiServiceSave(item?.id, {
        name: f.name,
        tag: f.tag,
        duration: f.duration,
        price: f.price.trim() === "" ? undefined : Number(f.price),
        badge: f.badge,
        tone: f.tone,
        description: f.description,
        includes: f.includes,
        sortOrder: Number(f.sortOrder) || 0,
        isActive: f.isActive,
      });
      onSaved();
    } catch (err) {
      setMsg({ type: "err", text: err.message });
      setBusy(false);
    }
  };

  return (
    <ModalDialog onClose={onClose} label={item ? "Edit layanan" : "Tambah layanan"}>
      <form className="adm-modal adm-modal--wide" onSubmit={save} noValidate>
        <h2>{item ? "Edit layanan" : "Tambah layanan"}</h2>
        <label className="adm-field">Nama layanan<input value={f.name} onChange={set("name")} maxLength={150} /></label>
        <div className="adm-row">
          <label className="adm-field" style={{ flex: "1 1 160px" }}>
            Kategori
            <select value={f.tag} onChange={set("tag")}>
              {["Merek", "Hak Cipta", "Desain Industri", "Paten"].map((t) => (<option key={t}>{t}</option>))}
            </select>
          </label>
          <label className="adm-field" style={{ flex: "1 1 160px" }}>
            Warna kartu
            <select value={f.tone} onChange={set("tone")}>
              <option value="green">Hijau</option>
              <option value="amber">Kuning</option>
              <option value="teal">Toska</option>
              <option value="navy">Biru tua</option>
            </select>
          </label>
        </div>
        <div className="adm-row">
          <label className="adm-field" style={{ flex: "1 1 160px" }}>Harga mulai (Rp, angka saja)<input inputMode="numeric" value={f.price} onChange={set("price")} /></label>
          <label className="adm-field" style={{ flex: "1 1 160px" }}>Estimasi durasi<input value={f.duration} onChange={set("duration")} maxLength={60} placeholder="± 12–18 Bulan" /></label>
        </div>
        <label className="adm-field">Label di kartu (opsional)<input value={f.badge} onChange={set("badge")} maxLength={40} placeholder="Paling Dicari" /></label>
        <label className="adm-field">Deskripsi<textarea value={f.description} onChange={set("description")} maxLength={2000} /></label>
        <label className="adm-field">Yang termasuk (satu poin per baris)<textarea value={f.includes} onChange={set("includes")} /></label>
        <div className="adm-row">
          <label className="adm-field" style={{ flex: "0 0 120px" }}>Urutan<input type="number" value={f.sortOrder} onChange={set("sortOrder")} /></label>
          <label className="adm-field adm-field--check"><input type="checkbox" checked={f.isActive} onChange={set("isActive")} /> Tampilkan ke anggota</label>
        </div>
        <Msg msg={msg} />
        <div className="adm-row">
          <button type="submit" className="adm-link adm-link--strong" disabled={busy}>{busy ? "Menyimpan…" : "Simpan"}</button>
          <button type="button" className="adm-link" onClick={onClose} disabled={busy}>Batal</button>
        </div>
      </form>
    </ModalDialog>
  );
}
