import { useEffect, useState } from "react";
import { adminLogsRequest } from "../../services/authApi.js";
import "./AdminPages.css";

const ACTION_LABEL = {
  ubah_peran: "Ubah peran",
  ubah_jabatan: "Ubah jabatan",
  aktifkan: "Aktifkan akun",
  nonaktifkan: "Nonaktifkan akun",
  buka_kunci: "Buka kunci akun",
  reset_password: "Buat password sementara",
  ai_kuota: "Ubah kuota AI anggota",
  ai_pengaturan: "Ubah pengaturan AI",
  haki_status: "Ubah status pengajuan HAKI",
  haki_catatan: "Catatan pengajuan HAKI",
  haki_layanan_baru: "Tambah layanan HAKI",
  haki_layanan_ubah: "Ubah layanan HAKI",
  talent_baru: "Tambah talent",
  talent_ubah: "Ubah talent",
  diskusi_status: "Ubah status diskusi talent",
  diskusi_catatan: "Catatan diskusi talent",
};

const fmt = (v) => {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime())
    ? d.toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "-";
};

/** Admin: riwayat semua tindakan admin (siapa melakukan apa ke siapa). */
export default function AdminLogPage() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    adminLogsRequest(page)
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [page]);

  return (
    <div className="adm">
      <p className="adm-hint">Setiap tindakan admin pada akun anggota tercatat di sini dan tidak bisa diubah dari aplikasi.</p>
      <div className="adm-card">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Admin</th>
                <th>Tindakan</th>
                <th>Anggota</th>
                <th>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((l) => (
                <tr key={l.id}>
                  <td>{fmt(l.at)}</td>
                  <td>{l.adminName}</td>
                  <td>{ACTION_LABEL[l.action] || l.action}</td>
                  <td>{l.targetName || "-"}</td>
                  <td>{l.detail || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && !error && data.items.length === 0 && <p className="adm-empty">Belum ada aktivitas admin.</p>}
          {loading && <p className="adm-empty">Memuat…</p>}
          {error && <p className="adm-empty adm-msg--err">{error}</p>}
        </div>
        <div className="adm-pager">
          <span>
            {data.total} catatan · halaman {data.page ?? page} dari {data.pages}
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
    </div>
  );
}
