// Validasi & normalisasi pengajuan adopsi â€” dipakai bersama oleh formulir publik
// (client) dan API server (api/adoption.js) agar aturan tidak bisa diakali dari klien.
import { ADOPTION_DOCUMENTS } from './adoptionDocs.js';
import { STATUS_NIKAH_COTA_OPTIONS } from './adoptionAssessment.js';

export const DECISION_DISPLAY = {
    DITERIMA: 'LOLOS PRA-SKRINING',
    DITOLAK: 'DITOLAK PRA-SKRINING',
    MENUNGGU_VERIFIKASI: 'MENUNGGU VERIFIKASI'
};

export function getDecisionLabel(status) {
    return DECISION_DISPLAY[status] || status || '-';
}

export const EMPTY_ADOPTION_FORM = {
    prefUsiaAnak: '',
    prefJkAnak: '',
    prefStatusAnak: '',
    prefCatatanAnak: '',
    namaLengkap: '',
    nik: '',
    usia: '',
    whatsapp: '',
    statusNikah: '',
    pasanganNama: '',
    pasanganNik: '',
    pasanganSetuju: false,
    pekerjaan: '',
    pekerjaanCustom: '',
    penghasilan: '',
    tempatTinggal: '',
    alamat: '',
    kesiapanDokumen: 'Belum Lengkap',
    dokumenUploads: {},
    alasanAdopsi: '',
    setujuPrivasi: false,
    setujuPernyataan: false
};

// Pilihan preferensi anak di tahap 1 (tanpa opsi "Semua ...").
export const PREF_CHILD_AGE_VALUES = [
    'Kurang dari 12 Tahun',
    'Lebih dari 12 Tahun',
    'Di bawah 6 Tahun',
    '6 - 12 Tahun',
    'Di atas 12 Tahun',
    'Semua Usia'
];
export const PREF_CHILD_GENDER_VALUES = ['Laki-laki', 'Perempuan', 'Semua Jenis Kelamin'];
export const PREF_CHILD_STATUS_VALUES = ['Yatim Piatu', 'Yatim', 'Piatu', 'Dhuafa', 'Semua Status'];

const STATUS_NIKAH_ALLOWED = [
    ...STATUS_NIKAH_COTA_OPTIONS,
    'Belum menikah',
    'Sudah menikah kurang dari 5 tahun',
    'Sudah menikah lebih dari 5 tahun',
    'Janda / Duda (Orang Tua Tunggal)'
];

