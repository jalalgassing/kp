import ModalDialog from "../../components/ui/ModalDialog.jsx";
import Btn from "../../components/ui/Btn.jsx";
import { useCallback, useEffect, useMemo, useState } from "react";
import { WORKFORCE_TAGS } from "../../data/workforceTags.js";
import { Icon } from "../../layouts/icons.jsx";
import adit from "../../assets/images/adit-putranto.png";
import yusio from "../../assets/images/yusio-iando.png";
import grace from "../../assets/images/grace.png";
import sumia from "../../assets/images/sumia-adi.png";
import {
  favoriteToggleRequest,
  favoritesRequest,
  inquiriesRequest,
  inquiryCreateRequest,
  talentsRequest,
} from "../../services/appApi.js";
import { fmtDate, rupiah } from "../../utils/format.js";
import "./SharedWorkforcePage.css";
import "./DashForms.css";

// Foto bawaan (data awal) dipetakan lewat photoKey; talent baru dari admin memakai photoUrl.
const LOCAL_PHOTOS = { adit, yusio, grace, sumia };
const photoOf = (t) => t.photoUrl || LOCAL_PHOTOS[t.photoKey] || null;
const initials = (name) => name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
const priceOf = (t) => `${rupiah(t.price)}/${t.priceUnit}`;

const INQUIRY_PILL = { baru: "", dihubungi: "dash-pill--proc", selesai: "dash-pill--done" };
const INQUIRY_LABEL = { baru: "Menunggu dihubungi", dihubungi: "Sudah dihubungi", selesai: "Selesai" };

function TalentPhoto({ talent }) {
  const src = photoOf(talent);
  return src ? (
    <img src={src} alt={talent.name} referrerPolicy="no-referrer" />
  ) : (
    <div className="dash-initials" aria-label={talent.name}>{initials(talent.name)}</div>
  );
}

