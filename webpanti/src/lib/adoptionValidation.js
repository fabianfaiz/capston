// Validasi & normalisasi pengajuan adopsi — dipakai bersama oleh formulir publik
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

const DATA_URL_PATTERN = /^data:(image\/(jpeg|jpg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/i;

export function isValidNik(raw) {
    const nik = String(raw || '').trim();
    return /^\d{16}$/.test(nik) && !/^(\d)\1{15}$/.test(nik);
}

export function isValidWhatsapp(raw) {
    return /^08\d{8,12}$/.test(String(raw || '').trim());
}

export function isMarriedStatus(statusNikah) {
    return String(statusNikah || '').startsWith('Menikah');
}

/**
 * Mengembalikan array pesan kesalahan (kosong = valid).
 */
export function validateAdoptionApplication(app = {}) {
    const errors = [];

    if (!String(app.prefUsiaAnak || app.usiaAnak || '').trim()) {
        errors.push('Preferensi rentang usia anak wajib dipilih.');
    }
    if (!String(app.prefJkAnak || '').trim()) {
        errors.push('Preferensi jenis kelamin anak wajib dipilih.');
    }
    if (!String(app.prefStatusAnak || app.statusAnak || '').trim()) {
        errors.push('Preferensi status anak wajib dipilih.');
    }

    const nama = String(app.namaLengkap || '').trim();
    if (nama.length < 3 || !/[a-zA-Z]/.test(nama)) {
        errors.push('Nama perwakilan orang tua minimal 3 huruf.');
    } else if (nama.length > 120) {
        errors.push('Nama perwakilan orang tua maksimal 120 karakter.');
    }

    if (!isValidNik(app.nik)) {
        errors.push('NIK harus 16 digit angka yang valid (bukan angka berulang).');
    }

    const usia = Number(app.usia);
    if (!Number.isFinite(usia) || usia < 30 || usia > 55) {
        errors.push('Usia calon orang tua angkat wajib 30–55 tahun sesuai PP No. 54/2007 Pasal 13.');
    }

    if (!isValidWhatsapp(app.whatsapp)) {
        errors.push('Nomor WhatsApp harus diawali 08 dan terdiri dari 10–14 digit angka.');
    }

    const statusNikah = String(app.statusNikah || '').trim();
    if (!STATUS_NIKAH_COTA_OPTIONS.includes(statusNikah)) {
        errors.push('Status pernikahan wajib dipilih.');
    }

    if (isMarriedStatus(statusNikah)) {
        if (String(app.pasanganNama || '').trim().length < 3) {
            errors.push('Nama pasangan (suami/istri) wajib diisi.');
        }
        if (!isValidNik(app.pasanganNik)) {
            errors.push('NIK pasangan harus 16 digit angka yang valid.');
        }
        if (!app.pasanganSetuju) {
            errors.push('Persetujuan pasangan (suami/istri) wajib dicentang.');
        }
    }

    const pekerjaan = String(app.pekerjaan || '').trim();
    if (!pekerjaan) {
        errors.push('Pekerjaan wajib dipilih.');
    } else if (pekerjaan === 'Lainnya' && String(app.pekerjaanCustom || '').trim().length < 2) {
        errors.push('Tuliskan pekerjaan Anda.');
    }

    if (!String(app.penghasilan || '').trim()) {
        errors.push('Penghasilan bulanan wajib dipilih.');
    }

    if (!String(app.tempatTinggal || '').trim()) {
        errors.push('Status tempat tinggal wajib dipilih.');
    }

    if (String(app.alamat || '').trim().length < 10) {
        errors.push('Alamat domisili lengkap minimal 10 karakter.');
    }

    if (String(app.alasanAdopsi || '').trim().length < 30) {
        errors.push('Alasan mengajukan adopsi minimal 30 karakter.');
    }

    if (!app.setujuPrivasi || !app.setujuPernyataan) {
        errors.push('Kedua pernyataan persetujuan wajib dicentang.');
    }

    const uploads = app.dokumenUploads || {};
    const seen = new Set();
    for (const doc of ADOPTION_DOCUMENTS) {
        const file = uploads?.[doc.key];
        const url = typeof file?.dataUrl === 'string' ? file.dataUrl : '';
        if (!url) {
            errors.push(`Dokumen ${doc.label} wajib diunggah.`);
            continue;
        }
        if (!DATA_URL_PATTERN.test(url)) {
            errors.push(`Format berkas ${doc.label} tidak valid (harus gambar JPG/PNG/WEBP atau PDF).`);
            continue;
        }
        if (seen.has(url)) {
            errors.push(`Berkas ${doc.label} sama dengan dokumen lain. Unggah berkas yang berbeda untuk setiap persyaratan.`);
        }
        seen.add(url);
    }

    return errors;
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
 * data berkas pribadi tidak ikut tersimpan berulang di localStorage).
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
