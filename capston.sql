-- ============================================================================
-- DATABASE LENGKAP: PANTI ASUHAN AS-SHOLIHIN (YAYASAN ASSHOLIHIN CANDIMULYO)
-- Kompatibel untuk:
-- 1. Web Donasi Publik (React / Vercel / cPanel + Serverless API)
-- 2. Sistem Informasi & Dashboard Admin (Laravel 11 + Payment Gateway DOKU/Midtrans)
-- ============================================================================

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

-- Password default: "password" (Bcrypt hash standar Laravel)
INSERT INTO `users` (`id`, `name`, `email`, `password`, `role`) VALUES
(1, 'Administrator As-Sholihin', 'admin@panti.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'ADMIN'),
(2, 'Bendahara Kas Yayasan', 'petugas@panti.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'PETUGAS');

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
  `status_anak` enum('YATIM','PIATU','YATIM_PIATU') NOT NULL,
  `nama_ayah` varchar(100) DEFAULT NULL,
  `nama_ibu` varchar(100) DEFAULT NULL,
  `nama_wali` varchar(100) DEFAULT NULL,
  `hubungan_wali` varchar(50) DEFAULT NULL,
  `no_hp_wali` varchar(20) DEFAULT NULL,
  `no_hp_keluarga` varchar(20) DEFAULT NULL,
  `alamat_wali` text,
  `alamat_asal` text,
  `alasan_masuk` text,
  `tanggal_masuk` date DEFAULT NULL,
  `tanggal_keluar` date DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_anak`),
  UNIQUE KEY `anak_nomor_induk_unique` (`nomor_induk`),
  UNIQUE KEY `anak_nik_unique` (`nik`),
  UNIQUE KEY `anak_nisn_unique` (`nisn`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `anak` (`id_anak`, `nomor_induk`, `nama`, `tempat_lahir`, `tanggal_lahir`, `jenis_kelamin`, `status_anak`, `tanggal_masuk`) VALUES
(1, 'AS-2024-001', 'Ahmad Fauzan', 'Jombang', '2015-04-12', 'L', 'YATIM', '2024-01-10'),
(2, 'AS-2024-002', 'Siti Nurhaliza', 'Jombang', '2014-08-21', 'P', 'YATIM_PIATU', '2024-01-15'),
(3, 'AS-2024-003', 'Muhammad Rizky Pratama', 'Mojokerto', '2012-11-05', 'L', 'YATIM', '2024-02-01'),
(4, 'AS-2024-004', 'Aisyah Putri Rahmawati', 'Jombang', '2016-02-19', 'P', 'PIATU', '2024-03-12'),
(5, 'AS-2024-005', 'Abdullah Azzam', 'Nganjuk', '2013-07-30', 'L', 'YATIM_PIATU', '2024-06-20');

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
  `rekomendasi_ai` text,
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

INSERT INTO `pengurus` (`id_pengurus`, `nik`, `nama`, `jenis_kelamin`, `tempat_lahir`, `tanggal_lahir`, `mulai_bekerja`, `jabatan`, `status_kepegawaian`, `pendidikan_terakhir`) VALUES
(1, '3517091201800001', 'KH. Ahmad Sholihin', 'L', 'Jombang', '1980-01-12', '2015-01-01', 'Ketua Yayasan / Pengasuh', 'Tetap', 'S1 Pendidikan Agama Islam'),
(2, '3517094506850002', 'Hj. Siti Aminah, S.Pd', 'P', 'Jombang', '1985-06-05', '2016-03-01', 'Bendahara & Kepala Asrama Putri', 'Tetap', 'S1 Pendidikan');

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

INSERT INTO `kas` (`id_kas`, `nama_kas`, `saldo`) VALUES
(1, 'Kas Utama Panti Asuhan As-Sholihin', 84620000.00);

DROP TABLE IF EXISTS `kategori_transaksi`;
CREATE TABLE `kategori_transaksi` (
  `id_kategori` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `nama_kategori` varchar(50) NOT NULL,
  PRIMARY KEY (`id_kategori`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `kategori_transaksi` (`id_kategori`, `nama_kategori`) VALUES
(1, 'DONASI'),
(2, 'OPERASIONAL'),
(3, 'PENDIDIKAN'),
(4, 'KESEHATAN'),
(5, 'PANGAN_GIZI'),
(6, 'ZAKAT_INFAQ');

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

INSERT INTO `donatur` (`id_donatur`, `nama`, `nama_alias`, `email`, `no_hp`, `alamat`, `deskripsi`, `selalu_anonim`) VALUES
(1, 'Hamba Allah', 'Hamba Allah', 'donatur1@gmail.com', '081234567801', 'Jombang', 'Semoga menjadi amal jariyah dan keberkahan bagi santri yatim.', 1),
(2, 'Hj. Rahmawati Sekeluarga', 'Hj. Rahmawati', 'rahmawati@gmail.com', '081234567802', 'Surabaya', 'Titip sedekah subuh dan biaya sekolah adik-adik asrama.', 0),
(3, 'Bapak Hendra Wijaya', 'Bapak Hendra Wijaya', 'hendra@gmail.com', '081234567803', 'Mojokerto', 'Zakat penghasilan bulan ini, mohon doa kesembuhan orang tua kami.', 0),
(4, 'Keluarga Besar Alm. H. Sulaiman', 'Keluarga Alm. H. Sulaiman', 'sulaiman.fam@gmail.com', '081234567804', 'Jombang', 'Wakaf fasilitas kamar asrama dan Al-Quran.', 0);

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

INSERT INTO `donasi` (`id_donasi`, `order_id`, `type_donasi`, `id_donatur`, `program_donasi`, `bulan`, `tahun`, `jumlah`, `status_pembayaran`, `payment_method`, `tanggal_catat`, `created_at`) VALUES
(1, 'INV-AS-20261001', 'DONATUR_TETAP', 1, 'Beasiswa SPP & Pendidikan Santri Yatim', 10, 2026, 250000.00, 'success', 'QRIS', '2026-10-28', NOW() - INTERVAL 2 HOUR),
(2, 'INV-AS-20261002', 'DONATUR_TETAP', 2, 'Pemenuhan Pangan & Gizi Asrama', 10, 2026, 500000.00, 'success', 'BSI_VA', '2026-10-29', NOW() - INTERVAL 5 HOUR),
(3, 'INV-AS-20261003', 'DONATUR_TETAP', 3, 'Zakat Maal / Zakat Penghasilan', 10, 2026, 1250000.00, 'success', 'MANDIRI_VA', '2026-10-30', NOW() - INTERVAL 1 DAY),
(4, 'INV-AS-20261004', 'DONATUR_TETAP', 4, 'Wakaf Pemeliharaan Asrama', 10, 2026, 2000000.00, 'success', 'BRI_VA', '2026-10-31', NOW() - INTERVAL 2 DAY);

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

INSERT INTO `transaksi_kas` (`id_kas`, `id_kategori`, `id_donasi`, `jenis_transaksi`, `nominal`, `tanggal`, `keterangan`) VALUES
(1, 1, NULL, 'MASUK', 18500000.00, '2026-01-15', 'Rekapitulasi Infaq & Donasi Januari 2026'),
(1, 2, NULL, 'KELUAR', 14200000.00, '2026-01-28', 'Belanja Beras, Lauk Pauk & Operasional Asrama Januari'),
(1, 1, NULL, 'MASUK', 21400000.00, '2026-02-15', 'Rekapitulasi Infaq & Kafalah Februari 2026'),
(1, 3, NULL, 'KELUAR', 16800000.00, '2026-02-27', 'Pembayaran SPP, Buku & Seragam Sekolah Santri'),
(1, 6, NULL, 'MASUK', 26800000.00, '2026-03-20', 'Penerimaan Zakat Fitrah, Zakat Maal & Santunan Ramadhan'),
(1, 5, NULL, 'KELUAR', 19500000.00, '2026-03-29', 'Penyaluran Paket Sembako Yatim & Buka Puasa Asrama'),
(1, 1, 1, 'MASUK', 250000.00, '2026-10-28', 'Donasi QRIS - Beasiswa SPP & Pendidikan Santri Yatim'),
(1, 1, 2, 'MASUK', 500000.00, '2026-10-29', 'Donasi BSI VA - Pemenuhan Pangan & Gizi Asrama'),
(1, 6, 3, 'MASUK', 1250000.00, '2026-10-30', 'Zakat Penghasilan - Bapak Hendra Wijaya'),
(1, 1, 4, 'MASUK', 2000000.00, '2026-10-31', 'Wakaf Pemeliharaan Asrama - Keluarga Alm. H. Sulaiman');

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

INSERT INTO `foto_kegiatan` (`id_foto`, `kategori`, `judul`, `deskripsi`, `path_foto`, `tanggal_kegiatan`) VALUES
(1, 'Pendidikan & Tahfidz', 'Halaqah Tahfidz Al-Qur’an & Setoran Hafalan Sore Santri Asuh', 'Pembinaan rutin hafalan Al-Qur’an juz 30 serta murajaah bersama ustadz pembina di musholla asrama Panti Asuhan As-Sholihin Candimulyo.', 'https://images.unsplash.com/photo-1584286595398-a59f21d313f5?auto=format&fit=crop&w=900&q=80', '2026-10-10'),
(2, 'Beasiswa Sekolah', 'Penyaluran Beasiswa Pendidikan, Tas & Perlengkapan Sekolah Baru', 'Pembagian seragam, sepatu, tas, dan buku tulis dari dana amanah donatur untuk menunjang semangat belajar anak-anak asuh tingkat SD, SMP, dan SMA.', 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=900&q=80', '2026-10-05'),
(3, 'Pangan & Gizi Asrama', 'Pemenuhan Gizi Harian & Makan Bersama Santri Mukim', 'Penyediaan menu makanan sehat bergizi seimbang tiga kali sehari serta pembagian susu dan vitamin bagi seluruh santri mukim.', 'https://images.unsplash.com/photo-1542810634-71277d95dcbb?auto=format&fit=crop&w=900&q=80', '2026-09-25'),
(4, 'Keagamaan & Doa Bersama', 'Istighosah & Majelis Doa Bersama untuk Keberkahan Para Donatur', 'Kegiatan rutin malam Jumat pembacaan Yasin, Tahlil, dan doa khusus bagi keselamatan, kesehatan, serta kelapangan rezeki seluruh donatur Yayasan Assholihin.', 'https://images.unsplash.com/photo-1609599006353-e629aaabfeae?auto=format&fit=crop&w=900&q=80', '2026-09-18'),
(5, 'Sosial Kemanusiaan', 'Santunan Sembako & Uang Saku Yatim Non-Mukim Sekitar Candimulyo', 'Penyaluran paket beras, minyak goreng, dan santunan tunai kepada keluarga wali yatim dan lansia dhuafa di lingkungan sekitar panti asuhan.', 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=80', '2026-08-29'),
(6, 'Asrama & Kemandirian', 'Bimbingan Belajar Malam & Pelatihan Komputer Santri', 'Pendampingan mengerjakan tugas sekolah dan pelatihan literasi komputer dasar bagi santri tingkat SMP dan SMA di ruang belajar asrama.', '/img/hero-bg.jpg', '2026-08-15');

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

INSERT INTO `program_donasi` (`id_program`, `title`, `category`, `description`, `target`, `base_collected`, `base_donors`, `status`) VALUES
('prog-1', 'Beasiswa SPP & Seragam Sekolah Santri', 'Pendidikan', 'Menjamin biaya SPP, buku & perlengkapan sekolah SD hingga SMA.', 25000000, 18500000, 142, 'AKTIF'),
('prog-2', 'Beras, Lauk Bergizi & Vitamin Harian', 'Pangan & Gizi', 'Kebutuhan makan sehat 3x sehari bagi seluruh anak asuh mukim.', 15000000, 12800000, 98, 'AKTIF'),
('prog-3', 'Pemeliharaan Kamar & Ruang Belajar', 'Sarana Asrama', 'Perbaikan fasilitas tidur, lemari belajar, dan sanitasi asrama.', 40000000, 29400000, 215, 'AKTIF'),
('prog-4', 'Santunan Yatim Non-Mukim & Dhuafa', 'Sosial Yatim', 'Paket sembako & uang saku pendidikan yatim sekitar Candimulyo.', 12000000, 9200000, 76, 'AKTIF');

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
  `penghasilan` varchar(150) DEFAULT NULL,
  `tempat_tinggal` varchar(150) DEFAULT NULL,
  `alamat` text,
  `kesiapan_dokumen` varchar(255) DEFAULT NULL,
  `dokumen_uploads` longtext,
  `alasan_adopsi` text,
  `status` enum('MENUNGGU_VERIFIKASI','DITERIMA','DITOLAK') NOT NULL DEFAULT 'MENUNGGU_VERIFIKASI',
  `paired_child_id` bigint UNSIGNED DEFAULT NULL,
  `paired_child_name` varchar(255) DEFAULT NULL,
  `paired_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_pengajuan`),
  UNIQUE KEY `uniq_paired_child` (`paired_child_id`),
  CONSTRAINT `fk_pengajuan_adopsi_anak` FOREIGN KEY (`paired_child_id`) REFERENCES `anak` (`id_anak`) ON DELETE SET NULL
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

INSERT INTO `pengaturan_pembayaran` (`id`, `qris_enabled`, `qris_nmid`, `qris_merchant_name`, `qris_image`, `banks_json`) VALUES
(1, 1, 'ID1026507480998', 'LKSA AS SHOLIHIN — Candimulyo Jombang', 'img/qris_assholihin.jpg', '[{"id":"bsi","name":"Bank Syariah Indonesia (BSI)","accountNumber":"","accountName":"LKSA As-Sholihin","enabled":false},{"id":"bri","name":"Bank BRI","accountNumber":"","accountName":"LKSA As-Sholihin","enabled":false}]');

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