export default function SharedWorkforcePage() {
  const [talents, setTalents] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [favorites, setFavorites] = useState([]); // id talent
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTag, setActiveTag] = useState(null);
  const [selected, setSelected] = useState(null);
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [t, f, q] = await Promise.all([talentsRequest(), favoritesRequest(), inquiriesRequest()]);
      setTalents(t.items);
      setFavorites(f.talent);
      setInquiries(q.items);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => (activeTag ? talents.filter((f) => f.tag === activeTag) : talents), [talents, activeTag]);

  const toggleTag = (label) => setActiveTag((cur) => (cur === label ? null : label));

  const toggleFavorite = async (e, id) => {
    e?.stopPropagation(); // supaya klik hati tidak ikut membuka modal
    const was = favorites.includes(id);
    setFavorites((cur) => (was ? cur.filter((x) => x !== id) : [...cur, id]));
    try {
      await favoriteToggleRequest("talent", id);
    } catch {
      setFavorites((cur) => (was ? [...cur, id] : cur.filter((x) => x !== id)));
    }
  };

  return (
    <div className="swf">
      <div className="swf__intro">
        <h2>The Right Talent, When You Need It.</h2>
        <p>
          Access skilled professionals and talent across the Parakarsa
          ecosystem to support your business needs. Find the right expertise,
          collaborate with ease, and get things done without building a full
          team from scratch.
        </p>
      </div>

      {error && (
        <p className="dash-msg dash-msg--err" role="alert">
          {error} <button type="button" className="dash-pill" onClick={load}>Coba lagi</button>
        </p>
      )}

      <div className="swf__tags">
        <span className="swf__tags-label">Tag:</span>
        {WORKFORCE_TAGS.map((tag) => (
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

      <p className="swf__count">{loading ? "Memuat…" : `${filtered.length} results`}</p>

      <div className="swf__grid">
        {filtered.map((f) => {
          const isFav = favorites.includes(f.id);
          return (
            <article
              className="swf-card"
              key={f.id}
              onClick={() => setSelected(f)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === "Enter" && setSelected(f)}
            >
              <div className="swf-card__photo">
                <TalentPhoto talent={f} />
                <span className="swf-card__badge">{f.experience}</span>
                <button
                  type="button"
                  className={`swf-card__fav ${isFav ? "swf-card__fav--active" : ""}`}
                  onClick={(e) => toggleFavorite(e, f.id)}
                  aria-pressed={isFav}
                  aria-label={isFav ? "Hapus dari favorit" : "Tambah ke favorit"}
                >
                  <Icon name="heart" filled={isFav} />
                </button>
              </div>
              <div className="swf-card__body">
                <h3>{f.name}</h3>
                <p className="swf-card__role">{f.role}</p>
                <p className="swf-card__price">{priceOf(f)}</p>
              </div>
            </article>
          );
        })}

        {!loading && filtered.length === 0 && <p className="swf__empty">Belum ada talent untuk kategori ini.</p>}
      </div>

      {inquiries.length > 0 && (
        <section style={{ marginTop: 32 }}>
          <h3 style={{ marginBottom: 12 }}>Permintaan Diskusi Saya</h3>
          <div className="dash-list">
            {inquiries.map((q) => (
              <article className="dash-list__item" key={q.id}>
                <div className="dash-list__head">
                  <div>
                    <h4>{q.talentName}</h4>
                    <p className="dash-list__sub">{fmtDate(q.createdAt)}</p>
                  </div>
                  <span className={`dash-pill ${INQUIRY_PILL[q.status]}`}>{INQUIRY_LABEL[q.status]}</span>
                </div>
                <p style={{ margin: "8px 0 0", fontSize: 14 }}>{q.message}</p>
                {q.adminNote && (
                  <p className="dash-note">
                    <strong>Catatan tim:</strong> {q.adminNote}
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {selected && (
        <TalentModal
          talent={selected}
          isFavorite={favorites.includes(selected.id)}
          onToggleFavorite={(e) => toggleFavorite(e, selected.id)}
          onClose={() => setSelected(null)}
          onSent={(inquiry) => {
            setInquiries((cur) => [inquiry, ...cur]);
            setToast(`Permintaan ke ${selected.name} terkirim. Tim kami akan menghubungimu.`);
            setSelected(null);
          }}
        />
      )}

      {toast && (
        <div className="haki-toast" role="status">
          <Icon name="check" width={16} height={16} /> {toast}
          <button type="button" onClick={() => setToast("")} aria-label="Tutup">
            ✕
          </button>
        </div>
      )}
    </div>
  );
}

function TalentModal({ talent, isFavorite, onToggleFavorite, onClose, onSent }) {
  const [mode, setMode] = useState("detail"); // detail | form
  const [form, setForm] = useState({ message: "", contact: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (name) => (e) => setForm((p) => ({ ...p, [name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (form.message.trim().length < 10) return setError("Ceritakan kebutuhanmu (minimal 10 karakter).");
    if (form.contact.trim().length < 5) return setError("Isi kontak yang bisa dihubungi, misalnya nomor WhatsApp atau email.");
    setBusy(true);
    setError("");
    try {
      const res = await inquiryCreateRequest({ talentId: talent.id, ...form });
      onSent(res.inquiry);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <ModalDialog onClose={onClose} label="Detail talent">
      <div className="swf-modal">
        <div className="swf-modal__photo">
          <TalentPhoto talent={talent} />
          <span className="swf-card__badge">{talent.experience}</span>
        </div>

        <div className="swf-modal__body">
          <div className="swf-modal__heading">
            <div>
              <h3>{talent.name}</h3>
              <p className="swf-card__role">{talent.role}</p>
            </div>
            <button
              type="button"
              className={`swf-card__fav swf-modal__fav ${isFavorite ? "swf-card__fav--active" : ""}`}
              onClick={onToggleFavorite}
              aria-label={isFavorite ? "Hapus dari favorit" : "Tambah ke favorit"}
            >
              <Icon name="heart" filled={isFavorite} />
            </button>
          </div>

          {mode === "detail" ? (
            <>
              <p className="swf-modal__bio">{talent.bio}</p>
              <div className="swf-modal__skills">
                {talent.skills.map((s) => (
                  <span key={s} className="swf-modal__skill">
                    {s}
                  </span>
                ))}
              </div>
              <div className="swf-modal__footer">
                <span className="swf-modal__price">{priceOf(talent)}</span>
                <div className="swf-modal__actions">
                  <Btn tone="ghost" onPress={onClose}>Tutup</Btn>
                  <Btn onPress={() => setMode("form")}>Ajak Diskusi</Btn>
                </div>
              </div>
            </>
          ) : (
            <form className="dash-form" onSubmit={submit} noValidate>
              <label className="dash-field">
                Ceritakan kebutuhanmu
                <textarea value={form.message} onChange={set("message")} maxLength={1000} placeholder="Mis. butuh desain kemasan kopi 250 gram, deadline 2 minggu" autoFocus />
              </label>
              <label className="dash-field">
                Kontak yang bisa dihubungi
                <input value={form.contact} onChange={set("contact")} maxLength={100} placeholder="Nomor WhatsApp atau email" />
              </label>
              <p className="dash-hint">Tim Parakarsa akan menghubungimu untuk menjadwalkan diskusi dengan {talent.name}.</p>
              {error && <p className="dash-msg dash-msg--err" role="alert">{error}</p>}
              <div className="swf-modal__actions">
                <Btn tone="ghost" onPress={() => setMode("detail")}>Kembali</Btn>
                <Btn type="submit" isDisabled={busy}>{busy ? "Mengirim…" : "Kirim Permintaan"}</Btn>
              </div>
            </form>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
