import { useCallback, useEffect, useState } from "react";
import ModalDialog from "../../components/ui/ModalDialog.jsx";
import { adminInquiriesRequest, adminInquiryUpdate, adminTalentSave, adminTalentsRequest } from "../../services/appApi.js";
import { Msg, Pager, StatusChips, TableState, Tabs, fmtDate, fmtDateTime, rupiah } from "./adminUi.jsx";

const STATUS = [
  { value: "baru", label: "Baru" },
  { value: "dihubungi", label: "Sudah dihubungi" },
  { value: "selesai", label: "Selesai" },
];
const STATUS_CLASS = { baru: "adm-badge--new", dihubungi: "adm-badge--proc", selesai: "adm-badge--ok" };
const STATUS_LABEL = Object.fromEntries(STATUS.map((s) => [s.value, s.label]));

/** Admin: permintaan diskusi dari anggota + kelola daftar talent. */
export default function AdminWorkforcePage() {
  const [tab, setTab] = useState("diskusi");
  return (
    <div className="adm">
      <Tabs
        tabs={[
          { value: "diskusi", label: "Permintaan Diskusi" },
          { value: "talent", label: "Daftar Talent" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "diskusi" ? <Inquiries /> : <Talents />}
    </div>
  );
}

// ---------------------------------------------------------------- permintaan diskusi
function Inquiries() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, pages: 1, counts: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await adminInquiriesRequest({ status, page }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [status, page]);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <StatusChips options={STATUS} counts={data.counts} value={status} onChange={(v) => { setStatus(v); setPage(1); }} />
      <div className="adm-card">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Anggota</th>
                <th>Talent</th>
                <th>Kebutuhan</th>
                <th>Status</th>
                <th>Masuk</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.items.map((q) => (
                <tr key={q.id}>
                  <td>
                    {q.member.name}
                    <small>{q.contact}</small>
                  </td>
                  <td>{q.talentName}</td>
                  <td className="adm-textcell">{q.message.length > 90 ? `${q.message.slice(0, 90)}…` : q.message}</td>
                  <td>
                    <span className={`adm-badge ${STATUS_CLASS[q.status]}`}>{STATUS_LABEL[q.status]}</span>
                  </td>
                  <td>{fmtDate(q.createdAt)}</td>
                  <td>
                    <button type="button" className="adm-link adm-link--strong" onClick={() => setSelected(q)}>
                      Proses
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <TableState loading={loading} error={error} empty={data.items.length === 0} emptyText="Belum ada permintaan diskusi." />
        </div>
        <Pager page={data.page ?? page} pages={data.pages} total={data.total} loading={loading} onPage={setPage} unit="permintaan" />
      </div>
      {selected && (
        <InquiryDialog
          q={selected}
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

function InquiryDialog({ q, onClose, onSaved }) {
  const [status, setStatus] = useState(q.status);
  const [note, setNote] = useState(q.adminNote);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const dirty = status !== q.status || note.trim() !== q.adminNote;

  const save = async () => {
    setBusy(true);
    setMsg({ type: "", text: "" });
    try {
      const res = await adminInquiryUpdate(q.id, { status, adminNote: note });
      setMsg({ type: "ok", text: res.message });
      onSaved(res.item);
    } catch (err) {
      setMsg({ type: "err", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalDialog onClose={onClose} label="Permintaan diskusi">
      <div className="adm-modal adm-modal--wide">
        <h2>Diskusi dengan {q.talentName}</h2>
        <dl>
          <dt>Anggota</dt><dd>{q.member.name} · {q.member.memberNumber}</dd>
          <dt>Kontak</dt><dd><strong>{q.contact}</strong></dd>
          <dt>Email akun</dt><dd>{q.member.email || "-"}</dd>
          <dt>Kebutuhan</dt><dd className="adm-textcell">{q.message}</dd>
          <dt>Masuk</dt><dd>{fmtDateTime(q.createdAt)}</dd>
        </dl>
        <div className="adm-section">
          <h3>Proses</h3>
          <p className="adm-hint">Hubungi anggota lewat kontak di atas, lalu perbarui status di sini.</p>
          <label className="adm-field">
            Status
            <select value={status} onChange={(e) => setStatus(e.target.value)} disabled={busy}>
              {STATUS.map((s) => (<option key={s.value} value={s.value}>{s.label}</option>))}
            </select>
          </label>
          <label className="adm-field">
            Catatan untuk anggota (tampil di halaman Shared Workforce miliknya)
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} disabled={busy} placeholder="Mis. Jadwal diskusi Kamis jam 10.00" />
          </label>
          <div className="adm-row">
            <button type="button" className="adm-link adm-link--strong" onClick={save} disabled={!dirty || busy}>Simpan</button>
          </div>
        </div>
        <Msg msg={msg} />
      </div>
    </ModalDialog>
  );
}

// ---------------------------------------------------------------- daftar talent
function Talents() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setItems((await adminTalentsRequest()).items);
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
        <p className="adm-hint">Talent yang disembunyikan tidak muncul di halaman Shared Workforce anggota.</p>
        <button type="button" className="adm-link adm-link--strong" onClick={() => setEditing("new")}>+ Tambah talent</button>
      </div>
      <div className="adm-card">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Talent</th>
                <th>Kategori</th>
                <th>Harga</th>
                <th>Pengalaman</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((t) => (
                <tr key={t.id}>
                  <td>
                    {t.name}
                    <small>{t.role}</small>
                  </td>
                  <td>{t.tag}</td>
                  <td>{rupiah(t.price)}/{t.priceUnit}</td>
                  <td>{t.experience}</td>
                  <td>
                    <span className={`adm-badge ${t.isActive ? "adm-badge--ok" : "adm-badge--off"}`}>{t.isActive ? "Tampil" : "Disembunyikan"}</span>
                  </td>
                  <td>
                    <button type="button" className="adm-link adm-link--strong" onClick={() => setEditing(t)}>Edit</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <TableState loading={loading} error={error} empty={items.length === 0} emptyText="Belum ada talent." />
        </div>
      </div>
      {editing && (
        <TalentDialog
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

function TalentDialog({ item, onClose, onSaved }) {
  const [f, setF] = useState({
    name: item?.name ?? "",
    role: item?.role ?? "",
    tag: item?.tag ?? "Designer",
    price: item ? String(item.price) : "",
    priceUnit: item?.priceUnit ?? "Project",
    experience: item?.experience ?? "",
    bio: item?.bio ?? "",
    skills: item ? item.skills.join("\n") : "",
    photoUrl: item?.photoUrl ?? "",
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
      await adminTalentSave(item?.id, {
        name: f.name,
        role: f.role,
        tag: f.tag,
        price: f.price.trim() === "" ? undefined : Number(f.price),
        priceUnit: f.priceUnit,
        experience: f.experience,
        bio: f.bio,
        skills: f.skills,
        photoUrl: f.photoUrl,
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
    <ModalDialog onClose={onClose} label={item ? "Edit talent" : "Tambah talent"}>
      <form className="adm-modal adm-modal--wide" onSubmit={save} noValidate>
        <h2>{item ? "Edit talent" : "Tambah talent"}</h2>
        <div className="adm-row">
          <label className="adm-field" style={{ flex: "1 1 200px" }}>Nama<input value={f.name} onChange={set("name")} maxLength={100} /></label>
          <label className="adm-field" style={{ flex: "1 1 200px" }}>Posisi<input value={f.role} onChange={set("role")} maxLength={100} placeholder="Product Designer" /></label>
        </div>
        <div className="adm-row">
          <label className="adm-field" style={{ flex: "1 1 160px" }}>
            Kategori
            <select value={f.tag} onChange={set("tag")}>
              {["Designer", "Legal Team", "Accountant", "Programming"].map((t) => (<option key={t}>{t}</option>))}
            </select>
          </label>
          <label className="adm-field" style={{ flex: "1 1 160px" }}>Pengalaman<input value={f.experience} onChange={set("experience")} maxLength={60} placeholder="3+ Year Experience" /></label>
        </div>
        <div className="adm-row">
          <label className="adm-field" style={{ flex: "2 1 200px" }}>Harga (Rp, angka saja)<input inputMode="numeric" value={f.price} onChange={set("price")} /></label>
          <label className="adm-field" style={{ flex: "1 1 120px" }}>
            Per
            <select value={f.priceUnit} onChange={set("priceUnit")}>
              {["Project", "Jam", "Hari", "Bulan"].map((u) => (<option key={u}>{u}</option>))}
            </select>
          </label>
        </div>
        <label className="adm-field">Bio singkat<textarea value={f.bio} onChange={set("bio")} maxLength={2000} /></label>
        <label className="adm-field">Keahlian (satu per baris)<textarea value={f.skills} onChange={set("skills")} /></label>
        <label className="adm-field">
          Alamat foto (opsional, harus https://)
          <input value={f.photoUrl} onChange={set("photoUrl")} maxLength={500} placeholder="https://…/foto.jpg" />
        </label>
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
