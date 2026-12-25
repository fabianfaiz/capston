# Materi Penjelasan Lengkap Project
## Web Donasi & Dashboard Admin Panti Asuhan As-Sholihin
**Yayasan Assholihin Candimulyo, Jombang — Lembaga Kesejahteraan Sosial Anak (LKSA)**

---

## 1. Gambaran Umum Project

Project ini adalah aplikasi web terjadi yang terdiri dari **dua sisi layanan**:

1. **Sisi Publik (Landing Page Donasi)** — halaman yang diakses masyarakat umum untuk mengenal panti, melihat program, menghitung zakat, berdonasi online (Midtrans/QRIS), melihat transparansi keuangan, galeri kegiatan, serta mengajukan adopsi anak.
2. **Sisi Admin (Dashboard Admin)** — panel internal pengurus/yayasan untuk mengelola data anak asuh, riwayat donasi, buku kas umum, program donasi, pengajuan adopsi (COTA), galeri kegiatan, notifikasi, dan laporan LPJ.

### Identitas Lembaga
- **Nama:** Panti Asuhan As-Sholihin / Yayasan Assholihin Candimulyo Jombang
- **Jenis:** LKSA (Lembaga Kesejahteraan Sosial Anak)
- **Lokasi:** Desa Candimulyo, Kec. Jombang, Kab. Jombang, Jawa Timur 61413
- **Kontak (data di aplikasi):** WhatsApp +62 812-3456-7890, Email `sekretariat@assholihin-jombang.or.id`
- **Jam kunjungan:** Senin – Ahad, 08.00 – 17.00 WIB
- **Repositori acuan (README):** `https://github.com/oziajayakan/panti-jarene.git`

### Struktur Folder Project
| Lokasi | Isi |
|---|---|
| `webpanti/` | **Source code utama** aplikasi React + Vite + API serverless + database SQL + dokumentasi. |
| `webpanti/src/` | Komponen React (Landing Page, Portal Donatur, Admin Dashboard, modal/flow pembayaran, dll). |
| `webpanti/api/` | Serverless functions (Vercel) untuk Midtrans, notifikasi, dan endpoint data MySQL. |
| `webpanti/server.js` | Server API lokal opsional (Node + MySQL XAMPP) di port 3001. |
| `webpanti/database/db_panti_assholihin.sql` | Skema lengkap MySQL (20 tabel) + data awal. |
| `webpanti/vite.config.js` | Konfigurasi Vite; juga berisi middleware dev yang meniru endpoint `/api/...`. |
| `siap-hosting/` | Hasil build statis siap unggah ke cPanel, dilengkapi `api.php` untuk sinkronisasi data ke MySQL. |
| `siap-hosting.zip` | Arsip paket hosting siap upload. |

### Tiga Pilar Nilai yang Dibangun
- **Transparan** — publik bisa melihat statistik keuangan, sisa kas, program, dan riwayat donasi (dengan opsi anonim).
- **Amanah** — donasi tercatat sebagai riwayat transaksi, bukti E-Kwitansi, dan LPJ yang bisa diunduh/dicetak admin.
- **Terintegrasi** — donasi online via Midtrans Snap, pencatatan kas otomatis, dan dashboard admin dalam satu alur data.

---

## 2. Teknologi yang Digunakan

| Kategori | Teknologi | Fungsi dalam Project |
|---|---|---|
| UI Framework | **React 18** | Membangun seluruh halaman SPA. |
| Build Tool | **Vite 5** | Dev server, build production, middleware API lokal. |
| Routing | **react-router-dom v7** | Routing multi-halaman (`/`, `/portal-donatur`, `/admin`, dll). |
| Styling | **Tailwind CSS**, `clsx`, `tailwind-merge` | Desain responsif dan utilitas class. |
| Komponen UI | **Headless UI** (Dialog, Transition) | Modal, drawer, fokus aksesibel. |
| Ikon | **Heroicons v2** | Ikon antarmuka. |
| Animasi | **Framer Motion**, **GSAP + ScrollTrigger**, CSS keyframes | Transisi panel, scroll animation, progress bar, marquee, dsb. |
| 3D | **Three.js** (komponen `Lanyard` di-lazy load) | Efek kartu QRIS 3D interaktif. |
| Grafik | **Chart.js + react-chartjs-2** | Grafik garis pemasukan vs pengeluaran. |
| Efek | **react-confetti** | Konfeti pada kwitansi lunas. |
| Excel | **xlsx** | Import & export data Anak, Donasi, dan Kas. |
| HTTP | **axios** | Request ke API pembayaran dan data. |
| Payment | **Midtrans Snap (sandbox)** | Checkout VA, e-wallet, QRIS, kartu, paylater, gerai. |
| Serverless API | **Vercel Functions** (`api/**`) + `mysql2` | Pembuatan transaksi, cek status, webhook, statistik MySQL. |
| Hosting alternatif | **PHP `api.php` + MySQL cPanel** | Penyimpanan KV (key-value) untuk sinkronisasi data localStorage. |
| API lokal | **Node http + mysql2** (`server.js`) | Opsional, membaca data anak/kas/donasi dari MySQL XAMPP. |
| AI (opsional) | **Google Gemini API** (`VITE_GEMINI_API_KEY`) | Analisis kelayakan adopsi anak & kompatibilitas COTA; jika gagal selalu fallback ke aturan lokal (offline). |
| Database | **MySQL** (`db_panti_assholihin.sql`) | Skema lengkap data panti; dipakai sebagian endpoint dan sinkronisasi KV. |

---

## 3. Arsitektur Sistem & Alur Data

```
                    ┌─────────────────────────────────────────────┐
                    │        BROWSER (React SPA + Vite)           │
                    │  Landing Page • Portal Donatur • Admin      │
                    └───────────────┬─────────────────────────────┘
                                    │
        ┌───────────────────────────┼─────────────────────────────┐
        │                           │                             │
        ▼                           ▼                             ▼
┌─────────────────┐      ┌───────────────────┐        ┌─────────────────────┐
│  localStorage   │      │  /api/... (Vercel │        │  /api.php (cPanel)  │
│  (database utama│      │  Functions / Vite │        │  action=kv          │
│  di browser)    │      │  middleware)      │        │  → tabel            │
│  - anak, kas,   │      │  - /v1/donation   │        │    app_kv_store     │
│  - donasi,      │      │  - /orders        │        │  (MySQL)            │
│  - galeri,      │      │  - /notification  │        └─────────────────────┘
│  - program,     │      │  - /payment/...   │                  ▲
│  - pengajuan,   │      │  - /landing/stats │                  │ push/pull
│  - sesi login   │      └─────────┬─────────┘                  │
└────────┬────────┘                │                            │
         │ event                   ├──► Midtrans Snap / API v2   │
         │ `assholihin-data-updated`                            │
         └─────────────────────────────────────────────────────┘
                                    │
                                    ├──► MySQL (endpoint landing/stats, donations, gallery)
                                    ├──► Gemini API (opsional, hanya jika API key diisi)
                                    └──► http://localhost:3001/api/anak (opsional, XAMPP)
```

### Konsep Kunci: `localStorage` sebagai Penyimpanan Utama
Mayoritas data aplikasi disimpan di **localStorage browser** agar aplikasi bisa langsung berjalan tanpa backend. Saat ada perubahan, komponen memancarkan event `window.dispatchEvent(new Event('assholihin-data-updated'))`. Listener di `App.jsx` akan **mendorong (push)** nilai 7 key berikut ke `/api.php?action=kv`:

1. `assholihin_admin_anak_v2`
2. `assholihin_admin_kas`
3. `assholihin_donor_history`
4. `assholihin_adoption_applications`
5. `assholihin_admin_programs`
6. `assholihin_admin_gallery`
7. `assholihin_admin_wa`

Saat aplikasi pertama dimuat, `App.jsx` mencoba **menarik (pull)** data dari server (`GET /api.php?action=health`, lalu `GET /api.php?action=kv&key=...`) dan menimpa localStorage bila server merespons `ok`. Jika `api.php` tidak tersedia (misal di Vercel tanpa PHP), aplikasi otomatis memakai localStorage murni.

### Konsep Kunci: Data Contoh (Seed) Bawaan
Agar tampilan tidak kosong saat pertama dibuka, beberapa komponen menyiapkan data contoh:
- Statistik publik: 45 anak asuh, saldo kas Rp 84.620.000, pemasukan Rp 218.550.000, penyaluran Rp 183.000.000.
- Program donasi bawaan: 4 program (Pendidikan, Pangan & Gizi, Sarana Asrama, Sosial Yatim).
- Galeri bawaan: 6 foto kegiatan dari folder `public/gallery`.
- Data anak asuh, kas, donasi, dan program di dashboard admin juga memiliki seed masing-masing.
Data seed ini bercampur dengan data asli di beberapa tampilan (lihat bagian Catatan Teknis).