const DATA_URL_PATTERN = /^data:(image\/(jpeg|jpg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/i;

export function isValidNik(raw) {
    const nik = String(raw || '').trim();
    return /^\d{16}$/.test(nik) && !/^(\d)\1{15}$/.test(nik);
}

export function isValidWhatsapp(raw) {
    const digits = String(raw || '').replace(/\D/g, '');
    return digits.length >= 10 && digits.length <= 15;
}

export function isMarriedStatus(statusNikah) {
    const s = String(statusNikah || '').toLowerCase();
    return s.includes('menikah') && !s.includes('belum');
}

/**
 * Mengembalikan daftar kesalahan terstruktur: [{ field, message }].
 * `field` dipakai formulir untuk menandai kolom yang salah; `message` untuk
 * pesan di banner dan respons API.
 */
export function getAdoptionValidationErrors(app = {}) {
    const errors = [];
    const push = (field, message) => errors.push({ field, message });

    const prefUsia = String(app.prefUsiaAnak || app.usiaAnak || '').trim();
    if (!prefUsia) {
        push('prefUsiaAnak', 'Preferensi usia anak wajib dipilih.');
    } else if (!PREF_CHILD_AGE_VALUES.includes(prefUsia)) {
        push('prefUsiaAnak', 'Preferensi usia anak tidak valid. Pilih rentang usia dari daftar.');
    }

    const prefJk = String(app.prefJkAnak || '').trim();
    if (!prefJk) {
        push('prefJkAnak', 'Preferensi jenis kelamin anak wajib dipilih.');
    } else if (!PREF_CHILD_GENDER_VALUES.includes(prefJk)) {
        push('prefJkAnak', 'Preferensi jenis kelamin anak tidak valid.');
    }

    const prefStatus = String(app.prefStatusAnak || app.statusAnak || '').trim();
    if (!prefStatus) {
        push('prefStatusAnak', 'Preferensi status anak wajib dipilih.');
    } else if (!PREF_CHILD_STATUS_VALUES.includes(prefStatus)) {
        push('prefStatusAnak', 'Preferensi status anak tidak valid.');
    }

    const nama = String(app.namaLengkap || '').trim();
    if (nama.length < 3 || !/[a-zA-Z]/.test(nama)) {
        push('namaLengkap', 'Nama perwakilan orang tua minimal 3 huruf.');
    } else if (nama.length > 120) {
        push('namaLengkap', 'Nama perwakilan orang tua maksimal 120 karakter.');
    }

    if (!isValidNik(app.nik)) {
        push('nik', 'NIK harus 16 digit angka yang valid (bukan angka berulang).');
    }

    const usia = Number(app.usia);
    if (!app.usia || !Number.isFinite(usia) || usia <= 0) {
        push('usia', 'Usia calon orang tua angkat wajib diisi.');
    }

    if (!isValidWhatsapp(app.whatsapp)) {
        push('whatsapp', 'Nomor WhatsApp wajib diisi dengan 10-15 digit angka.');
    }

    const statusNikah = String(app.statusNikah || '').trim();
    if (!STATUS_NIKAH_ALLOWED.includes(statusNikah)) {
        push('statusNikah', 'Status pernikahan wajib dipilih.');
    }

    const hasPasanganInput =
        String(app.pasanganNama || '').trim() ||
        String(app.pasanganNik || '').trim() ||
        app.pasanganSetuju;
    if (isMarriedStatus(statusNikah) && hasPasanganInput) {
        const pasanganNama = String(app.pasanganNama || '').trim();
        if (pasanganNama.length < 3 || !/[a-zA-Z]/.test(pasanganNama)) {
            push('pasanganNama', 'Nama pasangan (suami/istri) wajib diisi minimal 3 huruf.');
        }
        if (!isValidNik(app.pasanganNik)) {
            push('pasanganNik', 'NIK pasangan harus 16 digit angka yang valid.');
        } else if (String(app.pasanganNik || '').trim() === String(app.nik || '').trim()) {
            push('pasanganNik', 'NIK pasangan tidak boleh sama dengan NIK pemohon.');
        }
        if (!app.pasanganSetuju) {
            push('pasanganSetuju', 'Persetujuan pasangan (suami/istri) wajib dicentang.');
        }
    }

    const pekerjaan = String(app.pekerjaan || '').trim();
    if (!pekerjaan) {
        push('pekerjaan', 'Pekerjaan wajib dipilih.');
    } else if (pekerjaan === 'Lainnya') {
        const custom = String(app.pekerjaanCustom || '').trim();
        if (custom.length < 2) {
            push('pekerjaanCustom', 'Tuliskan pekerjaan Anda (minimal 2 karakter).');
        } else if (!/[a-zA-Z]/.test(custom)) {
            push('pekerjaanCustom', 'Tuliskan nama pekerjaan dengan huruf.');
        }
    }

    if (!String(app.penghasilan || '').trim()) {
        push('penghasilan', 'Penghasilan bulanan wajib dipilih.');
    }

    if (!String(app.tempatTinggal || '').trim()) {
        push('tempatTinggal', 'Status tempat tinggal wajib dipilih.');
    }

    if (!String(app.alamat || '').trim()) {
        push('alamat', 'Alamat domisili wajib diisi.');
    }

    if (!String(app.alasanAdopsi || '').trim()) {
        push('alasanAdopsi', 'Alasan mengajukan adopsi wajib diisi.');
    }

    if (!app.setujuPrivasi) {
        push('setujuPrivasi', 'Persetujuan pengolahan data pribadi wajib dicentang.');
    }
    if (!app.setujuPernyataan) {
        push('setujuPernyataan', 'Pernyataan kebenaran data wajib dicentang.');
    }

    const uploads = app.dokumenUploads || {};
    const seen = new Set();
    for (const doc of ADOPTION_DOCUMENTS) {
        const file = uploads?.[doc.key];
        const url = typeof file?.dataUrl === 'string' ? file.dataUrl : '';
        if (!url) {
            continue;
        }
        if (!DATA_URL_PATTERN.test(url)) {
            push('dokumenUploads', `Format berkas ${doc.label} tidak valid (harus gambar JPG/PNG/WEBP atau PDF).`);
            continue;
        }
        if (seen.has(url)) {
            push(
                'dokumenUploads',
                `Berkas ${doc.label} sama dengan dokumen lain. Unggah berkas yang berbeda untuk setiap persyaratan.`
            );
        }
        seen.add(url);
    }

    return errors;
}

/**
 * Mengembalikan array pesan kesalahan (kosong = valid).
 */
export function validateAdoptionApplication(app = {}) {
    return getAdoptionValidationErrors(app).map((err) => err.message);
}

/**
 * Ambil hanya field yang dikenal dan aman disimpan (mencegah field liar dari klien).
 */
export function sanitizeAdoptionApplication(raw = {}) {
    const pickString = (key, maxLen = 4000) => String(raw?.[key] ?? '').slice(0, maxLen);

    const uploads = {};
    const rawUploads = raw?.dokumenUploads && typeof raw.dokumenUploads === 'object' ? raw.dokumenUploads : {};
    for (const doc of ADOPTION_DOCUMENTS) {
        const file = rawUploads[doc.key];
        if (!file || typeof file !== 'object' || typeof file.dataUrl !== 'string' || !file.dataUrl) continue;
        uploads[doc.key] = {
            name: String(file.name || '').slice(0, 200),
            type: String(file.type || '').slice(0, 100),
            size: Number(file.size) || 0,
            uploadedAt: String(file.uploadedAt || '').slice(0, 40),
            dataUrl: file.dataUrl
        };
    }

    const clean = {
        id: pickString('id', 64),
        userId: pickString('userId', 120),
        submittedBy: pickString('submittedBy', 120),
        createdAt: pickString('createdAt', 40),
        prefUsiaAnak: pickString('prefUsiaAnak', 80),
        prefJkAnak: pickString('prefJkAnak', 80),
        prefStatusAnak: pickString('prefStatusAnak', 80),
        prefCatatanAnak: pickString('prefCatatanAnak', 1000),
        namaLengkap: pickString('namaLengkap', 120),
        nik: pickString('nik', 20),
        usia: raw?.usia === '' || raw?.usia === null || raw?.usia === undefined ? '' : Number(raw.usia) || '',
        whatsapp: pickString('whatsapp', 20),
        statusNikah: pickString('statusNikah', 80),
        pasanganNama: pickString('pasanganNama', 120),
        pasanganNik: pickString('pasanganNik', 20),
        pasanganSetuju: Boolean(raw?.pasanganSetuju),
        pekerjaan: pickString('pekerjaan', 120),
        pekerjaanCustom: pickString('pekerjaanCustom', 120),
        penghasilan: pickString('penghasilan', 120),
        tempatTinggal: pickString('tempatTinggal', 120),
        alamat: pickString('alamat', 300),
        alasanAdopsi: pickString('alasanAdopsi', 1000),
        setujuPrivasi: Boolean(raw?.setujuPrivasi),
        setujuPernyataan: Boolean(raw?.setujuPernyataan),
        dokumenUploads: uploads,
        usiaAnak: pickString('usiaAnak', 80),
        statusAnak: pickString('statusAnak', 80),
        pekerjaanFinal: pickString('pekerjaanFinal', 120),
        tempatTinggalFinal: pickString('tempatTinggalFinal', 120),
        alasanAdopsiFinal: pickString('alasanAdopsiFinal', 1000)
    };

    if (clean.pekerjaan === 'Lainnya') {
        clean.pekerjaanFinal = clean.pekerjaanCustom || 'Lainnya';
    } else if (clean.pekerjaan) {
        clean.pekerjaanFinal = clean.pekerjaan;
    }
    if (!clean.tempatTinggalFinal) clean.tempatTinggalFinal = clean.tempatTinggal;
    if (!clean.alasanAdopsiFinal) clean.alasanAdopsiFinal = clean.alasanAdopsi;
    if (!clean.usiaAnak) clean.usiaAnak = clean.prefUsiaAnak;
    if (!clean.statusAnak) clean.statusAnak = clean.prefStatusAnak;

    return clean;
}

/**
 * Salinan pengajuan tanpa lampiran dokumen (untuk audit log / riwayat agar
 * data berkas pribadi tidak ikut tersimpan berulang di riwayat).
 */
export function stripAdoptionDocuments(app = {}) {
    if (!app || typeof app !== 'object') return app;
    const clone = { ...app };
    if (clone.dokumenUploads && typeof clone.dokumenUploads === 'object') {
        const summary = {};
        for (const [key, file] of Object.entries(clone.dokumenUploads)) {
            if (!file) continue;
            summary[key] = {
                name: file.name || '',
                type: file.type || '',
                size: file.size || 0,
                uploadedAt: file.uploadedAt || ''
            };
        }
        clone.dokumenUploads = summary;
    }
    return clone;
}
