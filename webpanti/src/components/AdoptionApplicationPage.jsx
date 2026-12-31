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
    PREF_CHILD_AGE_VALUES,
    PREF_CHILD_GENDER_VALUES,
    PREF_CHILD_STATUS_VALUES,
    getAdoptionValidationErrors,
    getDecisionLabel,
    isMarriedStatus,
    stripAdoptionDocuments
} from '../lib/adoptionValidation';
import {
    fetchAdoptionByUser,
    submitAdoptionApplication
} from '../lib/adoptionApi';
import { logHistory } from '../lib/history';

const STEPS = [
    { id: 1, title: 'Data Pemohon & Dokumen' },
    { id: 2, title: 'Preferensi Anak' }
];

// Pilihan usia calon orang tua angkat sesuai PP No. 54/2007 Pasal 13 (30–55 tahun).
const APPLICANT_AGE_VALUES = Array.from({ length: 26 }, (_, i) => String(i + 30));

const PREF_FIELDS = ['prefUsiaAnak', 'prefJkAnak', 'prefStatusAnak'];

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

// Petakan kesalahan validasi menjadi { field: [pesan, ...] }.
const buildFieldErrors = (data) => {
    const map = {};
    for (const err of getAdoptionValidationErrors(data)) {
        if (!map[err.field]) map[err.field] = [];
        map[err.field].push(err.message);
    }
    return map;
};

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

function FieldError({ errors }) {
    if (!errors || errors.length === 0) return null;
    return (
        <div className="mt-1 space-y-0.5">
            {errors.map((msg, i) => (
                <p key={i} className="text-[11px] font-semibold leading-snug text-rose-600">
                    {msg}
                </p>
            ))}
        </div>
    );
}

function FormSection({ title, description, children }) {
    return (
        <section className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 space-y-4">
            <div>
                <h3 className="text-sm font-bold text-slate-900">{title}</h3>
                {description && (
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">{description}</p>
                )}
            </div>
            {children}
        </section>
    );
}

const inputClass = (hasError, extra = '') =>
    `w-full px-3.5 py-2 rounded-lg border text-sm transition-colors ${
        hasError ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500' : 'border-slate-300 bg-white'
    } ${extra}`;

const selectClass = (hasError) =>
    `w-full px-3.5 py-2 rounded-lg border text-sm bg-white transition-colors ${
        hasError ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
    }`;

