import ModalDialog from "../../components/ui/ModalDialog.jsx";
import Btn from "../../components/ui/Btn.jsx";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { HAKI_TAGS, HAKI_STEPS, HAKI_FLOW } from "../../data/haki.js";
import { Icon } from "../../layouts/icons.jsx";
import {
  favoriteToggleRequest,
  favoritesRequest,
  hakiApplicationsRequest,
  hakiApplyRequest,
  hakiServicesRequest,
} from "../../services/appApi.js";
import { fmtDate, rupiah } from "../../utils/format.js";
import "./HakiStudioPage.css";
import "./DashForms.css";

const TAG_ICON = Object.fromEntries(HAKI_TAGS.map((t) => [t.label, t.icon]));

export default function HakiStudioPage() {
  const navigate = useNavigate();
  const [services, setServices] = useState([]);
  const [applications, setApplications] = useState([]);
  const [saved, setSaved] = useState([]); // id layanan yang di-"hati"
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTag, setActiveTag] = useState(null);
  const [selected, setSelected] = useState(null);
  const [submitted, setSubmitted] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [s, a, f] = await Promise.all([hakiServicesRequest(), hakiApplicationsRequest(), favoritesRequest()]);
      setServices(s.items);
      setApplications(a.items);
      setSaved(f.haki);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => (activeTag ? services.filter((s) => s.tag === activeTag) : services), [services, activeTag]);

  const stats = useMemo(() => {
    const done = applications.filter((a) => a.status === "terbit").length;
    const running = applications.filter((a) => ["diajukan", "pemeriksaan", "pengumuman"].includes(a.status)).length;
    return [
      { label: "Total pengajuan", value: applications.length, sub: "sejak bergabung" },
      { label: "Sudah terlindungi", value: done, sub: "karya & merek" },
      { label: "Dalam proses", value: running, sub: "sedang dipantau" },
    ];
  }, [applications]);

  const toggleTag = (label) => setActiveTag((cur) => (cur === label ? null : label));

  // Hati langsung berubah di layar; kalau server gagal, dikembalikan.
  const toggleSaved = async (e, id) => {
    e?.stopPropagation();
    const was = saved.includes(id);
    setSaved((cur) => (was ? cur.filter((x) => x !== id) : [...cur, id]));
    try {
      await favoriteToggleRequest("haki", id);
    } catch {
      setSaved((cur) => (was ? [...cur, id] : cur.filter((x) => x !== id)));
    }
  };

  return (
    <div className="haki">
      <div className="haki__intro">
        <h2>Protect What You Build.</h2>
        <p>
          Daftarkan merek, hak cipta, dan desain usaha Anda tanpa proses yang rumit. Tim Parakarsa
          membantu pengajuan, memantau status, dan memastikan karya serta inovasi Anda terlindungi
          secara hukum, dengan biaya yang lebih terjangkau lewat skema kolektif.
        </p>
      </div>

      <div className="haki__stats">
        {stats.map((s) => (
          <article className="haki-stat" key={s.label}>
            <span className="haki-stat__label">{s.label}</span>
            <p className="haki-stat__value">{s.value}</p>
            <p className="haki-stat__sub">{s.sub}</p>
          </article>
        ))}
        <article className="haki-banner">
          <span className="haki-banner__icon">
            <Icon name="shield" />
          </span>
          <div>
            <h3>Pendampingan Legal</h3>
            <p>Konsultasi dengan tim legal Parakarsa sebelum mengajukan.</p>
          </div>
          <Btn tone="white" UNSAFE_className="haki-banner__btn" onPress={() => navigate("/main/shared-workforce")}>
            Konsultasi
          </Btn>
        </article>
      </div>

      {error && (
        <p className="dash-msg dash-msg--err" role="alert">
          {error} <button type="button" className="dash-pill" onClick={load}>Coba lagi</button>
        </p>
      )}

      <div className="haki__tags">
        <span className="haki__tags-label">Tag:</span>
        {HAKI_TAGS.map((tag) => (
          <button
            key={tag.label}
            type="button"
            className={`swf-tag ${activeTag === tag.label ? "swf-tag--active" : ""}`}
            onClick={() => toggleTag(tag.label)}
            aria-pressed={activeTag === tag.label}
          >
            <span className="swf-tag__icon">
              <Icon name={tag.icon} />
            </span>
            {tag.label}
          </button>
        ))}
      </div>

      <p className="haki__count">{loading ? "Memuat…" : `${filtered.length} layanan`}</p>

      <div className="haki__grid">
        {filtered.map((s) => {
          const isSaved = saved.includes(s.id);
          return (
            <article
              className="haki-card"
              key={s.id}
              role="button"
              tabIndex={0}
              onClick={() => setSelected(s)}
              onKeyDown={(e) => e.key === "Enter" && setSelected(s)}
            >
              <div className={`haki-card__art haki-card__art--${s.tone}`}>
                <span className="haki-card__art-icon">
                  <Icon name={TAG_ICON[s.tag]} width={44} height={44} strokeWidth={1.4} />
                </span>
                {s.badge && <span className="swf-card__badge">{s.badge}</span>}
                <button
                  type="button"
                  className={`swf-card__fav ${isSaved ? "swf-card__fav--active" : ""}`}
                  onClick={(e) => toggleSaved(e, s.id)}
                  aria-pressed={isSaved}
                  aria-label={isSaved ? "Hapus dari simpanan" : "Simpan layanan"}
                >
                  <Icon name="heart" filled={isSaved} />
                </button>
              </div>
              <div className="swf-card__body">
                <h3>{s.name}</h3>
                <p className="swf-card__role">{s.tag}</p>
                <p className="haki-card__meta">
                  <Icon name="clock" width={14} height={14} /> {s.duration}
                </p>
                <p className="swf-card__price">Mulai {rupiah(s.price)}</p>
              </div>
            </article>
          );
        })}
        {!loading && filtered.length === 0 && <p className="swf__empty">Belum ada layanan untuk kategori ini.</p>}
      </div>

      <section className="haki__section">
        <h3 className="haki__section-title">Cara Kerja</h3>
        <ol className="haki-flow">
          {HAKI_FLOW.map((f, i) => (
            <li className="haki-flow__item" key={f.title}>
              <span className="haki-flow__num">{i + 1}</span>
              <h4>{f.title}</h4>
              <p>{f.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="haki__section">
        <h3 className="haki__section-title">Pengajuan Saya</h3>
        {!loading && applications.length === 0 && (
          <p className="swf__empty">Belum ada pengajuan. Pilih layanan di atas lalu klik “Ajukan Sekarang”.</p>
        )}
        <div className="haki-apps">
          {applications.map((a) => (
            <article className="haki-app" key={a.id}>
              <div className="haki-app__head">
                <div>
                  <h4>{a.title}</h4>
                  <p className="haki-app__sub">
                    {a.code} · {a.type} · {fmtDate(a.createdAt)}
                  </p>
                </div>
                <span className={`dash-pill ${a.status === "terbit" ? "dash-pill--done" : a.status === "ditolak" ? "dash-pill--rej" : a.status === "diajukan" ? "" : "dash-pill--proc"}`}>
                  {a.statusLabel}
                </span>
              </div>
              {a.step >= 0 && (
                <ol className="haki-track" aria-label="Progres pengajuan">
                  {HAKI_STEPS.map((label, i) => (
                    <li key={label} className={i <= a.step ? "haki-track__step haki-track__step--on" : "haki-track__step"}>
                      <span className="haki-track__dot">{i <= a.step && <Icon name="check" width={12} height={12} strokeWidth={3} />}</span>
                      <span className="haki-track__label">{label}</span>
                    </li>
                  ))}
                </ol>
              )}
              {a.adminNote && (
                <p className="dash-note">
                  <strong>Catatan tim:</strong> {a.adminNote}
                </p>
              )}
            </article>
          ))}
        </div>
      </section>

      {selected && (
        <ServiceModal
          service={selected}
          isSaved={saved.includes(selected.id)}
          onToggleSaved={(e) => toggleSaved(e, selected.id)}
          onClose={() => setSelected(null)}
          onSubmitted={(application) => {
            setApplications((cur) => [application, ...cur]);
            setSubmitted(selected.name);
            setSelected(null);
          }}
        />
      )}

      {submitted && (
        <div className="haki-toast" role="status">
          <Icon name="check" width={16} height={16} /> Pengajuan “{submitted}” terkirim. Pantau statusnya di “Pengajuan Saya”.
          <button type="button" onClick={() => setSubmitted(null)} aria-label="Tutup">
            ✕
          </button>
        </div>
      )}
    </div>
  );
}

function ServiceModal({ service, isSaved, onToggleSaved, onClose, onSubmitted }) {
  const [mode, setMode] = useState("detail"); // detail | form
  const [form, setForm] = useState({ title: "", notes: "", contact: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (name) => (e) => setForm((p) => ({ ...p, [name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (form.title.trim().length < 3) return setError("Isi nama merek / judul karya (minimal 3 karakter).");
    setBusy(true);
    setError("");
    try {
      const res = await hakiApplyRequest({ serviceId: service.id, ...form });
      onSubmitted(res.application);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <ModalDialog onClose={onClose} label="Detail layanan">
      <div className="swf-modal">
        <div className={`haki-modal__art haki-card__art--${service.tone}`}>
          <span className="haki-card__art-icon">
            <Icon name={TAG_ICON[service.tag]} width={56} height={56} strokeWidth={1.3} />
          </span>
          <span className="swf-card__badge">{service.duration}</span>
        </div>

        <div className="swf-modal__body">
          <div className="swf-modal__heading">
            <div>
              <h3>{service.name}</h3>
              <p className="swf-card__role">{service.tag}</p>
            </div>
            <button
              type="button"
              className={`swf-card__fav swf-modal__fav ${isSaved ? "swf-card__fav--active" : ""}`}
              onClick={onToggleSaved}
              aria-label={isSaved ? "Hapus dari simpanan" : "Simpan layanan"}
            >
              <Icon name="heart" filled={isSaved} />
            </button>
          </div>

          {mode === "detail" ? (
            <>
              <p className="swf-modal__bio">{service.desc}</p>
              <ul className="haki-modal__list">
                {service.includes.map((i) => (
                  <li key={i}>
                    <span>
                      <Icon name="check" width={12} height={12} strokeWidth={3} />
                    </span>
                    {i}
                  </li>
                ))}
              </ul>
              <div className="swf-modal__footer">
                <span className="swf-modal__price">Mulai {rupiah(service.price)}</span>
                <div className="swf-modal__actions">
                  <Btn tone="ghost" onPress={onClose}>Tutup</Btn>
                  <Btn onPress={() => setMode("form")}>Ajukan Sekarang</Btn>
                </div>
              </div>
            </>
          ) : (
            <form className="dash-form" onSubmit={submit} noValidate>
              <label className="dash-field">
                {service.tag === "Merek" ? "Nama merek yang didaftarkan" : "Nama / judul yang didaftarkan"}
                <input value={form.title} onChange={set("title")} maxLength={200} autoFocus />
              </label>
              <label className="dash-field">
                Catatan untuk tim (opsional)
                <textarea value={form.notes} onChange={set("notes")} maxLength={1000} placeholder="Ceritakan singkat usaha atau karya yang mau dilindungi" />
              </label>
              <label className="dash-field">
                Kontak yang bisa dihubungi (opsional)
                <input value={form.contact} onChange={set("contact")} maxLength={100} placeholder="Nomor WhatsApp atau email" />
              </label>
              <p className="dash-hint">Biaya mulai {rupiah(service.price)}. Tim kami akan menghubungimu untuk melengkapi berkas.</p>
              {error && <p className="dash-msg dash-msg--err" role="alert">{error}</p>}
              <div className="swf-modal__actions">
                <Btn tone="ghost" onPress={() => setMode("detail")}>Kembali</Btn>
                <Btn type="submit" isDisabled={busy}>{busy ? "Mengirim…" : "Kirim Pengajuan"}</Btn>
              </div>
            </form>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