---

## 4. Daftar Rute Aplikasi

| Path | Komponen | Akses | Fungsi |
|---|---|---|---|
| `/` | `LandingPage` | Publik | Halaman utama: hero, tentang, program, kalkulator zakat, QRIS manual, transparansi, galeri, kontak, ajakan adopsi. |
| `/kebijakan` | `LegalPolicyPage` | Publik | Dokumen legal: ketentuan layanan, privasi, refund, adopsi & orang tua asuh, legalitas yayasan. |
| `/pengajuan-adopsi` | `AdoptionApplicationPage` | **Wajib login donatur** (jika belum → `AuthGateModal`) | Formulir pengajuan adopsi anak 2 langkah. |
| `/portal-donatur` | `DonorPortal` | Publik (login/register di dalam) | Login/daftar donatur; setelah masuk: profil, pengaturan privasi, riwayat donasi & E-Kwitansi. |
| `/payment` | `PaymentPage` | Publik (via state) | Halaman pemilihan metode pembayaran **versi lama (DOKU)**; tidak dipakai oleh flow `DonationModal` saat ini. |
| `/pending` | `PendingPage` | Publik | Halaman menunggu pembayaran dengan hitung mundur 15 menit, polling status, tombol bayar & batalkan. |
| `/success` | `TransactionSuccess` | Publik | Kwitansi digital/E-Kwitansi dengan status pembayaran, cetak/simpan PDF, bagikan via WhatsApp. |
| `/admin`, `/admin/login`, `/admin/dashboard` | `AdminDashboard` | Client-side login admin | Semua mengarah ke komponen yang sama; jika belum login menampilkan layar login, jika sudah menampilkan dashboard. |

---

## 5. Fitur Publik (Landing Page)

Urutan komposisi di `LandingPage.jsx`:
`IntroVideoOverlay (kondisional)` → `Navbar` → `Hero` → `AboutSection` → `Programs` → `ZakatCalculator` → `DonationAccounts` → `Stats` → `Gallery` → `Contact` → CTA `#ajukan-adopsi` → `Footer` → `DonationModal` → `AuthGateModal`.

### 5.1 Intro Video Overlay
- Muncul jika `sessionStorage.assholihin_show_intro === '1'` (diset setelah donatur berhasil login).
- Memutar video layar penuh tanpa suara: `gallery/video/potrait.mp4` untuk orientasi potret, `gallery/video/lanskap.mp4` untuk lanskap; bereaksi terhadap resize.
- Ditutup dengan `onClose` yang menghapus flag intro.

### 5.2 Navbar
- Link navigasi: **Beranda, Program, Transparansi, Galeri** (anchor ke section).
- Jika donatur **sudah login** (`localStorage.assholihin_auth_session`): tampil avatar/inisial yang mengarah ke `/portal-donatur`.
- Jika belum: tombol **"Daftar"** mengarah ke `/portal-donatur?mode=register`.
- Tombol **Donasi** digerbang login donatur; jika belum login akan muncul `AuthGateModal` ("Masuk untuk Donasi") dengan ajakan ke halaman portal.

### 5.3 Hero
- Headline utama tentang pengasuhan **Anak Yatim & Dhuafa**; tombol utama membuka `DonationModal`.
- **Quick amount pills** yang langsung mengisi nominal & program pada modal donasi:
  - Infaq Yatim — Rp 100.000
  - Zakat 2,5% — Rp 250.000
  - Beasiswa SPP — Rp 250.000
  - Wakaf Asrama — Rp 500.000

### 5.4 AboutSection (Tentang Panti)
- Penjelasan singkat lembaga dengan 4 pilar layanan:
  1. **Asrama 24 Jam** — hunian aman & pembinaan karakter kepesantrenan.
  2. **Sekolah & Tahfidz** — beasiswa SD–SMA penuh dan setoran hafalan Al-Qur'an.
  3. **Gizi & Kesehatan** — makan bergizi 3x sehari, vitamin, layanan medis.
  4. **Kemandirian Santri** — pelatihan komputer & keterampilan hidup.
- Menampilkan badge legalitas (PP 54/2007, Permensos, dll.) dan tautan ke halaman kebijakan.

### 5.5 Programs (Program Donasi Publik)
- Sumber data: membaca `localStorage.assholihin_admin_programs` lebih dulu (diisi dari dashboard admin). Jika kosong, memakai 4 program bawaan:

| Kategori | Judul Program | Terkumpul | Target | Donatur |
|---|---|---|---|---|
| Pendidikan | Beasiswa SPP & Seragam Sekolah Santri | Rp 18.450.000 | Rp 25.000.000 | 142 |
| Pangan & Gizi | Beras, Lauk Bergizi & Vitamin Harian | Rp 12.800.000 | Rp 15.000.000 | 98 |
| Sarana Asrama | Pemeliharaan Kamar & Ruang Belajar | Rp 34.200.000 | Rp 50.000.000 | 215 |
| Sosial Yatim | Santunan Yatim Non-Mukim & Dhuafa | Rp 9.250.000 | Rp 12.000.000 | 76 |

- Mendengarkan event `assholihin-data-updated` dan `storage` agar perubahan admin langsung tampil di publik.
- Setiap kartu menampilkan progress bar, jumlah donatur, dan tombol **"Donasi Program Ini"** → membuka `DonationModal` dengan program tersebut & nominal awal Rp 100.000.

### 5.6 ZakatCalculator (Kalkulator Zakat)
- Tab **Zakat Penghasilan (Profesi)** dan **Zakat Maal (Tabungan/Harta)**.
- Acuan nisab: **85 gram emas/tahun** dengan asumsi emas **Rp 1.400.000/gram**:
  - Nisab tahunan = Rp 119.000.000
  - Nisab bulanan ≈ Rp 9.916.667
  - Kadar zakat **2,5%**
- **Rumus Zakat Profesi:** `penghasilan + bonus - kebutuhan mendesak`; jika ≥ nisab bulanan → zakat = 2,5% dari total bersih.
- **Rumus Zakat Maal:** `tabungan/kas + emas/aset niaga - hutang jatuh tempo`; jika ≥ nisab tahunan → zakat = 2,5% dari total bersih.
- Jika belum mencapai nisab: ditampilkan status "Belum Mencapai Nisab (Dianjurkan Infaq/Sedekah)" dan rekomendasi nominal Rp 100.000.
- Tombol **"Tunaikan Zakat Sekarang"** / **"Salurkan Infaq & Sedekah Sekarang"** mengirim nominal & program (`Zakat Maal / Zakat Penghasilan` atau `Santunan & Pendidikan Anak Yatim`) ke `DonationModal`.

### 5.7 DonationAccounts — Transfer Manual via Scan QRIS
Alur 2 langkah dengan efek kartu QRIS 3D (Lanyard, di-lazy load dengan error boundary):

1. **Idle** → tombol **"Kirim Manual"**.
2. **Mode Form** → isi Nama Donatur, Nomor WhatsApp, Nominal (min Rp 1.000) → tombol **"Buka Sensor QR-Code"**. Validasi: nama & WA wajib, nominal ≥ 1.000.
3. **Mode Upload** → QRIS yang sebelumnya **blur** (`qris_assholihin_blurred.jpg`) berubah menjadi **tajam** (`qris_assholihin.jpg`) sesuai state; unggah foto bukti transfer (JPG/PNG, **maks 3 MB**), lalu **"Kirim Bukti Transfer"**.
4. Data disimpan ke `assholihin_donor_history` dengan format:
   - ID: `QRIS-MAN-<6 digit terakhir timestamp>`
   - Program: `Donasi QRIS Manual`, Metode: `QRIS Manual (Bukti Transfer)`, Status: `Menunggu Konfirmasi`
   - Menyertakan `proofImage` (base64) dan tanggal; memicu event `assholihin-history-change` dan `assholihin-data-updated`.
5. Mode kembali ke idle → QR kembali tersensor; toast: "Bukti transfer terkirim! Menunggu konfirmasi Admin."

*(Catatan: data bukti transfer hanya tersimpan di localStorage browser pengirim dan ikut tersinkron ke `api.php`; admin menerima entri "Menunggu Konfirmasi" di menu Riwayat Donatur.)*