function AdoptionForm() {
    const [step, setStep] = useState(1);
    const [stepError, setStepError] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});
    const [uploadingDoc, setUploadingDoc] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [forceNew, setForceNew] = useState(false);
    const apiModeRef = useRef(false);
    const [userId, setUserId] = useState(() => getUserId(getSessionUser()));
    const [existingApp, setExistingApp] = useState(null);

    const [form, setForm] = useState(makeInitialForm);
    const formRef = useRef(form);
    formRef.current = form;

    // setForm yang sekaligus menyinkronkan ref agar aman dipakai di handler async.
    const setFormSafe = (updater) => {
        setForm((prev) => {
            const next = typeof updater === 'function' ? updater(prev) : updater;
            formRef.current = next;
            return next;
        });
    };

    const clearFieldError = (key) => {
        setFieldErrors((prev) => {
            if (!prev[key]) return prev;
            const next = { ...prev };
            delete next[key];
            return next;
        });
    };

    const clearFieldErrors = (keys) => {
        setFieldErrors((prev) => {
            if (!keys.some((k) => prev[k])) return prev;
            const next = { ...prev };
            for (const k of keys) delete next[k];
            return next;
        });
    };

    const setField = (key, value) => {
        setFormSafe((prev) => ({ ...prev, [key]: value }));
        clearFieldError(key);
    };

    // Validasi satu kolom (dipanggil saat blur) memakai aturan yang sama dengan server.
    const validateField = (field) => {
        const map = buildFieldErrors(formRef.current);
        setFieldErrors((prev) => {
            const next = { ...prev };
            if (map[field]) next[field] = map[field];
            else delete next[field];
            return next;
        });
    };

    const focusFirstError = (field) => {
        if (typeof document === 'undefined') return;
        const targetId = field === 'dokumenUploads' ? 'adoption-docs' : `adoption-field-${field}`;
        requestAnimationFrame(() => {
            const el = document.getElementById(targetId);
            if (!el) return;
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            if (typeof el.focus === 'function') el.focus({ preventScroll: true });
        });
    };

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

        const syncAuth = () => {
            const nextUid = getUserId(getSessionUser());
            setUserId(nextUid);
            setExistingApp(null);
            setForceNew(false);
            setStep(1);
            setStepError('');
            setFieldErrors({});
            const fresh = makeInitialForm();
            setForm(fresh);
            formRef.current = fresh;
        };
        const syncLocal = () => {
            if (!apiModeRef.current) loadFromLocal();
        };
        window.addEventListener('assholihin-auth-change', syncAuth);
        window.addEventListener('storage', syncLocal);
        window.addEventListener('assholihin-data-updated', syncLocal);
        return () => {
            active = false;
            window.removeEventListener('assholihin-auth-change', syncAuth);
            window.removeEventListener('storage', syncLocal);
            window.removeEventListener('assholihin-data-updated', syncLocal);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const validateStep1 = () => {
        const errors = getAdoptionValidationErrors(formRef.current).filter(
            (err) => !PREF_FIELDS.includes(err.field)
        );
        if (errors.length > 0) {
            const stepMap = {};
            for (const err of errors) {
                if (!stepMap[err.field]) stepMap[err.field] = [];
                stepMap[err.field].push(err.message);
            }
            setFieldErrors((prev) => ({ ...prev, ...stepMap }));
            const first = errors[0];
            const suffix =
                errors.length > 1
                    ? ` (total ${errors.length} kolom perlu dilengkapi, lihat yang ditandai merah)`
                    : '';
            setStepError(`${first.message}${suffix}`);
            focusFirstError(first.field);
            return false;
        }
        setFieldErrors((prev) => {
            const next = { ...prev };
            for (const key of Object.keys(next)) {
                if (!PREF_FIELDS.includes(key)) delete next[key];
            }
            return next;
        });
        return true;
    };

    const handleNextStep = () => {
        if (!validateStep1()) return;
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
            const currentUploads = formRef.current.dokumenUploads || {};

            const duplicate = ADOPTION_DOCUMENTS.find(
                (d) => d.key !== doc.key && currentUploads?.[d.key]?.dataUrl === dataUrl
            );
            if (duplicate) {
                setStepError(
                    `Berkas yang dipilih sama dengan ${duplicate.label}. Setiap dokumen wajib memakai berkas yang berbeda.`
                );
                return;
            }

            const otherChars = ADOPTION_DOCUMENTS.filter((d) => d.key !== doc.key).reduce(
                (total, d) => total + (currentUploads?.[d.key]?.dataUrl?.length || 0),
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
            setFormSafe((prev) => ({
                ...prev,
                dokumenUploads: { ...(prev.dokumenUploads || {}), [doc.key]: uploaded }
            }));
            clearFieldError('dokumenUploads');
        } catch {
            setStepError(`Gagal membaca berkas ${doc.label}. Silakan coba lagi.`);
        } finally {
            setUploadingDoc('');
        }
    };

    const handleRemoveDocument = (key) => {
        setFormSafe((prev) => {
            const next = { ...(prev.dokumenUploads || {}) };
            delete next[key];
            return { ...prev, dokumenUploads: next };
        });
    };

    const handleStatusNikahChange = (value) => {
        setFormSafe((prev) => ({
            ...prev,
            statusNikah: value,
            ...(isMarriedStatus(value)
                ? {}
                : { pasanganNama: '', pasanganNik: '', pasanganSetuju: false })
        }));
        clearFieldErrors(['statusNikah', 'pasanganNama', 'pasanganNik', 'pasanganSetuju']);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submitting) return;

        if (uploadingDoc) {
            setStepError('Tunggu proses unggah dokumen selesai terlebih dahulu.');
            return;
        }

        const activeUserId = userId || getUserId(getSessionUser());
        if (!activeUserId) {
            setStepError('Sesi akun tidak ditemukan. Silakan masuk kembali.');
            return;
        }

        const currentForm = formRef.current;
        const uploadedCount = ADOPTION_DOCUMENTS.filter((doc) => currentForm.dokumenUploads?.[doc.key]?.dataUrl).length;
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
            ...currentForm,
            kesiapanDokumen: autoKesiapanDokumen,
            // Field kompatibilitas untuk tampilan/pencocokan lama
            usiaAnak: currentForm.prefUsiaAnak,
            statusAnak: currentForm.prefStatusAnak,
            pekerjaanFinal:
                currentForm.pekerjaan === 'Lainnya'
                    ? currentForm.pekerjaanCustom.trim() || 'Lainnya'
                    : currentForm.pekerjaan,
            tempatTinggalFinal: currentForm.tempatTinggal,
            alasanAdopsiFinal: currentForm.alasanAdopsi,
            createdAt: new Date().toISOString()
        };

        // Validasi yang sama juga dijalankan di server (api/adoption.js).
        const errors = getAdoptionValidationErrors(payload);
        if (errors.length > 0) {
            const map = {};
            for (const err of errors) {
                if (!map[err.field]) map[err.field] = [];
                map[err.field].push(err.message);
            }
            setFieldErrors(map);

            const first = errors[0];
            const prefix = errors.length > 1 ? ` (total ${errors.length} kesalahan, lihat kolom yang ditandai merah) ` : '';
            setStepError(`${first.message}${prefix}`);

            if (!PREF_FIELDS.includes(first.field)) {
                setStep(1);
            }
            focusFirstError(first.field);
            return;
        }

        setFieldErrors({});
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
        const fresh = makeInitialForm();
        setForm(fresh);
        formRef.current = fresh;
        setFieldErrors({});
        setStep(1);
        setStepError('');
        setForceNew(true);
    };

    const showStatusCard = !forceNew && existingApp && ['MENUNGGU_VERIFIKASI', 'DITERIMA', 'DITOLAK'].includes(existingApp.status);
    const decisionLabel = existingApp ? getDecisionLabel(existingApp.status) : '';
    const fe = fieldErrors;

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
                    <div className="flex items-center gap-3">
                        <Link
                            to="/panduan-adopsi"
                            className="text-xs font-semibold text-primary hover:underline"
                        >
                            Panduan &amp; Syarat Adopsi
                        </Link>
                        <span className="hidden sm:inline text-xs font-bold text-slate-400">|</span>
                        <span className="hidden sm:inline text-xs font-bold text-primary uppercase tracking-wider">
                            Pengajuan Adopsi Online
                        </span>
                    </div>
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
                                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold leading-relaxed">
                                    {stepError}
                                </div>
                            )}

                            {/* STEP 2: PREFERENSI ANAK */}
                            {step === 2 && (
                                <div className="space-y-4">
                                    <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-xs text-emerald-900 leading-relaxed">
                                        Demi privasi dan perlindungan anak, pemohon cukup mengisi <strong>preferensi umum</strong>. Pencocokan dengan data asli anak dilakukan secara otomatis oleh tim admin setelah pengajuan dinilai.
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                        <div>
                                            <label htmlFor="adoption-field-prefUsiaAnak" className="block text-xs font-semibold text-slate-700 mb-1">
                                                Preferensi Usia Anak <span className="text-rose-500">*</span>
                                            </label>
                                            <select
                                                id="adoption-field-prefUsiaAnak"
                                                required
                                                value={form.prefUsiaAnak}
                                                onChange={(e) => setField('prefUsiaAnak', e.target.value)}
                                                onBlur={() => validateField('prefUsiaAnak')}
                                                className={selectClass(Boolean(fe.prefUsiaAnak))}
                                            >
                                                <option value="" disabled>Pilih usia anak</option>
                                                {PREF_CHILD_AGE_VALUES.map((opt) => (
                                                    <option key={opt} value={opt}>{opt}</option>
                                                ))}
                                            </select>
                                            <FieldError errors={fe.prefUsiaAnak} />
                                        </div>
                                        <div>
                                            <label htmlFor="adoption-field-prefJkAnak" className="block text-xs font-semibold text-slate-700 mb-1">
                                                Preferensi Jenis Kelamin <span className="text-rose-500">*</span>
                                            </label>
                                            <select
                                                id="adoption-field-prefJkAnak"
                                                required
                                                value={form.prefJkAnak}
                                                onChange={(e) => setField('prefJkAnak', e.target.value)}
                                                onBlur={() => validateField('prefJkAnak')}
                                                className={selectClass(Boolean(fe.prefJkAnak))}
                                            >
                                                <option value="" disabled>Pilih jenis kelamin</option>
                                                {PREF_CHILD_GENDER_VALUES.map((opt) => (
                                                    <option key={opt} value={opt}>{opt}</option>
                                                ))}
                                            </select>
                                            <FieldError errors={fe.prefJkAnak} />
                                        </div>
                                        <div>
                                            <label htmlFor="adoption-field-prefStatusAnak" className="block text-xs font-semibold text-slate-700 mb-1">
                                                Preferensi Status Anak <span className="text-rose-500">*</span>
                                            </label>
                                            <select
                                                id="adoption-field-prefStatusAnak"
                                                required
                                                value={form.prefStatusAnak}
                                                onChange={(e) => setField('prefStatusAnak', e.target.value)}
                                                onBlur={() => validateField('prefStatusAnak')}
                                                className={selectClass(Boolean(fe.prefStatusAnak))}
                                            >
                                                <option value="" disabled>Pilih status anak</option>
                                                {PREF_CHILD_STATUS_VALUES.map((opt) => (
                                                    <option key={opt} value={opt}>{opt}</option>
                                                ))}
                                            </select>
                                            <FieldError errors={fe.prefStatusAnak} />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                                            Catatan / Harapan Tambahan (Opsional)
                                        </label>
                                        <textarea
                                            rows="3"
                                            value={form.prefCatatanAnak}
                                            onChange={(e) => setField('prefCatatanAnak', e.target.value)}
                                            placeholder="Contoh: Bersedia menerima anak dengan kebutuhan khusus, atau berharap mendampingi pendidikan hingga perguruan tinggi..."
                                            className={inputClass(false)}
                                        />
                                    </div>
                                </div>
                            )}

                            {/* STEP 1: IDENTITAS PERWAKILAN ORANG TUA & DOKUMEN */}
                            {step === 1 && (
                                <div className="space-y-5">
                                    <FormSection
                                        title="1. Identitas Calon Orang Tua Angkat"
                                        description="Isi sesuai dokumen resmi (KTP/KK). Semua kolom wajib diisi."
                                    >
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label htmlFor="adoption-field-namaLengkap" className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Nama Perwakilan Orang Tua <span className="text-rose-500">*</span>
                                                </label>
                                                <input
                                                    id="adoption-field-namaLengkap"
                                                    type="text"
                                                    required
                                                    minLength={3}
                                                    maxLength={120}
                                                    value={form.namaLengkap}
                                                    onChange={(e) => setField('namaLengkap', e.target.value)}
                                                    onBlur={() => validateField('namaLengkap')}
                                                    placeholder="Sesuai KTP"
                                                    className={inputClass(Boolean(fe.namaLengkap))}
                                                />
                                                <FieldError errors={fe.namaLengkap} />
                                            </div>
                                            <div>
                                                <label htmlFor="adoption-field-nik" className="block text-xs font-semibold text-slate-700 mb-1">
                                                    NIK <span className="text-rose-500">*</span>
                                                </label>
                                                <input
                                                    id="adoption-field-nik"
                                                    type="text"
                                                    inputMode="numeric"
                                                    autoComplete="off"
                                                    maxLength={16}
                                                    required
                                                    value={form.nik}
                                                    onChange={(e) => setField('nik', e.target.value.replace(/\D/g, '').slice(0, 16))}
                                                    onBlur={() => validateField('nik')}
                                                    placeholder="3517xxxxxxxxxxxx"
                                                    className={inputClass(Boolean(fe.nik), 'font-mono')}
                                                />
                                                <p className="text-[11px] text-slate-500 mt-1">16 digit angka sesuai KTP.</p>
                                                <FieldError errors={fe.nik} />
                                            </div>
                                            <div>
                                                <label htmlFor="adoption-field-usia" className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Usia Perwakilan <span className="text-rose-500">*</span>
                                                </label>
                                                <select
                                                    id="adoption-field-usia"
                                                    required
                                                    value={form.usia === '' || form.usia === null || form.usia === undefined ? '' : String(form.usia)}
                                                    onChange={(e) => setField('usia', e.target.value)}
                                                    onBlur={() => validateField('usia')}
                                                    className={selectClass(Boolean(fe.usia))}
                                                >
                                                    <option value="" disabled>Pilih usia</option>
                                                    {APPLICANT_AGE_VALUES.map((n) => (
                                                        <option key={n} value={n}>{n} Tahun</option>
                                                    ))}
                                                </select>
                                                <p className="text-[11px] text-slate-500 mt-1">
                                                    Sesuai PP No. 54/2007 Pasal 13: usia calon orang tua angkat 30–55 tahun.
                                                </p>
                                                <FieldError errors={fe.usia} />
                                            </div>
                                            <div>
                                                <label htmlFor="adoption-field-whatsapp" className="block text-xs font-semibold text-slate-700 mb-1">
                                                    No. WhatsApp Aktif <span className="text-rose-500">*</span>
                                                </label>
                                                <input
                                                    id="adoption-field-whatsapp"
                                                    type="tel"
                                                    inputMode="numeric"
                                                    autoComplete="tel"
                                                    maxLength={14}
                                                    required
                                                    value={form.whatsapp}
                                                    onChange={(e) => setField('whatsapp', e.target.value.replace(/\D/g, '').slice(0, 14))}
                                                    onBlur={() => validateField('whatsapp')}
                                                    placeholder="0812xxxxxxxx"
                                                    className={inputClass(Boolean(fe.whatsapp), 'font-mono')}
                                                />
                                                <p className="text-[11px] text-slate-500 mt-1">Diawali 08, 10–14 digit angka.</p>
                                                <FieldError errors={fe.whatsapp} />
                                            </div>
                                            <div>
                                                <label htmlFor="adoption-field-statusNikah" className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Status Pernikahan <span className="text-rose-500">*</span>
                                                </label>
                                                <select
                                                    id="adoption-field-statusNikah"
                                                    required
                                                    value={form.statusNikah}
                                                    onChange={(e) => handleStatusNikahChange(e.target.value)}
                                                    onBlur={() => validateField('statusNikah')}
                                                    className={selectClass(Boolean(fe.statusNikah))}
                                                >
                                                    <option value="" disabled>Pilih status pernikahan</option>
                                                    {STATUS_NIKAH_COTA_OPTIONS.map((opt) => (
                                                        <option key={opt} value={opt}>{opt}</option>
                                                    ))}
                                                </select>
                                                <FieldError errors={fe.statusNikah} />
                                            </div>
                                            <div>
                                                <label htmlFor="adoption-field-pekerjaan" className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Pekerjaan <span className="text-rose-500">*</span>
                                                </label>
                                                <select
                                                    id="adoption-field-pekerjaan"
                                                    required
                                                    value={form.pekerjaan}
                                                    onChange={(e) => {
                                                        const value = e.target.value;
                                                        setFormSafe((prev) => ({
                                                            ...prev,
                                                            pekerjaan: value,
                                                            ...(value === 'Lainnya' ? {} : { pekerjaanCustom: '' })
                                                        }));
                                                        clearFieldErrors(['pekerjaan', 'pekerjaanCustom']);
                                                    }}
                                                    onBlur={() => validateField('pekerjaan')}
                                                    className={selectClass(Boolean(fe.pekerjaan))}
                                                >
                                                    <option value="" disabled>Pilih pekerjaan</option>
                                                    <option value="Pegawai Swasta / BUMN">Pegawai Swasta / BUMN</option>
                                                    <option value="ASN / TNI / Polri">ASN / TNI / Polri</option>
                                                    <option value="Wirausaha / Pengusaha">Wirausaha / Pengusaha</option>
                                                    <option value="Lainnya">Lainnya (Input Manual)</option>
                                                </select>
                                                <FieldError errors={fe.pekerjaan} />
                                                {form.pekerjaan === 'Lainnya' && (
                                                    <div className="mt-2">
                                                        <input
                                                            id="adoption-field-pekerjaanCustom"
                                                            type="text"
                                                            required
                                                            minLength={2}
                                                            maxLength={120}
                                                            value={form.pekerjaanCustom}
                                                            onChange={(e) => setField('pekerjaanCustom', e.target.value)}
                                                            onBlur={() => validateField('pekerjaanCustom')}
                                                            placeholder="Tuliskan pekerjaan Anda..."
                                                            className={inputClass(Boolean(fe.pekerjaanCustom), 'border-primary/50 bg-emerald-50/30')}
                                                        />
                                                        <FieldError errors={fe.pekerjaanCustom} />
                                                    </div>
                                                )}
                                            </div>
                                            <div>
                                                <label htmlFor="adoption-field-penghasilan" className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Penghasilan Bulanan <span className="text-rose-500">*</span>
                                                </label>
                                                <select
                                                    id="adoption-field-penghasilan"
                                                    required
                                                    value={form.penghasilan}
                                                    onChange={(e) => setField('penghasilan', e.target.value)}
                                                    onBlur={() => validateField('penghasilan')}
                                                    className={selectClass(Boolean(fe.penghasilan))}
                                                >
                                                    <option value="" disabled>Pilih rentang penghasilan</option>
                                                    <option value="< Rp 3.500.000 / bulan">&lt; Rp 3.500.000 / bulan</option>
                                                    <option value="Rp 3.500.000 - Rp 7.500.000 / bulan">Rp 3.500.000 - Rp 7.500.000 / bulan</option>
                                                    <option value="Rp 7.500.000 - Rp 15.000.000 / bulan">Rp 7.500.000 - Rp 15.000.000 / bulan</option>
                                                    <option value="> Rp 15.000.000 / bulan">&gt; Rp 15.000.000 / bulan</option>
                                                </select>
                                                <FieldError errors={fe.penghasilan} />
                                            </div>
                                            <div>
                                                <label htmlFor="adoption-field-tempatTinggal" className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Status Hunian / Tempat Tinggal <span className="text-rose-500">*</span>
                                                </label>
                                                <select
                                                    id="adoption-field-tempatTinggal"
                                                    required
                                                    value={form.tempatTinggal}
                                                    onChange={(e) => setField('tempatTinggal', e.target.value)}
                                                    onBlur={() => validateField('tempatTinggal')}
                                                    className={selectClass(Boolean(fe.tempatTinggal))}
                                                >
                                                    <option value="" disabled>Pilih status hunian</option>
                                                    <option value="Rumah Milik Sendiri">Rumah Milik Sendiri</option>
                                                    <option value="Rumah Keluarga / Orang Tua">Rumah Keluarga / Orang Tua</option>
                                                    <option value="Kontrak / Sewa Tahunan">Kontrak / Sewa Tahunan</option>
                                                    <option value="Rumah Dinas">Rumah Dinas</option>
                                                </select>
                                                <FieldError errors={fe.tempatTinggal} />
                                            </div>
                                        </div>
                                    </FormSection>

                                    {/* Data Pasangan (wajib bila sudah menikah) */}
                                    {isMarriedStatus(form.statusNikah) && (
                                        <FormSection
                                            title="2. Data Pasangan (Suami/Istri)"
                                            description="Pengangkatan anak oleh pasangan suami-istri memerlukan data dan persetujuan kedua belah pihak."
                                        >
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                <div>
                                                    <label htmlFor="adoption-field-pasanganNama" className="block text-xs font-semibold text-slate-700 mb-1">
                                                        Nama Pasangan <span className="text-rose-500">*</span>
                                                    </label>
                                                    <input
                                                        id="adoption-field-pasanganNama"
                                                        type="text"
                                                        required
                                                        minLength={3}
                                                        maxLength={120}
                                                        value={form.pasanganNama}
                                                        onChange={(e) => setField('pasanganNama', e.target.value)}
                                                        onBlur={() => validateField('pasanganNama')}
                                                        placeholder="Nama suami/istri sesuai KTP"
                                                        className={inputClass(Boolean(fe.pasanganNama))}
                                                    />
                                                    <FieldError errors={fe.pasanganNama} />
                                                </div>
                                                <div>
                                                    <label htmlFor="adoption-field-pasanganNik" className="block text-xs font-semibold text-slate-700 mb-1">
                                                        NIK Pasangan <span className="text-rose-500">*</span>
                                                    </label>
                                                    <input
                                                        id="adoption-field-pasanganNik"
                                                        type="text"
                                                        inputMode="numeric"
                                                        autoComplete="off"
                                                        maxLength={16}
                                                        required
                                                        value={form.pasanganNik}
                                                        onChange={(e) => setField('pasanganNik', e.target.value.replace(/\D/g, '').slice(0, 16))}
                                                        onBlur={() => validateField('pasanganNik')}
                                                        placeholder="3517xxxxxxxxxxxx"
                                                        className={inputClass(Boolean(fe.pasanganNik), 'font-mono')}
                                                    />
                                                    <p className="text-[11px] text-slate-500 mt-1">16 digit angka, berbeda dengan NIK pemohon.</p>
                                                    <FieldError errors={fe.pasanganNik} />
                                                </div>
                                            </div>
                                            <div>
                                                <label htmlFor="adoption-field-pasanganSetuju" className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                                                    <input
                                                        id="adoption-field-pasanganSetuju"
                                                        type="checkbox"
                                                        required
                                                        checked={form.pasanganSetuju}
                                                        onChange={(e) => setField('pasanganSetuju', e.target.checked)}
                                                        onBlur={() => validateField('pasanganSetuju')}
                                                        className="mt-0.5 rounded border-slate-300 text-primary focus:ring-primary"
                                                    />
                                                    <span>Pasangan (suami/istri) saya mengetahui dan menyetujui pengajuan adopsi ini.</span>
                                                </label>
                                                <FieldError errors={fe.pasanganSetuju} />
                                            </div>
                                        </FormSection>
                                    )}

                                    <FormSection
                                        title={`${isMarriedStatus(form.statusNikah) ? '3' : '2'}. Dokumen Persyaratan`}
                                        description="Semua dokumen wajib diunggah dengan berkas yang berbeda (6/6). Format JPG/PNG/WEBP atau PDF (PDF maks. 1,5 MB; gambar JPG/PNG/WEBP maks. 10 MB dan dikompres otomatis)."
                                    >
                                        <div id="adoption-docs" className="space-y-3 scroll-mt-24">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className="text-xs font-semibold text-slate-700">
                                                    Unggah 6 dokumen <span className="text-rose-500">*</span>
                                                </span>
                                                <span
                                                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 ${
                                                        ADOPTION_DOCUMENTS.every((d) => form.dokumenUploads?.[d.key]?.dataUrl)
                                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                            : 'bg-amber-50 text-amber-700 border-amber-200'
                                                    }`}
                                                >
                                                    {ADOPTION_DOCUMENTS.filter((d) => form.dokumenUploads?.[d.key]?.dataUrl).length} / {ADOPTION_DOCUMENTS.length} Berkas Terunggah
                                                </span>
                                            </div>
                                            <FieldError errors={fe.dokumenUploads} />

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
                                                                    : fe.dokumenUploads && !uploaded
                                                                    ? 'border-rose-200 bg-rose-50/20'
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
                                                                    accept="image/jpeg,image/png,image/webp,application/pdf"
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
                                    </FormSection>

                                    <FormSection
                                        title={`${isMarriedStatus(form.statusNikah) ? '4' : '3'}. Alamat & Alasan Pengajuan`}
                                    >
                                        <div>
                                            <label htmlFor="adoption-field-alamat" className="block text-xs font-semibold text-slate-700 mb-1">
                                                Alamat Domisili Lengkap <span className="text-rose-500">*</span>
                                            </label>
                                            <input
                                                id="adoption-field-alamat"
                                                type="text"
                                                required
                                                minLength={10}
                                                maxLength={300}
                                                value={form.alamat}
                                                onChange={(e) => setField('alamat', e.target.value)}
                                                onBlur={() => validateField('alamat')}
                                                placeholder="Jalan, RT/RW, Kecamatan, Kabupaten/Kota"
                                                className={inputClass(Boolean(fe.alamat))}
                                            />
                                            <p className="text-[11px] text-slate-500 mt-1">Minimal 10 karakter.</p>
                                            <FieldError errors={fe.alamat} />
                                        </div>

                                        <div>
                                            <label htmlFor="adoption-field-alasanAdopsi" className="block text-xs font-semibold text-slate-700 mb-1">
                                                Alasan Mengajukan Adopsi <span className="text-rose-500">*</span>
                                            </label>
                                            <textarea
                                                id="adoption-field-alasanAdopsi"
                                                rows="3"
                                                required
                                                minLength={30}
                                                maxLength={1000}
                                                value={form.alasanAdopsi}
                                                onChange={(e) => setField('alasanAdopsi', e.target.value)}
                                                onBlur={() => validateField('alasanAdopsi')}
                                                placeholder="Ceritakan motivasi Anda (minimal 30 karakter)..."
                                                className={inputClass(Boolean(fe.alasanAdopsi))}
                                            />
                                            <p className="text-[11px] text-slate-500 mt-1">
                                                {form.alasanAdopsi.trim().length} / 30 karakter minimal.
                                            </p>
                                            <FieldError errors={fe.alasanAdopsi} />
                                        </div>
                                    </FormSection>

                                    <FormSection
                                        title={`${isMarriedStatus(form.statusNikah) ? '5' : '4'}. Pernyataan Persetujuan`}
                                    >
                                        <div className="space-y-3">
                                            <div>
                                                <label htmlFor="adoption-field-setujuPrivasi" className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                                                    <input
                                                        id="adoption-field-setujuPrivasi"
                                                        type="checkbox"
                                                        required
                                                        checked={form.setujuPrivasi}
                                                        onChange={(e) => setField('setujuPrivasi', e.target.checked)}
                                                        onBlur={() => validateField('setujuPrivasi')}
                                                        className="mt-0.5 rounded border-slate-300 text-primary focus:ring-primary"
                                                    />
                                                    <span>Saya menyetujui pengolahan data pribadi untuk verifikasi Panti Asuhan &amp; Dinas Sosial.</span>
                                                </label>
                                                <FieldError errors={fe.setujuPrivasi} />
                                            </div>
                                            <div>
                                                <label htmlFor="adoption-field-setujuPernyataan" className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                                                    <input
                                                        id="adoption-field-setujuPernyataan"
                                                        type="checkbox"
                                                        required
                                                        checked={form.setujuPernyataan}
                                                        onChange={(e) => setField('setujuPernyataan', e.target.checked)}
                                                        onBlur={() => validateField('setujuPernyataan')}
                                                        className="mt-0.5 rounded border-slate-300 text-primary focus:ring-primary"
                                                    />
                                                    <span>Saya menyatakan data ini benar dan pengangkatan anak demi kepentingan terbaik anak.</span>
                                                </label>
                                                <FieldError errors={fe.setujuPernyataan} />
                                            </div>
                                        </div>
                                    </FormSection>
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
    const [sessionUid, setSessionUid] = useState(() => getUserId(getSessionUser()));

    useEffect(() => {
        const syncSession = () => setSessionUid(getUserId(getSessionUser()));
        window.addEventListener('assholihin-auth-change', syncSession);
        window.addEventListener('storage', syncSession);
        return () => {
            window.removeEventListener('assholihin-auth-change', syncSession);
            window.removeEventListener('storage', syncSession);
        };
    }, []);

    if (!isDonorLoggedIn()) {
        return <AuthGateModal open onClose={() => navigate('/')} />;
    }
    return <AdoptionForm key={sessionUid || 'guest'} />;
}
