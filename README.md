# Sistem Pengaduan Masyarakat Tingkat Kelurahan

Aplikasi web layanan pengaduan masyarakat tingkat kelurahan berbasis REST API (Golang) dan web client (Next.js). Warga dapat melaporkan masalah fasilitas umum maupun pelayanan publik lengkap dengan lokasi RT/RW dan foto bukti, melacak progres memakai nomor tiket, serta berkomunikasi dengan petugas kelurahan melalui satu platform terpusat.

## Daftar Fitur per Peran

### 1. Pengunjung Publik (Tanpa Login)
- Halaman depan berisi ringkasan layanan dan alur penanganan 4 tahap (`Tulis Laporan` → `Diverifikasi` → `Sedang Diproses` → `Selesai`).
- Statistik transparansi langsung dari database (`Total Aduan Masuk`, `Sedang Diproses`, `Selesai Ditangani`).
- Daftar kategori layanan aktif.
- Lacak progres pengaduan berdasarkan kode tiket (misalnya `ADU-2026-0001`), menampilkan status terkini, tanggapan resmi, dan linimasa riwayat penanganan tanpa mengekspos data pribadi pelapor (`email`, `phone`, `user_id`) serta menyamarkan nama menjadi `Anonim` bila dipilih oleh pelapor.

### 2. Warga / Pelapor (`user`)
- Registrasi akun dan login satu pintu.
- Buat laporan baru lengkap dengan kategori, keterangan `RT/RW`, alamat/patokan lokasi, kronologi, foto bukti (`JPG`/`PNG`/`WebP`, maks. 3 MB), serta opsi **Kirim sebagai Anonim**.
- Daftar aduan pribadi (`Aduan Saya`) dengan filter status dan pagination.
- Detail laporan, linimasa status, dan ruang tanggapan dua arah dengan petugas kelurahan (diskusi otomatis ditutup ketika status mencapai `Selesai` atau `Ditolak`).
- Edit atau batalkan laporan selama status masih `Menunggu`.

### 3. Petugas / Admin Kelurahan (`admin`)
- **Ringkasan Dashboard**: KPI harian, antrean `Menunggu`, laporan `Diproses`, laporan `Selesai` bulan ini, serta grafik distribusi laporan per kategori.
- **Manajemen Aduan**: pencarian (`kode tiket`, `judul`, `RT/RW`), filter `status`, filter `kategori`, filter rentang tanggal (`start_date`–`end_date`), dan pagination server-side.
- **Verifikasi & Penanganan**: melihat identitas lengkap pelapor (tetap tercatat di sistem meski mode anonim aktif), mengirim tanggapan resmi beserta foto bukti penyelesaian, serta memperbarui status sesuai alur berjenjang (`Menunggu` → `Diverifikasi`/`Ditolak`, `Diverifikasi` → `Diproses`/`Ditolak`, `Diproses` → `Selesai`; wajib mengisi alasan saat memilih `Ditolak`).
- **Ekspor Rekap Excel (`.xlsx`)**: mengunduh file `rekap-pengaduan.xlsx` terformat (tabel Excel dengan auto-filter, lebar kolom otomatis, waktu WIB, dan nomor HP berformat teks) sesuai filter aktif.
- **Kelola Kategori**: tambah, ubah, serta aktifkan/nonaktifkan kategori tanpa menghapus riwayat laporan lama.

## Tech Stack

- **Backend**: Go (`go1.27+`), Gin (`github.com/gin-gonic/gin`), SQLite pure-Go (`modernc.org/sqlite`), JWT (`github.com/golang-jwt/jwt/v5`), Bcrypt (`golang.org/x/crypto/bcrypt`), Rate Limiter (`golang.org/x/time/rate`), Excelize (`github.com/xuri/excelize/v2`).
- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons (`lucide-react`).
- **Database**: SQLite lokal (`backend/database/pengaduan.sqlite`) dengan 5 tabel (`users`, `categories`, `reports`, `report_responses`, `report_status_logs`).

## Struktur Folder

```text
PKL_PROJECT/
├── backend/
│   ├── cmd/api/main.go
│   ├── database/
│   │   ├── migrations/001_init.sql
│   │   ├── embed.go
│   │   └── pengaduan.sqlite
│   ├── internal/
│   │   ├── config/
│   │   ├── handler/
│   │   ├── middleware/
│   │   ├── model/
│   │   ├── repository/
│   │   └── service/
│   ├── uploads/
│   ├── .env.example
│   └── go.mod
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── context/
│   │   ├── lib/
│   │   └── types/
│   ├── .env.example
│   ├── next.config.ts
│   └── package.json
├── docs/
│   ├── erd.jpg
│   ├── flowchart.png
│   └── prd_sistem_pengaduan_masyarakat.txt
├── .gitignore
└── README.md
```

