import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    ArrowLeftIcon,
    ArrowUpTrayIcon,
    CheckCircleIcon,
    DocumentTextIcon,
    TrashIcon,
    XCircleIcon,
    ClockIcon,
    ShieldCheckIcon
} from '@heroicons/react/24/outline';
import AuthGateModal, { isDonorLoggedIn } from './AuthGateModal';
import { ADOPTION_DOCUMENTS } from '../lib/adoptionDocs';
import { evaluateCotaApplication, STATUS_NIKAH_COTA_OPTIONS } from '../lib/adoptionAssessment';
import {
    EMPTY_ADOPTION_FORM,
    getDecisionLabel,
    isMarriedStatus,
    stripAdoptionDocuments,
    validateAdoptionApplication
} from '../lib/adoptionValidation';
import {
    fetchAdoptionByUser,
    submitAdoptionApplication
} from '../lib/adoptionApi';
import { logHistory } from '../lib/history';

const STEPS = [
    { id: 1, title: 'Preferensi Anak' },
    { id: 2, title: 'Data Pemohon & Dokumen' }
];

// Batas ukuran berkas yang diunggah agar aman terhadap kuota penyimpanan.
const MAX_PDF_BYTES = 1.5 * 1024 * 1024; // PDF maks. 1,5 MB per berkas
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // gambar besar akan dikompres otomatis
const MAX_TOTAL_CHARS = 3.6 * 1024 * 1024; // total data URL seluruh dokumen

const getSessionUser = () => {
    try {
        return JSON.parse(localStorage.getItem('assholihin_auth_session') || 'null');
    } catch {
        return null;
    }
};

const getUserId = (user) => String(user?.id || user?.email || user?.whatsapp || '').trim();

const makeInitialForm = () => ({
    ...EMPTY_ADOPTION_FORM,
    prefUsiaAnak: '',
    prefJkAnak: '',
    prefStatusAnak: '',
    dokumenUploads: {}
});

const readFileAsDataUrl = (file) =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca berkas'));
        reader.readAsDataURL(file);
    });

// Kompres foto dokumen (KTP/KK/SKCK dsb.) agar muat disimpan dan tetap terbaca.
const compressImageFile = async (file) => {
    const raw = await readFileAsDataUrl(file);
    try {
        const img = await new Promise((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = reject;
            el.src = raw;
        });
        const maxDim = 1000;
        const width = img.naturalWidth || img.width || maxDim;
        const height = img.naturalHeight || img.height || maxDim;
        const scale = Math.min(1, maxDim / Math.max(width, height));
        const targetW = Math.max(1, Math.round(width * scale));
        const targetH = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return raw;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        return canvas.toDataURL('image/jpeg', 0.72);
    } catch {
        return raw;
    }
};

