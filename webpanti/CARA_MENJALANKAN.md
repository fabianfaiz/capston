# Panduan Menjalankan Aplikasi
## Panti Asuhan As-Sholihin (Yayasan Assholihin Candimulyo Jombang)

Dokumen ini berisi panduan ringkas dan jelas tentang cara menjalankan aplikasi ini, baik di **komputer lokal (Localhost)** untuk keperluan testing/development, maupun di **hosting publik (cPanel & Vercel)**.

---

## 💻 Pilihan 1: Jalankan di Komputer Lokal (Localhost)

Gunakan cara ini jika Anda ingin mencoba atau mengembangkan aplikasi langsung di laptop/komputer Anda.

### A. Menjalankan Website Donasi Publik (Frontend React + Vite)

1. Buka PowerShell atau Command Prompt (CMD).
2. Masuk ke direktori web donasi:
   ```powershell
   cd c:\Users\mifta\OneDrive\Documents\A-Project\pc\hosting\webpanti
   ```
3. Install dependensi (hanya perlu sekali di awal):
   ```powershell
   npm install
   ```
4. Jalankan server lokal:
   ```powershell
   npm run dev
   ```
5. Buka browser dan akses alamat yang tertera:
   👉 **`http://localhost:5173`**

---

### B. Menjalankan Dashboard Admin (Backend Laravel)

1. Buka jendela PowerShell baru.
2. Masuk ke direktori admin:
   ```powershell
   cd c:\Users\mifta\OneDrive\Documents\A-Project\pc\admin
   ```
3. Pastikan dependensi sudah terinstall:
   ```powershell
   composer install
   ```
4. Pastikan file `.env` sudah sesuai (terhubung ke MySQL lokal XAMPP / Laragon).
5. Jalankan server Laravel:
   ```powershell
   php artisan serve
   ```
6. Buka browser dan akses:
   👉 **`http://localhost:8000/admin/login`**

---

## 🌐 Pilihan 2: Jalankan di Hosting cPanel / Hostinger (Production)

Gunakan folder yang sudah siap pakai tanpa perlu install Node.js di server:

1. **Import Database MySQL**:
   - Masuk ke **cPanel** > **MySQL Database Wizard**, buat database dan username baru.
   - Buka **phpMyAdmin**, pilih database tersebut, lalu klik tab **Import**.
   - Pilih file: `hosting/database/db_panti_assholihin.sql` dan klik **Go**.

2. **Sesuaikan Konfigurasi Database**:
   - Buka file `hosting/web-donasi-siap-upload/api/config.php`.
   - Sesuaikan nama database, username, dan password sesuai yang dibuat di cPanel.

3. **Upload ke File Manager**:
   - Buka folder `hosting/web-donasi-siap-upload/`.
   - Blok semua file di dalamnya (`index.html`, `assets/`, `img/`, `api/`, `.htaccess`), lalu jadikan file zip (misal: `web.zip`).
   - Buka **cPanel** > **File Manager** > masuk ke folder `public_html`.
   - Upload file `web.zip` dan klik kanan lalu pilih **Extract**.
   - Buka nama domain Anda di browser.

---

## ☁️ Pilihan 3: Jalankan di Vercel (Gratis via GitHub)

1. Pastikan kode sudah dipush ke repository GitHub Anda (`oziajayakan/Project-Capstone-K18`).
2. Masuk ke dashboard [Vercel](https://vercel.com/new).
3. Import repository GitHub tersebut.
4. Framework otomatis terdeteksi sebagai **Vite**.
5. Klik **Deploy**. Website publik akan langsung aktif online dengan domain `.vercel.app`.