### 5.8 Stats — Portal Transparansi Publik (`#transparency`)
- Mengambil data dari API: `GET ${VITE_API_BASE_URL || 'http://127.0.0.1:8000/api'}/landing/stats?year=<tahun>` via `useLandingData`.
- Menggabungkan dengan data localStorage (anak, kas, riwayat donatur) dan mendengarkan `assholihin-data-updated`; tahun dapat dipilih.
- Menampilkan 4 kartu KPI: **Anak Asuh**, **Saldo Kas**, **Total Pemasukan**, **Realisasi Penyaluran** (default 45 anak, Rp 84.620.000, Rp 218.550.000, Rp 183.000.000).
- Grafik garis **pemasukan vs pengeluaran** 12 bulan (Chart.js) + keterangan alokasi dana: **45% Pendidikan, 38% Pangan, 17% Asrama**.
- Panel **RecentDonations**: daftar donasi terbaru (fallback 5 data contoh; dari `GET /api/landing/donations`).

### 5.9 Gallery — Galeri Kegiatan (`#gallery`)
- Sumber data: `localStorage.assholihin_admin_gallery` terlebih dahulu; jika kosong → `GET /api/landing/gallery` (6 foto terbaru dari tabel `foto_kegiatan`); jika gagal → 6 foto bawaan di `public/gallery`.
- Filter tab kategori + klik kartu membuka `GalleryModal` berisi detail (judul, kategori, tanggal, deskripsi, gambar).

### 5.10 Contact
4 kartu informasi: Alamat Asrama, Layanan WhatsApp, Email Yayasan, Jam Kunjungan.

### 5.11 CTA Pengajuan Adopsi (`#ajukan-adopsi`)
- Banner ajakan **"Ajukan Permohonan Adopsi Anak Secara Resmi"** (merujuk PP No. 54 Tahun 2007).
- Tombol **"Ajukan Adopsi Sekarang"**: jika donatur sudah login → `/pengajuan-adopsi`; jika belum → `AuthGateModal`.

### 5.12 Footer & Modal Kebijakan
- Bar saluran pembayaran terintegrasi & terverifikasi (QRIS NMID `ID1026507480998`, BSI Syariah, BCA/Mandiri/BRI/BNI VA, GoPay/ShopeePay/OVO/DANA).
- Identitas lembaga + legalitas (SK Kemenkumham RI, terdaftar Dinas Sosial Kabupaten Jombang).
- Kolom menu utama, program, dan tautan kebijakan; modal kebijakan singkat (Syarat & Ketentuan, Privasi, Refund); tautan ke `/kebijakan`.
- Kebijakan refund: koreksi/refund maksimal **3×24 jam** dengan bukti mutasi ke WhatsApp sekretariat.

### 5.13 DonationModal — Formulir Donasi Resmi
Modal dengan **dua tab pembayaran**:

**Tab 1 — Checkout Otomatis (VA / E-Wallet) / Midtrans Snap:**
- **Program/Akad:** diambil dari `assholihin_admin_programs` bila ada; fallback 5 pilihan: Santunan & Pendidikan Anak Yatim, Pemenuhan Pangan & Gizi Asrama, Zakat Maal/Zakat Penghasilan, Sedekah Subuh & Operasional Panti, Wakaf Pemeliharaan Asrama.
- **Nominal:** pilihan cepat Rp 25.000, 50.000, 100.000, 250.000, 500.000, 1.000.000 atau input bebas (min Rp 10.000).
- **Identitas:** opsi **"Sembunyikan nama (Hamba Allah)"**; nama (wajib jika tidak anonim), No. WhatsApp (wajib, untuk E-Kwitansi), Email (opsional), pesan/doa.
- **Submit:** `POST ${VITE_API_BASE_URL || '/api'}/v1/donation`.
  - Sukses → menyimpan `last_order_id`, metadata `donasi_meta_<orderId>` (order_id, nama, email, amount, program, payment_url, created_at, expires_at 15 menit), dan entri riwayat donasi berstatus `Menunggu Pembayaran`.
  - Jika ada Snap token & `window.snap` → memanggil `snap.pay(token, {onSuccess, onPending, onError, onClose})`:
    - `onSuccess` → perbarui riwayat jadi `Berhasil` → `/success?order_id=...`
    - `onPending` → `/pending?order_id=...`
  - Jika ada `payment_url` tanpa snap → redirect ke URL pembayaran.
  - Jika request gagal → **otomatis berpindah ke tab QRIS Statis** sebagai fallback.

**Tab 2 — Scan QRIS Resmi (NMID):**
- Menampilkan badge QRIS Resmi Standar Nasional (NMID: `ID1026507480998`), gambar `img/qris_assholihin.jpg`, info rekening **A.n. LKSA AS SHOLIHIN — Candimulyo Jombang**.
- Tombol **"Konfirmasi Bukti Transfer via WhatsApp"** membuka `wa.me/6281234567890` dengan pesan otomatis berisi nominal & program.

---

## 6. Alur Pembayaran Online (Midtrans Snap)

### 6.1 Urutan Proses
1. Donatur login → klik Donasi → isi `DonationModal` tab gateway → submit.
2. Frontend memanggil `POST /api/v1/donation`.
3. Serverless function memanggil Midtrans Snap `POST https://app.sandbox.midtrans.com/snap/v1/transactions`:
   - `order_id`: `DONASI-<timestamp>`
   - `gross_amount`: minimal Rp 10.000
   - `item_details`: program donasi
   - `customer_details`: nama, email, telepon
   - `expiry`: 15 menit
4. Server menyimpan order di `ordersStore` (Map in-memory global) dan notifikasi di `notificationsStore`, lalu mengembalikan `token`, `payment_url`, `order_id`, `expires_at`.
5. Frontend menjalankan popup Snap / redirect; halaman status memantau pembayaran.

### 6.2 Daftar Endpoint API

| Method & Path | File | Fungsi |
|---|---|---|
| `POST /api/v1/donation` | `api/v1/donation.js` | Membuat transaksi Midtrans Snap + mencatat order & notifikasi "Donasi Baru Dibuat". |
| `GET /api/notification` | `api/notification.js` | Mengembalikan 30 notifikasi terbaru. |
| `POST /api/notification` | `api/notification.js` | Webhook Midtrans: verifikasi `signature_key` SHA-512 (`order_id + status_code + gross_amount + serverKey`), memetakan status, memperbarui order, mencatat notifikasi. |
| `GET /api/orders` | `api/orders.js` | Mengembalikan semua order (terbaru dulu) dan menyinkronkan status pending ke Midtrans API v2. |
| `GET /api/landing/payment/status/:orderId` | `api/landing/payment/status/[orderId].js` | Cek status transaksi ke Midtrans v2 dan memperbarui order/notifikasi lokal server. |
| `POST /api/landing/payment/cancel` | `api/landing/payment/cancel.js` | Memanggil endpoint cancel Midtrans dan menandai order `cancelled`. |
| `GET /api/landing/stats?year=` | `api/landing/stats.js` | Statistik publik dari MySQL: jumlah anak, jumlah user, pemasukan/pengeluaran bulanan `transaksi_kas`, total saldo, daftar tahun tersedia. |
| `GET /api/landing/donations` | `api/landing/donations.js` | Riwayat donasi terbaru (join `donasi` + `donatur`). |
| `GET /api/landing/gallery` | `api/landing/gallery.js` | 6 foto kegiatan terbaru dari `foto_kegiatan`. |

**Pemetaan status Midtrans → status aplikasi:**

| `transaction_status` Midtrans | Status aplikasi |
|---|---|
| `settlement`, `capture` (fraud accept) | `paid` (Berhasil/Lunas) |
| `pending` | `pending` (Menunggu Pembayaran) |
| `expire` | `expired` (Kedaluwarsa) |
| `deny`, `cancel`, `failure` | `failed` / `cancelled` (Gagal/Dibatalkan) |

**Konfigurasi Midtrans:**
- Script Snap dimuat di `index.html` dari `https://app.sandbox.midtrans.com/snap/snap.js`.
- Server key diambil dari env `MIDTRANS_SERVER_KEY`. Ada **fallback key sandbox yang tertulis langsung di kode** (`api/_lib/ordersStore.js` dan `vite.config.js`).
- Endpoint API yang memakai MySQL membutuhkan env: `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`.
- Untuk pengembangan lokal, `vite.config.js` menyediakan middleware dev yang meniru endpoint `/api/v1/donation`, `/api/notification`, `/api/orders`, `/api/landing/payment/status/:orderId`, `/api/landing/payment/cancel`.

