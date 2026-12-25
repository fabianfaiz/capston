// ============================================================================
// Sumber data tunggal (single source of truth) untuk sisi publik & admin.
// Semua angka (kas, donasi, saldo, grafik) dihitung dari data yang sama
// sehingga halaman publik otomatis sinkron dengan Dashboard Admin.
// ============================================================================

export const STORAGE_KEYS = {
    anak: 'assholihin_admin_anak_v3',
    anakLegacy: 'assholihin_admin_anak_v2',
    kas: 'assholihin_admin_kas',
    programs: 'assholihin_admin_programs',
    gallery: 'assholihin_admin_gallery',
    donations: 'assholihin_donor_history',
    adoption: 'assholihin_adoption_applications',
    paymentSettings: 'assholihin_payment_settings',
    history: 'assholihin_data_history',
    adminSession: 'assholihin_admin_session',
    donorSession: 'assholihin_auth_session',
    donorUsers: 'assholihin_registered_users'
};

// Pengaturan pembayaran manual publik (QRIS statis & rekening bank yayasan).
// Rekening bank dapat ditambahkan/diubah admin dari menu "Rekening & QRIS".
export const DEFAULT_PAYMENT_SETTINGS = {
    qris: {
        enabled: true,
        nmid: 'ID1026507480998',
        merchantName: 'LKSA AS SHOLIHIN — Candimulyo Jombang',
        image: 'img/qris_assholihin.jpg'
    },
    banks: [
        {
            id: 'bsi',
            name: 'Bank Syariah Indonesia (BSI)',
            accountNumber: '',
            accountName: 'LKSA As-Sholihin',
            enabled: false
        },
        {
            id: 'bri',
            name: 'Bank BRI',
            accountNumber: '',
            accountName: 'LKSA As-Sholihin',
            enabled: false
        }
    ]
};

export const MONTH_LABELS = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const MONTH_MAP = {
    jan: 0, feb: 1, mar: 2, apr: 3, mei: 4, may: 4, jun: 5, jul: 6,
    agu: 7, ags: 7, aug: 7, sep: 8, okt: 9, oct: 9, nov: 10, des: 11, dec: 11
};

