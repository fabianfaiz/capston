-- ============================================================================
-- DATABASE LENGKAP: PANTI ASUHAN AS-SHOLIHIN (YAYASAN ASSHOLIHIN CANDIMULYO)
-- Kompatibel untuk:
-- 1. Web Donasi Publik (React / Vercel / cPanel + Serverless API)
-- 2. Sistem Informasi & Dashboard Admin (Laravel 11 + Payment Gateway DOKU/Midtrans)
-- ============================================================================

-- Pilih database tujuan (sesuaikan nama database di TiDB jika berbeda)
USE `capston`;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------------------------------------------------------
-- 1. TABEL USERS (Admin, Pengurus & Akun Login)
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `users`;
CREATE TABLE `users` (
  `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `email_verified_at` timestamp NULL DEFAULT NULL,
  `password` varchar(255) NOT NULL,
  `role` enum('ADMIN','PETUGAS') NOT NULL DEFAULT 'PETUGAS',
  `remember_token` varchar(100) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_email_unique` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. TABEL SESSIONS & PASSWORD RESET (Kebutuhan Auth Laravel)
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `password_reset_tokens`;
CREATE TABLE `password_reset_tokens` (
  `email` varchar(255) NOT NULL,
  `token` varchar(255) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS `sessions`;
CREATE TABLE `sessions` (
  `id` varchar(255) NOT NULL,
  `user_id` bigint UNSIGNED DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` text,
  `payload` longtext NOT NULL,
  `last_activity` int NOT NULL,
  PRIMARY KEY (`id`),
  KEY `sessions_user_id_index` (`user_id`),
  KEY `sessions_last_activity_index` (`last_activity`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. TABEL ANAK ASUH (Data Santri Mukim & Non-Mukim)
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `anak`;
CREATE TABLE `anak` (
  `id_anak` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `nomor_induk` varchar(50) DEFAULT NULL,
  `nik` varchar(20) DEFAULT NULL,
  `nisn` varchar(20) DEFAULT NULL,
  `nama` varchar(100) NOT NULL,
  `foto` varchar(255) DEFAULT NULL,
  `tempat_lahir` varchar(50) DEFAULT NULL,
  `tanggal_lahir` date DEFAULT NULL,
  `jenis_kelamin` enum('L','P') DEFAULT NULL,
  `status_anak` enum('YATIM','PIATU','YATIM_PIATU','DHUAFA') NOT NULL,
  `usia` int UNSIGNED DEFAULT NULL,
  `jenjang` varchar(100) DEFAULT NULL,
  `sekolah` varchar(150) DEFAULT NULL,
  `hafalan` varchar(100) DEFAULT NULL,
  `kesehatan` varchar(150) DEFAULT NULL,
  `status_mukim` varchar(100) DEFAULT NULL,
  `status_wali` varchar(150) DEFAULT NULL,
  `dokumen_hukum` varchar(150) DEFAULT NULL,
  `kondisi_psikologis` varchar(150) DEFAULT NULL,
  `nama_ayah` varchar(100) DEFAULT NULL,
  `nama_ibu` varchar(100) DEFAULT NULL,
  `nama_wali` varchar(100) DEFAULT NULL,
  `hubungan_wali` varchar(50) DEFAULT NULL,
  `no_hp_wali` varchar(20) DEFAULT NULL,
  `no_hp_keluarga` varchar(20) DEFAULT NULL,
  `alamat_wali` text,
  `alamat_asal` text,
  `alamat_orang_tua` text,
  `alasan_masuk` text,
  `latar_belakang` text,
  `tanggal_masuk` date DEFAULT NULL,
  `tanggal_keluar` date DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_anak`),
  UNIQUE KEY `anak_nomor_induk_unique` (`nomor_induk`),
  UNIQUE KEY `anak_nik_unique` (`nik`),
  UNIQUE KEY `anak_nisn_unique` (`nisn`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. TABEL RIWAYAT PENDIDIKAN, KESEHATAN, DOKUMEN & MONITORING GIZI ANAK
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `riwayat_pendidikan`;
CREATE TABLE `riwayat_pendidikan` (
  `id_pendidikan` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_anak` bigint UNSIGNED NOT NULL,
  `jenjang` varchar(50) DEFAULT NULL,
  `nama_sekolah` varchar(100) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_pendidikan`),
  CONSTRAINT `fk_pendidikan_anak` FOREIGN KEY (`id_anak`) REFERENCES `anak` (`id_anak`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS `riwayat_kesehatan`;
CREATE TABLE `riwayat_kesehatan` (
  `id_kesehatan` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_anak` bigint UNSIGNED NOT NULL,
  `kategori` varchar(50) DEFAULT NULL,
  `keterangan` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_kesehatan`),
  CONSTRAINT `fk_kesehatan_anak` FOREIGN KEY (`id_anak`) REFERENCES `anak` (`id_anak`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS `dokumen_anak`;
CREATE TABLE `dokumen_anak` (
  `id_dokumen` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_anak` bigint UNSIGNED NOT NULL,
  `jenis_dokumen` enum('KTP','KK','AKTA_LAHIR','LAINNYA') NOT NULL,
  `nama_file` varchar(255) NOT NULL,
  `path_file` varchar(255) NOT NULL,
  `keterangan` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_dokumen`),
  CONSTRAINT `fk_dokumen_anak` FOREIGN KEY (`id_anak`) REFERENCES `anak` (`id_anak`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS `growth_monitoring`;
CREATE TABLE `growth_monitoring` (
  `id_monitoring` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_anak` bigint UNSIGNED NOT NULL,
  `tanggal_ukur` date NOT NULL,
  `usia_bulan` int NOT NULL,
  `berat_badan` decimal(5,2) NOT NULL,
  `tinggi_badan` decimal(5,2) NOT NULL,
  `lingkar_kepala` decimal(5,2) NOT NULL,
  `z_score_berat` decimal(5,2) DEFAULT NULL,
  `z_score_tinggi` decimal(5,2) DEFAULT NULL,
  `status_gizi` enum('NORMAL','KURANG_GIZI','GIZI_BURUK','GIZI_LEBIH','OBESITAS','STUNTING','RESIKO_STUNTING','TINGGI') NOT NULL DEFAULT 'NORMAL',
  `catatan` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_monitoring`),
  CONSTRAINT `fk_growth_anak` FOREIGN KEY (`id_anak`) REFERENCES `anak` (`id_anak`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. TABEL PENGURUS PANTI ASUHAN
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `pengurus`;
CREATE TABLE `pengurus` (
  `id_pengurus` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `nik` varchar(16) NOT NULL,
  `nama` varchar(100) NOT NULL,
  `jenis_kelamin` enum('L','P') NOT NULL,
  `tempat_lahir` varchar(50) NOT NULL,
  `tanggal_lahir` date NOT NULL,
  `mulai_bekerja` date NOT NULL,
  `jabatan` varchar(50) NOT NULL,
  `status_kepegawaian` varchar(50) NOT NULL,
  `pendidikan_terakhir` varchar(50) NOT NULL,
  `pelatihan` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_pengurus`),
  UNIQUE KEY `pengurus_nik_unique` (`nik`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. TABEL KAS & KATEGORI TRANSAKSI (PSAK 109)
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `kas`;
CREATE TABLE `kas` (
  `id_kas` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `nama_kas` varchar(100) NOT NULL,
  `saldo` decimal(15,2) NOT NULL DEFAULT '0.00',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_kas`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS `kategori_transaksi`;
CREATE TABLE `kategori_transaksi` (
  `id_kategori` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `nama_kategori` varchar(50) NOT NULL,
  PRIMARY KEY (`id_kategori`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. TABEL DONATUR & AKUN PORTAL DONATUR PUBLIK
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `donatur`;
CREATE TABLE `donatur` (
  `id_donatur` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` bigint UNSIGNED DEFAULT NULL,
  `nama` varchar(100) NOT NULL,
  `nama_alias` varchar(100) DEFAULT 'Hamba Allah',
  `email` varchar(255) DEFAULT NULL,
  `no_hp` varchar(20) DEFAULT NULL,
  `password_hash` varchar(255) DEFAULT NULL,
  `tanggal_lahir` date DEFAULT NULL,
  `alamat` text,
  `deskripsi` text,
  `selalu_anonim` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_donatur`),
  KEY `fk_donatur_user` (`user_id`),
  CONSTRAINT `fk_donatur_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. TABEL REKENING TERSIMPAN DONATUR (Untuk Portal Akun Donatur)
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `rekening_donatur`;
CREATE TABLE `rekening_donatur` (
  `id_rekening` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_donatur` bigint UNSIGNED NOT NULL,
  `nama_bank` varchar(100) NOT NULL,
  `nomor_rekening` varchar(50) NOT NULL,
  `atas_nama` varchar(100) NOT NULL,
  `is_utama` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_rekening`),
  CONSTRAINT `fk_rekening_donatur` FOREIGN KEY (`id_donatur`) REFERENCES `donatur` (`id_donatur`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS `donatur_whatsapp`;
CREATE TABLE `donatur_whatsapp` (
  `id` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_donatur` bigint UNSIGNED NOT NULL,
  `whatsapp_number` varchar(20) NOT NULL,
  `is_verified` tinyint(1) NOT NULL DEFAULT '1',
  `verified_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `donatur_whatsapp_number_unique` (`whatsapp_number`),
  CONSTRAINT `fk_wa_donatur` FOREIGN KEY (`id_donatur`) REFERENCES `donatur` (`id_donatur`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 9. TABEL DONASI & INTEGRASI PAYMENT GATEWAY (DOKU / MIDTRANS / QRIS)
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `donasi`;
CREATE TABLE `donasi` (
  `id_donasi` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` varchar(100) DEFAULT NULL,
  `type_donasi` enum('DONATUR_TETAP','NON_DONATUR') NOT NULL DEFAULT 'NON_DONATUR',
  `id_donatur` bigint UNSIGNED DEFAULT NULL,
  `sumber_non_donatur` varchar(100) DEFAULT 'NON_DONATUR',
  `program_donasi` varchar(150) DEFAULT 'Santunan & Pendidikan Anak Yatim',
  `bulan` int DEFAULT NULL,
  `tahun` int DEFAULT NULL,
  `jumlah` decimal(15,2) NOT NULL,
  `snap_token` varchar(255) DEFAULT NULL,
  `status_pembayaran` varchar(50) NOT NULL DEFAULT 'success',
  `payment_url` text,
  `payment_method` varchar(50) DEFAULT 'QRIS',
  `payment_channel` varchar(50) DEFAULT 'QRIS_NASIONAL',
  `va_number` varchar(50) DEFAULT NULL,
  `qr_string` text,
  `expired_at` timestamp NULL DEFAULT NULL,
  `payment_info` json DEFAULT NULL,
  `tanggal_catat` date NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_donasi`),
  UNIQUE KEY `donasi_order_id_unique` (`order_id`),
  KEY `fk_donasi_donatur` (`id_donatur`),
  CONSTRAINT `fk_donasi_donatur` FOREIGN KEY (`id_donatur`) REFERENCES `donatur` (`id_donatur`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 10. TABEL TRANSAKSI KAS (Buku Besar Transparansi PSAK 109)
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `transaksi_kas`;
CREATE TABLE `transaksi_kas` (
  `id_transaksi` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_kas` bigint UNSIGNED NOT NULL DEFAULT '1',
  `id_kategori` bigint UNSIGNED NOT NULL DEFAULT '1',
  `id_donasi` bigint UNSIGNED DEFAULT NULL,
  `jenis_transaksi` enum('MASUK','KELUAR') NOT NULL,
  `nominal` decimal(15,2) NOT NULL,
  `tanggal` date NOT NULL,
  `keterangan` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_transaksi`),
  KEY `fk_transaksi_kas` (`id_kas`),
  KEY `fk_transaksi_kategori` (`id_kategori`),
  KEY `fk_transaksi_donasi` (`id_donasi`),
  CONSTRAINT `fk_transaksi_donasi` FOREIGN KEY (`id_donasi`) REFERENCES `donasi` (`id_donasi`) ON DELETE SET NULL,
  CONSTRAINT `fk_transaksi_kas` FOREIGN KEY (`id_kas`) REFERENCES `kas` (`id_kas`),
  CONSTRAINT `fk_transaksi_kategori` FOREIGN KEY (`id_kategori`) REFERENCES `kategori_transaksi` (`id_kategori`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 11. TABEL FOTO KEGIATAN (Galeri Dokumentasi Asrama - 6 Foto Berbeda)
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `foto_kegiatan`;
CREATE TABLE `foto_kegiatan` (
  `id_foto` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_anak` bigint UNSIGNED DEFAULT NULL,
  `kategori` varchar(100) DEFAULT 'Pendidikan & Tahfidz',
  `judul` varchar(255) NOT NULL,
  `deskripsi` text,
  `path_foto` varchar(500) NOT NULL,
  `tanggal_kegiatan` date NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_foto`),
  CONSTRAINT `fk_foto_anak` FOREIGN KEY (`id_anak`) REFERENCES `anak` (`id_anak`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 12. TABEL PESAN / KONFIRMASI TAMU & NOTIFIKASI ADMIN
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `pesans`;
CREATE TABLE `pesans` (
  `id_pesan` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `nama` varchar(255) NOT NULL,
  `email` varchar(255) DEFAULT NULL,
  `pesan` text NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_pesan`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS `notifications`;
CREATE TABLE `notifications` (
  `id` char(36) NOT NULL,
  `type` varchar(255) NOT NULL,
  `notifiable_type` varchar(255) NOT NULL,
  `notifiable_id` bigint UNSIGNED NOT NULL,
  `data` text NOT NULL,
  `read_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `notifications_notifiable_type_notifiable_id_index` (`notifiable_type`,`notifiable_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- TABEL TAMBAHAN UNTUK FITUR WEB REACT (PROGRAM, ADOPSI, QRIS, AUDIT LOG)
-- ============================================================================

DROP TABLE IF EXISTS `program_donasi`;
CREATE TABLE `program_donasi` (
  `id_program` varchar(100) NOT NULL,
  `title` varchar(255) NOT NULL,
  `category` varchar(100) NOT NULL,
  `description` text,
  `target` bigint UNSIGNED NOT NULL DEFAULT 0,
  `base_collected` bigint UNSIGNED NOT NULL DEFAULT 0,
  `base_donors` int UNSIGNED NOT NULL DEFAULT 0,
  `status` enum('AKTIF','SELESAI') NOT NULL DEFAULT 'AKTIF',
  `completed_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_program`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS `pengajuan_adopsi`;
CREATE TABLE `pengajuan_adopsi` (
  `id_pengajuan` varchar(100) NOT NULL,
  `pref_usia_anak` varchar(100) NOT NULL,
  `pref_jk_anak` varchar(50) NOT NULL,
  `pref_status_anak` varchar(100) NOT NULL,
  `pref_catatan_anak` text,
  `nama_lengkap` varchar(255) NOT NULL,
  `nik` varchar(32) NOT NULL,
  `usia` int UNSIGNED NOT NULL,
  `whatsapp` varchar(32) NOT NULL,
  `status_nikah` varchar(100) DEFAULT NULL,
  `pekerjaan` varchar(150) DEFAULT NULL,
  `pekerjaan_custom` varchar(150) DEFAULT NULL,
  `penghasilan` varchar(150) DEFAULT NULL,
  `tempat_tinggal` varchar(150) DEFAULT NULL,
  `alamat` text,
  `kesiapan_dokumen` varchar(255) DEFAULT NULL,
  `dokumen_uploads` longtext,
  `alasan_adopsi` text,
  `setuju_privasi` tinyint(1) NOT NULL DEFAULT 0,
  `setuju_pernyataan` tinyint(1) NOT NULL DEFAULT 0,
  `skor_kelayakan` int UNSIGNED DEFAULT NULL,
  `status` enum('MENUNGGU_VERIFIKASI','DITERIMA','DITOLAK') NOT NULL DEFAULT 'MENUNGGU_VERIFIKASI',
  `auto_decision` tinyint(1) NOT NULL DEFAULT 0,
  `decided_at` timestamp NULL DEFAULT NULL,
  `decision_reason` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_pengajuan`),
  KEY `idx_pengajuan_adopsi_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- PENYIMPANAN KV APLIKASI (Sinkronisasi React / Vercel / TiDB)
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `app_kv_store`;
CREATE TABLE `app_kv_store` (
  `kv_key` varchar(120) NOT NULL,
  `kv_value` longtext,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`kv_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- PENGAJUAN ADOPSI (server-side, payload terenkripsi AES-256-GCM)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `adoption_applications` (
  `id` varchar(64) NOT NULL,
  `user_id` varchar(120) DEFAULT NULL,
  `status` varchar(32) NOT NULL DEFAULT 'DITOLAK',
  `auto_score` tinyint UNSIGNED NOT NULL DEFAULT 0,
  `payload` longtext NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_adoption_user` (`user_id`),
  KEY `idx_adoption_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS `pengaturan_pembayaran`;
CREATE TABLE `pengaturan_pembayaran` (
  `id` int UNSIGNED NOT NULL AUTO_INCREMENT,
  `qris_enabled` tinyint(1) NOT NULL DEFAULT 1,
  `qris_nmid` varchar(100) DEFAULT NULL,
  `qris_merchant_name` varchar(255) DEFAULT NULL,
  `qris_image` varchar(255) DEFAULT NULL,
  `banks_json` longtext,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TABLE IF EXISTS `riwayat_perubahan`;
CREATE TABLE `riwayat_perubahan` (
  `id_log` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `entity` varchar(50) NOT NULL,
  `action` varchar(50) NOT NULL,
  `entity_id` varchar(100) DEFAULT NULL,
  `summary` text NOT NULL,
  `before_json` longtext,
  `after_json` longtext,
  `actor` varchar(150) NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_log`),
  KEY `idx_riwayat_entity` (`entity`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