### 6.3 PendingPage (`/pending?order_id=...`)
- Polling status ke `${baseUrl}/landing/payment/status/:orderId` setiap **4 detik**; memuat `donasi_meta_<orderId>` lokal untuk melengkapi data.
- Batas waktu **15 menit** (`PAYMENT_TIMEOUT_MS`) dihitung dari `expires_at`, atau `created_at + 15 menit`, atau timestamp di order ID `DONASI-...`.
- Countdown berjalan setiap detik. Jika habis saat status masih pending → **auto-cancel**: memanggil endpoint cancel, mengubah riwayat menjadi `Gagal / Kedaluwarsa (Auto-Cancel)`, status menjadi `expired`.
- Jika status menjadi `paid`/`success` → otomatis diarahkan ke `/success?order_id=...`.
- Tombol yang tersedia:
  - **Buka Halaman Pembayaran** — membuka `payment_url` di tab baru.
  - **Cek Status Pembayaran Sekarang** — polling manual.
  - **Batalkan Transaksi** — modal konfirmasi (Headless UI Dialog); jika "Ya, Batalkan" → endpoint cancel + riwayat `Dibatalkan oleh Donatur` + status `cancelled`.
- Jika status `cancelled/failed/expired` atau waktu habis → tampil layar "Transaksi Dibatalkan / Kedaluwarsa" dengan tombol ke Portal Donatur / Beranda.
- Jika `order_id` tidak ada → redirect ke `/` setelah 2 detik.

### 6.4 TransactionSuccess (`/success?order_id=...`) — E-Kwitansi
- Polling status setiap **2 detik maksimal 90 kali (±3 menit)** sampai status final (`paid/success`, `expired`, `failed`, dll.).
- Menggabungkan metadata lokal (`donasi_meta_<id>`) dengan respons server.
- Sinkronisasi ke `assholihin_donor_history`: menambah/memperbarui entri berstatus `Berhasil` atau `Menunggu Pembayaran`.
- Tampilan kwitansi:
  - Status badge: **Lunas / Paid**, **Menunggu Pembayaran**, atau **Gagal / Failed**.
  - No. Ref (`order_id`), tanggal, referensi invoice (jika ada), nama & email donatur, metode, perihal, total donasi.
  - Cap **"LUNAS"** + konfeti (jika confirmed), ornamen zigzag & pola QR background.
  - Tombol **Beranda**, **Cetak / Simpan** (`window.print()` → bisa disimpan sebagai PDF), dan **Bagikan Kebaikan via WhatsApp** (`wa.me` dengan teks nominal, program, no. ref).
- **Catatan:** jika API gagal tetapi metadata lokal ada, halaman menandai data sebagai `paid` (fallback) sehingga kwitansi tetap tampil — ini perlu diwaspadai karena status belum tentu terverifikasi.

### 6.5 PaymentPage (`/payment`) — Flow Lama (DOKU)
- Halaman pemilihan metode pembayaran bergaya DOKU Checkout: Virtual Account (BCA, Mandiri, BNI, BRI, Permata, CIMB), QRIS, e-wallet (OVO, ShopeePay, DANA, LinkAja, GoPay), kartu kredit, paylater (Kredivo, Akulaku), gerai (Alfamart, Indomaret).
- Menambahkan **kode unik acak 3 digit** ke nominal, lalu `POST ${VITE_API_BASE_URL || 'http://127.0.0.1:8000/api'}/landing/payment/create` dan diarahkan ke `/pending`.
- **Status saat ini:** endpoint `/landing/payment/create` tidak ada di folder `api/` maupun middleware Vite; flow donasi aktif menggunakan `DonationModal` → `/v1/donation` (Midtrans). Halaman ini merupakan sisa integrasi DOKU/Laravel legacy dan tidak dijangkau dari tombol donasi.

---

## 7. Portal Donatur (`/portal-donatur`)

### 7.1 Autentikasi Donatur (Client-side)
- Data akun tersimpan di `localStorage.assholihin_registered_users`; sesi aktif di `localStorage.assholihin_auth_session`.
- Dua akun demo bawaan selalu tersedia (lihat bagian Akun Uji Coba).
- **Register:** Nama Lengkap, Nomor WhatsApp, Email, Kata Sandi, konfirmasi kata sandi (min 6 karakter), opsi "selalu anonim". Validasi: email/WA belum terdaftar, password cocok. Setelah daftar → langsung masuk & melihat dashboard.
- **Login:** Email atau WhatsApp + kata sandi. Jika berhasil → menyimpan sesi, `sessionStorage.assholihin_show_intro = '1'` (intro video diputar di beranda), lalu `navigate('/')`.
- Tampilan login/daftar yang aktif adalah layout **"auth slide"** (`auth-slide-page`, `AuthSlide.css`): panel form bergeser antara Login (kiri) dan Daftar (kanan) di atas latar galeri foto panti yang bergerak (loop atas-bawah). (Di kode masih terdapat layout kartu split-screen kedua yang tidak pernah terjangkau karena sudah ada `return` lebih awal — sisa/legacy.)
- Logout menghapus sesi.

### 7.2 Dashboard Donatur
Sidebar dengan 3 menu inti:
1. **Data Profil & Foto**
   - Unggah foto profil maks 3 MB (JPG/PNG/WEBP), hapus foto, atau inisial otomatis.
   - Edit Nama Lengkap, Nama Alias (untuk papan transparansi publik), WhatsApp, Email, Tanggal Lahir (jadwal doa milad), Alamat Domisili.
2. **Pengaturan Web & Privasi**
   - Selalu samarkan nama (Mode Hamba Allah default).
   - Kirim E-Kwitansi & doa santri otomatis via WhatsApp.
   - Berlangganan laporan keuangan bulanan (E-LPJ PDF) via email.
3. **Riwayat & E-Kwitansi**
   - Tabel: No. Referensi, Tanggal, Program Akad, Nominal, Metode, Status & Waktu Bayar, Aksi/E-Kwitansi.
   - Data digabung dari riwayat lokal, `GET /api/orders`, pengecekan status per transaksi (`/landing/payment/status/:id`), dan `SAMPLE_HISTORY` (contoh demo). Diperbarui otomatis setiap **3 detik** dan saat ada event `assholihin-history-change`/`storage`.
   - Status:
     - **Berhasil** (paid/settlement): tombol **Unduh PDF** → `/success?order_id=...` (cetak/simpan).
     - **Menunggu Pembayaran**: countdown sisa waktu; tombol **Bayar** → `/pending?order_id=...` dan **Batalkan** → endpoint cancel + status `Dibatalkan oleh Donatur`.
     - **Gagal / Dibatalkan / Kedaluwarsa**: label "Tidak Berlaku".
   - Keterangan eksplisit: batas waktu pembayaran Payment Gateway **15 menit**, lewat batas otomatis dibatalkan.

---

## 8. Halaman Pengajuan Adopsi Publik (`/pengajuan-adopsi`)

- **Gerbang akses:** jika belum login donatur → `AuthGateModal`; tombol tutup mengarahkan ke `/`.
- **Badge acuan hukum:** "Pra-Skrining PP No. 54/2007 & Permensos 110/HUK/2009".
- Formulir dibagi **2 langkah terkunci berurutan**:

**Langkah 1 — Identitas Anak**
- Nama Anak (wajib)
- Usia: Di bawah 6 Tahun / 6–11 Tahun / 12–17 Tahun / Lainnya (input manual)
- Jenis Kelamin: Laki-laki / Perempuan
- Status Anak: Yatim Piatu, Yatim, Piatu, Ditelantarkan, Asal Usul Tidak Diketahui
- Agama: Islam, Kristen, Katolik, Hindu, Buddha
- Kesehatan: Tidak Ada Riwayat Penyakit Berat / Alergi-Asma Ringan / Memerlukan Perawatan Rutin / Lainnya
- Kondisi Tubuh & Fisik: Sehat & Pertumbuhan Normal / Butuh Pemulihan Gizi / Berkebutuhan Khusus / Lainnya
- Latar Belakang Singkat Anak (wajib)

