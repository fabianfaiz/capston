// Daftar dokumen persyaratan adopsi yang diunggah pemohon pada halaman publik
// dan ditampilkan kembali di Dashboard Admin (menu Pengajuan Adopsi).
export const ADOPTION_DOCUMENTS = [
    { key: 'ktp', label: 'KTP Perwakilan Orang Tua' },
    { key: 'kk', label: 'Kartu Keluarga (KK)' },
    { key: 'aktaNikah', label: 'Akta / Surat Nikah' },
    { key: 'suratSehat', label: 'Surat Keterangan Sehat' },
    { key: 'skck', label: 'SKCK (Surat Keterangan Catatan Kepolisian)' },
    { key: 'slipGaji', label: 'Slip Gaji / Bukti Penghasilan' }
];

export function getUploadedDocuments(app) {
    const uploads = app?.dokumenUploads || {};
    return ADOPTION_DOCUMENTS.map((doc) => ({
        ...doc,
        file: uploads[doc.key]?.dataUrl ? uploads[doc.key] : null
    }));
}

export function countUploadedDocuments(app) {
    return getUploadedDocuments(app).filter((doc) => !!doc.file).length;
}
