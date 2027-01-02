import { useState, useEffect } from 'react';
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
import { evaluateCotaCompatibility, ADOPTION_ELIGIBLE_THRESHOLD } from '../lib/adoptionAssessment';
import { logHistory } from '../lib/history';
import { storage } from '../lib/tidbStorage';
import { getSessionItem } from '../lib/session';
import { fetchAdoptionByUser, submitAdoptionApplication } from '../lib/adoptionApi';

const STEPS = [
    { id: 1, title: 'Preferensi Anak' },
    { id: 2, title: 'Data Pemohon & Dokumen' }
];

// Batas ukuran berkas yang diunggah agar aman terhadap kuota localStorage.
const MAX_PDF_BYTES = 1.5 * 1024 * 1024; // PDF maks. 1,5 MB per berkas
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // gambar besar akan dikompres otomatis
const MAX_TOTAL_CHARS = 3.6 * 1024 * 1024; // total data URL seluruh dokumen

const readFileAsDataUrl = (file) =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca berkas'));
        reader.readAsDataURL(file);
    });

// Kompres foto dokumen (KTP/KK/SKCK dsb.) agar muat di localStorage dan tetap terbaca.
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

const createInitialForm = () => ({
    // Step 1: Preferensi Anak (privasi anak terjaga; pencocokan dilakukan di admin)
    prefUsiaAnak: '',
    prefJkAnak: '',
    prefStatusAnak: '',
    prefCatatanAnak: '',
    // Step 2: Identitas Perwakilan Orang Tua & Dokumen
    namaLengkap: '',
    nik: '',
    usia: '',
    whatsapp: '',
    statusNikah: '',
    pekerjaan: '',
    pekerjaanCustom: '',
    penghasilan: '',
    tempatTinggal: '',
    alamat: '',
    kesiapanDokumen: '',
    dokumenUploads: {},
    alasanAdopsi: '',
    setujuPrivasi: false,
    setujuPernyataan: false
});