**Langkah 2 — Perwakilan Orang Tua & Dokumen**
- Nama Perwakilan (sesuai KTP), NIK (16 digit, hanya angka), Usia (21–70), No. WhatsApp (hanya angka, maks 15 digit)
- Pekerjaan: Pegawai Swasta/BUMN, ASN/TNI/Polri, Wirausaha, Lainnya (manual)
- Penghasilan bulanan: < Rp 3,5 jt; Rp 3,5–7,5 jt; Rp 7,5–15 jt; > Rp 15 jt
- Kelengkapan Dokumen: Lengkap (KTP, KK, Akta Nikah, Surat Sehat, SKCK, Slip Gaji) / Sebagian / Belum Lengkap
- Alamat Domisili, Alasan Mengajukan Adopsi
- Dua checkbox persetujuan wajib: pengolahan data pribadi untuk verifikasi Panti & Dinas Sosial; pernyataan kebenaran data & demi kepentingan terbaik anak.

**Validasi & Penyimpanan:**
- Lanjut langkah 2 hanya jika nama anak, usia (jika Lainnya), kesehatan/kondisi (jika Lainnya), dan latar belakang terisi.
- Submit memvalidasi nama, NIK 16 digit, WA ≥ 10 digit, alamat, alasan, dan kedua checkbox.
- Data disimpan ke `localStorage.assholihin_adoption_applications` dengan:
  - `id`: `COTA-<timestamp>`
  - `status`: `MENUNGGU_VERIFIKASI`
  - `createdAt`: ISO string
  - Field tambahan hasil normalisasi: `pekerjaanFinal`, `tempatTinggalFinal`, `alasanAdopsiFinal` (form juga memiliki nilai default `statusNikah: Menikah (>= 5 Tahun)`, `tempatTinggal: Rumah Milik Sendiri`).
- Setelah tersimpan, event `assholihin-data-updated` dipancarkan (memicu push ke `api.php`).

**Kartu Status Pengajuan:**
- Jika pengajuan terbaru (item pertama list) berstatus `MENUNGGU_VERIFIKASI`, `DITERIMA`, atau `DITOLAK`, formulir disembunyikan dan diganti kartu status.
- Mendengarkan event `storage` & `assholihin-data-updated` sehingga keputusan admin langsung tampil.
- Jika `DITERIMA`: ajakan lanjut verifikasi berkas, Home Visit, Dinas Sosial, dan dihubungi via WhatsApp.
- Jika `DITOLAK`: dapat melengkapi syarat dan mengajukan kembali.
- Tombol **"Ajukan Permohonan Baru"** tersedia setelah status final untuk membuka formulir lagi (item lama tetap di list; kartu status mengikuti item terbaru).

---

## 9. Halaman Kebijakan & Legal (`/kebijakan`)

- Halaman statis dengan pencarian artikel (judul, ringkasan, isi bagian), daftar artikel di sidebar, dan konten aktif.
- Tanggal berlaku dokumen: **1 November 2026**.
- **5 dokumen hukum:**
  1. **Ketentuan Penggunaan & Layanan Donasi** — pendahuluan & ruang lingkup; penyaluran infaq, zakat & wakaf; biaya layanan payment gateway.
  2. **Kebijakan Privasi & Perlindungan Data** — kerahasiaan data donatur; perlindungan identitas anak asuh.
  3. **Kebijakan Pembatalan & Pengembalian Dana** — batas waktu pembayaran otomatis (15 menit); pengajuan koreksi/refund (maks 3×24 jam).
  4. **Kepatuhan Adopsi & Program Orang Tua Asuh** — regulasi pengangkatan anak (PP No. 54/2007 & Permensos 110/2014); skema Orang Tua Asuh (Kafalah Pendidikan).
  5. **Legalitas & Akuntabilitas Lembaga** — identitas & izin operasional; pelaporan kas terbuka.

---

## 10. Dashboard Admin (`/admin`)

### 10.1 Login Admin
- Bila belum ada `localStorage.assholihin_admin_session`, `/admin`, `/admin/login`, dan `/admin/dashboard` menampilkan layar login.
- Form: Email Administrator + Kata Sandi, divalidasi terhadap konstanta `DEFAULT_ADMIN_ACCOUNTS` di kode (lihat Akun Uji Coba).
- Jika berhasil → sesi disimpan di `assholihin_admin_session`.
- Tombol "Kembali ke Web Publik" mengarah ke `/`.
- Logout menghapus sesi.

### 10.2 Layout Modern & Navigasi
- Desain ala Shadcn Admin: sidebar hijau gelap dapat **collapse menjadi rail 72 px** di desktop dan menjadi **drawer** di mobile; latar dekoratif ambient.
- **Command Palette** dibuka dengan `Ctrl + K` / `Cmd + K` (atau tombol di header): pencarian cepat menu & aksi (shortcut angka).
- **Header:** judul menu aktif, tombol sinkronisasi Midtrans, lonceng notifikasi dengan badge unread, dan dropdown profil (kembali ke web publik, logout).
- **Notifikasi:** data notifikasi berasal dari `notifications`/`/api/notification` + aksi lokal; status baca disimpan di `assholihin_admin_read_badges` dan `assholihin_admin_read_notifs`. Badge unread tiap menu dihitung dari selisih jumlah data saat ini dengan angka terakhir yang dibaca.
- **Menu sidebar (3 grup):**

| Grup | Menu | ID | Shortcut |
|---|---|---|---|
| Utama | Ringkasan Dashboard | `overview` | 1 |
| Keuangan & Donasi | Riwayat Donatur | `donations` | 2 |
| Keuangan & Donasi | Buku Kas Umum | `kas` | 3 |
| Manajemen Sosial & Program | Program Donasi Publik | `programs` | 4 |
| Manajemen Sosial & Program | Data Anak Asuh | `anak` | 5 |
| Manajemen Sosial & Program | Pengajuan Adopsi | `pengajuan_adopsi` | 6 |
| Manajemen Sosial & Program | Galeri Kegiatan | `gallery` | 6 |
| Manajemen Sosial & Program | Laporan LPJ & Export | `laporan` | 7 |

*(Terdapat shortcut ganda angka 6 pada Pengajuan Adopsi dan Galeri Kegiatan.)*

### 10.3 Sinkronisasi Otomatis Midtrans, Notifikasi & Data
Saat admin login, `syncMidtransOrders(true)` berjalan:
- Pertama kali dan setiap **3 detik**, serta saat event `storage`.
- Mengumpulkan order dari:
  1. Semua key localStorage `donasi_meta_*`
  2. `GET /api/orders`
  3. `GET /api/notification` (bila ada notifikasi terbaru → toast)
  4. Cek status tiap transaksi non-`ORD-`/`MANUAL-` via `GET /api/landing/payment/status/:id`
- Hasil digabung ke `assholihin_donor_history`, lalu `donationList` diisi `[...saved, ...SAMPLE_DONATIONS]`.
- Jika transaksi berubah menjadi `Berhasil` → toast "✅ Donasi ... telah LUNAS!".
- Efek samping: setiap `donationList` berisi transaksi berstatus "Berhasil" otomatis dicatat ke Buku Kas sebagai pemasukan dengan ID `DON-KAS-<id>`.

### 10.4 Ringkasan Dashboard
- **4 Kartu KPI** (nilai dasar + data dinamis):
  - **Saldo Kas Aktif** = Rp 84.620.000 + total donasi settle + total kas masuk − total kas keluar.
  - **Total Pemasukan** = Rp 218.550.000 + total donasi settle + total kas masuk.
  - **Realisasi Pengeluaran** = Rp 183.000.000 + total kas keluar.
  - **Anak Asuh & AI Adopsi** — jumlah anak asuh dan jumlah yang layak diadopsi (skor AI ≥ 75).
- **Grafik garis arus kas 12 bulan** (Jan–Des) membandingkan pemasukan & pengeluaran; nilai November ditambah akumulasi donasi settle & kas masuk.
- Daftar donasi terbaru & notifikasi terbaru.

### 10.5 Riwayat Donatur (`donations`)
- Tabel seluruh transaksi: online (Midtrans), manual, QRIS manual (menunggu konfirmasi), dan data contoh.
- Pencarian berdasarkan Order ID, nama donatur, atau program; filter status: **ALL / PAID / PENDING**.
- Tombol **"Catat Donasi Manual / Offline"** → form input: Nama Donatur, Program Akad, Nominal (min Rp 10.000), Metode (Tunai/Kas Sekretariat, Transfer Bank BSI, Transfer Bank BRI, QRIS Statis Panti), status (default Berhasil).
  - Membuat `MANUAL-<6 digit>`; menyimpan ke `assholihin_donor_history` + `donasi_meta_<id>`; memicu toast "Donasi manual berhasil dicatat dan E-Kwitansi diterbitkan!" dan event update.
