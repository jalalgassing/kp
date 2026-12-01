import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { verifyRequest } from "../../services/authApi.js";
import logo from "../../assets/images/logo.png";
import "./VerifyPage.css";

function formatDate(value) {
  const d = value ? new Date(value) : null;
  if (!d || Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

/** Halaman publik hasil scan QR kartu anggota (tanpa login). */
export default function VerifyPage() {
  const { token } = useParams();
  const [state, setState] = useState({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    verifyRequest(token)
      .then((data) => !cancelled && setState({ status: "ok", member: data.member }))
      .catch((err) => {
        if (cancelled) return;
        setState({ status: err.status === 404 ? "invalid" : "error", message: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const { status, member } = state;
  const active = status === "ok" && member.status === "Aktif";

  return (
    <section className="verify">
      <article className="verify__card">
        <img className="verify__logo" src={logo} alt="Parakarsa" />
        <p className="verify__eyebrow">Verifikasi Kartu Anggota</p>

        {status === "loading" && <p className="verify__text">Memeriksa kartu...</p>}

        {status === "ok" && (
          <>
            <span className={`verify__badge ${active ? "is-ok" : "is-warn"}`}>
              {active ? "Anggota terdaftar" : "Keanggotaan tidak aktif"}
            </span>
            <h1 className="verify__name">{member.name}</h1>
            <dl className="verify__list">
              <div><dt>Nomor Anggota</dt><dd>{member.memberNumber}</dd></div>
              <div><dt>Jabatan</dt><dd>{member.role}</dd></div>
              <div><dt>Status</dt><dd>{member.status}</dd></div>
              <div><dt>Bergabung Sejak</dt><dd>{formatDate(member.joinedAt)}</dd></div>
            </dl>
            <p className="verify__note">Halaman ini hanya menampilkan data dasar keanggotaan.</p>
          </>
        )}

        {status === "invalid" && (
          <>
            <span className="verify__badge is-bad">Kartu tidak valid</span>
            <p className="verify__text">QR ini tidak dikenali oleh sistem Parakarsa.</p>
          </>
        )}

        {status === "error" && (
          <>
            <span className="verify__badge is-warn">Tidak dapat memeriksa</span>
            <p className="verify__text">{state.message}</p>
          </>
        )}
      </article>
    </section>
  );
}