function AdoptionForm() {
    const [step, setStep] = useState(1);
    const [stepError, setStepError] = useState('');
    const [uploadingDoc, setUploadingDoc] = useState('');
    const [forceNew, setForceNew] = useState(false);
    const readSessionUser = () => {
        try {
            const raw = getSessionItem('assholihin_auth_session');
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    };
    const readOwnApp = () => {
        try {
            const session = readSessionUser();
            const list = JSON.parse(storage.getItem('assholihin_adoption_applications') || '[]');
            if (!session || !Array.isArray(list)) return null;
            return (
                list.find(
                    (app) =>
                        (app.applicantUserId && session.id && String(app.applicantUserId) === String(session.id)) ||
                        (app.userId && session.id && String(app.userId) === String(session.id)) ||
                        (app.applicantEmail && session.email && String(app.applicantEmail).toLowerCase() === String(session.email).toLowerCase())
                ) || null
            );
        } catch {
            return null;
        }
    };
    const [existingApp, setExistingApp] = useState(() => readOwnApp());

    // Dengarkan perubahan status dari Admin secara real-time
    useEffect(() => {
        let active = true;
        const syncStatus = async () => {
            const local = readOwnApp();
            const session = readSessionUser();
            const uid = session?.id;
            if (!uid) {
                if (active) setExistingApp(local);
                return;
            }
            try {
                const res = await fetchAdoptionByUser(uid);
                if (!active) return;
                if (res.ok && Array.isArray(res.data)) {
                    setExistingApp(res.data[0] || local);
                    return;
                }
            } catch {
                // fallback ke data lokal
            }
            if (active) setExistingApp(local);
        };
        syncStatus();
        window.addEventListener('storage', syncStatus);
        window.addEventListener('assholihin-data-updated', syncStatus);
        window.addEventListener('assholihin-auth-change', syncStatus);
        return () => {
            active = false;
            window.removeEventListener('storage', syncStatus);
            window.removeEventListener('assholihin-data-updated', syncStatus);
            window.removeEventListener('assholihin-auth-change', syncStatus);
        };
    }, []);

    const [form, setForm] = useState(createInitialForm);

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

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (
            !form.namaLengkap.trim() ||
            form.nik.length < 16 ||
            !form.usia ||
            form.whatsapp.length < 10 ||
            !form.statusNikah ||
            !form.pekerjaan ||
            (form.pekerjaan === 'Lainnya' && !form.pekerjaanCustom.trim()) ||
            !form.penghasilan ||
            !form.tempatTinggal ||
            !form.alamat.trim() ||
            !form.alasanAdopsi.trim()
        ) {
            setStepError('Pastikan Nama, NIK (16 digit), Usia, WhatsApp (min. 10 digit), Status Pernikahan, Pekerjaan, Penghasilan, Tempat Tinggal, Alamat, dan Alasan sudah terisi lengkap.');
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
        const uploadedCount = ADOPTION_DOCUMENTS.filter((doc) => form.dokumenUploads?.[doc.key]?.dataUrl).length;
        const autoKesiapanDokumen =
            uploadedCount === ADOPTION_DOCUMENTS.length
                ? 'Lengkap (KTP, KK, Akta Nikah, Surat Sehat, SKCK, Slip Gaji)'
                : uploadedCount > 0
                ? `Sebagian (${uploadedCount}/${ADOPTION_DOCUMENTS.length} berkas terunggah)`
                : 'Belum Lengkap';
        setStepError('');

        const sessionUser = readSessionUser();

        const skorKelayakan = evaluateCotaCompatibility({ ...form, kesiapanDokumen: autoKesiapanDokumen });
        const lolos = skorKelayakan >= ADOPTION_ELIGIBLE_THRESHOLD;

        const payload = {
            id: `COTA-${Date.now()}`,
            applicantUserId: sessionUser?.id ?? '',
            applicantEmail: sessionUser?.email || '',
            ...form,
            kesiapanDokumen: autoKesiapanDokumen,
            // Field kompatibilitas untuk tampilan/pencocokan lama
            usiaAnak: form.prefUsiaAnak,
            statusAnak: form.prefStatusAnak,
            pekerjaanFinal:
                form.pekerjaan === 'Lainnya' ? form.pekerjaanCustom || 'Lainnya' : form.pekerjaan,
            tempatTinggalFinal: form.tempatTinggal,
            alasanAdopsiFinal: form.alasanAdopsi,
            skorKelayakan,
            status: lolos ? 'MENUNGGU_VERIFIKASI' : 'DITOLAK',
            autoDecision: !lolos,
            decidedAt: lolos ? null : new Date().toISOString(),
            decisionReason: lolos ? '' : `Skor kelayakan ${skorKelayakan}% di bawah ambang 75%.`,
            createdAt: new Date().toISOString()
        };

        try {
            let saved = payload;
            let storedViaApi = false;
            const userId = sessionUser?.id ? String(sessionUser.id) : '';
            if (userId) {
                const res = await submitAdoptionApplication(payload, userId);
                if (res.ok && res.data) {
                    saved = res.data;
                    storedViaApi = true;
                } else if (!res.unavailable) {
                    setStepError(res.error || 'Pengajuan gagal dikirim. Silakan periksa kembali data Anda.');
                    return;
                }
            }
            if (!storedViaApi) {
                const existing = JSON.parse(
                    storage.getItem('assholihin_adoption_applications') || '[]'
                );
                storage.setItem(
                    'assholihin_adoption_applications',
                    JSON.stringify([saved, ...(Array.isArray(existing) ? existing : [])])
                );
            }
            logHistory({
                entity: 'adopsi',
                action: 'tambah',
                entityId: saved.id,
                summary: `Pengajuan adopsi COTA baru a.n. ${saved.namaLengkap || '-'} dari halaman publik`,
                after: saved,
                actor: 'Pemohon (Publik)'
            });
            window.dispatchEvent(new Event('assholihin-data-updated'));
            setExistingApp(saved);
            setForceNew(false);
        } catch {
            setStepError(
                'Pengajuan gagal disimpan. Periksa koneksi internet Anda lalu kirim ulang.'
            );
        }
    };

    const showStatusCard = !forceNew && existingApp && ['MENUNGGU_VERIFIKASI', 'DITERIMA', 'DITOLAK'].includes(existingApp.status);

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
                            Status:{' '}
                            {existingApp.status === 'DITERIMA'
                                ? 'DITERIMA'
                                : existingApp.status === 'DITOLAK'
                                ? 'Belum Dapat Dilanjutkan'
                                : 'Menunggu Persetujuan Pihak Panti'}
                        </span>

                        <h1 className="text-2xl font-heading font-bold text-slate-900">
                            {existingApp.status === 'DITERIMA'
                                ? 'Selamat! Pengajuan Adopsi Anda Diterima'
                                : existingApp.status === 'DITOLAK'
                                ? 'Mohon Maaf, Pengajuan Anda Belum Dapat Dilanjutkan'
                                : 'Pengajuan Anda Masih Dalam Proses Peninjauan'}
                        </h1>

                        <p className="text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
                            {existingApp.status === 'DITERIMA' ? (
                                <>
                                    Pengajuan atas nama <strong>{existingApp.namaLengkap}</strong> telah <strong>DITERIMA</strong> oleh Panti Asuhan As-Sholihin untuk melanjutkan ke tahap verifikasi berkas, Home Visit, dan Dinas Sosial. Tim kami juga akan menghubungi Anda melalui WhatsApp ({existingApp.whatsapp}).
                                </>
                            ) : existingApp.status === 'DITOLAK' ? (
                                <>
                                    Terima kasih atas minat dan kepedulian Bapak/Ibu <strong>{existingApp.namaLengkap}</strong> terhadap anak-anak asuh kami. Setelah meninjau data yang diberikan, pengajuan ini belum dapat dilanjutkan pada tahap berikutnya. Kami sangat menghargai niat baik Anda dan tetap membuka kesempatan untuk mendukung melalui program donasi, orang tua asuh, atau kegiatan sosial lainnya di Panti Asuhan As-Sholihin.
                                </>
                            ) : (
                                <>
                                    Pengajuan atas nama <strong>{existingApp.namaLengkap}</strong> sedang dalam proses verifikasi oleh pihak Panti Asuhan As-Sholihin. Hasil peninjauan akan tampil di halaman ini serta dikirim melalui WhatsApp ({existingApp.whatsapp}).
                                </>
                            )}
                        </p>

                        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                            <Link to="/" className="btn-primary text-xs py-2.5 px-5 inline-flex">
                                Kembali ke Halaman Utama
                            </Link>
                            {existingApp.status !== 'MENUNGGU_VERIFIKASI' && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setForm(createInitialForm());
                                        setStepError('');
                                        setStep(1);
                                        setForceNew(true);
                                    }}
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
                                    Lengkapi setiap langkah secara berurutan. Anda tidak dapat lanjut ke langkah berikutnya sebelum data wajib terisi.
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

                        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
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
                                                <option value="" disabled>Pilih rentang usia anak</option>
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
                                                <option value="" disabled>Pilih jenis kelamin anak</option>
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
                                                min="21"
                                                max="70"
                                                required
                                                value={form.usia}
                                                onChange={(e) => setForm({ ...form, usia: e.target.value })}
                                                placeholder="Contoh: 34"
                                                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">Status Pernikahan <span className="text-rose-500">*</span></label>
                                            <select
                                                required
                                                value={form.statusNikah}
                                                onChange={(e) => setForm({ ...form, statusNikah: e.target.value })}
                                                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                                            >
                                                <option value="" disabled>Pilih status pernikahan</option>
                                                <option value="Belum menikah">Belum menikah</option>
                                                <option value="Sudah menikah kurang dari 5 tahun">Sudah menikah kurang dari 5 tahun</option>
                                                <option value="Sudah menikah lebih dari 5 tahun">Sudah menikah lebih dari 5 tahun</option>
                                                <option value="Janda / Duda (Orang Tua Tunggal)">Janda / Duda (Orang Tua Tunggal)</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">No. WhatsApp Aktif <span className="text-rose-500">*</span></label>
                                            <input
                                                type="tel"
                                                inputMode="numeric"
                                                maxLength={15}
                                                required
                                                value={form.whatsapp}
                                                onChange={(e) => setForm({ ...form, whatsapp: e.target.value.replace(/\D/g, '').slice(0, 15) })}
                                                placeholder="0812xxxxxxxx"
                                                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">Pekerjaan</label>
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
                                                    value={form.pekerjaanCustom}
                                                    onChange={(e) => setForm({ ...form, pekerjaanCustom: e.target.value })}
                                                    placeholder="Tuliskan pekerjaan Anda..."
                                                    className="mt-2 w-full px-3.5 py-2 rounded-lg border border-primary/50 bg-emerald-50/30 text-sm"
                                                />
                                            )}
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">Penghasilan Bulanan</label>
                                            <select
                                                required
                                                value={form.penghasilan}
                                                onChange={(e) => setForm({ ...form, penghasilan: e.target.value })}
                                                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                                            >
                                                <option value="" disabled>Pilih penghasilan bulanan</option>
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

                                    <div className="space-y-3 pt-2 border-t border-slate-100">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <label className="block text-xs font-bold text-slate-800">
                                                    Unggah Dokumen Persyaratan
                                                </label>
                                                <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                                                    Format JPG/PNG/WEBP atau PDF (maks. 1,5 MB). Status kelengkapan dihitung otomatis oleh sistem dari berkas yang Anda unggah.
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
                                                                    {doc.label}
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
                                            value={form.alasanAdopsi}
                                            onChange={(e) => setForm({ ...form, alasanAdopsi: e.target.value })}
                                            placeholder="Ceritakan motivasi Anda..."
                                            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
                                        />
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
                                    <button type="submit" className="btn-primary text-xs sm:text-sm py-2.5 px-6">
                                        Kirim Pengajuan Adopsi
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