- Aksi per transaksi:
  - **Verifikasi Lunas** — mengubah status menjadi `Berhasil` (untuk transaksi pending/menunggu konfirmasi).
  - **Kwitansi** — membuka `/success?order_id=<id>`.
  - **Edit** — menghapus entri lama lalu membuka form manual dengan data terisi.
  - **Hapus** — menghapus dari state dan `assholihin_donor_history`.
- **Export/Import Excel** donasi tersedia (lihat 10.12).

### 10.6 Buku Kas Umum (`kas`)
- CRUD mutasi kas: tambah, edit, hapus.
- Field form: **Jenis Mutasi** (KAS KELUAR / KAS MASUK), **Pos Akad/Kategori** (Pangan & Gizi Asrama, Beasiswa & Pendidikan, Operasional & Utilitas Asrama, Kesehatan Santri, Dana Infaq & Sedekah, Dana Zakat Maal), **Nominal** (min Rp 1.000), **Penanggung Jawab**, **Uraian Lengkap**.
- ID baru: `KAS-<6 digit>`; tanggal otomatis (format Indonesia).
- Tersimpan di `assholihin_admin_kas`; menjadi sumber perhitungan kas di Ringkasan & LPJ, serta sinkron ke publik via `api.php`.
- Menerima entri otomatis `DON-KAS-<id>` dari donasi berstatus Berhasil.

### 10.7 Program Donasi Publik (`programs`)
- CRUD program yang langsung tampil di landing page publik.
- Field: Judul, Kategori, Deskripsi, Target (Rp), Terkumpul (Rp), Jumlah Donatur.
- **Aturan:** minimal harus ada **1 program aktif** — penghapusan program terakhir ditolak dengan toast.
- ID baru: `prog-<timestamp>`; tersimpan di `assholihin_admin_programs`.

### 10.8 Data Anak Asuh (`anak`) + AI Kelayakan Adopsi
- **Kartu ringkasan AI:** jumlah anak **Layak Adopsi (skor ≥ 75)**, **Dialihkan ke Orang Tua Asuh/Foster (45–75)**, dan **Pembinaan Asrama (< 45)**.
- **Engine AI lokal `evaluateChildAdoptionAI(child)`** — skor awal 50, lalu disesuaikan:
  - **Status wali & nasab:** Yatim Piatu tanpa wali +30; Yatim Piatu masih ada kerabat +15; Dhuafa/orang tua kandung masih ada −35; lainnya −15.
  - **Usia:** ≤ 6 tahun +20; 6–12 tahun +10; > 12 tahun −20.
  - **Dokumen hukum:** Lengkap +15; Belum/Sengketa −30.
  - **Psikologis:** Stabil +10; Trauma/konseling −25; lainnya −10.
  - Skor akhir dibatasi **5–98**.
  - **Putusan:**
    - ≥ 75 → `LAYAK DIADOPSI (REKOMENDASI COTA)`
    - 45–74 → `DIALIHKAN KE ORANG TUA ASUH (FOSTER)`
    - < 45 → `TIDAK LAYAK ADOPSI (FOKUS ASRAMA)`
- **Gemini AI opsional:** jika `VITE_GEMINI_API_KEY` tersedia, panel detail memanggil Gemini (`generateContent`, model `gemini-3.5-flash`) dengan prompt berbasis rujukan PP 54/2007 Pasal 12–13, Permensos 110/HUK/2009, dan prinsip nasab. Hasil JSON di-cache di `assholihin_gemini_adoption_cache`. Bila gagal/tidak ada key → fallback deterministik ke analisis lokal dan ditandai "Aturan Terintegrasi (Fallback Offline)".
- **Panel detail AI:** skor donut/lingkaran, ringkasan, 4 aspek analisis (wali, usia, dokumen, psikologis), rekomendasi bernomor, tombol analisis ulang.
- **CRUD Anak:** tambah/edit/hapus dengan field Nama, JK, Usia, Kategori (Yatim Piatu/Yatim/Dhuafa), Jenjang, Sekolah, Hafalan, Kesehatan, Status Mukim, Status Wali, Dokumen Hukum, Kondisi Psikologis, Latar Belakang. Data di `assholihin_admin_anak_v2` (dan `assholihin_admin_anak`).
- **Integrasi MySQL XAMPP opsional:** hanya saat hostname `localhost`/`127.0.0.1`, dashboard mencoba `GET http://localhost:3001/api/anak` (server `server.js`). Jika berhasil, indikator koneksi MySQL aktif dan data anak dipetakan ke format dashboard.
- Export/Import Excel anak tersedia.

### 10.9 Pengajuan Adopsi / COTA (`pengajuan_adopsi`)
- Sumber data: `assholihin_adoption_applications` (input form publik `/pengajuan-adopsi`, plus entri manual admin).
- **Keamanan Nomor WhatsApp Admin:**
  - Nomor WA admin disimpan di `assholihin_admin_wa` dan ditampilkan **ter-mask** (`maskWaCrypto`: 4 digit awal •••• 4 digit akhir).
  - Perubahan nomor melalui modal: input nomor → tombol **Kirim Kode** menghasilkan OTP 6 digit acak (disimulasikan via toast) → masukkan kode → verifikasi & simpan. Format nomor otomatis `08...` → `628...`.
- **CRUD COTA:** tambah manual / edit / hapus data pengajuan.
- **Skor Kompatibilitas COTA lokal `evaluateCotaCompatibility`:**
  - Skor awal 50; usia 30–55 tahun +20 (di luar itu −20); status nikah ≥ 5 tahun +15 (tunggal −15); penghasilan ≥ Rp 7,5 jt atau > Rp 15 jt +15 (< Rp 3,5 jt −15); dokumen Lengkap +10 (Belum −20); dibatasi 10–98.
- **Analisis AI COTA (`handleTriggerCotaAI`):** menampilkan loader animasi 4 langkah `AiFlowLoader` minimal 3,2 detik; bila Gemini tersedia → analisis hukum COTA dengan rujukan PP 54/2007 Pasal 12–13 & Permensos 110/HUK/2009 (single parent diarahkan ke jalur khusus izin Menteri Sosial/Dinsos Provinsi); jika gagal memakai analisis lokal 4 alasan.
- **Keputusan admin:** `DITERIMA`, `DITOLAK`, atau tetap `MENUNGGU_VERIFIKASI`.
  - Jika `DITERIMA` dan ada nomor WA → otomatis membuka `wa.me/<nomor>` dengan pesan pemberitahuan diterima & lanjut verifikasi/Home Visit.
  - Status tersimpan dan langsung tercermin di halaman publik `/pengajuan-adopsi` (via localStorage + event/sinkronisasi).
- Panel detail menampilkan ringkasan AI, 4 aspek, rekomendasi, dan identitas pemohon.
- Daftar aplikasi yang menunggu verifikasi juga menjadi badge jumlah di menu sidebar.

### 10.10 Galeri Kegiatan (`gallery`)
- CRUD postingan: Judul, Kategori, Tanggal, Deskripsi, dan **Gambar** berupa URL atau **unggah file gambar** (base64 via FileReader, maks **4 MB**).
- Gambar default bila URL dikosongkan.
- ID baru `Date.now()`; tersimpan di `assholihin_admin_gallery`; otomatis menggantikan sumber galeri di halaman publik dan ikut sinkron ke `api.php`.

### 10.11 Laporan LPJ & Export (`laporan`)
- **Ringkasan LPJ** (Laporan Pertanggungjawaban): total pemasukan, total pengeluaran, saldo akhir.
- **Tabel rincian kas** dari Buku Kas Umum.
- **Export CSV** (`handleExportCSV`): menggabungkan donasi + kas menjadi header:
  `ID Referensi, Tanggal, Jenis, Kategori/Program, Uraian/Donatur, Nominal (IDR), Status`
  dengan nama file `LPJ_Keuangan_Assholihin_<YYYY-MM-DD>.csv`.
- **Cetak LPJ Resmi (PDF)** menggunakan `window.print()`.

### 10.12 Import & Export Excel (xlsx)
Tersedia untuk 3 modul, masing-masing dengan tombol export dan input import:
- **Data Anak Asuh** — `handleExportAnakXlsx` / `handleImportAnakXlsx`
- **Riwayat Donasi** — `handleExportDonasiXlsx` / `handleImportDonasiXlsx`
- **Buku Kas** — `handleExportKasXlsx` / `handleImportKasXlsx`

Fungsi import membaca file `.xlsx` via SheetJS, memetakan kolom ke struktur data internal, memperbarui state & localStorage, lalu memicu sinkronisasi.

---

