# Backend Parakarsa (Express + MySQL XAMPP)

## Persiapan sekali saja
1. Nyalakan **Apache** dan **MySQL** di XAMPP.
2. Import `koperasi_db.sql` lewat phpMyAdmin (database `koperasi_parakarsa`).
3. Di folder ini: `npm install`
4. File `.env` sudah ada (user `root`, password kosong). Ubah kalau MySQL-mu berbeda.

## Menjalankan
```bash
npm run dev      # API di http://localhost:3001
npm run seed     # (opsional) buat akun demo
```
Jalankan frontend di terminal lain dari folder induk: `npm run dev`.

## Endpoint
| Method | URL | Keterangan |
|---|---|---|
| POST | /api/auth/register | `{ fullName, identifier, address, password }` |
| POST | /api/auth/login | `{ identifier, password }` -> `{ token, user }` |
| GET | /api/auth/me | butuh header `Authorization: Bearer <token>` |
| GET | /api/health | cek server hidup |

## Catatan keamanan
- Password disimpan sebagai hash bcrypt, tidak pernah dalam bentuk asli.
- `.env` berisi kunci rahasia: jangan di-upload ke GitHub (sudah ada di `.gitignore`).
- Sebelum deploy, buat `JWT_SECRET` baru yang acak.
