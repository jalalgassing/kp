// Potongan tampilan kecil yang dipakai bersama halaman-halaman admin.
import "./AdminPages.css";

export { fmtDate, fmtDateTime, rupiah } from "../../utils/format.js";

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="adm-tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.value} type="button" role="tab" aria-selected={value === t.value} className={`adm-tab ${value === t.value ? "adm-tab--on" : ""}`} onClick={() => onChange(t.value)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Pager({ page, pages, total, loading, onPage, unit = "data" }) {
  return (
    <div className="adm-pager">
      <span>
        {total} {unit} · halaman {page} dari {pages}
      </span>
      <div>
        <button type="button" className="adm-link" disabled={page <= 1 || loading} onClick={() => onPage(page - 1)}>
          Sebelumnya
        </button>
        <button type="button" className="adm-link" disabled={page >= pages || loading} onClick={() => onPage(page + 1)}>
          Berikutnya
        </button>
      </div>
    </div>
  );
}

export const Msg = ({ msg }) => (msg?.text ? <p className={`adm-msg adm-msg--${msg.type === "ok" ? "ok" : "err"}`} role="status">{msg.text}</p> : null);

export function TableState({ loading, error, empty, emptyText }) {
  if (loading) return <p className="adm-empty">Memuat…</p>;
  if (error) return <p className="adm-empty adm-msg--err">{error}</p>;
  if (empty) return <p className="adm-empty">{emptyText}</p>;
  return null;
}

/** Chip filter status dengan jumlah. */
export function StatusChips({ options, counts, value, onChange, allLabel = "Semua" }) {
  const total = Object.values(counts || {}).reduce((a, b) => a + b, 0);
  return (
    <div className="adm-chips">
      <button type="button" className={`adm-chip ${value === "" ? "adm-chip--on" : ""}`} onClick={() => onChange("")}>
        {allLabel} <b>{total}</b>
      </button>
      {options.map((o) => (
        <button key={o.value} type="button" className={`adm-chip ${value === o.value ? "adm-chip--on" : ""}`} onClick={() => onChange(o.value)}>
          {o.label} <b>{counts?.[o.value] || 0}</b>
        </button>
      ))}
    </div>
  );
}