## 11. Model Data & Penyimpanan

### 11.1 Key `localStorage` Utama

| Key | Isi |
|---|---|
| `assholihin_auth_session` | Sesi donatur yang sedang login (JSON). |
| `assholihin_registered_users` | Daftar akun donatur terdaftar. |
| `assholihin_show_intro` (sessionStorage) | Flag pemutaran intro video setelah login. |
| `assholihin_donor_history` | Riwayat donasi publik/portal/admin (termasuk QRIS manual & metadata status). |
| `donasi_meta_<orderId>` | Metadata lokal tiap order (nama, email, program, amount, payment_url, created_at, expires_at). |
| `last_order_id` | Order ID terakhir yang dibuat. |
| `assholihin_admin_session` | Sesi admin yang login. |
| `assholihin_admin_anak_v2` / `assholihin_admin_anak` | Data anak asuh + parameter AI. |
| `assholihin_admin_kas` | Buku kas umum. |
| `assholihin_admin_programs` | Program donasi publik. |
| `assholihin_admin_gallery` | Postingan galeri kegiatan. |
| `assholihin_adoption_applications` | Pengajuan adopsi COTA. |
| `assholihin_admin_wa` | Nomor WhatsApp admin (ter-mask di UI). |
| `assholihin_gemini_adoption_cache` | Cache hasil analisis AI adopsi anak. |
| `assholihin_admin_read_badges`, `assholihin_admin_read_notifs` | Status baca badge & notifikasi admin. |
| `assholihin_last_notif_id` | Notifikasi terakhir yang sudah ditampilkan sebagai toast. |

### 11.2 Sinkronisasi KV via `siap-hosting/api.php`
- Endpoint: `GET /api.php?action=health`, `GET /api.php?action=kv&key=<key>`, `POST /api.php?action=kv&key=<key>` (body = JSON nilai).
- Tabel MySQL `app_kv_store (key_name VARCHAR(120) PK, value_json LONGTEXT, updated_at TIMESTAMP)` dibuat otomatis bila belum ada.
- Konfigurasi database ada di bagian atas file (`$DB_HOST`, `$DB_NAME`, `$DB_USER`, `$DB_PASS`).
- CORS terbuka (`Access-Control-Allow-Origin: *`) untuk semua request `GET/POST/OPTIONS`.

### 11.3 Skema MySQL (`database/db_panti_assholihin.sql`)
Database `panti_asuhan_db` — kompatibel untuk Web Donasi React + Dashboard Admin Laravel 11. Tabel:

| Kelompok | Tabel |
|---|---|
| Pengguna & Auth | `users`, `password_reset_tokens`, `sessions` |
| Data Anak Asuh | `anak`, `riwayat_pendidikan`, `riwayat_kesehatan`, `dokumen_anak`, `growth_monitoring` |
| Kelembagaan | `pengurus`, `kas`, `kategori_transaksi` |
| Donatur & Donasi | `donatur`, `rekening_donatur`, `donatur_whatsapp`, `donasi` |
| Keuangan & Konten | `transaksi_kas`, `foto_kegiatan` |
| Interaksi | `pesans`, `notifications` |

- `users` berisi seed admin `admin@panti.com` (role ADMIN) dan `petugas@panti.com` (PETUGAS) dengan password hash default `password`.
- `anak`, `pengurus`, `kas`, `kategori_transaksi`, `donatur`, `donasi`, `transaksi_kas`, `foto_kegiatan` masing-masing memiliki data contoh.
- Tabel `notifications` mengikuti struktur notifikasi Laravel (uuid, type, notifiable, data, read_at).
- Tidak ada tabel khusus untuk pengajuan adopsi COTA ataupun untuk galeri/program admin versi React — data tersebut hidup di localStorage + `app_kv_store` / API serverless.

### 11.4 Server API Lokal (`server.js`)
- Berjalan di `PORT` (default **3001**) dengan MySQL `panti_asuhan_db` (default user `root`, password kosong).
- Endpoint:
  - `GET /api/health` — cek koneksi MySQL.
  - `GET /api/anak` — baca tabel `anak` dan petakan ke format dashboard React (usia dihitung dari tanggal lahir, kategori dari status anak, dll).
  - `POST /api/anak` — tambah anak ke MySQL.
  - `DELETE /api/anak/:id` — hapus anak.
  - `GET /api/kas` — 100 transaksi kas terakhir.
  - `GET /api/galeri` — daftar foto kegiatan.
  - `GET /api/donasi` — 100 donasi terakhir.
- Dipakai oleh dashboard admin **hanya saat dijalankan di localhost** untuk membaca data anak dari XAMPP.

---

## 12. Akun Uji Coba

### A. Dashboard Admin (`/admin` / `/admin/login`)
- **Email:** `admin@panti.com`
- **Kata Sandi:** `password`
- **Peran:** Administrator Utama Yayasan.

### B. Portal Donatur (`/portal-donatur`)
| Akun | Email / No. WA | Kata Sandi | Keterangan |
|---|---|---|---|
| Akun 1 | `donatur@panti.com` / `081234567890` | `password` | Donatur Terbuka — H. Ahmad Syarifuddin |
| Akun 2 | `donatur@gmail.com` / `081298765432` | `password` | Mode Anonim / Hamba Allah — Ibu Hj. Siti Aminah |

*(DB seed juga menyediakan akun `petugas@panti.com` dengan password `password` untuk sistem Laravel.)*

---

## 13. Cara Menjalankan & Deploy

### A. Lokal (Development)
1. Pastikan Node.js 18/20+ dan Git terpasang.
2. Masuk folder `webpanti`, lalu `npm install` (di PowerShell bisa `npm.cmd install`).
3. Salin `.env.example` → `.env` dan isi:
   ```env
   VITE_API_BASE_URL=/api
   MIDTRANS_SERVER_KEY=SB-Mid-server-xxxxxxxxxxxxxxxxxxxx
   VITE_GEMINI_API_KEY=opsional
   ```
4. Jalankan `npm run dev` → buka `http://localhost:5173/`.
   - Dev server Vite sudah menyediakan middleware untuk endpoint `/api/v1/donation`, `/api/notification`, `/api/orders`, `/api/landing/payment/status/:orderId`, `/api/landing/payment/cancel` (sehingga pembayaran sandbox dapat diuji tanpa deploy Vercel).
5. Opsional: `node server.js` untuk API MySQL di `http://localhost:3001` (butuh MySQL/XAMPP dengan database `panti_asuhan_db` yang sudah diimpor).

### B. Build Production
```bash
npm run build   # hasil di folder dist/
```

### C. Deploy ke Vercel
1. Import repositori ke Vercel (framework terdeteksi **Vite**, `vercel.json` sudah tersedia).
2. Set environment variable: `MIDTRANS_SERVER_KEY`, `VITE_API_BASE_URL=/api`, opsional `VITE_GEMINI_API_KEY`, serta variabel MySQL (`DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`) bila endpoint statistik/donasi/galeri MySQL ingin aktif.
3. `vercel.json` menulis ulang semua rute non-`/api/`, non-`/img/`, non-`/assets/` ke `/index.html` agar React Router bekerja pada refresh halaman.

### D. Hosting cPanel (`siap-hosting/`)
1. Upload isi folder `siap-hosting/` (atau ekstrak `siap-hosting.zip`) ke `public_html`.
2. Impor database MySQL melalui phpMyAdmin.
3. Sesuaikan kredensial database di `api.php`.
4. `api.php` akan dipakai otomatis oleh aplikasi untuk sinkronisasi data ke tabel `app_kv_store`.

---

## 14. Catatan Teknis, Keterbatasan & Rekomendasi