function AdoptionForm() {
    const [step, setStep] = useState(1);
    const [stepError, setStepError] = useState('');
    const [uploadingDoc, setUploadingDoc] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [forceNew, setForceNew] = useState(false);
    const apiModeRef = useRef(false);
    const [userId, setUserId] = useState(() => getUserId(getSessionUser()));
    const [existingApp, setExistingApp] = useState(null);

    const [form, setForm] = useState(makeInitialForm);

    // Ambil pengajuan milik akun yang sedang login (TiDB via API; fallback localStorage saat dev lokal).
    useEffect(() => {
        let active = true;
        const user = getSessionUser();
        const uid = getUserId(user);
        setUserId(uid);

        const loadFromLocal = () => {
            try {
                const list = JSON.parse(localStorage.getItem('assholihin_adoption_applications') || '[]');
                const mine = Array.isArray(list)
                    ? list.filter((a) => a && uid && String(a.userId || '') === uid)
                    : [];
                mine.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
                if (active) setExistingApp(mine[0] || null);
            } catch {
                if (active) setExistingApp(null);
            }
        };

        const load = async () => {
            if (!uid) {
                if (active) setExistingApp(null);
                return;
            }
            const res = await fetchAdoptionByUser(uid);
            if (!active) return;
            if (res.ok && Array.isArray(res.data)) {
                apiModeRef.current = true;
                setExistingApp(res.data[0] || null);
                return;
            }
            apiModeRef.current = false;
            loadFromLocal();
        };

        load();

        const syncLocal = () => {
            if (!apiModeRef.current) loadFromLocal();
        };
        window.addEventListener('storage', syncLocal);
        window.addEventListener('assholihin-data-updated', syncLocal);
        return () => {
            active = false;
            window.removeEventListener('storage', syncLocal);
            window.removeEventListener('assholihin-data-updated', syncLocal);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const validateStep1 = () => {
        if (!form.prefUsiaAnak) return 'Pilih preferensi rentang usia anak.';
        if (!form.prefJkAnak) return 'Pilih preferensi jenis kelamin anak.';
        if (!form.prefStatusAnak) return 'Pilih preferensi status anak.';
        return '';
    };

    const handleNextStep = () => {
        const err = validateStep1();
        if (err) {
            setStepError(err);
            return;
        }
        setStepError('');
        setStep(2);
    };

    const handleDocumentUpload = async (doc, file) => {
        if (!file) return;
        const isImage = String(file.type || '').startsWith('image/');
        const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
        if (!isImage && !isPdf) {
            setStepError(`Format berkas ${doc.label} harus berupa gambar (JPG/PNG/WEBP) atau PDF.`);
            return;
        }
        if (isPdf && file.size > MAX_PDF_BYTES) {
            setStepError(`Ukuran PDF ${doc.label} maksimal 1,5 MB.`);
            return;
        }
        if (isImage && file.size > MAX_IMAGE_BYTES) {
            setStepError(`Ukuran gambar ${doc.label} maksimal 10 MB.`);
            return;
        }

        setUploadingDoc(doc.key);
        setStepError('');
        try {
            const dataUrl = isImage ? await compressImageFile(file) : await readFileAsDataUrl(file);

            const duplicate = ADOPTION_DOCUMENTS.find(
                (d) => d.key !== doc.key && form.dokumenUploads?.[d.key]?.dataUrl === dataUrl
            );
            if (duplicate) {
                setStepError(
                    `Berkas yang dipilih sama dengan ${duplicate.label}. Setiap dokumen wajib memakai berkas yang berbeda.`
                );
                return;
            }

            const otherChars = ADOPTION_DOCUMENTS.filter((d) => d.key !== doc.key).reduce(
                (total, d) => total + (form.dokumenUploads?.[d.key]?.dataUrl?.length || 0),
                0
            );
            if (otherChars + dataUrl.length > MAX_TOTAL_CHARS) {
                setStepError(
                    'Total ukuran seluruh dokumen terlalu besar. Gunakan berkas yang lebih kecil atau unggah PDF di bawah 1,5 MB.'
                );
                return;
            }

            const uploaded = {
                name: file.name || `${doc.key}.${isPdf ? 'pdf' : 'jpg'}`,
                type: isPdf ? 'application/pdf' : 'image/jpeg',
                size: file.size,
                uploadedAt: new Date().toISOString(),
                dataUrl
            };
            setForm((prev) => ({
                ...prev,
                dokumenUploads: { ...(prev.dokumenUploads || {}), [doc.key]: uploaded }
            }));
        } catch {
            setStepError(`Gagal membaca berkas ${doc.label}. Silakan coba lagi.`);
        } finally {
            setUploadingDoc('');
        }
    };

    const handleRemoveDocument = (key) => {
        setForm((prev) => {
            const next = { ...(prev.dokumenUploads || {}) };
            delete next[key];
            return { ...prev, dokumenUploads: next };
        });
    };

    const handleStatusNikahChange = (value) => {
        setForm((prev) => ({
            ...prev,
            statusNikah: value,
            ...(isMarriedStatus(value)
                ? {}
                : { pasanganNama: '', pasanganNik: '', pasanganSetuju: false })
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submitting) return;

        if (!form.namaLengkap.trim() || !form.nik || !form.whatsapp || !form.statusNikah || !form.alamat.trim() || !form.alasanAdopsi.trim()) {
            setStepError('Pastikan Nama, NIK, WhatsApp, Status Pernikahan, Alamat, dan Alasan sudah terisi lengkap.');
            return;
        }
        if (!form.setujuPrivasi || !form.setujuPernyataan) {
            setStepError('Harap centang kedua pernyataan persetujuan terlebih dahulu.');
            return;
        }
        if (uploadingDoc) {
            setStepError('Tunggu proses unggah dokumen selesai terlebih dahulu.');
            return;
        }

        const activeUserId = userId || getUserId(getSessionUser());
        if (!activeUserId) {
            setStepError('Sesi akun tidak ditemukan. Silakan masuk kembali.');
            return;
        }

        const uploadedCount = ADOPTION_DOCUMENTS.filter((doc) => form.dokumenUploads?.[doc.key]?.dataUrl).length;
        const autoKesiapanDokumen =
            uploadedCount === ADOPTION_DOCUMENTS.length
                ? 'Lengkap (KTP, KK, Akta Nikah, Surat Sehat, SKCK, Slip Gaji)'
                : uploadedCount > 0
                ? `Sebagian (${uploadedCount}/${ADOPTION_DOCUMENTS.length} berkas terunggah)`
                : 'Belum Lengkap';

        const payload = {
            id: `COTA-${Date.now()}`,
            userId: activeUserId,
            submittedBy: activeUserId,
            ...form,
            kesiapanDokumen: autoKesiapanDokumen,
            // Field kompatibilitas untuk tampilan/pencocokan lama
            usiaAnak: form.prefUsiaAnak,
            statusAnak: form.prefStatusAnak,
            pekerjaanFinal:
                form.pekerjaan === 'Lainnya' ? form.pekerjaanCustom.trim() || 'Lainnya' : form.pekerjaan,
            tempatTinggalFinal: form.tempatTinggal,
            alasanAdopsiFinal: form.alasanAdopsi,
            createdAt: new Date().toISOString()
        };

        // Validasi yang sama juga dijalankan di server (api/adoption.js).
        const errors = validateAdoptionApplication(payload);
        if (errors.length > 0) {
            setStepError(errors[0]);
            return;
        }

        setStepError('');
        setSubmitting(true);

        try {
            // 1) Coba kirim ke server (TiDB) — skor & keputusan dihitung di server.
            const res = await submitAdoptionApplication(payload, activeUserId);
            if (res.ok && res.data) {
                setExistingApp(res.data);
                setForceNew(false);
                apiModeRef.current = true;
                logHistory({
                    entity: 'adopsi',
                    action: 'tambah',
                    entityId: res.data.id,
                    summary: `Pengajuan adopsi COTA baru a.n. ${res.data.namaLengkap || '-'} dari halaman publik`,
                    after: stripAdoptionDocuments(res.data),
                    actor: 'Pemohon (Publik)'
                });
                return;
            }

            // 2) Jika API tidak tersedia (mis. dev lokal tanpa serverless), pakai fallback localStorage.
            if (!res.unavailable) {
                setStepError(res.error || 'Pengajuan gagal dikirim. Silakan periksa kembali data Anda.');
                return;
            }

            // Fallback: tolak pengajuan ganda jika akun sudah punya pengajuan DITERIMA
            let existing = [];
            try {
                existing = JSON.parse(localStorage.getItem('assholihin_adoption_applications') || '[]');
            } catch {
                existing = [];
            }
            const list = Array.isArray(existing) ? existing : [];
            const mine = list.filter((a) => a && String(a.userId || '') === activeUserId);
            if (mine.some((a) => a.status === 'DITERIMA')) {
                setStepError('Akun ini sudah memiliki pengajuan yang lolos pra-skrining. Pengajuan baru tidak dapat dikirim ulang.');
                return;
            }

            const assessment = evaluateCotaApplication(payload);
            payload.status = assessment.decision;
            payload.autoScore = assessment.score;
            payload.evaluatedAt = new Date().toISOString();

            try {
                localStorage.setItem(
                    'assholihin_adoption_applications',
                    JSON.stringify([payload, ...list])
                );
            } catch {
                setStepError(
                    'Pengajuan gagal disimpan karena ukuran dokumen melebihi kapasitas penyimpanan browser. Kurangi ukuran/hapus beberapa berkas lalu kirim ulang.'
                );
                return;
            }

            logHistory({
                entity: 'adopsi',
                action: 'tambah',
                entityId: payload.id,
                summary: `Pengajuan adopsi COTA baru a.n. ${payload.namaLengkap || '-'} dari halaman publik`,
                after: stripAdoptionDocuments(payload),
                actor: 'Pemohon (Publik)'
            });
            window.dispatchEvent(new Event('assholihin-data-updated'));
            setExistingApp(payload);
            setForceNew(false);
        } finally {
            setSubmitting(false);
        }
    };

    const handleNewApplication = () => {
        setForm(makeInitialForm());
        setStep(1);
        setStepError('');
        setForceNew(true);
    };

    const showStatusCard = !forceNew && existingApp && ['MENUNGGU_VERIFIKASI', 'DITERIMA', 'DITOLAK'].includes(existingApp.status);
    const decisionLabel = existingApp ? getDecisionLabel(existingApp.status) : '';

    return (
        <div className="min-h-screen bg-slate-50 text-slate-800">
            <header className="sticky top-0 z-30 bg-white border-b border-slate-200/80">
                <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
                    <Link
                        to="/"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-primary transition-colors"
                    >
                        <ArrowLeftIcon className="w-4 h-4" />
                        <span>Kembali ke Beranda</span>
                    </Link>
                    <span className="text-xs font-bold text-primary uppercase tracking-wider">
                        Pengajuan Adopsi Online
                    </span>
                </div>
            </header>

            <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
                {showStatusCard ? (
                    <div
                        className={`bg-white rounded-2xl border p-8 sm:p-10 text-center shadow-card space-y-4 ${
                            existingApp.status === 'DITERIMA'
                                ? 'border-emerald-200'
                                : existingApp.status === 'DITOLAK'
                                ? 'border-rose-200'
                                : 'border-amber-200'
                        }`}
                    >
                        <div
                            className={`w-14 h-14 rounded-full flex items-center justify-center mx-auto ${
                                existingApp.status === 'DITERIMA'
                                    ? 'bg-emerald-50 text-emerald-600'
                                    : existingApp.status === 'DITOLAK'
                                    ? 'bg-rose-50 text-rose-600'
                                    : 'bg-amber-50 text-amber-600'
                            }`}
                        >
                            {existingApp.status === 'DITERIMA' ? (
                                <CheckCircleIcon className="w-8 h-8" />
                            ) : existingApp.status === 'DITOLAK' ? (
                                <XCircleIcon className="w-8 h-8" />
                            ) : (
                                <ClockIcon className="w-8 h-8" />
                            )}
                        </div>

                        <span
                            className={`inline-block px-3.5 py-1 rounded-full border text-xs font-bold ${
                                existingApp.status === 'DITERIMA'
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                    : existingApp.status === 'DITOLAK'
                                    ? 'bg-rose-50 border-rose-200 text-rose-700'
                                    : 'bg-amber-50 border-amber-200 text-amber-700'
                            }`}
                        >
                            Status: {decisionLabel}
                        </span>

                        <h1 className="text-2xl font-heading font-bold text-slate-900">
                            {existingApp.status === 'DITERIMA'
                                ? 'Pengajuan Adopsi Anda Lolos Pra-Skrining'
                                : existingApp.status === 'DITOLAK'
                                ? 'Mohon Maaf, Pengajuan Adopsi Belum Lolos Pra-Skrining'
                                : 'Pengajuan Anda Masih Dalam Proses Peninjauan'}
                        </h1>

                        <p className="text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
                            {existingApp.status === 'DITERIMA' ? (
                                <>
                                    Pengajuan atas nama <strong>{existingApp.namaLengkap}</strong> ({existingApp.id}) telah <strong>LOLOS PRA-SKRINING</strong> berdasarkan penilaian otomatis formulir dan dapat dilanjutkan ke tahap verifikasi berkas, Home Visit, dan Dinas Sosial. Tim kami akan menghubungi Anda melalui WhatsApp ({existingApp.whatsapp}).
                                </>
                            ) : existingApp.status === 'DITOLAK' ? (
                                <>
                                    Pengajuan atas nama <strong>{existingApp.namaLengkap}</strong> ({existingApp.id}) dinyatakan <strong>DITOLAK PRA-SKRINING</strong> karena skor kelayakan belum mencapai ambang batas. Anda dapat memperbaiki data dan mengajukan kembali.
                                </>
                            ) : (
                                <>
                                    Pengajuan atas nama <strong>{existingApp.namaLengkap}</strong> ({existingApp.id}) sedang dalam proses verifikasi oleh pihak Panti Asuhan As-Sholihin. Hasil keputusan akan tampil di halaman ini serta dikirim melalui WhatsApp ({existingApp.whatsapp}).
                                </>
                            )}
                        </p>

                        {typeof existingApp.autoScore === 'number' && (
                            <p className="text-xs font-semibold text-slate-600">
                                Skor kelayakan formulir: <span className="text-primary">{existingApp.autoScore}%</span> (ambang batas 75%)
                            </p>
                        )}

                        <p className="text-[11px] text-slate-500 max-w-lg mx-auto leading-relaxed">
                            Pra-skrining ini dihitung otomatis oleh sistem berdasarkan data formulir. Keputusan akhir pengangkatan anak tetap berada pada Dinas Sosial, Tim Pertimbangan Perizinan Pengangkatan Anak (PIPA), dan Pengadilan.
                        </p>

                        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                            <Link to="/" className="btn-primary text-xs py-2.5 px-5 inline-flex">
                                Kembali ke Halaman Utama
                            </Link>
                            {existingApp.status === 'DITOLAK' && (
                                <button
                                    type="button"
                                    onClick={handleNewApplication}
                                    className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                    Ajukan Permohonan Baru
                                </button>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-card overflow-hidden">
                        <div className="p-6 sm:p-8 border-b border-slate-100 bg-gradient-to-r from-white to-mint/40 space-y-5">
                            <div>
                                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-primary mb-2">
                                    <ShieldCheckIcon className="w-4 h-4" />
                                    <span>Pra-Skrining PP No. 54/2007 &amp; Permensos 110/HUK/2009</span>
                                </div>
                                <h1 className="text-xl sm:text-2xl font-heading font-bold text-slate-900">
                                    Formulir Pengajuan Adopsi Anak
                                </h1>
                                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                                    Lengkapi setiap langkah secara berurutan. Semua kolom bertanda <span className="text-rose-500">*</span> wajib diisi; data tidak boleh dikosongkan atau dilewati.
                                </p>
                            </div>

                            {/* 2-Step Indicator (Locked until completed) */}
                            <div className="grid grid-cols-2 gap-3">
                                {STEPS.map((s) => (
                                    <div
                                        key={s.id}
                                        className={`px-4 py-2.5 rounded-xl border text-xs ${
                                            step === s.id
                                                ? 'bg-emerald-50 border-emerald-300 text-primary font-bold'
                                                : step > s.id
                                                ? 'bg-white border-emerald-200 text-emerald-700 font-semibold'
                                                : 'bg-slate-50 border-slate-200 text-slate-400'
                                        }`}
                                    >
                                        <span className="block text-[10px] uppercase opacity-75">Langkah {s.id}</span>
                                        <span>{s.title}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6" noValidate>
                            {stepError && (
                                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                                    {stepError}
                                </div>
                            )}

                            {/* STEP 1: PREFERENSI ANAK */}
                            {step === 1 && (
                                <div className="space-y-4">
                                    <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-xs text-emerald-900 leading-relaxed">
                                        Demi privasi dan perlindungan anak, pemohon cukup mengisi <strong>preferensi umum</strong>. Pencocokan dengan data asli anak dilakukan secara otomatis oleh tim admin setelah pengajuan dinilai.
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                Preferensi Rentang Usia Anak <span className="text-rose-500">*</span>
                                            </label>
                                            <select
                                                required
                                                value={form.prefUsiaAnak}
                                                onChange={(e) => setForm({ ...form, prefUsiaAnak: e.target.value })}
                                                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                                            >
                                                <option value="" disabled>Pilih rentang usia</option>
                                                <option value="Di bawah 6 Tahun">Di bawah 6 Tahun</option>
                                                <option value="6 - 12 Tahun">6 - 12 Tahun</option>
                                                <option value="Di atas 12 Tahun">Di atas 12 Tahun</option>
                                                <option value="Semua Usia">Semua Usia</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                Preferensi Jenis Kelamin <span className="text-rose-500">*</span>
                                            </label>
                                            <select
                                                required
                                                value={form.prefJkAnak}
                                                onChange={(e) => setForm({ ...form, prefJkAnak: e.target.value })}
                                                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                                            >
                                                <option value="" disabled>Pilih jenis kelamin</option>
                                                <option value="Semua Jenis Kelamin">Semua Jenis Kelamin</option>
                                                <option value="Laki-laki">Laki-laki</option>
                                                <option value="Perempuan">Perempuan</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                Preferensi Status Anak <span className="text-rose-500">*</span>
                                            </label>
                                            <select
                                                required
                                                value={form.prefStatusAnak}
                                                onChange={(e) => setForm({ ...form, prefStatusAnak: e.target.value })}
                                                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                                            >
                                                <option value="" disabled>Pilih status anak</option>
                                                <option value="Yatim Piatu">Yatim Piatu</option>
                                                <option value="Yatim">Yatim</option>
                                                <option value="Piatu">Piatu</option>
                                                <option value="Dhuafa">Dhuafa</option>
                                                <option value="Semua Status">Semua Status</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                                            Catatan / Harapan Tambahan (Opsional)
                                        </label>
                                        <textarea
                                            rows="3"
                                            value={form.prefCatatanAnak}
                                            onChange={(e) => setForm({ ...form, prefCatatanAnak: e.target.value })}
                                            placeholder="Contoh: Bersedia menerima anak dengan kebutuhan khusus, atau berharap mendampingi pendidikan hingga perguruan tinggi..."
                                            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
                                        />
                                    </div>
                                </div>
                            )}

                            {/* STEP 2: IDENTITAS PERWAKILAN ORANG TUA & DOKUMEN */}
                            {step === 2 && (
                                <div className="space-y-4">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Perwakilan Orang Tua <span className="text-rose-500">*</span></label>
                                            <input
                                                type="text"
                                                required
                                                minLength={3}
                                                maxLength={120}
                                                value={form.namaLengkap}
                                                onChange={(e) => setForm({ ...form, namaLengkap: e.target.value })}
                                                placeholder="Sesuai KTP"
                                                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">NIK <span className="text-rose-500">*</span></label>
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                maxLength={16}
                                                required
                                                value={form.nik}
                                                onChange={(e) => setForm({ ...form, nik: e.target.value.replace(/\D/g, '').slice(0, 16) })}
                                                placeholder="3517xxxxxxxxxxxx"
                                                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">Usia Perwakilan <span className="text-rose-500">*</span></label>
                                            <input
                                                type="number"
                                                min="30"
                                                max="55"
                                                required
                                                value={form.usia}
                                                onChange={(e) => setForm({ ...form, usia: e.target.value })}
                                                placeholder="30–55"
                                                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
                                            />
                                            <p className="text-[11px] text-slate-500 mt-1">
                                                Sesuai PP No. 54/2007 Pasal 13: usia calon orang tua angkat 30–55 tahun.
                                            </p>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">No. WhatsApp Aktif <span className="text-rose-500">*</span></label>
                                            <input
                                                type="tel"
                                                inputMode="numeric"
                                                maxLength={14}
                                                required
                                                value={form.whatsapp}
                                                onChange={(e) => setForm({ ...form, whatsapp: e.target.value.replace(/\D/g, '').slice(0, 14) })}
                                                placeholder="0812xxxxxxxx"
                                                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                                            />
                                            <p className="text-[11px] text-slate-500 mt-1">Diawali 08, 10–14 digit angka.</p>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                Status Pernikahan <span className="text-rose-500">*</span>
                                            </label>
                                            <select
                                                required
                                                value={form.statusNikah}
                                                onChange={(e) => handleStatusNikahChange(e.target.value)}
                                                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                                            >
                                                <option value="" disabled>
                                                    Pilih status pernikahan
                                                </option>
                                                {STATUS_NIKAH_COTA_OPTIONS.map((opt) => (
                                                    <option key={opt} value={opt}>
                                                        {opt}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">Pekerjaan <span className="text-rose-500">*</span></label>
                                            <select
                                                required
                                                value={form.pekerjaan}
                                                onChange={(e) => setForm({ ...form, pekerjaan: e.target.value })}
                                                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                                            >
                                                <option value="" disabled>Pilih pekerjaan</option>
                                                <option value="Pegawai Swasta / BUMN">Pegawai Swasta / BUMN</option>
                                                <option value="ASN / TNI / Polri">ASN / TNI / Polri</option>
                                                <option value="Wirausaha / Pengusaha">Wirausaha / Pengusaha</option>
                                                <option value="Lainnya">Lainnya (Input Manual)</option>
                                            </select>
                                            {form.pekerjaan === 'Lainnya' && (
                                                <input
                                                    type="text"
                                                    required
                                                    minLength={2}
                                                    value={form.pekerjaanCustom}
                                                    onChange={(e) => setForm({ ...form, pekerjaanCustom: e.target.value })}
                                                    placeholder="Tuliskan pekerjaan Anda..."
                                                    className="mt-2 w-full px-3.5 py-2 rounded-lg border border-primary/50 bg-emerald-50/30 text-sm"
                                                />
                                            )}
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">Penghasilan Bulanan <span className="text-rose-500">*</span></label>
                                            <select
                                                required
                                                value={form.penghasilan}
                                                onChange={(e) => setForm({ ...form, penghasilan: e.target.value })}
                                                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                                            >
                                                <option value="" disabled>Pilih rentang penghasilan</option>
                                                <option value="< Rp 3.500.000 / bulan">&lt; Rp 3.500.000 / bulan</option>
                                                <option value="Rp 3.500.000 - Rp 7.500.000 / bulan">Rp 3.500.000 - Rp 7.500.000 / bulan</option>
                                                <option value="Rp 7.500.000 - Rp 15.000.000 / bulan">Rp 7.500.000 - Rp 15.000.000 / bulan</option>
                                                <option value="> Rp 15.000.000 / bulan">&gt; Rp 15.000.000 / bulan</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">Status Hunian / Tempat Tinggal <span className="text-rose-500">*</span></label>
                                            <select
                                                required
                                                value={form.tempatTinggal}
                                                onChange={(e) => setForm({ ...form, tempatTinggal: e.target.value })}
                                                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                                            >
                                                <option value="" disabled>Pilih status hunian</option>
                                                <option value="Rumah Milik Sendiri">Rumah Milik Sendiri</option>
                                                <option value="Rumah Keluarga / Orang Tua">Rumah Keluarga / Orang Tua</option>
                                                <option value="Kontrak / Sewa Tahunan">Kontrak / Sewa Tahunan</option>
                                                <option value="Rumah Dinas">Rumah Dinas</option>
                                            </select>
                                        </div>
                                    </div>

                                    {/* Data Pasangan (wajib bila sudah menikah) */}
                                    {isMarriedStatus(form.statusNikah) && (
                                        <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200/80 space-y-3">
                                            <div>
                                                <span className="block text-xs font-bold text-slate-800">
                                                    Data Pasangan (Suami/Istri) <span className="text-rose-500">*</span>
                                                </span>
                                                <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                                                    Pengangkatan anak oleh pasangan suami-istri memerlukan data dan persetujuan kedua belah pihak.
                                                </p>
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Pasangan <span className="text-rose-500">*</span></label>
                                                    <input
                                                        type="text"
                                                        required
                                                        minLength={3}
                                                        maxLength={120}
                                                        value={form.pasanganNama}
                                                        onChange={(e) => setForm({ ...form, pasanganNama: e.target.value })}
                                                        placeholder="Nama suami/istri sesuai KTP"
                                                        className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-700 mb-1">NIK Pasangan <span className="text-rose-500">*</span></label>
                                                    <input
                                                        type="text"
                                                        inputMode="numeric"
                                                        maxLength={16}
                                                        required
                                                        value={form.pasanganNik}
                                                        onChange={(e) => setForm({ ...form, pasanganNik: e.target.value.replace(/\D/g, '').slice(0, 16) })}
                                                        placeholder="3517xxxxxxxxxxxx"
                                                        className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                                                    />
                                                </div>
                                            </div>
                                            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    required
                                                    checked={form.pasanganSetuju}
                                                    onChange={(e) => setForm({ ...form, pasanganSetuju: e.target.checked })}
                                                    className="mt-0.5 rounded border-slate-300 text-primary focus:ring-primary"
                                                />
                                                <span>Pasangan (suami/istri) saya mengetahui dan menyetujui pengajuan adopsi ini.</span>
                                            </label>
                                        </div>
                                    )}

                                    <div className="space-y-3 pt-2 border-t border-slate-100">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <label className="block text-xs font-bold text-slate-800">
                                                    Unggah Dokumen Persyaratan <span className="text-rose-500">*</span>
                                                </label>
                                                <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                                                    Semua dokumen wajib diunggah dengan berkas yang berbeda (6/6). Format JPG/PNG/WEBP atau PDF (PDF maks. 1,5 MB; gambar maks. 10 MB dan dikompres otomatis).
                                                </p>
                                            </div>
                                            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                                                {ADOPTION_DOCUMENTS.filter((d) => form.dokumenUploads?.[d.key]?.dataUrl).length} / {ADOPTION_DOCUMENTS.length} Berkas Terunggah
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            {ADOPTION_DOCUMENTS.map((doc) => {
                                                const uploaded = form.dokumenUploads?.[doc.key];
                                                const isUploading = uploadingDoc === doc.key;
                                                return (
                                                    <div
                                                        key={doc.key}
                                                        className={`rounded-xl border p-3 space-y-2 ${
                                                            uploaded
                                                                ? 'border-emerald-200 bg-emerald-50/40'
                                                                : 'border-slate-200 bg-slate-50/60'
                                                        }`}
                                                    >
                                                        <div className="flex items-start justify-between gap-2">
                                                            <div className="min-w-0">
                                                                <span className="block text-xs font-semibold text-slate-800">
                                                                    {doc.label} <span className="text-rose-500">*</span>
                                                                </span>
                                                                <span className="block text-[11px] text-slate-500 truncate">
                                                                    {uploaded ? uploaded.name : 'Belum diunggah'}
                                                                </span>
                                                            </div>
                                                            {uploaded && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleRemoveDocument(doc.key)}
                                                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 shrink-0"
                                                                >
                                                                    <TrashIcon className="w-3.5 h-3.5" />
                                                                    Hapus
                                                                </button>
                                                            )}
                                                        </div>

                                                        {uploaded && uploaded.type?.startsWith('image/') && (
                                                            <img
                                                                src={uploaded.dataUrl}
                                                                alt={doc.label}
                                                                className="w-full h-20 object-cover rounded-lg border border-slate-200 bg-white"
                                                            />
                                                        )}
                                                        {uploaded && uploaded.type === 'application/pdf' && (
                                                            <a
                                                                href={uploaded.dataUrl}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-primary hover:underline"
                                                            >
                                                                <DocumentTextIcon className="w-4 h-4" />
                                                                Lihat dokumen PDF
                                                            </a>
                                                        )}

                                                        <label
                                                            className={`inline-flex items-center justify-center gap-1.5 w-full px-3 py-2 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                                                                uploaded
                                                                    ? 'border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-50'
                                                                    : 'border-slate-300 bg-white text-slate-700 hover:border-primary hover:text-primary'
                                                            } ${isUploading ? 'opacity-60 pointer-events-none' : ''}`}
                                                        >
                                                            <ArrowUpTrayIcon className="w-3.5 h-3.5" />
                                                            <span>
                                                                {isUploading
                                                                    ? 'Memproses berkas...'
                                                                    : uploaded
                                                                    ? 'Ganti Berkas'
                                                                    : 'Pilih & Unggah Berkas'}
                                                            </span>
                                                            <input
                                                                type="file"
                                                                accept="image/*,.pdf,application/pdf"
                                                                disabled={isUploading}
                                                                onChange={(e) => {
                                                                    const file = e.target.files?.[0];
                                                                    e.target.value = '';
                                                                    if (file) handleDocumentUpload(doc, file);
                                                                }}
                                                                className="hidden"
                                                            />
                                                        </label>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat Domisili Lengkap <span className="text-rose-500">*</span></label>
                                        <input
                                            type="text"
                                            required
                                            minLength={10}
                                            value={form.alamat}
                                            onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                                            placeholder="Jalan, RT/RW, Kecamatan, Kabupaten/Kota"
                                            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">Alasan Mengajukan Adopsi <span className="text-rose-500">*</span></label>
                                        <textarea
                                            rows="2"
                                            required
                                            minLength={30}
                                            value={form.alasanAdopsi}
                                            onChange={(e) => setForm({ ...form, alasanAdopsi: e.target.value })}
                                            placeholder="Ceritakan motivasi Anda (minimal 30 karakter)..."
                                            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
                                        />
                                        <p className="text-[11px] text-slate-500 mt-1">Minimal 30 karakter.</p>
                                    </div>

                                    <div className="space-y-2 pt-1">
                                        <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                required
                                                checked={form.setujuPrivasi}
                                                onChange={(e) => setForm({ ...form, setujuPrivasi: e.target.checked })}
                                                className="mt-0.5 rounded border-slate-300 text-primary focus:ring-primary"
                                            />
                                            <span>Saya menyetujui pengolahan data pribadi untuk verifikasi Panti Asuhan &amp; Dinas Sosial.</span>
                                        </label>
                                        <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                required
                                                checked={form.setujuPernyataan}
                                                onChange={(e) => setForm({ ...form, setujuPernyataan: e.target.checked })}
                                                className="mt-0.5 rounded border-slate-300 text-primary focus:ring-primary"
                                            />
                                            <span>Saya menyatakan data ini benar dan pengangkatan anak demi kepentingan terbaik anak.</span>
                                        </label>
                                    </div>
                                </div>
                            )}

                            {/* Navigation Buttons */}
                            <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                                {step > 1 ? (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setStepError('');
                                            setStep(1);
                                        }}
                                        className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-600"
                                    >
                                        &larr; Sebelumnya
                                    </button>
                                ) : (
                                    <div />
                                )}

                                {step === 1 ? (
                                    <button
                                        type="button"
                                        onClick={handleNextStep}
                                        className="btn-primary text-xs sm:text-sm py-2.5 px-6"
                                    >
                                        Langkah Berikutnya &rarr;
                                    </button>
                                ) : (
                                    <button
                                        type="submit"
                                        disabled={submitting}
                                        className="btn-primary text-xs sm:text-sm py-2.5 px-6 disabled:opacity-60 disabled:cursor-not-allowed"
                                    >
                                        {submitting ? 'Mengirim Pengajuan...' : 'Kirim Pengajuan Adopsi'}
                                    </button>
                                )}
                            </div>
                        </form>
                    </div>
                )}
            </main>
        </div>
    );
}

export default function AdoptionApplicationPage() {
    const navigate = useNavigate();
    if (!isDonorLoggedIn()) {
        return <AuthGateModal open onClose={() => navigate('/')} />;
    }
    return <AdoptionForm />;
}