## Implementasi Keamanan

- **Autentikasi & Sesi**: password di-hash dengan `bcrypt` (`PasswordHash` diberi tag `json:"-"`), token JWT HS256 disimpan pada cookie `HttpOnly` (`SameSite=Lax`), tanpa penyimpanan token di `localStorage` atau `sessionStorage`.
- **RBAC & Proteksi IDOR**: peran dan `user_id` diambil dari token JWT terverifikasi di middleware server; akses/edit/hapus/balas laporan oleh `user` selalu memverifikasi `report.UserID === authUserID`.
- **Validasi Transisi Status**: hanya dapat diakses oleh `admin` dan divalidasi di layer service (`Selesai` dan `Ditolak` bersifat final).
- **Validasi Upload File**: batas ukuran 3 MB di server (`http.MaxBytesReader` dan `io.LimitReader`), verifikasi tipe biner asli via `http.DetectContentType` (`image/jpeg`, `image/png`, `image/webp`), penamaan ulang memakai UUID acak, serta sanitasi `filepath.Base` pada rute `/uploads/:filename`.
- **Database & Query**: SQLite mengaktifkan `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, dan `PRAGMA busy_timeout = 5000`; seluruh query SQL memakai parameterized query (`?`).
- **Rate Limiter & CORS**: pembatasan laju permintaan berbasis IP pada endpoint `/api/auth/register`, `/api/auth/login`, dan `/api/public/reports/track/:ticket_code`; CORS hanya mengizinkan `CORS_ORIGIN` spesifik dari `.env` dengan `AllowCredentials: true`.
- **Sanitasi Ekspor Excel/CSV**: sel teks pada hasil ekspor `.xlsx` dan `.csv` dinetralkan dari awalan formula spreadsheet (`=`, `+`, `-`, `@`, `\t`, `\r`).

## Prasyarat

- **Go** versi 1.24 atau lebih baru (`go version`)
- **Node.js** versi 20 LTS atau lebih baru beserta **npm** (`node -v`)

## Instalasi & Menjalankan Secara Lokal

### 1. Konfigurasi Environment

Salin file contoh environment jika belum ada:

**Windows (PowerShell):**
```powershell
Copy-Item backend\.env.example backend\.env -Force
Copy-Item frontend\.env.example frontend\.env.local -Force
```

**Linux / macOS:**
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

Pastikan `JWT_SECRET` pada `backend/.env` diisi string acak yang kuat (minimal 32 karakter). Nilai default lain untuk pengembangan lokal:
- `backend/.env`: `PORT=8080`, `DB_PATH=./database/pengaduan.sqlite`, `CORS_ORIGIN=http://localhost:3000`, `COOKIE_SECURE=false`, `JWT_EXPIRY_HOURS=24`
- `frontend/.env.local`: `NEXT_PUBLIC_API_URL=http://localhost:8080`

### 2. Menjalankan Backend & Frontend

Buka dua terminal terpisah dari root proyek.

**Windows (PowerShell):**
> Catatan: pada Windows dengan kebijakan ExecutionPolicy PowerShell yang membatasi skrip `.ps1`, gunakan `npm.cmd` dan `npx.cmd`.

- Terminal 1 (Backend — port `8080`, otomatis membuat database, migrasi tabel, dan seeder awal):
```powershell
cd backend
go mod download
go run ./cmd/api
```

- Terminal 2 (Frontend — port `3000`):
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

**Linux / macOS:**
- Terminal 1 (Backend):
```bash
cd backend
go mod download
go run ./cmd/api
```

- Terminal 2 (Frontend):
```bash
cd frontend
npm install
npm run dev
```

Akses aplikasi di `http://localhost:3000` dan cek kesehatan backend di `http://localhost:8080/api/health`.

## Akun Default Admin Kelurahan

Seeder otomatis membuat 1 akun Admin Kelurahan saat server dijalankan pertama kali (idempoten):
- **Email**: `admin@kelurahan.go.id`
- **Password**: `AdminKelurahan2026!`

Segera ganti kredensial atau buat akun pengelola tersendiri apabila aplikasi diterapkan ke lingkungan produksi.

## Pengujian & Verifikasi

### Backend (Golang)
```powershell
cd backend
go vet ./...
go build ./...
go test -count=1 -v ./...
```

### Frontend (Next.js)
- Windows (PowerShell):
```powershell
cd frontend
npm.cmd run lint
npm.cmd run build
```
- Linux / macOS:
```bash
cd frontend
npm run lint
npm run build
```

## Diagram Sistem

### Flowchart Alur Sistem
![Flowchart Sistem](docs/flowchart.png)

### Entity Relationship Diagram (ERD)
![ERD Database](docs/erd.jpg)