export const DEFAULT_ANAK_ASUH = [
    {
        id: 1,
        nik: '3517094511180004',
        nama: 'DIVA FITRIANA',
        jk: 'Perempuan',
        tempatLahir: 'Jombang',
        tanggalLahir: '5/11/2018',
        usia: 7,
        ibuKandung: 'Yuviana',
        bapakKandung: '-',
        kategori: 'Yatim',
        jenjang: 'SD/MI',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Mukim Asrama',
        dokumenHukum: 'Belum Lengkap (Tanpa Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Masih Ada Wali / Kerabat',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Jl. Panglima Sudirman No.89 RT.8 RW.4 Pulolor Jombang Jawa Timur 61417',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    },
    {
        id: 2,
        nik: '3310034907100001',
        nama: 'JESSICA NOVIAN',
        jk: 'Perempuan',
        tempatLahir: 'Sleman',
        tanggalLahir: '9/7/2010',
        usia: 15,
        ibuKandung: 'Dini Dwi Purwanti',
        bapakKandung: '-',
        kategori: 'Yatim',
        jenjang: 'SD/MI',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Mukim Asrama',
        dokumenHukum: 'Belum Lengkap (Tanpa Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Masih Ada Wali / Kerabat',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Tirtobinangun, Patianrowo, Nganjuk, Jawa Timur',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    },
    {
        id: 3,
        nik: '3517095309080033',
        nama: 'NIA RAMADANI',
        jk: 'Perempuan',
        tempatLahir: 'Jombang',
        tanggalLahir: '13/09/2008',
        usia: 17,
        ibuKandung: 'Siti Komariyah',
        bapakKandung: 'Rojikin',
        kategori: 'Dhuafa',
        jenjang: 'SMP/MTs',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Mukim Asrama',
        dokumenHukum: 'Belum Lengkap (Tanpa Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Orang Tua Kandung Dhuafa Lengkap',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Sambongdukuh, Jombang, Jombang, Jawa Timur',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    },
    {
        id: 4,
        nik: '3578285010060001',
        nama: 'AULIYA RAMADHANI HOIRUNNISA',
        jk: 'Perempuan',
        tempatLahir: 'Surabaya',
        tanggalLahir: '10/10/2006',
        usia: 19,
        ibuKandung: 'Muslichah',
        bapakKandung: 'Masturi',
        kategori: 'Dhuafa',
        jenjang: 'SMA/SMK/MA',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Mukim Asrama',
        dokumenHukum: 'Belum Lengkap (Tanpa Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Orang Tua Kandung Dhuafa Lengkap',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Candimulyo, Jombang, Jombang, Jawa Timur',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    },
    {
        id: 5,
        nik: '3573055002080003',
        nama: 'NUR MUTIARA ELOK ADEKAYATARI',
        jk: 'Perempuan',
        tempatLahir: 'Malang',
        tanggalLahir: '10/2/2008',
        usia: 17,
        ibuKandung: 'Nenin Kusuma Dewi',
        bapakKandung: 'Bonny Aribowo',
        kategori: 'Dhuafa',
        jenjang: 'SMA/SMK/MA',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Mukim Asrama',
        dokumenHukum: 'Belum Lengkap (Tanpa Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Orang Tua Kandung Dhuafa Lengkap',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Trawasan, Sumobito, Jombang, Jawa Timur',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    },
    {
        id: 6,
        nik: '3517096210220003',
        nama: 'ARSIL ALAINA AISYAH KAAFFAH',
        jk: 'Perempuan',
        tempatLahir: 'Jombang',
        tanggalLahir: '22/10/2022',
        usia: 3,
        ibuKandung: "Sa'adatul Badriyah",
        bapakKandung: 'Imam Azizuddin',
        kategori: 'Dhuafa',
        jenjang: 'SD/MI',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Mukim Asrama',
        dokumenHukum: 'Sebagian (KK / Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Orang Tua Kandung Dhuafa Lengkap',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Jl. Brigjen Kretarto RT.7 RW.7 Sambong Dukuh Jombang Jawa Timur 61419',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    },
    {
        id: 7,
        nik: '3517091408150002',
        nama: 'SYARIF HIDAYATULLAH KAAFFAH',
        jk: 'Laki-laki',
        tempatLahir: 'Jombang',
        tanggalLahir: '14/8/2015',
        usia: 10,
        ibuKandung: "Sa'adatul Badriyah",
        bapakKandung: 'Imam Azizuddin',
        kategori: 'Dhuafa',
        jenjang: 'SD/MI',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Mukim Asrama',
        dokumenHukum: 'Sebagian (KK / Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Orang Tua Kandung Dhuafa Lengkap',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Jl. Brigjen Kretarto RT.7 RW.7 Sambong Dukuh Jombang Jawa Timur 61419',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    },
    {
        id: 8,
        nik: '3517092302200003',
        nama: 'JAMALUDDIN AKBAR KAAFFAH',
        jk: 'Laki-laki',
        tempatLahir: 'Jombang',
        tanggalLahir: '23/2/2020',
        usia: 5,
        ibuKandung: "Sa'adatul Badriyah",
        bapakKandung: 'Imam Azizuddin',
        kategori: 'Dhuafa',
        jenjang: 'SD/MI',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Mukim Asrama',
        dokumenHukum: 'Sebagian (KK / Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Orang Tua Kandung Dhuafa Lengkap',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Jl. Brigjen Kretarto RT.7 RW.7 Sambong Dukuh Jombang Jawa Timur 61419',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    },
    {
        id: 9,
        nik: '3517091907180004',
        nama: 'AHMAD DJALALUDDIN',
        jk: 'Laki-laki',
        tempatLahir: 'Jombang',
        tanggalLahir: '19/7/2018',
        usia: 7,
        ibuKandung: 'Risna Ainul Fikriyah',
        bapakKandung: 'Khoiron Jamaluddin',
        kategori: 'Dhuafa',
        jenjang: 'SD/MI',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Mukim Asrama',
        dokumenHukum: 'Sebagian (KK / Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Orang Tua Kandung Dhuafa Lengkap',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Jl. Brigjen Kretarto RT.6 RW.8 Sambong Dukuh Jombang Jawa Timur 61419',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    },
    {
        id: 10,
        nik: '3517090201220002',
        nama: 'EMIL JANUAR',
        jk: 'Laki-laki',
        tempatLahir: 'Jombang',
        tanggalLahir: '2/1/2022',
        usia: 3,
        ibuKandung: 'Imarti Azah Imahami',
        bapakKandung: '-',
        kategori: 'Yatim',
        jenjang: 'SD/MI',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Mukim Asrama',
        dokumenHukum: 'Sebagian (KK / Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Masih Ada Wali / Kerabat',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Sengon, Jombang, Jawa Timur',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    },
    {
        id: 11,
        nik: '3517101904140002',
        nama: 'GENTA AHMAD SYARIEF AL HUSAIN',
        jk: 'Laki-laki',
        tempatLahir: 'Jombang',
        tanggalLahir: '19/4/2014',
        usia: 11,
        ibuKandung: 'Vinka Bella Anggita',
        bapakKandung: '-',
        kategori: 'Yatim',
        jenjang: 'SD/MI',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Mukim Asrama',
        dokumenHukum: 'Sebagian (KK / Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Masih Ada Wali / Kerabat',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Dsn Peterongan RT.16 RW.2 Peterongan Jombang Jawa Timur 61481',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    },
    {
        id: 12,
        nik: '3517101203170003',
        nama: 'GHANI AHMAD FAKHRY AL MASYKUR',
        jk: 'Laki-laki',
        tempatLahir: 'Jombang',
        tanggalLahir: '12/3/2017',
        usia: 8,
        ibuKandung: 'Vinka Bella Anggita',
        bapakKandung: 'Ama Noor Fuadi',
        kategori: 'Dhuafa',
        jenjang: 'SD/MI',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Mukim Asrama',
        dokumenHukum: 'Sebagian (KK / Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Orang Tua Kandung Dhuafa Lengkap',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Dsn Peterongan RT.16 RW.2 Peterongan Jombang Jawa Timur 61481',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    },
    {
        id: 13,
        nik: '3517102803180001',
        nama: 'GHAZI AHMAD ZABIR AL MASYKUR',
        jk: 'Laki-laki',
        tempatLahir: 'Jombang',
        tanggalLahir: '28/3/2018',
        usia: 7,
        ibuKandung: 'Vinka Bella Anggita',
        bapakKandung: 'Ama Noor Fuadi',
        kategori: 'Dhuafa',
        jenjang: 'SD/MI',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Mukim Asrama',
        dokumenHukum: 'Sebagian (KK / Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Orang Tua Kandung Dhuafa Lengkap',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Dsn Peterongan RT.16 RW.2 Peterongan Jombang Jawa Timur 61481',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    },
    {
        id: 14,
        nik: '3517102403190001',
        nama: 'GAZWAN AHMAD ALI MASYKUR',
        jk: 'Laki-laki',
        tempatLahir: 'Jombang',
        tanggalLahir: '24/3/2019',
        usia: 6,
        ibuKandung: 'Vinka Bella Anggita',
        bapakKandung: 'Ama Noor Fuadi',
        kategori: 'Dhuafa',
        jenjang: 'SD/MI',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Mukim Asrama',
        dokumenHukum: 'Sebagian (KK / Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Orang Tua Kandung Dhuafa Lengkap',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Dsn Peterongan RT.16 RW.2 Peterongan Jombang Jawa Timur 61481',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    },
    {
        id: 15,
        nik: '3517080204110002',
        nama: 'MOH. WAHYU APRIANSAYAH',
        jk: 'Laki-laki',
        tempatLahir: 'Jombang',
        tanggalLahir: '2/4/2011',
        usia: 13,
        ibuKandung: 'Arofah',
        bapakKandung: 'Wahyudi',
        kategori: 'Dhuafa',
        jenjang: 'SD/MI',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Mukim Asrama',
        dokumenHukum: 'Sebagian (KK / Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Orang Tua Kandung Dhuafa Lengkap',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Gebangmalang RT.5 RW.7 Bandung Diwek Jombang, Jawa Timur 61471',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    },
    {
        id: 16,
        nik: '3517092904100003',
        nama: 'SHOLEH MAULANA',
        jk: 'Laki-laki',
        tempatLahir: 'Jombang',
        tanggalLahir: '20/4/2010',
        usia: 14,
        ibuKandung: 'Kolip Imtianah',
        bapakKandung: 'Majid Hariadi',
        kategori: 'Dhuafa',
        jenjang: 'SD/MI',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Mukim Asrama',
        dokumenHukum: 'Sebagian (KK / Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Orang Tua Kandung Dhuafa Lengkap',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Sambongdukuh RT.4 RW.7 Sambongdukuh Jombang, Jawa Timur 61419',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    },
    {
        id: 17,
        nik: '3517082510110004',
        nama: 'MUHAMMAD RIZQI PRATAMA',
        jk: 'Laki-laki',
        tempatLahir: 'Jombang',
        tanggalLahir: '25/10/2011',
        usia: 13,
        ibuKandung: '-',
        bapakKandung: '-',
        kategori: 'Yatim Piatu',
        jenjang: 'SD/MI',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Mukim Asrama',
        dokumenHukum: 'Sebagian (KK / Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Tanpa Wali / Terlantar',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Watugaluh, Diwek, Jombang, Jawa Timur',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    },
    {
        id: 18,
        nik: '3517090303070002',
        nama: 'MUHAMMAD YAHYA SHIDDIQ',
        jk: 'Laki-laki',
        tempatLahir: 'Jombang',
        tanggalLahir: '3/3/2007',
        usia: 17,
        ibuKandung: 'Tina',
        bapakKandung: 'Achmad Zaini',
        kategori: 'Dhuafa',
        jenjang: 'SMP/MTs',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Mukim Asrama',
        dokumenHukum: 'Sebagian (KK / Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Orang Tua Kandung Dhuafa Lengkap',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Candimulyo, Jombang, Jombang, Jawa Timur',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    },
    {
        id: 19,
        nik: '3517092106130003',
        nama: 'MUHAMMAD TEGAR ANANTA',
        jk: 'Laki-laki',
        tempatLahir: 'Jombang',
        tanggalLahir: '21/6/2013',
        usia: 12,
        ibuKandung: 'Lilik Suryani',
        bapakKandung: 'Hadi Santoso',
        kategori: 'Dhuafa',
        jenjang: 'SD/MI',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Keluarga',
        dokumenHukum: 'Belum Lengkap (Tanpa Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Orang Tua Kandung Dhuafa Lengkap',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Sambongdukuh Jombang, Jawa Timur',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    },
    {
        id: 20,
        nik: '3517092202120006',
        nama: 'MUHAMMAD ARDHYANSYAH PRATAMA',
        jk: 'Laki-laki',
        tempatLahir: 'Jombang',
        tanggalLahir: '22/2/2012',
        usia: 13,
        ibuKandung: 'Lilik Suryani',
        bapakKandung: '-',
        kategori: 'Yatim',
        jenjang: 'SD/MI',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Keluarga',
        dokumenHukum: 'Belum Lengkap (Tanpa Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Masih Ada Wali / Kerabat',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Sambongdukuh Jombang, Jawa Timur',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    },
    {
        id: 21,
        nik: '3517091709100008',
        nama: 'ARGANBAKAT CAHYO PUNTO',
        jk: 'Laki-laki',
        tempatLahir: 'Jombang',
        tanggalLahir: '17/9/2010',
        usia: 15,
        ibuKandung: 'Tri Widiarti',
        bapakKandung: 'Subakri',
        kategori: 'Dhuafa',
        jenjang: 'SD/MI',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Keluarga',
        dokumenHukum: 'Belum Lengkap (Tanpa Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Orang Tua Kandung Dhuafa Lengkap',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Sambongdukuh Jombang, Jawa Timur',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    },
    {
        id: 22,
        nik: '3674064612110003',
        nama: 'PUTRY AULYA JASMIN',
        jk: 'Perempuan',
        tempatLahir: 'Tangerang',
        tanggalLahir: '5/12/2011',
        usia: 12,
        ibuKandung: 'Yuyun Yuani',
        bapakKandung: 'Arum Yusup',
        kategori: 'Dhuafa',
        jenjang: 'SD/MI',
        sekolah: 'Candimulyo, Jombang',
        agama: 'Islam',
        statusMukim: 'Keluarga',
        dokumenHukum: 'Belum Lengkap (Tanpa Akta)',
        kesehatan: 'Sehat Baik',
        statusWali: 'Orang Tua Kandung Dhuafa Lengkap',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        alamatOrtu: 'Sambongdukuh Jombang, Jawa Timur',
        latarBelakang: 'Data LKSA As-Sholihin Tahun 2025 (Form A).'
    }
];

export const DEFAULT_KAS_TRANSACTIONS = [
    {
        id: 'KAS-20261101-01',
        tanggal: '05 Nov 2026',
        jenis: 'MASUK',
        kategori: 'Dana Infaq & Sedekah',
        uraian: 'Penerimaan Donasi QRIS & Virtual Account Mingguan',
        nominal: 12500000,
        pj: 'Administrator Yayasan'
    },
    {
        id: 'KAS-20261102-02',
        tanggal: '06 Nov 2026',
        jenis: 'KELUAR',
        kategori: 'Pangan & Gizi Asrama',
        uraian: 'Belanja Beras 250 Kg, Telur, Sayur & Lauk Pauk Santri Mukim',
        nominal: 4850000,
        pj: 'Logistik Asrama'
    },
    {
        id: 'KAS-20261103-03',
        tanggal: '07 Nov 2026',
        jenis: 'KELUAR',
        kategori: 'Beasiswa & Pendidikan',
        uraian: 'Pembayaran SPP, Buku Paket & Seragam 15 Santri SMP/SMA',
        nominal: 5200000,
        pj: 'Bidang Pendidikan'
    },
    {
        id: 'KAS-20261104-04',
        tanggal: '08 Nov 2026',
        jenis: 'MASUK',
        kategori: 'Dana Zakat Maal',
        uraian: 'Setoran Zakat Penghasilan Donatur Tetap Bulan November',
        nominal: 8500000,
        pj: 'Administrator Yayasan'
    },
    {
        id: 'KAS-20261105-05',
        tanggal: '08 Nov 2026',
        jenis: 'KELUAR',
        kategori: 'Operasional & Utilitas Asrama',
        uraian: 'Tagihan Listrik PLN, Air Bersih, Internet & Kebersihan Asrama',
        nominal: 2150000,
        pj: 'Kepala Asrama'
    }
];

export const DEFAULT_GALLERY_ITEMS = [
    {
        id: 1,
        category: 'Pendidikan & Tahfidz',
        date: 'Oktober 2026',
        title: 'Halaqah Tahfidz Al-Qur’an & Setoran Hafalan Sore Santri Asuh',
        description:
            'Pembinaan rutin hafalan Al-Qur’an juz 30 serta murajaah bersama ustadz pembina di musholla asrama Panti Asuhan As-Sholihin Candimulyo.',
        image_url:
            'https://images.unsplash.com/photo-1584286595398-a59f21d313f5?auto=format&fit=crop&w=900&q=80'
    },
    {
        id: 2,
        category: 'Beasiswa Sekolah',
        date: 'Oktober 2026',
        title: 'Penyaluran Beasiswa Pendidikan, Tas & Perlengkapan Sekolah Baru',
        description:
            'Pembagian seragam, sepatu, tas, dan buku tulis dari dana amanah donatur untuk menunjang semangat belajar anak-anak asuh tingkat SD, SMP, dan SMA.',
        image_url:
            'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=900&q=80'
    },
    {
        id: 3,
        category: 'Pangan & Gizi Asrama',
        date: 'September 2026',
        title: 'Pemenuhan Gizi Harian & Makan Bersama Santri Mukim',
        description:
            'Penyediaan menu makanan sehat bergizi seimbang tiga kali sehari serta pembagian susu dan vitamin bagi seluruh santri mukim.',
        image_url:
            'https://images.unsplash.com/photo-1542810634-71277d95dcbb?auto=format&fit=crop&w=900&q=80'
    },
    {
        id: 4,
        category: 'Keagamaan & Doa Bersama',
        date: 'September 2026',
        title: 'Istighosah & Majelis Doa Bersama untuk Keberkahan Para Donatur',
        description:
            'Kegiatan rutin malam Jumat pembacaan Yasin, Tahlil, dan doa khusus bagi keselamatan, kesehatan, serta kelapangan rezeki seluruh donatur Yayasan Assholihin.',
        image_url:
            'https://images.unsplash.com/photo-1609599006353-e629aaabfeae?auto=format&fit=crop&w=900&q=80'
    },
    {
        id: 5,
        category: 'Sosial Kemanusiaan',
        date: 'Agustus 2026',
        title: 'Santunan Sembako & Uang Saku Yatim Non-Mukim Sekitar Candimulyo',
        description:
            'Penyaluran paket beras, minyak goreng, dan santunan tunai kepada keluarga wali yatim dan lansia dhuafa di lingkungan sekitar panti asuhan.',
        image_url:
            'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=80'
    },
    {
        id: 6,
        category: 'Asrama & Kemandirian',
        date: 'Agustus 2026',
        title: 'Bimbingan Belajar Malam & Pelatihan Komputer Santri',
        description:
            'Pendampingan mengerjakan tugas sekolah dan pelatihan literasi komputer dasar bagi santri tingkat SMP dan SMA di ruang belajar asrama.',
        image_url: `${import.meta.env?.BASE_URL || '/'}img/hero-bg.jpg`
    }
];

export const DEFAULT_CAMPAIGNS = [
    {
        id: 'pendidikan',
        category: 'Pendidikan',
        title: 'Beasiswa SPP & Seragam Sekolah Santri',
        description: 'Menjamin biaya SPP, buku & perlengkapan sekolah SD hingga SMA.',
        collected: 18450000,
        target: 25000000,
        donors: 142
    },
    {
        id: 'pangan',
        category: 'Pangan & Gizi',
        title: 'Beras, Lauk Bergizi & Vitamin Harian',
        description: 'Kebutuhan makan sehat 3x sehari bagi seluruh anak asuh mukim.',
        collected: 12800000,
        target: 15000000,
        donors: 98
    },
    {
        id: 'wakaf',
        category: 'Sarana Asrama',
        title: 'Pemeliharaan Kamar & Ruang Belajar',
        description: 'Perbaikan fasilitas tidur, lemari belajar, dan sanitasi asrama.',
        collected: 34200000,
        target: 50000000,
        donors: 215
    },
    {
        id: 'santunan',
        category: 'Sosial Yatim',
        title: 'Santunan Yatim Non-Mukim & Dhuafa',
        description: 'Paket sembako & uang saku pendidikan yatim sekitar Candimulyo.',
        collected: 9250000,
        target: 12000000,
        donors: 76
    }
];

export const SAMPLE_DONATIONS = [
    {
        id: 'ORD-20261031-091',
        donorName: 'H. Ahmad Syarifuddin',
        email: 'donatur@panti.com',
        date: '31 Okt 2026',
        program: 'Beasiswa SPP & Pendidikan Santri Yatim',
        amount: 250000,
        method: 'QRIS Nasional',
        status: 'Berhasil'
    },
    {
        id: 'ORD-20261015-044',
        donorName: 'Bpk. Hendra Wijaya',
        email: 'hendra@gmail.com',
        date: '15 Okt 2026',
        program: 'Pemenuhan Pangan & Gizi Asrama',
        amount: 100000,
        method: 'BSI Virtual Account',
        status: 'Berhasil'
    }
];

// ---------------------------------------------------------------------------
// Helper baca data dari localStorage (sumber yang sama dengan Dashboard Admin)
// ---------------------------------------------------------------------------
function hasStorage() {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function readJson(key, fallback) {
    if (!hasStorage()) return fallback;
    try {
        const raw = window.localStorage.getItem(key);
        if (raw === null || raw === undefined || raw === '') return fallback;
        const parsed = JSON.parse(raw);
        return parsed === null || parsed === undefined ? fallback : parsed;
    } catch {
        return fallback;
    }
}

const clone = (value) => {
    try {
        return JSON.parse(JSON.stringify(value));
    } catch {
        return value;
    }
};

export function readAnak() {
    const stored = readJson(STORAGE_KEYS.anak, null);
    if (Array.isArray(stored)) return stored;
    return clone(DEFAULT_ANAK_ASUH);
}

export function readKas() {
    const stored = readJson(STORAGE_KEYS.kas, null);
    if (Array.isArray(stored)) return stored;
    return clone(DEFAULT_KAS_TRANSACTIONS);
}

function normalizeText(value) {
    return String(value || '')
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();
}

function isCanceledStatus(status) {
    const s = String(status || '').toLowerCase();
    return ['batal', 'gagal', 'expired', 'kedaluwarsa', 'cancel', 'fail', 'tolak'].some((k) => s.includes(k));
}

/**
 * Baca daftar program APA ADANYA (tanpa menghitung donasi) untuk disimpan admin.
 * Program lama yang belum punya `baseCollected` dimigrasikan dari field `collected`.
 */
export function readProgramsRaw() {
    const stored = readJson(STORAGE_KEYS.programs, null);
    const list = Array.isArray(stored) && stored.length > 0 ? stored : clone(DEFAULT_CAMPAIGNS);
    return list.map((p) => ({
        ...p,
        baseCollected: p.baseCollected !== undefined ? Number(p.baseCollected) || 0 : Number(p.collected) || 0,
        baseDonors: p.baseDonors !== undefined ? Number(p.baseDonors) || 0 : Number(p.donors) || 0
    }));
}

export function programMatchesDonation(program, donation) {
    if (!program || !donation) return false;
    if (donation.programId && String(donation.programId) === String(program.id)) return true;
    return normalizeText(donation.program) === normalizeText(program.title);
}

/**
 * Hitung progres program otomatis dari donasi terverifikasi.
 * - collected  = dana awal (jika ada) + total donasi Berhasil yang cocok dengan program
 * - donors     = jumlah donatur unik dari donasi Berhasil
 * - pendingAmount = total donasi yang masih menunggu verifikasi
 * Fungsi ini dipakai bersama oleh halaman publik dan admin agar nominalnya sama.
 */
export function applyProgramProgress(programs, donations) {
    const list = Array.isArray(programs) ? programs : [];
    const donationsArr = Array.isArray(donations) ? donations : [];

    return list.map((p) => {
        const baseCollected = p.baseCollected !== undefined ? Number(p.baseCollected) || 0 : Number(p.collected) || 0;
        const baseDonors = p.baseDonors !== undefined ? Number(p.baseDonors) || 0 : Number(p.donors) || 0;

        const matchedPaid = donationsArr.filter(
            (d) => programMatchesDonation(p, d) && isPaidStatus(d.status)
        );
        const matchedPending = donationsArr.filter(
            (d) => programMatchesDonation(p, d) && !isPaidStatus(d.status) && !isCanceledStatus(d.status)
        );

        const collectedFromDonations = matchedPaid.reduce(
            (sum, d) => sum + (Number(d.amount || d.nominal) || 0),
            0
        );
        const pendingAmount = matchedPending.reduce(
            (sum, d) => sum + (Number(d.amount || d.nominal) || 0),
            0
        );
        const donorKeys = new Set(
            matchedPaid.map(
                (d) =>
                    normalizeText(d.email) ||
                    normalizeText(d.donorName || d.name) ||
                    String(d.id || '')
            )
        );

        return {
            ...p,
            baseCollected,
            baseDonors,
            collected: baseCollected + collectedFromDonations,
            donors: baseDonors + donorKeys.size,
            donationsTotal: collectedFromDonations,
            donationsCount: matchedPaid.length,
            pendingAmount,
            pendingCount: matchedPending.length
        };
    });
}

export function readPrograms() {
    return applyProgramProgress(readProgramsRaw(), readDonations());
}

export function readPaymentSettings() {
    const stored = readJson(STORAGE_KEYS.paymentSettings, null);
    const def = clone(DEFAULT_PAYMENT_SETTINGS);
    if (!stored || typeof stored !== 'object') return def;
    return {
        qris: { ...def.qris, ...(stored.qris || {}) },
        banks: Array.isArray(stored.banks)
            ? stored.banks.map((b) => ({
                  id: b.id || `bank-${Date.now()}`,
                  name: b.name || '',
                  accountNumber: b.accountNumber || '',
                  accountName: b.accountName || '',
                  enabled: b.enabled !== false
              }))
            : def.banks
    };
}

export function getActiveBankAccounts(settings) {
    const s = settings || readPaymentSettings();
    return (s.banks || []).filter((b) => b.enabled !== false && b.accountNumber);
}

export function readGallery() {
    const stored = readJson(STORAGE_KEYS.gallery, null);
    if (Array.isArray(stored) && stored.length > 0) return stored;
    return clone(DEFAULT_GALLERY_ITEMS);
}

export function readDonations() {
    const stored = readJson(STORAGE_KEYS.donations, null);
    return Array.isArray(stored) ? stored : [];
}

// ---------------------------------------------------------------------------
// Perhitungan keuangan
// ---------------------------------------------------------------------------
export function isPaidStatus(status) {
    const s = String(status || '').toLowerCase();
    return ['berhasil', 'settlement', 'paid', 'lunas', 'success'].some((k) => s.includes(k));
}

export function parseDateParts(value) {
    if (!value) return null;
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
        return { year: value.getFullYear(), month: value.getMonth() };
    }
    const str = String(value).trim();

    // ISO: 2026-11-05 / 2026-11-05T10:00:00Z
    let m = str.match(/^(\d{4})-(\d{1,2})/);
    if (m) return { year: Number(m[1]), month: Number(m[2]) - 1 };

    // Indonesia: "05 Nov 2026", "5 November 2026", "05/11/2026"
    m = str.match(/^(\d{1,2})[\s\-/]+([A-Za-z]+)[\s\-/]+(\d{4})/);
    if (m) {
        const key = m[2].toLowerCase().slice(0, 3);
        if (Object.prototype.hasOwnProperty.call(MONTH_MAP, key)) {
            return { year: Number(m[3]), month: MONTH_MAP[key] };
        }
    }

    const parsed = new Date(str);
    if (!Number.isNaN(parsed.getTime())) {
        return { year: parsed.getFullYear(), month: parsed.getMonth() };
    }
    return null;
}

/**
 * Gabungkan Buku Kas dengan donasi berstatus Berhasil yang belum tercatat
 * sebagai DON-KAS-<id> di kas, sehingga donasi tidak dihitung dua kali.
 */
export function buildLedger(kasList, donations) {
    const kas = Array.isArray(kasList) ? kasList : [];
    const donasi = Array.isArray(donations) ? donations : [];

    const ledger = [];
    const seenIds = new Set();

    kas.forEach((k) => {
        if (!k || typeof k !== 'object') return;
        const id = k.id ? String(k.id) : null;
        if (id) seenIds.add(id);
        ledger.push({
            ...k,
            id,
            nominal: Number(k.nominal || 0),
            jenis: String(k.jenis || '').toUpperCase()
        });
    });

    donasi.forEach((d, idx) => {
        if (!d || typeof d !== 'object') return;
        if (!isPaidStatus(d.status)) return;
        const nominal = Number(d.amount || d.nominal || 0);
        if (!(nominal > 0)) return;

        const id = d.id ? `DON-KAS-${d.id}` : `DON-KAS-AUTO-${idx}`;
        if (seenIds.has(id)) return;
        seenIds.add(id);

        ledger.push({
            id,
            tanggal: d.date || d.created_at || d.tanggal || '',
            jenis: 'MASUK',
            kategori: d.program || 'Donasi Publik',
            uraian: `Donasi dari ${d.donorName || d.name || 'Hamba Allah'}`,
            nominal,
            pj: 'Otomatis Sistem'
        });
    });

    return ledger;
}

export function computeKeuangan({ kasList, donations, year } = {}) {
    const ledger = buildLedger(kasList, donations);

    let totalPemasukan = 0;
    let totalPengeluaran = 0;
    const alokasi = { pendidikan: 0, pangan: 0, asrama: 0 };
    const byYear = new Map();

    ledger.forEach((entry) => {
        const nominal = Number(entry.nominal) || 0;
        const isMasuk = entry.jenis === 'MASUK';
        const isKeluar = entry.jenis === 'KELUAR';

        if (isMasuk) totalPemasukan += nominal;
        else if (isKeluar) {
            totalPengeluaran += nominal;
            const kat = String(entry.kategori || '').toLowerCase();
            if (kat.includes('pendidikan') || kat.includes('beasiswa') || kat.includes('spp')) {
                alokasi.pendidikan += nominal;
            } else if (kat.includes('pangan') || kat.includes('gizi') || kat.includes('makan')) {
                alokasi.pangan += nominal;
            } else if (
                kat.includes('asrama') ||
                kat.includes('utilitas') ||
                kat.includes('operasional') ||
                kat.includes('sarana') ||
                kat.includes('pemeliharaan')
            ) {
                alokasi.asrama += nominal;
            }
        } else return;

        const parts = parseDateParts(entry.tanggal);
        if (!parts) return;
        if (!byYear.has(parts.year)) {
            byYear.set(parts.year, { income: Array(12).fill(0), expense: Array(12).fill(0) });
        }
        const bucket = byYear.get(parts.year);
        if (isMasuk) bucket.income[parts.month] += nominal;
        else bucket.expense[parts.month] += nominal;
    });

    const availableYears = Array.from(byYear.keys()).sort((a, b) => b - a);
    const currentYear = new Date().getFullYear();
    const latestYear = availableYears[0] || currentYear;
    const selectedYear = Number(year) || latestYear;
    const bucket = byYear.get(selectedYear) || {
        income: Array(12).fill(0),
        expense: Array(12).fill(0)
    };

    const pct = (nom) => (totalPengeluaran > 0 ? Math.round((nom / totalPengeluaran) * 100) : 0);

    return {
        totalPemasukan,
        totalPengeluaran,
        saldo: totalPemasukan - totalPengeluaran,
        alokasi: [
            { label: 'Alokasi Pendidikan & SPP', nominal: alokasi.pendidikan, persen: pct(alokasi.pendidikan) },
            { label: 'Pangan & Gizi Harian', nominal: alokasi.pangan, persen: pct(alokasi.pangan) },
            { label: 'Pemeliharaan Asrama', nominal: alokasi.asrama, persen: pct(alokasi.asrama) }
        ],
        availableYears,
        latestYear,
        year: selectedYear,
        ledger,
        chart: {
            labels: MONTH_LABELS,
            income: bucket.income,
            expense: bucket.expense
        }
    };
}

// ---------------------------------------------------------------------------
// Langganan perubahan data (admin menyimpan lalu memancarkan event)
// ---------------------------------------------------------------------------
export function subscribeData(callback) {
    if (typeof window === 'undefined') return () => {};
    const handler = () => callback();
    window.addEventListener('assholihin-data-updated', handler);
    window.addEventListener('assholihin-history-change', handler);
    window.addEventListener('storage', handler);
    return () => {
        window.removeEventListener('assholihin-data-updated', handler);
        window.removeEventListener('assholihin-history-change', handler);
        window.removeEventListener('storage', handler);
    };
}
