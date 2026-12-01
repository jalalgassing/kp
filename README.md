# Parakarsa — Koperasi Digital (React + Vite)

Web koperasi Parakarsa (fokus versi web).

## Menjalankan

```bash
npm install
npm run dev        # http://localhost:5173
```

Build produksi:

```bash
npm run build
npm run preview    # http://localhost:4173
```

## Backend (login & daftar)
Backend ada di folder `server/` (Express + MySQL XAMPP). Cara pakai: lihat `server/README.md`.
Jalankan **dua terminal**: `npm run dev` (frontend, folder ini) dan `npm run dev` (backend, folder `server/`).

## Stack
- React 18 + Vite 5 + React Router 6
- Adobe React Spectrum (lihat `SPECTRUM.md`)

## Catatan
- Login/daftar sudah tersambung ke backend (`src/services/authApi.js`, `src/context/AuthContext.jsx`).
- Tampilan Android/mobile dan PWA sudah dihapus.