| No | Temuan | Dampak | Rekomendasi |
|---|---|---|---|
| 1 | **Kredensial admin & donatur demo ditulis di kode**, dan autentikasi hanya di sisi klien (cek localStorage). | Siapa pun bisa login admin dengan kredensial yang diketahui atau memanipulasi localStorage. Tidak ada proteksi API admin. | Untuk produksi: pindahkan autentikasi ke backend (Laravel/API), gunakan hash password, session/JWT, dan lindungi endpoint admin. Ganti kredensial demo. |
| 2 | **Password donatur tersimpan plaintext** di `assholihin_registered_users` (localStorage). | Rentan bila perangkat dipakai bersama/XSS. | Hash password di server; jangan simpan kredensial di localStorage. |
| 3 | **Server Key Midtrans sandbox default tertulis di kode** (`ordersStore.js`, `vite.config.js`) meski bisa dioverride env. | Kunci publik di repositori dapat disalahgunakan. | Rotasi/hapus fallback key; wajibkan env `MIDTRANS_SERVER_KEY`; gunakan kunci produksi hanya di server. |
| 4 | **`ordersStore` dan `notificationsStore` hanya in-memory global** di serverless function. | Data order/notifikasi hilang saat function cold start atau beda instance; status hanya mengandalkan Midtrans API dan localStorage. | Simpan order di database (tabel `donasi`/order) dan andalkan webhook Midtrans yang persisten. |
| 5 | **Data utama di localStorage** (kapasitas ±5–10 MB) dan gambar galeri/bukti transfer disimpan base64. | Data hilang jika pengguna membersihkan browser / ganti perangkat; gambar besar cepat memenuhi kuota. | Simpan data & media di MySQL/storage (S3/Cloudinary); jadikan localStorage hanya cache. |
| 6 | **`pullFromServer` menimpa localStorage** dengan data server saat aplikasi dimuat; push mengirim seluruh key setiap event. | Potensi data lokal tertimpa data lama di server, atau race condition antar beberapa pengguna. | Tambahkan versioning/updated_at, merge strategis, atau migrasi penuh ke backend. |
| 7 | **`api.php` KV terbuka tanpa autentikasi** (CORS `*`, key bebas). | Siapa pun yang mengetahui URL dapat membaca/menimpa data (`assholihin_admin_wa`, data anak, pengajuan adopsi). | Tambahkan token/API key, batasi akses, validasi key whitelist, dan pisahkan data sensitif. |
| 8 | **Gemini model `gemini-3.5-flash`** pada kode kemungkinan bukan nama model yang valid di Google AI Studio. | Panggilan Gemini gagal → selalu memakai fallback aturan lokal. | Verifikasi nama model terbaru (mis. seri `gemini-1.5-flash`/`gemini-2.x-flash` sesuai dokumentasi) atau jadikan model dapat dikonfigurasi lewat env, dan log error-nya. |
| 9 | **AI hanya alat bantu skrining**, belum menggantikan asesmen pekerja sosial, psikolog, dan penetapan pengadilan (PP 54/2007). | Keputusan berdasarkan skor bisa disalahartikan sebagai keputusan hukum. | Cantumkan disclaimer di UI/laporan; wajib verifikasi manual multi-pihak; uji validitas scoring. |
| 10 | **Halaman `/payment` (DOKU) tidak terhubung ke endpoint yang ada** (`/landing/payment/create` tidak ada di `api/`). | Jika diakses langsung, pembayaran gagal. | Hapus kode legacy atau lengkapi endpoint-nya; arahkan donasi hanya lewat `DonationModal` Midtrans. |
| 11 | **`TransactionSuccess` menganggap `paid` jika API gagal tetapi metadata lokal ada.** | Donatur bisa melihat kwitansi "Lunas" padahal pembayaran belum tentu terverifikasi. | Jangan pernah menandai lunas tanpa verifikasi server/Midtrans; tampilkan status "Menunggu Verifikasi". |
| 12 | **Data contoh (SAMPLE_DONATIONS, SAMPLE_HISTORY, DEFAULT_ANAK_ASUH, program & galeri fallback) bercampur** dengan data asli di UI admin/publik. | Statistik, riwayat portal, dan laporan bisa tercampur data dummy. | Tandai data demo dan pisahkan dari data produksi; seed hanya untuk mode development. |
| 13 | **Ketidakkonsistenan basis URL API:** beberapa file memakai default `/api`, sedangkan `Stats` memakai `http://127.0.0.1:8000/api` dan `PaymentPage` memakai `http://127.0.0.1:8000/api`. | Di produksi tanpa `VITE_API_BASE_URL`, statistik publik/flow lama gagal memuat. | Standarkan semua ke `import.meta.env.VITE_API_BASE_URL || '/api'`; pastikan endpoint landing MySQL memakai env DB yang sesuai di Vercel. |
| 14 | **Shortcut ganda angka 6** untuk menu Pengajuan Adopsi dan Galeri Kegiatan serta potensi konflik Command Palette. | Kebingungan navigasi keyboard. | Ganti menjadi urutan unik 1–8. |
| 15 | **Pengajuan adopsi tidak tersimpan di MySQL** dan tidak ada unggah dokumen; hanya lokal + `app_kv_store`. | Tidak ada audit trail resmi dan verifikasi berkas tetap manual. | Buat tabel `pengajuan_adopsi` + unggah berkas terenkripsi ke storage; catat riwayat keputusan. |
| 16 | **Referensi regulasi tidak seragam** (form menulis Permensos 110/HUK/2009, halaman kebijakan menulis Permensos 110/2014). | Potensi kebingungan legal. | Samakan rujukan sesuai regulasi yang berlaku (Permensos No. 110/HUK/2009 tentang Persyaratan Pengangkatan Anak). |
| 17 | **`donasi` manual admin tidak tercatat di tabel MySQL** dan E-Kwitansi manual hanya metadata lokal. | Konsistensi data antara kas publik (MySQL) dan localStorage admin tidak terjamin. | Satukan sumber data transaksi di backend. |
| 18 | **Build/lint belum diverifikasi**; `@heroicons/react` versi 2.1.1 terpasang, pastikan seluruh impor ikon tersedia di versi tersebut. | Risiko error import saat build. | Jalankan `npm run build` dan `npm run lint` sebelum deploy; perbarui versi paket bila perlu. |

---

## 15. Ringkasan Alur Utama (Cheat Sheet)

1. **Donasi Online (Midtrans):** Login donatur → pilih program/nominal → isi data → `POST /api/v1/donation` → Snap → status dicek berkala → `/pending` (countdown 15 menit, auto-cancel) → `/success` (kwitansi, cetak PDF, share WA) → riwayat tersimpan & admin melihatnya → donasi "Berhasil" otomatis masuk Buku Kas.
2. **Donasi QRIS Manual:** "Kirim Manual" → isi data → QR terbuka → scan & unggah bukti (maks 3 MB) → tersimpan `QRIS-MAN-...` status "Menunggu Konfirmasi" → admin memverifikasi menjadi Berhasil di menu Riwayat Donatur.
3. **Donasi Offline/Tunai:** Admin mencatat manual di menu Riwayat Donatur (`MANUAL-...`) → kwitansi dapat dicetak.
4. **Portal Donatur:** Login/daftar → kelola profil, foto, privasi (Hamba Allah) → pantau riwayat, bayar transaksi pending, batalkan, unduh E-Kwitansi.
5. **Pengajuan Adopsi:** Login donatur → `/pengajuan-adopsi` → isi 2 langkah → `COTA-...` status `MENUNGGU_VERIFIKASI` → admin menilai kompatibilitas + AI → `DITERIMA`/`DITOLAK` (+ WhatsApp) → status tampil di halaman publik.
6. **Manajemen Anak & AI:** Admin tambah/edit data anak → skor kelayakan otomatis (atau Gemini bila tersedia) → kategori Layak/Foster/Asrama.
7. **Konten Publik:** Admin mengubah Program & Galeri → langsung tampil di landing page (melalui localStorage + sinkronisasi).
8. **Pelaporan:** Admin memantau Ringkasan → Buku Kas → Laporan LPJ → Export CSV/Excel atau Cetak PDF.

---

## 16. Poin Singkat untuk Presentasi

- **Apa:** Platform digital resmi LKSA Panti Asuhan As-Sholihin untuk donasi, transparansi, pengajuan adopsi, dan manajemen internal.
- **Untuk siapa:** Masyarakat/donatur/muzakki (publik), calon orang tua angkat, pengurus & admin yayasan.
- **Keunggulan:** alur donasi lengkap (Midtrans + QRIS manual), kalkulator zakat, portal donatur dengan E-Kwitansi, transparansi keuangan publik, dashboard admin dengan AI skrining kelayakan adopsi (PP 54/2007), Buku Kas & LPJ, import/export Excel.
- **Teknologi:** React + Vite + Tailwind, Chart.js, GSAP/Framer Motion, Midtrans Snap, Vercel Functions/PHP `api.php`, MySQL, opsional Gemini AI.
- **Yang perlu dilanjutkan (roadmap):** migrasi data & autentikasi ke backend penuh, pengamanan kredensial/API key, penyimpanan media di storage, integrasi penuh data adopsi ke database, dan validasi model AI.

---

*Dokumen ini disusun berdasarkan pembacaan langsung source code, konfigurasi, dan skema database project di folder `webpanti/` dan `siap-hosting/`.*
