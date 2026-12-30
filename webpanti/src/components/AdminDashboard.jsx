import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import DynamicIslandToast from './DynamicIslandToast';
import AuthPage from './AuthPage';
import { ADOPTION_DOCUMENTS, countUploadedDocuments } from '../lib/adoptionDocs';
import {
    DEFAULT_ANAK_ASUH,
    DEFAULT_KAS_TRANSACTIONS,
    DEFAULT_GALLERY_ITEMS,
    DEFAULT_CAMPAIGNS,
    DEFAULT_PAYMENT_SETTINGS,
    computeKeuangan,
    isPaidStatus,
    readAnak,
    readKas,
    readProgramsRaw,
    applyProgramProgress,
    readGallery,
    readDonations,
    readPaymentSettings,
    getActiveBankAccounts
} from '../lib/appData';
import {
    logHistory,
    readHistory,
    subscribeHistory,
    ENTITY_LABELS,
    ACTION_LABELS,
    formatHistoryTime
} from '../lib/history';
import {
    readDonationHistory,
    writeDonationHistory,
    readDeletedDonationIds,
    isManualDonation,
    isFinalDonationStatus,
    upsertDonation,
    updateDonation,
    removeDonation
} from '../lib/donations';
import AiFlowLoader from './AiFlowLoader';
import CountUp from './CountUp';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    Title,
    Tooltip,
    Legend,
    Filler
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import {
    Squares2X2Icon,
    BanknotesIcon,
    ArrowsRightLeftIcon,
    UserGroupIcon,
    PhotoIcon,
    DocumentChartBarIcon,
    ArrowRightOnRectangleIcon,
    PlusIcon,
    TrashIcon,
    PencilSquareIcon,
    CheckBadgeIcon,
    ArrowPathIcon,
    PrinterIcon,
    ArrowDownTrayIcon,
    MagnifyingGlassIcon,
    ShieldCheckIcon,
    KeyIcon,
    HomeIcon,
    Bars3Icon,
    XMarkIcon,
    CheckCircleIcon,
    BellAlertIcon,
    ArrowUpTrayIcon,
    SparklesIcon,
    ExclamationTriangleIcon,
    DocumentMagnifyingGlassIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    ChevronDownIcon,
    CommandLineIcon,
    RectangleStackIcon,
    ClockIcon
} from '@heroicons/react/24/outline';

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    Title,
    Tooltip,
    Legend,
    Filler
);

const GEMINI_API_KEY =
    import.meta.env.VITE_GEMINI_API_KEY ||
    (typeof window !== 'undefined' ? window.__GEMINI_API_KEY__ || '' : '');
const GEMINI_MODEL = 'gemini-3.5-flash';

/**
 * Bobot penilaian kelayakan adopsi anak — total maksimum 100%.
 * Tidak ada nilai dasar (+50) dan tidak ada bobot minus; kriteria yang
 * tidak terpenuhi bernilai 0.
 */
const BOBOT_ADOPSI_ANAK = {
    waliTanpaWali: 35, // Yatim piatu & tanpa wali/kerabat
    waliKerabat: 20, // Yatim piatu namun masih ada kerabat jauh
    usiaDini: 30, // <= 6 tahun
    usiaSekolah: 20, // 7 - 12 tahun
    dokumenLengkap: 20,
    dokumenSebagian: 10,
    psikologisStabil: 15
};

/**
 * AI Engine untuk menyelidiki apakah anak layak diadopsi secara legal (PP 54/2007)
 * atau dialihkan ke Program Orang Tua Asuh (Foster Care) / Pembinaan Asrama.
 * Skor dihitung dari akumulasi bobot (maksimal 100), tanpa nilai awal dan tanpa minus.
 */
function evaluateChildAdoptionAI(child) {
    let score = 0;
    const findings = [];
    const age = Number(child.usia || 10);
    const kategori = child.kategori || 'Yatim';
    const wali = child.statusWali || 'Masih Ada Wali / Kerabat';
    const dokumen = child.dokumenHukum || 'Sebagian (KK / Akta)';
    const psikologis = child.kondisiPsikologis || 'Stabil & Siap Adaptasi';
    const riwayatLatar =
        child.latarBelakang ||
        'Anak masuk ke panti karena keterbatasan ekonomi keluarga dan membutuhkan jaminan pendidikan.';

    // 1. Analisis Status Wali & Nasab Keluarga (maks. 35%)
    if (kategori === 'Yatim Piatu' && wali.includes('Tanpa Wali')) {
        score += BOBOT_ADOPSI_ANAK.waliTanpaWali;
        findings.push(
            'Status Yatim Piatu tanpa wali kerabat aktif: Memenuhi syarat prioritas perlindungan keluarga pengganti.'
        );
    } else if (kategori === 'Yatim Piatu') {
        score += BOBOT_ADOPSI_ANAK.waliKerabat;
        findings.push(
            'Status Yatim Piatu namun masih tercatat memiliki kerabat jauh: Memerlukan surat persetujuan pelepasan wali sebelum adopsi.'
        );
    } else if (kategori === 'Dhuafa' || wali.includes('Orang Tua Kandung')) {
        // Tidak ada pengurangan skor (0 poin) — diarahkan ke skema Orang Tua Asuh.
        findings.push(
            'Masih memiliki orang tua/wali kandung: Berdasarkan PP 54/2007 & perlindungan nasab, tidak direkomendasikan putus hubungan keluarga (adopsi), melainkan lewat skema Orang Tua Asuh (Beasiswa).'
        );
    } else {
        findings.push(
            `Kategori ${kategori} (${wali}): Masih memiliki ikatan keluarga kandung yang sah.`
        );
    }

    // 2. Analisis Usia Anak (PP No. 54 Tahun 2007: Prioritas < 6 thn, 6-12 thn, > 12 thn) (maks. 30%)
    if (age <= 6) {
        score += BOBOT_ADOPSI_ANAK.usiaDini;
        findings.push(
            `Usia ${age} tahun (Balita/Anak Dini): Sangat ideal untuk adaptasi psikologis pengangkatan anak resmi.`
        );
    } else if (age <= 12) {
        score += BOBOT_ADOPSI_ANAK.usiaSekolah;
        findings.push(
            `Usia ${age} tahun (Usia Sekolah Dasar): Memenuhi kriteria adopsi dengan pendampingan Pekerja Sosial.`
        );
    } else {
        findings.push(
            `Usia ${age} tahun (Remaja SMP/SMA): Anak sudah mandiri di asrama, lebih tepat difokuskan pada Beasiswa Pendidikan & Tahfidz daripada adopsi.`
        );
    }

    // 3. Analisis Dokumen Hukum & Berita Acara Dinsos (maks. 20%)
    if (dokumen.includes('Lengkap')) {
        score += BOBOT_ADOPSI_ANAK.dokumenLengkap;
        findings.push(
            'Dokumen Hukum Lengkap (Akta Kelahiran, Berita Acara Dinsos & Surat Penyerahan Resmi tersedia).'
        );
    } else if (dokumen.includes('Belum') || dokumen.includes('Sengketa')) {
        findings.push(
            'Dokumen Hukum Belum Lengkap / Dalam Penelusuran Keluarga: Secara legal belum dapat diajukan ke Sidang PIPA Dinsos.'
        );
    } else {
        score += BOBOT_ADOPSI_ANAK.dokumenSebagian;
        findings.push(
            'Dokumen Administrasi Dasar tersedia (KK/Akta), namun belum ada Berita Acara Pelepasan Wali untuk adopsi pengadilan.'
        );
    }

    // 4. Analisis Psikologis & Kesiapan Emosi (maks. 15%)
    if (psikologis.includes('Stabil')) {
        score += BOBOT_ADOPSI_ANAK.psikologisStabil;
        findings.push('Asesmen Psikologis: Emosi anak stabil dan terbuka terhadap lingkungan keluarga baru.');
    } else if (psikologis.includes('Trauma') || psikologis.includes('Konseling')) {
        findings.push(
            'Asesmen Psikologis: Anak masih dalam tahap pemulihan trauma/konseling, wajib tetap dalam pengawasan pengasuh asrama.'
        );
    } else {
        findings.push(
            'Asesmen Psikologis: Anak lebih nyaman tinggal bersama teman sebaya di asrama panti.'
        );
    }

    // Total bobot maksimum = 35 + 30 + 20 + 15 = 100
    const finalScore = Math.max(0, Math.min(100, score));

    let verdict = 'TIDAK LAYAK ADOPSI (FOKUS ASRAMA)';
    let badgeColor = 'bg-red-50 text-red-700 border-red-200';
    let recommendation =
        'Anak wajib tetap diasuh di dalam asrama Panti Asuhan As-Sholihin dan tidak dibuka untuk pengajuan adopsi COTA.';

    if (finalScore >= 75) {
        verdict = 'LAYAK DIADOPSI (REKOMENDASI COTA)';
        badgeColor = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        recommendation =
            'Memenuhi syarat kelayakan PP No. 54/2007. Dapat dilanjutkan ke tahap verifikasi Calon Orang Tua Angkat, Home Visit Pekerja Sosial, dan Sidang Tim PIPA Dinsos.';
    } else if (finalScore >= 45) {
        verdict = 'DIALIHKAN KE ORANG TUA ASUH (FOSTER)';
        badgeColor = 'bg-amber-50 text-amber-800 border-amber-200';
        recommendation =
            'Tidak direkomendasikan untuk adopsi putus wali. Sangat direkomendasikan untuk Program Orang Tua Asuh (Kafalah SPP & Biaya Hidup Bulanan).';
    }

    return {
        score: finalScore,
        verdict,
        badgeColor,
        recommendation,
        findings,
        riwayatLatar
    };
}

export default function AdminDashboard() {
    const navigate = useNavigate();

    // 1. Auth State Admin (Hanya 1 Akun Admin)
    const [adminUser, setAdminUser] = useState(() => {
        try {
            const raw = localStorage.getItem('assholihin_admin_session');
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    });

    // 2. Navigation & Notification State
    const [activeMenu, setActiveMenu] = useState('overview');
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
    const [toastMessage, setToastMessage] = useState('');
    const [notifications, setNotifications] = useState([]);
    const [showNotifDropdown, setShowNotifDropdown] = useState(false);
    const [showUserDropdown, setShowUserDropdown] = useState(false);
    const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
    const [commandQuery, setCommandQuery] = useState('');
    const [readSidebarBadges, setReadSidebarBadges] = useState(() => {
        try {
            const raw = localStorage.getItem('assholihin_admin_read_badges');
            return raw ? JSON.parse(raw) : {};
        } catch {
            return {};
        }
    });
    const [readNotifIds, setReadNotifIds] = useState(() => {
        try {
            const raw = localStorage.getItem('assholihin_admin_read_notifs');
            return raw ? JSON.parse(raw) : [];
        } catch {
            return [];
        }
    });

    // 3. Data States
    const [anakList, setAnakList] = useState(() => {
        try {
            const raw = localStorage.getItem('assholihin_admin_anak_v3');
            if (raw) return JSON.parse(raw);
            localStorage.setItem('assholihin_admin_anak_v3', JSON.stringify(DEFAULT_ANAK_ASUH));
            return DEFAULT_ANAK_ASUH;
        } catch {
            return DEFAULT_ANAK_ASUH;
        }
    });

    const [selectedAnakForAI, setSelectedAnakForAI] = useState(null);
    const [openInfoAnakId, setOpenInfoAnakId] = useState(null);
    const [selectedCotaForAI, setSelectedCotaForAI] = useState(null);
    const [cotaAiAnalyzing, setCotaAiAnalyzing] = useState(false);
    const [cotaAiStep, setCotaAiStep] = useState(0);
    const [cotaGeminiMap, setCotaGeminiMap] = useState({});
    const [showWaModal, setShowWaModal] = useState(false);
    const [waDraft, setWaDraft] = useState('');
    const [waOtpSent, setWaOtpSent] = useState('');
    const [waOtpInput, setWaOtpInput] = useState('');
    const [showCotaForm, setShowCotaForm] = useState(false);
    const [editingCotaId, setEditingCotaId] = useState(null);
    const [cotaForm, setCotaForm] = useState({
        namaLengkap: '',
        usia: 34,
        whatsapp: '',
        statusNikah: 'Menikah (>= 5 Tahun)',
        pekerjaan: 'Pegawai Swasta / BUMN',
        penghasilan: 'Rp 7.500.000 - Rp 15.000.000 / bulan',
        tempatTinggal: 'Rumah Milik Sendiri',
        alasanAdopsi: 'Ingin memberikan kasih sayang & pendidikan layak',
        kesiapanDokumen: 'Lengkap (KTP, KK, Akta Nikah, SKCK, Ket. Sehat)'
    });
    const [adminWaNumber, setAdminWaNumber] = useState(() => {
        try {
            return localStorage.getItem('assholihin_admin_wa') || '6281234567890';
        } catch {
            return '6281234567890';
        }
    });
    const [mysqlConnected, setMysqlConnected] = useState(false);
    const [cotaApplications, setCotaApplications] = useState(() => {
        try {
            const raw = localStorage.getItem('assholihin_adoption_applications');
            return raw ? JSON.parse(raw) : [];
        } catch {
            return [];
        }
    });
    const [geminiAnalysisMap, setGeminiAnalysisMap] = useState(() => {
        try {
            const raw = localStorage.getItem('assholihin_gemini_adoption_cache');
            return raw ? JSON.parse(raw) : {};
        } catch {
            return {};
        }
    });
    const [geminiLoadingMap, setGeminiLoadingMap] = useState({});

    const [kasList, setKasList] = useState(() => {
        try {
            const raw = localStorage.getItem('assholihin_admin_kas');
            if (raw) return JSON.parse(raw);
            localStorage.setItem('assholihin_admin_kas', JSON.stringify(DEFAULT_KAS_TRANSACTIONS));
            return DEFAULT_KAS_TRANSACTIONS;
        } catch {
            return DEFAULT_KAS_TRANSACTIONS;
        }
    });

    const [galleryList, setGalleryList] = useState(() => {
        try {
            const raw = localStorage.getItem('assholihin_admin_gallery');
            if (raw) return JSON.parse(raw);
            localStorage.setItem('assholihin_admin_gallery', JSON.stringify(DEFAULT_GALLERY_ITEMS));
            return DEFAULT_GALLERY_ITEMS;
        } catch {
            return DEFAULT_GALLERY_ITEMS;
        }
    });

    const [programList, setProgramList] = useState(() => {
        try {
            const raw = readProgramsRaw();
            if (!localStorage.getItem('assholihin_admin_programs')) {
                localStorage.setItem('assholihin_admin_programs', JSON.stringify(raw));
            }
            return raw;
        } catch {
            return DEFAULT_CAMPAIGNS;
        }
    });

    const [donationList, setDonationList] = useState(() => readDonationHistory());

    // Pengaturan pembayaran manual (QRIS & rekening bank) + riwayat perubahan data
    const [paymentSettings, setPaymentSettings] = useState(() => readPaymentSettings());
    const [qrisForm, setQrisForm] = useState(() => {
        const s = readPaymentSettings();
        return { ...s.qris };
    });
    const [bankRows, setBankRows] = useState(() => {
        const s = readPaymentSettings();
        return (s.banks || []).map((b) => ({ ...b }));
    });
    const [historyList, setHistoryList] = useState(() => readHistory());
    const [historyEntityFilter, setHistoryEntityFilter] = useState('ALL');
    const [historySearch, setHistorySearch] = useState('');

    const [isSyncingMidtrans, setIsSyncingMidtrans] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');

    // Form States
    const [showAnakForm, setShowAnakForm] = useState(false);
    const [editingAnakId, setEditingAnakId] = useState(null);
    const [anakForm, setAnakForm] = useState({
        nama: '',
        jk: 'Laki-laki',
        usia: 6,
        kategori: 'Yatim Piatu',
        jenjang: 'SD Kelas 1',
        sekolah: '',
        hafalan: 'Juz 30',
        kesehatan: 'Sehat Baik',
        statusMukim: 'Mukim Asrama',
        statusWali: 'Tanpa Wali / Terlantar',
        dokumenHukum: 'Lengkap (Akta + Berita Acara Dinsos)',
        kondisiPsikologis: 'Stabil & Siap Adaptasi',
        latarBelakang: ''
    });

    const [showKasForm, setShowKasForm] = useState(false);
    const [editingKasId, setEditingKasId] = useState(null);
    const [kasForm, setKasForm] = useState({
        jenis: 'KELUAR',
        kategori: 'Pangan & Gizi Asrama',
        uraian: '',
        nominal: 500000,
        pj: 'Administrator Yayasan'
    });

    const [showManualDonationForm, setShowManualDonationForm] = useState(false);
    const [editingDonationId, setEditingDonationId] = useState(null);
    const [manualDonationForm, setManualDonationForm] = useState({
        donorName: '',
        programId: '',
        program: 'Santunan & Pendidikan Anak Yatim',
        amount: 100000,
        method: 'Tunai / Kas Sekretariat',
        status: 'Berhasil'
    });

    // Gallery CRUD State
    const [showGalleryForm, setShowGalleryForm] = useState(false);
    const [editingGalleryId, setEditingGalleryId] = useState(null);
    const [galleryForm, setGalleryForm] = useState({
        title: '',
        category: 'Pendidikan & Tahfidz',
        date: 'November 2026',
        description: '',
        image_url: ''
    });

    // Program CRUD State (Pengelola Program Publik dari Web Admin)
    const [showProgramForm, setShowProgramForm] = useState(false);
    const [editingProgramId, setEditingProgramId] = useState(null);
    const [programForm, setProgramForm] = useState({
        title: '',
        category: 'Pendidikan',
        description: '',
        collected: 0,
        target: 25000000,
        donors: 0
    });

    // Keyboard shortcut (Cmd/Ctrl + K) untuk Command Palette ala Shadcn Admin
    useEffect(() => {
        const handleKeyDown = (e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
                e.preventDefault();
                setCommandPaletteOpen((prev) => !prev);
            } else if (e.key === 'Escape') {
                setCommandPaletteOpen(false);
                setShowNotifDropdown(false);
                setShowUserDropdown(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    useEffect(() => {
        try {
            localStorage.setItem('assholihin_gemini_adoption_cache', JSON.stringify(geminiAnalysisMap));
        } catch {
            // ignore
        }
    }, [geminiAnalysisMap]);

    /**
     * Memanggil Gemini 3.5 Flash API untuk analisis adopsi anak secara mendalam
     */
    const requestGeminiAdoptionAnalysis = async (child, forceRefresh = false) => {
        if (!child) return;
        const childKey = `${child.id}_${child.nama}_${child.usia}_${child.statusWali || ''}_${child.dokumenHukum || ''}`;

        if (!forceRefresh && geminiAnalysisMap[childKey]) {
            return;
        }

        setGeminiLoadingMap((prev) => ({ ...prev, [child.id]: true }));

        const prompt = `Anda adalah sistem AI Pakar Hukum Adopsi Anak & Perlindungan Anak Indonesia.
Gunakan HANYA rujukan hukum yang benar berikut ini (jangan mengarang nomor pasal):
- PP No. 54 Tahun 2007 Pasal 12: Kategori usia anak yang diangkat adalah (a) di bawah 6 tahun = prioritas utama; (b) 6 sampai di bawah 12 tahun = hanya jika ada alasan mendesak; (c) 12 sampai di bawah 18 tahun = hanya jika memerlukan perlindungan khusus.
- PP No. 54 Tahun 2007 Pasal 13: Syarat COTA meliputi usia 30-55 tahun, seagama dengan anak, menikah minimal 5 tahun, maksimal 1 anak, sehat jasmani/rohani, berkelakuan baik, mampu ekonomi/sosial.
- Permensos No. 110/HUK/2009 tentang Persyaratan Pengangkatan Anak.
- Pengangkatan anak TIDAK memutus hubungan darah dengan orang tua kandung.

Analisis kasus anak asuh berikut:
- Nama: ${child.nama}
- Usia: ${child.usia} tahun
- Jenis Kelamin: ${child.jk}
- Kategori Panti: ${child.kategori || 'Yatim'}
- Status Wali / Nasab: ${child.statusWali || 'Tanpa Wali / Terlantar'}
- Dokumen Hukum: ${child.dokumenHukum || 'Lengkap (Akta + Berita Acara Dinsos)'}
- Kondisi Psikologis: ${child.kondisiPsikologis || 'Stabil & Siap Adaptasi'}
- Kronologi & Latar Belakang: ${child.latarBelakang || 'Anak masuk panti untuk pemenuhan kebutuhan pengasuhan dan pendidikan.'}

Rubrik skor 0-100 (total bobot 100%, TANPA nilai dasar +50 dan TANPA pengurangan/minus):
- Status wali/nasab (maks. 35): yatim piatu tanpa wali 35; yatim piatu masih ada kerabat 20; lainnya 0.
- Usia anak (maks. 30): <= 6 tahun 30; 7-12 tahun 20; > 12 tahun 0.
- Dokumen hukum (maks. 20): lengkap 20; sebagian 10; belum lengkap 0.
- Kondisi psikologis (maks. 15): stabil 15; lainnya 0.

Berikan asesmen objektif, akurat secara hukum pengangkatan anak di Indonesia. Balas HANYA JSON murni (tanpa format markdown atau tanda petik backtick):
{
  "score": 92,
  "verdict": "LAYAK DIADOPSI (REKOMENDASI COTA)",
  "statusType": "success",
  "summary": "Penjelasan ringkas kelayakan adopsi dalam 2-3 kalimat lugas.",
  "analysis": {
    "wali": "Analisis status perwalian dan nasab hukum",
    "usia": "Analisis kesesuaian kategori usia anak",
    "dokumen": "Analisis kelengkapan dokumen legal dan sidang PIPA",
    "psikologis": "Analisis kondisi psikologis dan masa adaptasi"
  },
  "recommendations": [
    "Langkah konkret 1",
    "Langkah konkret 2",
    "Langkah konkret 3"
  ]
}`;

        try {
            const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }]
                })
            });

            if (!response.ok) {
                throw new Error(`Gemini API error: ${response.status}`);
            }

            const data = await response.json();
            let rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
            // Membersihkan tanda backtick bila ada
            rawText = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
            const parsed = JSON.parse(rawText);

            setGeminiAnalysisMap((prev) => ({
                ...prev,
                [childKey]: {
                    ...parsed,
                    analyzedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
                    source: 'Gemini 3.5 Flash'
                }
            }));
            showToast(`Analisis Gemini AI selesai untuk ${child.nama}!`);
        } catch (err) {
            console.warn('Gemini AI fetch fallback to local:', err);
            // Fallback deterministic
            const fallback = evaluateChildAdoptionAI(child);
            setGeminiAnalysisMap((prev) => ({
                ...prev,
                [childKey]: {
                    score: fallback.score,
                    verdict: fallback.verdict,
                    statusType: fallback.score >= 75 ? 'success' : fallback.score >= 45 ? 'warning' : 'danger',
                    summary: fallback.recommendation,
                    analysis: {
                        wali: fallback.findings[0] || 'Evaluasi status perwalian standar asrama.',
                        usia: fallback.findings[1] || 'Kesesuaian usia menurut PP No. 54/2007.',
                        dokumen: fallback.findings[2] || 'Kelengkapan administrasi asrama.',
                        psikologis: fallback.findings[3] || 'Kondisi psikologis anak terpantau baik.'
                    },
                    recommendations: [
                        'Verifikasi dokumen berkala bersama pengurus yayasan.',
                        fallback.score >= 75
                            ? 'Koordinasi dengan Tim PIPA Dinsos terkait kelayakan COTA.'
                            : 'Fokuskan anak pada program pendidikan asrama & Orang Tua Asuh.',
                        'Pantau perkembangan emosional dan hafalan Al-Quran secara berkelanjutan.'
                    ],
                    analyzedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
                    source: 'Aturan Terintegrasi (Fallback Offline)'
                }
            }));
            showToast(`Analisis lokal siap untuk ${child.nama}`);
        } finally {
            setGeminiLoadingMap((prev) => ({ ...prev, [child.id]: false }));
        }
    };

    // Sinkronisasi otomatis dengan MySQL XAMPP (hanya saat dijalankan di localhost)
    useEffect(() => {
        const isLocal =
            typeof window !== 'undefined' &&
            (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
        if (!isLocal) return undefined;

        let active = true;
        fetch('http://localhost:3001/api/anak')
            .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
            .then((rows) => {
                if (active && Array.isArray(rows) && rows.length > 0) {
                    setAnakList(rows);
                    setMysqlConnected(true);
                }
            })
            .catch(() => {
                if (active) setMysqlConnected(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const showToast = (msg) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(''), 4000);
    };

    // Rubrik kelayakan COTA: total bobot 100%, tanpa nilai dasar +50 & tanpa minus.
    // Usia ideal 30, pernikahan >= 5 tahun 30, penghasilan mampu 20, dokumen lengkap 20.
    const evaluateCotaCompatibility = (app) => {
        let score = 0;
        const age = Number(app.usia || 30);
        if (age >= 30 && age <= 55) score += 30;
        if ((app.statusNikah || '').includes('>= 5')) score += 30;
        if ((app.penghasilan || '').includes('7.500') || (app.penghasilan || '').includes('> Rp 15')) score += 20;
        if ((app.kesiapanDokumen || '').includes('Lengkap')) score += 20;

        return Math.max(0, Math.min(100, score));
    };

    const formatWaNumber = (raw) => {
        const digits = String(raw || '').replace(/[^0-9]/g, '');
        if (!digits) return '';
        return digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
    };

    const maskWaCrypto = (raw) => {
        const clean = String(raw || '').replace(/[^0-9]/g, '');
        if (clean.length <= 6) return clean || 'Belum diatur';
        return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
    };

    const getScoreBadgeClass = (pct) => {
        if (pct >= 80) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
        if (pct >= 60) return 'bg-sky-50 text-sky-700 border-sky-200';
        if (pct >= 40) return 'bg-amber-50 text-amber-700 border-amber-200';
        return 'bg-rose-50 text-rose-700 border-rose-200';
    };

    const getScoreBarClass = (pct) => {
        if (pct >= 80) return 'bg-emerald-500';
        if (pct >= 60) return 'bg-sky-500';
        if (pct >= 40) return 'bg-amber-500';
        return 'bg-rose-500';
    };

    const handleTriggerCotaAI = async (app) => {
        setSelectedCotaForAI(app);
        setCotaAiAnalyzing(true);
        setCotaAiStep(1);

        const stepTimers = [
            setTimeout(() => setCotaAiStep(2), 800),
            setTimeout(() => setCotaAiStep(3), 1600),
            setTimeout(() => setCotaAiStep(4), 2400)
        ];

        const minDelay = new Promise((resolve) => setTimeout(resolve, 3200));

        const geminiPromise = (async () => {
            if (!GEMINI_API_KEY) return null;
            try {
                const prompt = `Anda adalah AI Pakar Asesmen Kelayakan Calon Orang Tua Angkat.
Gunakan HANYA rujukan hukum resmi: PP No. 54 Tahun 2007 Pasal 12 & Pasal 13, serta Permensos No. 110/HUK/2009 (jangan mengarang pasal lain).
Catatan penting: Usia COTA 30-55 tahun, seagama dengan anak, menikah minimal 5 tahun, maksimal 1 anak, sehat jasmani/rohani, berkelakuan baik. Untuk Orang Tua Tunggal (single parent), arahkan ke Jalur Khusus Izin Menteri Sosial / Dinsos Provinsi, jangan langsung ditolak.

Evaluasi pemohon berikut:
- Nama: ${app.namaLengkap} (${app.kewarganegaraan || 'WNI'}, Agama: ${app.agama || 'Islam'})
- Usia: ${app.usia} tahun
- Status Nikah: ${app.statusNikah}
- Jumlah Anak Saat Ini: ${app.jumlahAnak || '0'}
- Pekerjaan: ${app.pekerjaanFinal || app.pekerjaan}
- Penghasilan: ${app.penghasilan}
- Tempat Tinggal: ${app.tempatTinggalFinal || app.tempatTinggal}
- Kesehatan & SKCK: ${app.sehatJasmaniRohani || 'Sehat'} | ${app.bebasPidana || 'Baik'}
- Alasan Adopsi: ${app.alasanAdopsiFinal || app.alasanAdopsi}
- Kesiapan Dokumen: ${app.kesiapanDokumen}

Rubrik skor 0-100 (total bobot 100%, TANPA nilai dasar +50 dan TANPA pengurangan/minus):
- Usia ideal 30-55 tahun: 30 poin.
- Status menikah minimal 5 tahun: 30 poin (single parent diarahkan ke jalur khusus, 0 poin).
- Penghasilan >= Rp 7.500.000/bulan: 20 poin.
- Kesiapan dokumen lengkap: 20 poin.

Balas HANYA JSON murni tanpa markdown:
{
  "score": 82,
  "summary": "Ringkasan 1-2 kalimat penilaian objektif.",
  "reasons": [
    {"title": "Usia & Kematangan", "status": "Memenuhi", "desc": "Penjelasan singkat"},
    {"title": "Stabilitas Pernikahan", "status": "Memenuhi", "desc": "Penjelasan singkat"},
    {"title": "Ekonomi & Hunian", "status": "Memenuhi", "desc": "Penjelasan singkat"},
    {"title": "Kesiapan Dokumen Legal", "status": "Memenuhi", "desc": "Penjelasan singkat"}
  ]
}`;
                const res = await fetch(
                    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`,
                    {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
                    }
                );
                if (!res.ok) return null;
                const data = await res.json();
                let raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
                raw = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
                const parsed = JSON.parse(raw);
                return { ...parsed, source: 'Gemini 3.5 Flash' };
            } catch {
                return null;
            }
        })();

        const [geminiRes] = await Promise.all([geminiPromise, minDelay]);
        stepTimers.forEach(clearTimeout);
        if (geminiRes) {
            setCotaGeminiMap((prev) => ({ ...prev, [app.id]: geminiRes }));
        }
        setCotaAiAnalyzing(false);
        setCotaAiStep(0);
    };

    const handleSendWaVerification = () => {
        const clean = formatWaNumber(waDraft);
        if (clean.length < 9) {
            showToast('Masukkan nomor WhatsApp yang valid.');
            return;
        }
        const code = String(Math.floor(100000 + Math.random() * 900000));
        setWaOtpSent(code);
        setWaOtpInput('');
        showToast(`Kode verifikasi WA: ${code}`);
    };

    const handleVerifyAndSaveWa = (e) => {
        e.preventDefault();
        if (waOtpInput.trim() !== waOtpSent) {
            showToast('Kode verifikasi tidak sesuai.');
            return;
        }
        const clean = formatWaNumber(waDraft);
        setAdminWaNumber(clean);
        try {
            localStorage.setItem('assholihin_admin_wa', clean);
        } catch {
            // ignore
        }
        setShowWaModal(false);
        setWaOtpSent('');
        setWaOtpInput('');
        showToast('Nomor WhatsApp Admin berhasil diverifikasi & disimpan.');
    };

    const getCotaAnalysisReasons = (app) => {
        const age = Number(app.usia || 30);
        return [
            {
                title: 'Usia & Kematangan Pemohon',
                status: age >= 30 && age <= 55 ? 'Memenuhi' : 'Perlu Tinjauan',
                desc:
                    age >= 30 && age <= 55
                        ? `Usia ${age} tahun berada pada rentang ideal (30–55 tahun) sesuai PP No. 54/2007.`
                        : `Usia ${age} tahun berada di luar rentang ideal standar (30–55 tahun).`
            },
            {
                title: 'Stabilitas Pernikahan',
                status: (app.statusNikah || '').includes('>= 5') ? 'Memenuhi' : 'Catatan',
                desc: `Status: ${app.statusNikah}. Menentukan stabilitas pengasuhan jangka panjang.`
            },
            {
                title: 'Kemampuan Ekonomi & Hunian',
                status: (app.penghasilan || '').includes('< Rp 3.500') ? 'Perlu Tinjauan' : 'Memenuhi',
                desc: `${app.pekerjaanFinal || app.pekerjaan} (${app.penghasilan}) • Hunian: ${app.tempatTinggalFinal || app.tempatTinggal}.`
            },
            {
                title: 'Kesiapan Dokumen Legal',
                status: (app.kesiapanDokumen || '').includes('Lengkap') ? 'Lengkap' : 'Belum Lengkap',
                desc: app.kesiapanDokumen || 'Menunggu verifikasi berkas fisik.'
            }
        ];
    };

    const handleCotaDecision = (appId, decision) => {
        const target = cotaApplications.find((item) => item.id === appId);
        const updated = cotaApplications.map((item) =>
            item.id === appId
                ? { ...item, status: decision, decidedAt: new Date().toISOString() }
                : item
        );
        setCotaApplications(updated);
        try {
            localStorage.setItem('assholihin_adoption_applications', JSON.stringify(updated));
        } catch {
            // ignore
        }
        logHistory({
            entity: 'adopsi',
            action: 'status',
            entityId: appId,
            summary: `Pengajuan adopsi ${appId} a.n. ${target?.namaLengkap || '-'} ditetapkan ${decision}`,
            before: target || null,
            after: updated.find((item) => item.id === appId) || null,
            actor: adminUser?.name || 'Admin'
        });

        if (decision === 'DITERIMA' && target?.whatsapp) {
            const wa = formatWaNumber(target.whatsapp);
            const msg = encodeURIComponent(
                `Assalamu'alaikum Bapak/Ibu ${target.namaLengkap}, pengajuan adopsi Anda (${target.id}) di Panti Asuhan As-Sholihin Candimulyo telah *DITERIMA* untuk tahap verifikasi lanjutan & Home Visit. Terima kasih.`
            );
            window.open(`https://wa.me/${wa}?text=${msg}`, '_blank', 'noopener,noreferrer');
        }

        showToast(
            decision === 'DITERIMA'
                ? 'Pengajuan adopsi COTA DITERIMA & notifikasi WA disiapkan.'
                : 'Pengajuan adopsi COTA DITOLAK.'
        );
    };

    const handleSaveCota = (e) => {
        e.preventDefault();
        let updated;
        const beforeApp = editingCotaId
            ? cotaApplications.find((item) => String(item.id) === String(editingCotaId)) || null
            : null;
        if (editingCotaId) {
            updated = cotaApplications.map((item) =>
                item.id === editingCotaId ? { ...item, ...cotaForm } : item
            );
            showToast('Data pengajuan COTA diperbarui.');
        } else {
            const newApp = {
                id: `COTA-${Date.now()}`,
                ...cotaForm,
                status: 'MENUNGGU_VERIFIKASI',
                createdAt: new Date().toISOString()
            };
            updated = [newApp, ...cotaApplications];
            showToast('Pengajuan COTA baru ditambahkan.');
        }
        setCotaApplications(updated);
        try {
            localStorage.setItem('assholihin_adoption_applications', JSON.stringify(updated));
        } catch {
            // ignore
        }
        const afterApp = updated.find((item) =>
            editingCotaId ? String(item.id) === String(editingCotaId) : item.namaLengkap === cotaForm.namaLengkap
        );
        logHistory({
            entity: 'adopsi',
            action: editingCotaId ? 'ubah' : 'tambah',
            entityId: afterApp?.id || editingCotaId || '',
            summary: `${editingCotaId ? 'Mengubah' : 'Menambah'} pengajuan adopsi COTA a.n. ${afterApp?.namaLengkap || cotaForm.namaLengkap || '-'
                }`,
            before: beforeApp,
            after: afterApp || null,
            actor: adminUser?.name || 'Admin'
        });
        setShowCotaForm(false);
        setEditingCotaId(null);
    };

    const handleEditCota = (app) => {
        setEditingCotaId(app.id);
        setCotaForm({
            namaLengkap: app.namaLengkap || '',
            usia: app.usia || 34,
            whatsapp: app.whatsapp || '',
            statusNikah: app.statusNikah || 'Menikah (>= 5 Tahun)',
            pekerjaan: app.pekerjaanFinal || app.pekerjaan || '',
            penghasilan: app.penghasilan || 'Rp 7.500.000 - Rp 15.000.000 / bulan',
            tempatTinggal: app.tempatTinggalFinal || app.tempatTinggal || 'Rumah Milik Sendiri',
            alasanAdopsi: app.alasanAdopsiFinal || app.alasanAdopsi || '',
            kesiapanDokumen: app.kesiapanDokumen || 'Lengkap (KTP, KK, Akta Nikah, SKCK, Ket. Sehat)'
        });
        setShowCotaForm(true);
    };

    const handlePairChild = (cotaId, child) => {
        const alreadyPairedOther = cotaApplications.find(
            (a) => a.id !== cotaId && String(a.pairedChildId) === String(child.id)
        );
        if (alreadyPairedOther) {
            showToast(`Anak ${child.nama} sudah dipasangkan dengan pengajuan ${alreadyPairedOther.namaLengkap || alreadyPairedOther.id}.`, 'error');
            return;
        }
        if (!window.confirm(`Pasangkan ${child.nama} dengan pengajuan ini? Anak yang sudah dipilih tidak dapat dipasangkan ke keluarga lain.`)) return;

        const updated = cotaApplications.map((a) =>
            a.id === cotaId
                ? {
                    ...a,
                    pairedChildId: child.id,
                    pairedChildName: child.nama,
                    pairedAt: new Date().toISOString()
                }
                : a
        );
        setCotaApplications(updated);
        try {
            localStorage.setItem('assholihin_adoption_applications', JSON.stringify(updated));
            window.dispatchEvent(new Event('assholihin-data-updated'));
        } catch {
            // ignore
        }
        setSelectedCotaForAI((prev) =>
            prev && prev.id === cotaId
                ? { ...prev, pairedChildId: child.id, pairedChildName: child.nama, pairedAt: new Date().toISOString() }
                : prev
        );
        logHistory({
            entity: 'adopsi',
            action: 'ubah',
            entityId: cotaId,
            summary: `Memasangkan anak ${child.nama} dengan pengajuan ${cotaId}`,
            actor: adminUser?.name || 'Admin'
        });
        showToast(`${child.nama} berhasil dipasangkan dengan pengajuan ini.`);
    };

    const handleDeleteCota = (appId) => {
        const beforeApp = cotaApplications.find((item) => String(item.id) === String(appId)) || null;
        const updated = cotaApplications.filter((item) => item.id !== appId);
        setCotaApplications(updated);
        if (selectedCotaForAI?.id === appId) setSelectedCotaForAI(null);
        try {
            localStorage.setItem('assholihin_adoption_applications', JSON.stringify(updated));
        } catch {
            // ignore
        }
        logHistory({
            entity: 'adopsi',
            action: 'hapus',
            entityId: appId,
            summary: `Menghapus pengajuan adopsi ${appId} a.n. ${beforeApp?.namaLengkap || '-'}`,
            before: beforeApp,
            after: null,
            actor: adminUser?.name || 'Admin'
        });
        showToast('Data pengajuan COTA dihapus (riwayat tetap tersimpan).');
    };

    // ========================================================================
    // IMPORT & EXPORT EXCEL (.XLSX) - ANAK, DONATUR, KEUANGAN
    // ========================================================================
    const handleExportAnakXlsx = () => {
        const rows = anakList.map((a, idx) => ({
            NO: idx + 1,
            NAMA: a.nama,
            JENIS_KELAMIN: a.jk,
            USIA: a.usia,
            KATEGORI: a.kategori,
            JENJANG: a.jenjang,
            SEKOLAH: a.sekolah,
            STATUS_WALI: a.statusWali || '',
            DOKUMEN_HUKUM: a.dokumenHukum || '',
            KONDISI_PSIKOLOGIS: a.kondisiPsikologis || '',
            LATAR_BELAKANG: a.latarBelakang || ''
        }));
        const ws = XLSX.utils.json_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'ANAK');
        XLSX.writeFile(wb, 'DATA_ANAK_ASSHOLIHIN.xlsx');
        showToast('Data Anak berhasil diexport ke .xlsx!');
    };

    const handleImportAnakXlsx = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const wb = XLSX.read(evt.target.result, { type: 'array' });
                const ws = wb.Sheets[wb.SheetNames[0]];
                const rawRows = XLSX.utils.sheet_to_json(ws, { defval: '' });
                const imported = rawRows
                    .filter((r) => r.NAMA || r.nama || r['NAMA ANAK'] || r['N A M A'])
                    .map((r, i) => ({
                        id: Date.now() + i,
                        nama: String(r.NAMA || r.nama || r['NAMA ANAK'] || r['N A M A']).trim(),
                        jk: String(r.JENIS_KELAMIN || r.jk || r.JK || 'Laki-laki').includes('P') ? 'Perempuan' : 'Laki-laki',
                        usia: Number(r.USIA || r.usia || 10) || 10,
                        kategori: String(r.KATEGORI || r.kategori || 'Yatim'),
                        jenjang: String(r.JENJANG || r.jenjang || 'SD'),
                        sekolah: String(r.SEKOLAH || r.sekolah || 'Candimulyo, Jombang'),
                        hafalan: 'Juz 30',
                        kesehatan: 'Sehat Baik',
                        statusMukim: 'Mukim Asrama',
                        statusWali: String(r.STATUS_WALI || 'Tanpa Wali / Terlantar'),
                        dokumenHukum: String(r.DOKUMEN_HUKUM || 'Lengkap (Akta + Berita Acara Dinsos)'),
                        kondisiPsikologis: String(r.KONDISI_PSIKOLOGIS || 'Stabil & Siap Adaptasi'),
                        latarBelakang: String(r.LATAR_BELAKANG || 'Data diimport dari file Excel.')
                    }));
                if (imported.length > 0) {
                    setAnakList((prev) => [...imported, ...prev]);
                    imported.forEach((item) => {
                        logHistory({
                            entity: 'anak',
                            action: 'tambah',
                            entityId: item.id,
                            summary: `Import data anak asuh dari Excel: ${item.nama || item.id}`,
                            after: item,
                            actor: adminUser?.name || 'Admin'
                        });
                    });
                    showToast(`${imported.length} data anak berhasil diimport dari Excel!`);
                } else {
                    showToast('Format baris Excel tidak dikenali.');
                }
            } catch {
                showToast('Gagal membaca file Excel.');
            }
        };
        reader.readAsArrayBuffer(file);
        e.target.value = '';
    };

    const handleExportDonasiXlsx = () => {
        const rows = donationList.map((d, idx) => ({
            NO: idx + 1,
            NAMA_DONATUR: d.donorName || d.name || 'Hamba Allah',
            PROGRAM: d.program || 'Santunan & Pendidikan',
            NOMINAL: Number(d.amount || 0),
            METODE: d.method || 'QRIS',
            STATUS: d.status || 'Berhasil',
            TANGGAL: d.date || d.time_ago || ''
        }));
        const ws = XLSX.utils.json_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'REKAP_DONATUR');
        XLSX.writeFile(wb, 'REKAP_DONATUR_ASSHOLIHIN.xlsx');
        showToast('Rekap Donatur berhasil diexport ke .xlsx!');
    };

    const handleImportDonasiXlsx = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const wb = XLSX.read(evt.target.result, { type: 'array' });
                const ws = wb.Sheets[wb.SheetNames[0]];
                const rawRows = XLSX.utils.sheet_to_json(ws, { defval: '' });
                const imported = rawRows
                    .filter((r) => r.NAMA_DONATUR || r['N A M A'] || r.NAMA || r.donorName)
                    .map((r, i) => {
                        const janVal = Number(r.JAN || r.PEB || r.MAR || 0);
                        const amount = Number(r.NOMINAL || r.amount || janVal || 100000) || 100000;
                        return {
                            id: `IMP-DON-${Date.now()}-${i}`,
                            donorName: String(r.NAMA_DONATUR || r['N A M A'] || r.NAMA || r.donorName).trim(),
                            program: String(r.PROGRAM || r.ALAMAT || 'Donatur Tetap Yayasan'),
                            amount,
                            method: String(r.METODE || 'Rekap Excel'),
                            status: String(r.STATUS || 'Berhasil'),
                            date: String(r.TANGGAL || new Date().toISOString().slice(0, 10))
                        };
                    });
                if (imported.length > 0) {
                    imported.forEach((item) => {
                        upsertDonation(item, {
                            log: true,
                            actor: adminUser?.name || 'Admin',
                            summary: `Import donasi dari Excel: ${item.id} a.n. ${item.donorName} (${formatIDR(item.amount)})`
                        });
                    });
                    setDonationList(readDonationHistory());
                    showToast(`${imported.length} data donatur berhasil diimport dari Excel!`);
                } else {
                    showToast('Format baris Excel donatur tidak dikenali.');
                }
            } catch {
                showToast('Gagal membaca file Excel donatur.');
            }
        };
        reader.readAsArrayBuffer(file);
        e.target.value = '';
    };

    const handleExportKasXlsx = () => {
        const rows = kasList.map((k, idx) => ({
            NO: idx + 1,
            TANGGAL: k.tanggal || '',
            JENIS: k.jenis || 'MASUK',
            KATEGORI: k.kategori || '',
            URAIAN: k.uraian || '',
            NOMINAL: Number(k.nominal || 0),
            PENANGGUNG_JAWAB: k.pj || ''
        }));
        const ws = XLSX.utils.json_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'KEUANGAN');
        XLSX.writeFile(wb, 'REKAPITULASI_KEUANGAN_ASSHOLIHIN.xlsx');
        showToast('Rekapitulasi Keuangan berhasil diexport ke .xlsx!');
    };

    const handleImportKasXlsx = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const wb = XLSX.read(evt.target.result, { type: 'array' });
                const ws = wb.Sheets[wb.SheetNames[0]];
                const rawRows = XLSX.utils.sheet_to_json(ws, { defval: '' });
                const imported = rawRows
                    .filter((r) => r.URAIAN || r.uraian || r.KATEGORI || r.NOMINAL)
                    .map((r, i) => ({
                        id: `IMP-KAS-${Date.now()}-${i}`,
                        tanggal: String(r.TANGGAL || r.tanggal || new Date().toISOString().slice(0, 10)),
                        jenis: String(r.JENIS || r.jenis || 'MASUK').toUpperCase().includes('KELUAR') ? 'KELUAR' : 'MASUK',
                        kategori: String(r.KATEGORI || r.kategori || 'Operasional Panti'),
                        uraian: String(r.URAIAN || r.uraian || 'Transaksi Rekap Excel'),
                        nominal: Number(r.NOMINAL || r.nominal || 0) || 0,
                        pj: String(r.PENANGGUNG_JAWAB || r.pj || 'Bendahara Yayasan')
                    }));
                if (imported.length > 0) {
                    setKasList((prev) => [...imported, ...prev]);
                    imported.forEach((item) => {
                        logHistory({
                            entity: 'kas',
                            action: 'tambah',
                            entityId: item.id,
                            summary: `Import kas dari Excel: ${item.jenis} ${item.kategori} ${formatIDR(item.nominal)}`,
                            after: item,
                            actor: adminUser?.name || 'Admin'
                        });
                    });
                    showToast(`${imported.length} transaksi keuangan berhasil diimport dari Excel!`);
                } else {
                    showToast('Format baris Excel keuangan tidak dikenali.');
                }
            } catch {
                showToast('Gagal membaca file Excel keuangan.');
            }
        };
        reader.readAsArrayBuffer(file);
        e.target.value = '';
    };

    // Persist changes
    useEffect(() => {
        localStorage.setItem('assholihin_admin_anak_v3', JSON.stringify(anakList));
        localStorage.setItem('assholihin_admin_anak', JSON.stringify(anakList));
        window.dispatchEvent(new Event('assholihin-data-updated'));
    }, [anakList]);

    useEffect(() => {
        localStorage.setItem('assholihin_admin_kas', JSON.stringify(kasList));
        window.dispatchEvent(new Event('assholihin-data-updated'));
    }, [kasList]);

    useEffect(() => {
        localStorage.setItem('assholihin_admin_gallery', JSON.stringify(galleryList));
        window.dispatchEvent(new Event('assholihin-data-updated'));
    }, [galleryList]);

    useEffect(() => {
        localStorage.setItem('assholihin_admin_programs', JSON.stringify(programList));
        window.dispatchEvent(new Event('assholihin-data-updated'));
    }, [programList]);

    // Auto-Polling Midtrans Transactions & Live Notifications
    const syncMidtransOrders = async (silent = true) => {
        if (!silent) setIsSyncingMidtrans(true);
        try {
            const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api';
            const formatDate = (value) =>
                new Intl.DateTimeFormat('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric'
                }).format(new Date(value || Date.now()));

            const readMeta = (orderId) => {
                try {
                    const raw = localStorage.getItem(`donasi_meta_${orderId}`);
                    return raw ? JSON.parse(raw) : null;
                } catch {
                    return null;
                }
            };

            const mapMetaStatus = (meta) => {
                const st = String(meta?.status || '').toLowerCase();
                if (['paid', 'success', 'settlement', 'capture', 'berhasil', 'lunas'].some((k) => st.includes(k))) {
                    return 'Berhasil';
                }
                if (
                    ['expired', 'failed', 'cancelled', 'cancel', 'deny', 'gagal', 'batal', 'kedaluwarsa'].some((k) =>
                        st.includes(k)
                    )
                ) {
                    return 'Gagal / Kedaluwarsa (Auto-Cancel)';
                }
                if (meta?.mode === 'manual') return 'Menunggu Konfirmasi';
                return 'Menunggu Pembayaran';
            };

            const mapMeta = (meta) => ({
                id: meta.order_id,
                donorName: meta.customer_name || meta.donorName || 'Hamba Allah',
                email: meta.customer_email || meta.email || '-',
                no_wa: meta.no_wa || '',
                date: formatDate(meta.created_at),
                program: meta.program || 'Santunan & Pendidikan Anak Yatim',
                programId: meta.programId || '',
                amount: Number(meta.amount || 0),
                method: (meta.method || meta.payment_channel || (meta.mode === 'manual' ? 'Transfer Manual' : 'MIDTRANS SNAP')).replace(
                    /_/g,
                    ' '
                ),
                mode: meta.mode || 'gateway',
                status: mapMetaStatus(meta),
                proofImage: meta.proofImage || '',
                proofName: meta.proofName || '',
                note: meta.pesan || '',
                source: 'Publik',
                created_at: meta.created_at || '',
                expires_at: meta.expires_at ?? null
            });

            const mapServerOrder = (so) => {
                const st = String(so.status || '').toLowerCase();
                return {
                    id: so.order_id,
                    donorName: so.customer_name || 'Hamba Allah',
                    email: so.customer_email || '-',
                    date: formatDate(so.created_at),
                    program: so.program || 'Santunan & Pendidikan Anak Yatim',
                    programId: so.programId || so.program_id || '',
                    amount: Number(so.amount || 0),
                    method: (so.method || so.payment_channel || 'MIDTRANS SNAP').replace(/_/g, ' '),
                    mode: 'gateway',
                    status:
                        ['paid', 'success', 'settlement', 'capture'].includes(st)
                            ? 'Berhasil'
                            : ['expired', 'failed', 'cancelled', 'cancel', 'deny'].includes(st)
                                ? 'Gagal / Kedaluwarsa (Auto-Cancel)'
                                : 'Menunggu Pembayaran',
                    source: 'Publik',
                    created_at: so.created_at || '',
                    expires_at: so.expires_at || null
                };
            };

            const deletedAtStart = new Set(readDeletedDonationIds());
            const remoteById = new Map();

            // 1. Baca metadata lokal (termasuk pengajuan manual QRIS/transfer bank)
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && key.startsWith('donasi_meta_')) {
                    try {
                        const meta = JSON.parse(localStorage.getItem(key));
                        if (meta && meta.order_id && !deletedAtStart.has(String(meta.order_id))) {
                            remoteById.set(String(meta.order_id), mapMeta(meta));
                        }
                    } catch { }
                }
            }

            // 2. Ambil daftar order dari server; order manual tidak boleh ditimpa server
            try {
                const res = await fetch(`${baseUrl}/orders?t=${Date.now()}`);
                if (res.ok) {
                    const serverOrders = await res.json();
                    if (Array.isArray(serverOrders)) {
                        serverOrders.forEach((so) => {
                            if (!so || !so.order_id) return;
                            const id = String(so.order_id);
                            if (deletedAtStart.has(id)) return;
                            const meta = readMeta(id);
                            if (meta?.mode === 'manual') return;
                            const mapped = mapServerOrder(so);
                            const prev = remoteById.get(id);
                            const combined = { ...(prev || {}), ...mapped };
                            // Jangan turunkan status yang sudah final (mis. sudah Berhasil di lokal)
                            if (prev && isFinalDonationStatus(prev.status) && !isFinalDonationStatus(mapped.status)) {
                                combined.status = prev.status;
                            }
                            if (prev) {
                                combined.proofImage = prev.proofImage || mapped.proofImage || '';
                                combined.proofName = prev.proofName || mapped.proofName || '';
                                combined.no_wa = prev.no_wa || mapped.no_wa || '';
                            }
                            remoteById.set(id, combined);
                        });
                    }
                }
            } catch { }

            // 3. Notifikasi Midtrans
            try {
                const notifRes = await fetch(`${baseUrl}/notification?t=${Date.now()}`);
                if (notifRes.ok) {
                    const notifData = await notifRes.json();
                    if (Array.isArray(notifData)) {
                        setNotifications(notifData);
                        if (notifData.length > 0) {
                            const newest = notifData[0];
                            const storedLast = localStorage.getItem('assholihin_last_notif_id');
                            if (newest.id && newest.id !== storedLast) {
                                localStorage.setItem('assholihin_last_notif_id', newest.id);
                                showToast(`🔔 ${newest.title}: ${newest.message}`);
                            }
                        }
                    }
                }
            } catch { }

            // 4. Gabungkan hasil remote ke data lokal TERBARU.
            //    Data yang sudah dihapus admin (tombstone) tidak boleh muncul kembali.
            const deletedNow = new Set(readDeletedDonationIds());
            const current = readDonationHistory().filter(
                (d) => d && d.id && !deletedNow.has(String(d.id))
            );
            const currentById = new Map(current.map((d) => [String(d.id), d]));
            const added = [];

            remoteById.forEach((remote, id) => {
                if (deletedNow.has(id)) return;
                const existing = currentById.get(id);
                if (!existing) {
                    added.push(remote);
                    currentById.set(id, remote);
                    return;
                }
                // Donasi manual diverifikasi admin, bukan oleh Midtrans/server.
                const meta = readMeta(id);
                if (isManualDonation(existing) || meta?.mode === 'manual') return;

                const merged = {
                    ...remote,
                    ...existing,
                    // Field pelengkap dari meta/server tetap dipertahankan bila data lama kosong
                    proofImage: existing.proofImage || remote.proofImage || '',
                    proofName: existing.proofName || remote.proofName || '',
                    no_wa: existing.no_wa || remote.no_wa || '',
                    note: existing.note || remote.note || '',
                    created_at: existing.created_at || remote.created_at || '',
                    expires_at: existing.expires_at ?? remote.expires_at ?? null
                };
                if (remote.status === 'Berhasil' || !isFinalDonationStatus(existing.status)) {
                    merged.status = remote.status;
                }
                if (Number(remote.amount) > 0 && !Number(existing.amount)) {
                    merged.amount = Number(remote.amount);
                }
                merged.method = existing.method || remote.method;
                merged.donorName = existing.donorName || remote.donorName;
                merged.email = existing.email && existing.email !== '-' ? existing.email : remote.email;
                merged.program = existing.program || remote.program;
                merged.programId = existing.programId || remote.programId || '';
                currentById.set(id, merged);
            });

            // 5. Cek status langsung ke Midtrans hanya untuk order gateway yang belum final
            const statusTargets = [];
            currentById.forEach((item, id) => {
                if (deletedNow.has(id)) return;
                if (!id.startsWith('DONASI-')) return;
                if (isManualDonation(item)) return;
                const meta = readMeta(id);
                if (meta?.mode === 'manual') return;
                if (isFinalDonationStatus(item.status)) return;
                statusTargets.push(item);
            });

            const statusUpdates = new Map();
            const statusChangeLogs = [];

            await Promise.all(
                statusTargets.map(async (item) => {
                    try {
                        const statusRes = await fetch(
                            `${baseUrl}/landing/payment/status/${encodeURIComponent(item.id)}?t=${Date.now()}`
                        );
                        if (!statusRes.ok) return;
                        const statusJson = await statusRes.json();
                        if (!statusJson?.success || !statusJson?.data) return;
                        const d = statusJson.data;
                        const st = String(d.status || '').toLowerCase();
                        const newStatus =
                            ['paid', 'success', 'settlement', 'capture'].includes(st)
                                ? 'Berhasil'
                                : ['expired', 'failed', 'cancelled', 'cancel', 'deny'].includes(st)
                                    ? 'Gagal / Kedaluwarsa (Auto-Cancel)'
                                    : 'Menunggu Pembayaran';
                        const after = {
                            ...item,
                            donorName: item.donorName || readMeta(item.id)?.customer_name || d.customer_name || 'Hamba Allah',
                            amount: Number(item.amount || d.amount || 0),
                            method: (d.payment_channel || item.method || 'MIDTRANS SNAP').replace(/_/g, ' '),
                            status: newStatus
                        };
                        statusUpdates.set(String(item.id), after);
                        if (item.status !== 'Berhasil' && newStatus === 'Berhasil') {
                            showToast(
                                `✅ Donasi ${after.donorName || 'Donatur'} (${item.id}) telah LUNAS!`
                            );
                            statusChangeLogs.push({ before: { ...item }, after });
                        }
                    } catch { }
                })
            );

            statusUpdates.forEach((updatedItem, id) => {
                if (deletedNow.has(id)) return;
                const existing = currentById.get(id);
                if (!existing) return;
                if (isManualDonation(existing)) return;
                if (readMeta(id)?.mode === 'manual') return;
                currentById.set(id, updatedItem);
            });

            // 4b. Susun ulang dari data localStorage TERBARU agar perubahan admin
            //     yang terjadi selama proses sinkronisasi tidak tertimpa.
            const originalById = new Map(current.map((d) => [String(d.id), d]));
            const deletedFinal = new Set(readDeletedDonationIds());
            const fresh = readDonationHistory().filter(
                (d) => d && d.id && !deletedFinal.has(String(d.id))
            );
            const freshById = new Map(fresh.map((d) => [String(d.id), d]));

            // Tambahkan order baru yang belum ada di data lokal
            const additions = [];
            added.forEach((remote) => {
                const id = String(remote.id);
                if (deletedFinal.has(id) || freshById.has(id)) return;
                const computed = currentById.get(id) || remote;
                additions.push(computed);
                freshById.set(id, computed);
            });

            // Terapkan pembaruan hasil merge/polling hanya bila entri tersebut
            // belum diubah oleh aksi admin selama sinkronisasi berjalan.
            currentById.forEach((computed, id) => {
                if (deletedFinal.has(id)) return;
                const original = originalById.get(id);
                if (!original) return;
                const freshItem = freshById.get(id);
                if (!freshItem) return;
                if (JSON.stringify(freshItem) !== JSON.stringify(original)) return;
                if (JSON.stringify(computed) !== JSON.stringify(original)) {
                    freshById.set(id, computed);
                }
            });

            const orderedFresh = fresh.map((d) => freshById.get(String(d.id))).filter(Boolean);
            const seen = new Set();
            const nextList = [...additions.reverse(), ...orderedFresh].filter((item) => {
                const id = String(item?.id || '');
                if (!id || seen.has(id) || deletedFinal.has(id)) return false;
                seen.add(id);
                return true;
            });

            const beforeRaw = readDonationHistory();
            let changed = false;
            try {
                changed = JSON.stringify(beforeRaw) !== JSON.stringify(nextList);
            } catch {
                changed = true;
            }
            if (changed) writeDonationHistory(nextList);
            setDonationList((prev) => {
                try {
                    return JSON.stringify(prev) === JSON.stringify(nextList) ? prev : nextList;
                } catch {
                    return nextList;
                }
            });

            statusChangeLogs.forEach(({ before, after }) => {
                if (readDeletedDonationIds().includes(String(after.id))) return;
                logHistory({
                    entity: 'donasi',
                    action: 'verifikasi',
                    entityId: after.id,
                    summary: `Pembayaran ${after.id} a.n. ${after.donorName || 'Hamba Allah'} terverifikasi LUNAS via ${after.method || 'Midtrans'}`,
                    before,
                    after,
                    actor: 'Sistem Midtrans'
                });
            });
            if (!silent) showToast('Data donatur & status Midtrans berhasil disinkronkan!');
        } catch {
            // fallback
        } finally {
            if (!silent) setIsSyncingMidtrans(false);
        }
    };

    useEffect(() => {
        if (!adminUser) return;
        syncMidtransOrders(true);
        const interval = setInterval(() => syncMidtransOrders(true), 3000);
        window.addEventListener('storage', () => syncMidtransOrders(true));
        return () => clearInterval(interval);
    }, [adminUser]);

    const formatIDR = (val) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0
        }).format(Number(val) || 0);
    };

    // Perhitungan tunggal (sama persis dengan halaman publik / transparansi)
    const keuangan = computeKeuangan({ kasList, donations: donationList });
    // Progres tiap program dihitung dari donasi terverifikasi (sama dengan halaman publik)
    const programListWithProgress = applyProgramProgress(programList, donationList);
    const keuanganChart = computeKeuangan({
        kasList,
        donations: donationList,
        year: keuangan.latestYear
    });
    const basePemasukan = keuangan.totalPemasukan;
    const basePengeluaran = keuangan.totalPengeluaran;
    const saldoAkhir = keuangan.saldo;

    // Sinkronkan state admin bila data localStorage berubah dari luar (mis. hasil pull server / tab lain)
    useEffect(() => {
        const syncFromStorage = () => {
            const same = (a, b) => {
                try {
                    return JSON.stringify(a) === JSON.stringify(b);
                } catch {
                    return false;
                }
            };
            const nextAnak = readAnak();
            const nextKas = readKas();
            const nextPrograms = readProgramsRaw();
            const nextGallery = readGallery();
            const nextDonations = readDonations();

            setAnakList((prev) => (same(prev, nextAnak) ? prev : nextAnak));
            setKasList((prev) => (same(prev, nextKas) ? prev : nextKas));
            setProgramList((prev) => (same(prev, nextPrograms) ? prev : nextPrograms));
            setGalleryList((prev) => (same(prev, nextGallery) ? prev : nextGallery));
            // donationList juga diperbarui oleh syncMidtransOrders; jangan timpa dengan data kosong
            if (Array.isArray(nextDonations)) {
                setDonationList((prev) => (same(prev, nextDonations) ? prev : nextDonations));
            }
            // Sinkronkan pengajuan adopsi yang masuk dari halaman publik
            try {
                const rawApps = localStorage.getItem('assholihin_adoption_applications');
                const nextApps = rawApps ? JSON.parse(rawApps) : [];
                if (Array.isArray(nextApps)) {
                    setCotaApplications((prev) => (same(prev, nextApps) ? prev : nextApps));
                }
            } catch {
                // ignore
            }
            // Sinkronkan riwayat perubahan data
            setHistoryList((prev) => {
                const nextHistory = readHistory();
                return same(prev, nextHistory) ? prev : nextHistory;
            });
            // Sinkronkan pengaturan pembayaran
            const nextPayment = readPaymentSettings();
            setPaymentSettings((prev) => (same(prev, nextPayment) ? prev : nextPayment));
        };

        const handler = () => syncFromStorage();
        window.addEventListener('assholihin-data-updated', handler);
        window.addEventListener('storage', handler);
        return () => {
            window.removeEventListener('assholihin-data-updated', handler);
            window.removeEventListener('storage', handler);
        };
    }, []);

    // Langganan riwayat perubahan data (termasuk pengajuan donasi publik)
    useEffect(() => {
        const refresh = () => {
            const next = readHistory();
            setHistoryList((prev) => {
                try {
                    return JSON.stringify(prev) === JSON.stringify(next) ? prev : next;
                } catch {
                    return next;
                }
            });
        };
        refresh();
        return subscribeHistory(refresh);
    }, []);

    const handleAdminLogout = () => {
        localStorage.removeItem('assholihin_admin_session');
        setAdminUser(null);
    };

    // Handlers Anak Asuh & AI Investigation
    const handleSaveAnak = (e) => {
        e.preventDefault();
        let savedChild;
        const beforeAnak = editingAnakId ? anakList.find((a) => a.id === editingAnakId) || null : null;
        if (editingAnakId) {
            savedChild = { ...anakForm, id: editingAnakId, usia: Number(anakForm.usia) };
            setAnakList((prev) => prev.map((a) => (a.id === editingAnakId ? savedChild : a)));
            showToast('Data anak & parameter AI kelayakan adopsi berhasil diperbarui.');
            logHistory({
                entity: 'anak',
                action: 'ubah',
                entityId: editingAnakId,
                summary: `Mengubah data anak asuh ${savedChild.nama || editingAnakId}`,
                before: beforeAnak,
                after: savedChild,
                actor: adminUser?.name || 'Admin'
            });
        } else {
            savedChild = {
                ...anakForm,
                id: Date.now(),
                usia: Number(anakForm.usia)
            };
            setAnakList((prev) => [savedChild, ...prev]);
            showToast('Data anak baru berhasil ditambahkan & dianalisis oleh AI.');
            logHistory({
                entity: 'anak',
                action: 'tambah',
                entityId: savedChild.id,
                summary: `Menambah anak asuh baru: ${savedChild.nama || 'Tanpa Nama'}`,
                after: savedChild,
                actor: adminUser?.name || 'Admin'
            });
        }
        setSelectedAnakForAI(savedChild);
        setShowAnakForm(false);
        setEditingAnakId(null);
    };

    const handleEditAnak = (anak) => {
        setEditingAnakId(anak.id);
        setAnakForm({
            nama: anak.nama || '',
            jk: anak.jk || 'Laki-laki',
            usia: anak.usia || 8,
            kategori: anak.kategori || 'Yatim Piatu',
            jenjang: anak.jenjang || 'SD Kelas 2',
            sekolah: anak.sekolah || '',
            hafalan: anak.hafalan || 'Juz 30',
            kesehatan: anak.kesehatan || 'Sehat Baik',
            statusMukim: anak.statusMukim || 'Mukim Asrama',
            statusWali: anak.statusWali || 'Tanpa Wali / Terlantar',
            dokumenHukum: anak.dokumenHukum || 'Lengkap (Akta + Berita Acara Dinsos)',
            kondisiPsikologis: anak.kondisiPsikologis || 'Stabil & Siap Adaptasi',
            latarBelakang: anak.latarBelakang || ''
        });
        setShowAnakForm(true);
    };

    const handleDeleteAnak = (id) => {
        const beforeAnak = anakList.find((a) => String(a.id) === String(id)) || null;
        setAnakList((prev) => prev.filter((a) => a.id !== id));
        if (selectedAnakForAI?.id === id) setSelectedAnakForAI(null);
        logHistory({
            entity: 'anak',
            action: 'hapus',
            entityId: id,
            summary: `Menghapus data anak asuh ${beforeAnak?.nama || id}`,
            before: beforeAnak,
            after: null,
            actor: adminUser?.name || 'Admin'
        });
        showToast('Data anak asuh telah dihapus (riwayat tersimpan di menu Riwayat Perubahan).');
    };

    // Sinkronisasi otomatis Riwayat Donatur (Berhasil) ke Buku Kas sebagai MASUK.
    // Cermin kas `DON-KAS-<id>` selalu mengikuti data donasi terbaru:
    // ditambah saat lunas, diperbarui saat nominal/program berubah, dan dilepas
    // saat donasi tidak lagi berstatus Berhasil.
    useEffect(() => {
        if (!Array.isArray(donationList)) return;
        setKasList((prev) => {
            const desired = new Map();
            donationList.forEach((d) => {
                if (!d || !d.id) return;
                if (!isPaidStatus(d.status)) return;
                const nominal = Number(d.amount || 0);
                if (!(nominal > 0)) return;
                desired.set(`DON-KAS-${d.id}`, {
                    id: `DON-KAS-${d.id}`,
                    tanggal: d.date || d.created_at?.slice(0, 10) || new Date().toISOString().slice(0, 10),
                    jenis: 'MASUK',
                    kategori: d.program || 'Donasi Publik',
                    uraian: `Donasi dari ${d.donorName || d.name || 'Hamba Allah'} (${d.method || 'Online'})`,
                    nominal,
                    pj: 'Otomatis Sistem'
                });
            });

            let changed = false;
            const next = [];
            prev.forEach((k) => {
                const id = k && k.id ? String(k.id) : '';
                if (!id.startsWith('DON-KAS-')) {
                    next.push(k);
                    return;
                }
                const want = desired.get(id);
                if (!want) {
                    changed = true;
                    return;
                }
                const merged = { ...k, ...want };
                const fields = ['jenis', 'tanggal', 'kategori', 'uraian', 'nominal', 'pj'];
                if (fields.some((f) => k[f] !== merged[f])) {
                    changed = true;
                    next.push(merged);
                } else {
                    next.push(k);
                }
                desired.delete(id);
            });

            desired.forEach((want) => {
                next.unshift(want);
                changed = true;
            });

            return changed ? next : prev;
        });
    }, [donationList]);

    // Handlers Kas Umum (CRUD Lengkap)
    const handleSaveKas = (e) => {
        e.preventDefault();
        const formattedDate = new Intl.DateTimeFormat('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        }).format(new Date());

        if (editingKasId) {
            const beforeKas = kasList.find((k) => k.id === editingKasId) || null;
            const afterKas = {
                ...(beforeKas || {}),
                id: editingKasId,
                tanggal: beforeKas?.tanggal || formattedDate,
                jenis: kasForm.jenis,
                kategori: kasForm.kategori,
                uraian: kasForm.uraian,
                nominal: Number(kasForm.nominal),
                pj: kasForm.pj || adminUser?.name || 'Administrator Yayasan'
            };
            setKasList((prev) =>
                prev.map((k) => (k.id === editingKasId ? afterKas : k))
            );
            logHistory({
                entity: 'kas',
                action: 'ubah',
                entityId: editingKasId,
                summary: `Mengubah catatan kas ${editingKasId}: ${kasForm.uraian || kasForm.kategori}`,
                before: beforeKas,
                after: afterKas,
                actor: adminUser?.name || 'Admin'
            });
            setEditingKasId(null);
            showToast('Catatan buku kas berhasil diperbarui.');
        } else {
            const newKas = {
                id: `KAS-${Date.now().toString().slice(-6)}`,
                tanggal: formattedDate,
                jenis: kasForm.jenis,
                kategori: kasForm.kategori,
                uraian: kasForm.uraian,
                nominal: Number(kasForm.nominal),
                pj: kasForm.pj || adminUser?.name || 'Administrator Yayasan'
            };
            setKasList((prev) => [newKas, ...prev]);
            logHistory({
                entity: 'kas',
                action: 'tambah',
                entityId: newKas.id,
                summary: `Mencatat kas ${newKas.jenis} ${newKas.kategori}: ${newKas.uraian || '-'}`,
                after: newKas,
                actor: adminUser?.name || 'Admin'
            });
            showToast('Transaksi buku kas berhasil dicatat & disinkronkan ke halaman depan.');
        }
        setShowKasForm(false);
        setKasForm({
            jenis: 'KELUAR',
            kategori: 'Pangan & Gizi Asrama',
            uraian: '',
            nominal: 500000,
            pj: 'Administrator Yayasan'
        });
    };

    const handleEditKas = (k) => {
        if (String(k.id || '').startsWith('DON-KAS-')) {
            showToast('Catatan kas otomatis mengikuti data donasi. Ubah nominal/status melalui menu Riwayat Donatur.');
            return;
        }
        setEditingKasId(k.id);
        setKasForm({
            jenis: k.jenis || 'KELUAR',
            kategori: k.kategori || 'Pangan & Gizi Asrama',
            uraian: k.uraian || '',
            nominal: Number(k.nominal || 0),
            pj: k.pj || 'Administrator Yayasan'
        });
        setShowKasForm(true);
    };

    const handleDeleteKas = (id) => {
        if (String(id || '').startsWith('DON-KAS-')) {
            showToast('Catatan kas otomatis tidak dapat dihapus langsung. Hapus/ubah donasi terkait di menu Riwayat Donatur.');
            return;
        }
        const beforeKas = kasList.find((k) => k.id === id) || null;
        setKasList((prev) => prev.filter((k) => k.id !== id));
        logHistory({
            entity: 'kas',
            action: 'hapus',
            entityId: id,
            summary: `Menghapus catatan kas ${id}: ${beforeKas?.uraian || beforeKas?.kategori || '-'}`,
            before: beforeKas,
            after: null,
            actor: adminUser?.name || 'Admin'
        });
        showToast('Catatan kas berhasil dihapus (riwayat tersimpan).');
    };

    const handleDeleteDonation = (orderId) => {
        const before = donationList.find((d) => String(d.id) === String(orderId)) || null;
        const { removed } = removeDonation(orderId, { log: true, actor: adminUser?.name || 'Admin' });
        try {
            localStorage.removeItem(`donasi_meta_${orderId}`);
        } catch {
            // ignore
        }
        // Hapus juga cermin kas otomatis agar total keuangan tidak menghitung donasi yang sudah dihapus
        const mirrorId = `DON-KAS-${orderId}`;
        const beforeKas = kasList.find((k) => k.id === mirrorId) || null;
        if (beforeKas) {
            setKasList((prev) => prev.filter((k) => k.id !== mirrorId));
            logHistory({
                entity: 'kas',
                action: 'hapus',
                entityId: mirrorId,
                summary: `Menghapus catatan kas otomatis ${mirrorId} karena donasi ${orderId} dihapus`,
                before: beforeKas,
                after: null,
                actor: adminUser?.name || 'Admin'
            });
        }
        setDonationList(readDonationHistory());
        showToast(
            removed
                ? `Transaksi ${orderId} berhasil dihapus. Jejak & snapshot tersimpan di Riwayat Perubahan Data.`
                : `Transaksi ${orderId} tidak ditemukan.`
        );
    };

    const handleEditDonation = (item) => {
        const match = programList.find((p) => p.title === item.program);
        setEditingDonationId(item.id);
        setManualDonationForm({
            donorName: item.donorName || '',
            programId: item.programId || (match ? String(match.id) : ''),
            program: item.program || 'Santunan & Pendidikan Anak Yatim',
            amount: Number(item.amount || 50000),
            method: item.method || 'QRIS Manual',
            status: item.status || 'Berhasil'
        });
        setShowManualDonationForm(true);
    };

    // Handlers Manual Donation
    const handleSaveManualDonation = (e) => {
        e.preventDefault();
        const formattedDate = new Intl.DateTimeFormat('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        }).format(new Date());
        const selectedProg =
            programList.find((p) => String(p.id) === String(manualDonationForm.programId)) || null;
        const programTitle = selectedProg?.title || manualDonationForm.program;
        const programId = selectedProg?.id || manualDonationForm.programId || '';

        if (editingDonationId) {
            const before = donationList.find((d) => String(d.id) === String(editingDonationId)) || null;
            const patch = {
                donorName: manualDonationForm.donorName || 'Hamba Allah',
                program: programTitle,
                programId,
                amount: Number(manualDonationForm.amount),
                method: manualDonationForm.method,
                status: manualDonationForm.status
            };
            updateDonation(editingDonationId, patch, {
                log: true,
                actor: adminUser?.name || 'Admin',
                action: 'ubah',
                summary: `Mengubah donasi ${editingDonationId} a.n. ${patch.donorName}`
            });
            try {
                const metaRaw = localStorage.getItem(`donasi_meta_${editingDonationId}`);
                const meta = metaRaw ? JSON.parse(metaRaw) : {};
                localStorage.setItem(
                    `donasi_meta_${editingDonationId}`,
                    JSON.stringify({
                        ...meta,
                        order_id: editingDonationId,
                        customer_name: patch.donorName,
                        amount: patch.amount,
                        program: patch.program,
                        programId,
                        payment_channel: patch.method,
                        status: ['Berhasil', 'Lunas', 'Paid'].includes(patch.status) ? 'paid' : 'pending',
                        edited_at: new Date().toISOString()
                    })
                );
            } catch { }
            // Bila status diubah menjadi belum lunas, lepaskan cermin kas otomatis
            const mirrorId = `DON-KAS-${editingDonationId}`;
            if (!String(patch.status || '').toLowerCase().includes('berhasil')) {
                const beforeKas = kasList.find((k) => k.id === mirrorId);
                if (beforeKas) {
                    setKasList((prev) => prev.filter((k) => k.id !== mirrorId));
                    logHistory({
                        entity: 'kas',
                        action: 'hapus',
                        entityId: mirrorId,
                        summary: `Menghapus cermin kas ${mirrorId} karena status donasi diubah menjadi ${patch.status}`,
                        before: beforeKas,
                        after: null,
                        actor: adminUser?.name || 'Admin'
                    });
                }
            }
            setEditingDonationId(null);
            setShowManualDonationForm(false);
            setDonationList(readDonationHistory());
            showToast(`Donasi ${editingDonationId} berhasil diperbarui.`);
        } else {
            const orderId = `MANUAL-${Date.now().toString().slice(-6)}`;
            const newDonation = {
                id: orderId,
                donorName: manualDonationForm.donorName || 'Hamba Allah',
                date: formattedDate,
                program: programTitle,
                programId,
                amount: Number(manualDonationForm.amount),
                method: manualDonationForm.method,
                status: manualDonationForm.status,
                source: 'Manual Admin',
                created_at: new Date().toISOString()
            };
            upsertDonation(newDonation, {
                log: true,
                actor: adminUser?.name || 'Admin',
                summary: `Mencatat donasi manual ${orderId} a.n. ${newDonation.donorName} untuk ${programTitle}`
            });
            try {
                localStorage.setItem(
                    `donasi_meta_${orderId}`,
                    JSON.stringify({
                        order_id: orderId,
                        customer_name: newDonation.donorName,
                        customer_email: 'donatur@assholihin.or.id',
                        amount: newDonation.amount,
                        program: newDonation.program,
                        programId,
                        payment_channel: newDonation.method,
                        mode: 'manual',
                        status: isPaidStatus(newDonation.status) ? 'paid' : 'pending',
                        created_at: newDonation.created_at
                    })
                );
            } catch { }
            setDonationList(readDonationHistory());
            setShowManualDonationForm(false);
            showToast('Donasi manual berhasil dicatat, tampil di Program Donasi, dan E-Kwitansi diterbitkan!');
        }
        setManualDonationForm({
            donorName: '',
            programId: programList[0] ? String(programList[0].id) : '',
            program: programList[0]?.title || 'Santunan & Pendidikan Anak Yatim',
            amount: 100000,
            method: 'Tunai / Kas Sekretariat',
            status: 'Berhasil'
        });
    };

    const handleApproveDonationStatus = (orderId) => {
        updateDonation(
            orderId,
            { status: 'Berhasil' },
            {
                log: true,
                actor: adminUser?.name || 'Admin',
                action: 'verifikasi',
                summary: `Admin memverifikasi donasi ${orderId} menjadi Berhasil`
            }
        );
        try {
            const metaRaw = localStorage.getItem(`donasi_meta_${orderId}`);
            if (metaRaw) {
                const meta = JSON.parse(metaRaw);
                localStorage.setItem(
                    `donasi_meta_${orderId}`,
                    JSON.stringify({ ...meta, status: 'paid', verified_at: new Date().toISOString() })
                );
            }
        } catch { }
        setDonationList(readDonationHistory());
        showToast(`Order ${orderId} diverifikasi menjadi Berhasil & otomatis masuk Buku Kas.`);
    };

    // Handlers Gallery CRUD
    const handleImageFileUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 4 * 1024 * 1024) {
            showToast('Ukuran gambar maksimal 4 MB.');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === 'string') {
                setGalleryForm((prev) => ({ ...prev, image_url: reader.result }));
            }
        };
        reader.readAsDataURL(file);
    };

    const handleSaveGallery = (e) => {
        e.preventDefault();
        const finalImage =
            galleryForm.image_url ||
            'https://images.unsplash.com/photo-1584286595398-a59f21d313f5?auto=format&fit=crop&w=900&q=80';

        if (editingGalleryId) {
            const beforeGallery = galleryList.find((item) => item.id === editingGalleryId) || null;
            const afterGallery = {
                ...(beforeGallery || {}),
                id: editingGalleryId,
                title: galleryForm.title,
                category: galleryForm.category,
                date: galleryForm.date || beforeGallery?.date || 'November 2026',
                description: galleryForm.description,
                image_url: finalImage
            };
            setGalleryList((prev) =>
                prev.map((item) => (item.id === editingGalleryId ? afterGallery : item))
            );
            logHistory({
                entity: 'galeri',
                action: 'ubah',
                entityId: editingGalleryId,
                summary: `Mengubah postingan galeri: ${afterGallery.title || editingGalleryId}`,
                before: beforeGallery,
                after: afterGallery,
                actor: adminUser?.name || 'Admin'
            });
            showToast('Postingan kegiatan galeri berhasil diperbarui!');
        } else {
            const newItem = {
                id: Date.now(),
                title: galleryForm.title,
                category: galleryForm.category,
                date: galleryForm.date || 'November 2026',
                description: galleryForm.description,
                image_url: finalImage
            };
            setGalleryList((prev) => [newItem, ...prev]);
            logHistory({
                entity: 'galeri',
                action: 'tambah',
                entityId: newItem.id,
                summary: `Menambah postingan galeri: ${newItem.title}`,
                after: newItem,
                actor: adminUser?.name || 'Admin'
            });
            showToast('Dokumentasi kegiatan baru berhasil dipublikasikan ke Galeri Depan!');
        }

        setShowGalleryForm(false);
        setEditingGalleryId(null);
        setGalleryForm({
            title: '',
            category: 'Pendidikan & Tahfidz',
            date: 'November 2026',
            description: '',
            image_url: ''
        });
    };

    const handleEditGallery = (item) => {
        setEditingGalleryId(item.id);
        setGalleryForm({
            title: item.title,
            category: item.category,
            date: item.date,
            description: item.description,
            image_url: item.image_url
        });
        setShowGalleryForm(true);
    };

    const handleDeleteGallery = (id) => {
        const beforeGallery = galleryList.find((g) => g.id === id) || null;
        setGalleryList((prev) => prev.filter((g) => g.id !== id));
        logHistory({
            entity: 'galeri',
            action: 'hapus',
            entityId: id,
            summary: `Menghapus postingan galeri: ${beforeGallery?.title || id}`,
            before: beforeGallery,
            after: null,
            actor: adminUser?.name || 'Admin'
        });
        showToast('Postingan galeri telah dihapus (riwayat tersimpan).');
    };

    // Handlers CRUD Program Kebaikan Publik
    const handleSaveProgram = (e) => {
        e.preventDefault();
        const targetNominal = Number(programForm.target) || 10000000;

        if (editingProgramId) {
            const before = programList.find((p) => String(p.id) === String(editingProgramId)) || null;
            const addTarget = Math.max(0, Number(programForm.addTarget) || 0);
            const oldTarget = Number(before?.target) || targetNominal;
            const newTarget = oldTarget + addTarget;
            const after = {
                ...(before || {}),
                id: before?.id || editingProgramId,
                title: programForm.title,
                category: programForm.category,
                description: programForm.description,
                // Target hanya boleh ditambah (tidak bisa dikurangi); terkumpul & donatur tetap terkunci
                target: newTarget,
                baseCollected: before?.baseCollected !== undefined ? Number(before.baseCollected) || 0 : Number(before?.collected) || 0,
                baseDonors: before?.baseDonors !== undefined ? Number(before.baseDonors) || 0 : Number(before?.donors) || 0
            };
            setProgramList((prev) =>
                prev.map((item) => (String(item.id) === String(editingProgramId) ? after : item))
            );
            logHistory({
                entity: 'program',
                action: 'ubah',
                entityId: editingProgramId,
                summary:
                    addTarget > 0
                        ? `Mengubah program donasi: ${after.title} (Target ditambah +${formatIDR(addTarget)} menjadi ${formatIDR(newTarget)})`
                        : `Mengubah program donasi: ${after.title}`,
                before,
                after,
                actor: adminUser?.name || 'Admin'
            });
            showToast(
                addTarget > 0
                    ? `Program diperbarui! Target dana bertambah +${formatIDR(addTarget)} menjadi ${formatIDR(newTarget)}.`
                    : 'Program donasi publik berhasil diperbarui!'
            );
        } else {
            const newProgram = {
                id: `prog-${Date.now()}`,
                title: programForm.title,
                category: programForm.category,
                description: programForm.description,
                target: targetNominal,
                baseCollected: 0,
                baseDonors: 0,
                collected: 0,
                donors: 0,
                createdAt: new Date().toISOString()
            };
            setProgramList((prev) => {
                const next = [newProgram, ...prev];
                try {
                    localStorage.setItem('assholihin_admin_programs', JSON.stringify(next));
                    window.dispatchEvent(new Event('assholihin-data-updated'));
                } catch {
                    // ignore
                }
                return next;
            });
            logHistory({
                entity: 'program',
                action: 'tambah',
                entityId: newProgram.id,
                summary: `Menambah program donasi baru: ${newProgram.title}`,
                after: newProgram,
                actor: adminUser?.name || 'Admin'
            });
            showToast('Program donasi baru berhasil ditambahkan dan tampil di halaman publik!');
        }

        setShowProgramForm(false);
        setEditingProgramId(null);
        setProgramForm({
            title: '',
            category: 'Pendidikan',
            description: '',
            collected: 0,
            target: 25000000,
            addTarget: '',
            donors: 0
        });
    };

    const handleEditProgram = (item) => {
        setEditingProgramId(item.id);
        setProgramForm({
            title: item.title,
            category: item.category || 'Pendidikan',
            description: item.description || '',
            addTarget: '',
            collected: item.baseCollected !== undefined ? Number(item.baseCollected) || 0 : Number(item.collected) || 0,
            target: item.target || 25000000,
            donors: item.baseDonors !== undefined ? Number(item.baseDonors) || 0 : Number(item.donors) || 0
        });
        setShowProgramForm(true);
    };

    const handleMarkProgramDone = (id) => {
        if (!window.confirm('Tandai program donasi ini sebagai SELESAI? Program yang sudah selesai akan dipindahkan ke histori dan tidak dapat diubah lagi.')) return;
        const target = programList.find((p) => p.id === id);
        setProgramList((prev) => {
            const next = prev.map((p) =>
                p.id === id ? { ...p, status: 'SELESAI', completedAt: new Date().toISOString() } : p
            );
            try {
                localStorage.setItem('assholihin_admin_programs', JSON.stringify(next));
                window.dispatchEvent(new Event('assholihin-data-updated'));
            } catch {
                // ignore
            }
            return next;
        });
        logHistory({
            entity: 'program',
            action: 'ubah',
            entityId: id,
            summary: `Menandai program donasi selesai: ${target?.title || id}`,
            actor: adminUser?.name || 'Admin'
        });
        showToast('Program donasi ditandai selesai dan dipindahkan ke histori.', 'success');
    };

    const handleDeleteProgram = (id) => {
        if (programList.length <= 1) {
            showToast('Minimal harus ada 1 program donasi aktif.');
            return;
        }
        const before = programList.find((p) => String(p.id) === String(id)) || null;
        setProgramList((prev) => prev.filter((p) => String(p.id) !== String(id)));
        logHistory({
            entity: 'program',
            action: 'hapus',
            entityId: id,
            summary: `Menghapus program donasi: ${before?.title || id}`,
            before,
            after: null,
            actor: adminUser?.name || 'Admin'
        });
        showToast('Program donasi telah dihapus dari web publik. Riwayat & snapshot tersimpan.');
    };

    // =========================================================================
    // Pengaturan Pembayaran Manual (QRIS & Rekening Bank) + jejak riwayat
    // =========================================================================
    const handleSavePaymentSettings = (e) => {
        e.preventDefault();
        const before = readPaymentSettings();
        const next = {
            qris: {
                enabled: qrisForm.enabled !== false,
                nmid: qrisForm.nmid || '',
                merchantName: qrisForm.merchantName || '',
                image: qrisForm.image || 'img/qris_assholihin.jpg'
            },
            banks: (bankRows || [])
                .filter((b) => (b.name || '').trim() || (b.accountNumber || '').trim())
                .map((b) => ({
                    id: b.id || `bank-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                    name: (b.name || '').trim(),
                    accountNumber: (b.accountNumber || '').trim(),
                    accountName: (b.accountName || '').trim(),
                    enabled: b.enabled !== false
                }))
        };
        try {
            localStorage.setItem('assholihin_payment_settings', JSON.stringify(next));
        } catch {
            showToast('Gagal menyimpan pengaturan pembayaran (penyimpanan penuh).');
            return;
        }
        setPaymentSettings(next);
        setBankRows(next.banks.map((b) => ({ ...b })));
        logHistory({
            entity: 'pembayaran',
            action: 'ubah',
            entityId: 'payment-settings',
            summary: `Memperbarui rekening & QRIS resmi (${getActiveBankAccounts(next).length} rekening aktif)`,
            before,
            after: next,
            actor: adminUser?.name || 'Admin'
        });
        window.dispatchEvent(new Event('assholihin-data-updated'));
        showToast('Pengaturan QRIS & rekening bank berhasil disimpan dan langsung dipakai di halaman publik!');
    };

    const handleAddBankRow = () => {
        setBankRows((prev) => [
            ...prev,
            {
                id: `bank-${Date.now()}`,
                name: '',
                accountNumber: '',
                accountName: 'LKSA As-Sholihin',
                enabled: true
            }
        ]);
    };

    const handleUpdateBankRow = (id, field, value) => {
        setBankRows((prev) => prev.map((b) => (b.id === id ? { ...b, [field]: value } : b)));
    };

    const handleRemoveBankRow = (id) => {
        setBankRows((prev) => prev.filter((b) => b.id !== id));
    };

    const handleExportCSV = () => {
        const headers = ['ID Referensi,Tanggal,Jenis,Kategori/Program,Uraian/Donatur,Nominal (IDR),Status'];
        const rows = [
            ...donationList.map(
                (d) =>
                    `${d.id},${d.date},DONASI MASUK,"${d.program}","${d.donorName || 'Hamba Allah'}",${d.amount},"${d.status}"`
            ),
            ...kasList.map(
                (k) =>
                    `${k.id},${k.tanggal},KAS ${k.jenis},"${k.kategori}","${k.uraian}",${k.nominal},Terverifikasi`
            )
        ];
        const csvContent = 'data:text/csv;charset=utf-8,' + [headers, ...rows].join('\n');
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement('a');
        link.setAttribute('href', encodedUri);
        link.setAttribute('download', `LPJ_Keuangan_Assholihin_${new Date().toISOString().slice(0, 10)}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast('File CSV Laporan Keuangan berhasil diunduh!');
    };

    // ============================================================================
    // VIEW 1: LOGIN — memakai halaman login yang SAMA dengan sisi publik
    // ============================================================================
    if (!adminUser) {
        return (
            <AuthPage
                context="admin"
                onSuccess={(user, role) => {
                    if (role === 'ADMIN') {
                        setAdminUser(user);
                    } else {
                        navigate('/portal-donatur');
                    }
                }}
            />
        );
    }


    // ============================================================================
    // VIEW 2: MAIN ADMIN DASHBOARD LAYOUT
    // ============================================================================
    const getUnreadBadge = (menuId, totalCount) => {
        const lastSeen = Number(readSidebarBadges[menuId] || 0);
        const diff = totalCount - lastSeen;
        return diff > 0 ? diff : 0;
    };

    const handleMarkMenuRead = (menuId, totalCount) => {
        setReadSidebarBadges((prev) => {
            const next = { ...prev, [menuId]: totalCount };
            localStorage.setItem('assholihin_admin_read_badges', JSON.stringify(next));
            return next;
        });
    };

    const unreadBellCount = notifications.filter((n) => !readNotifIds.includes(n.id)).length;

    const handleToggleBellDropdown = () => {
        const nextOpen = !showNotifDropdown;
        setShowNotifDropdown(nextOpen);
        if (nextOpen && notifications.length > 0) {
            const allIds = notifications.map((n) => n.id);
            setReadNotifIds(allIds);
            localStorage.setItem('assholihin_admin_read_notifs', JSON.stringify(allIds));
        }
    };

    const menuGroups = [
        {
            group: 'Utama',
            items: [
                {
                    id: 'overview',
                    label: 'Ringkasan Dashboard',
                    shortcut: '1',
                    icon: Squares2X2Icon,
                    total: 0,
                    badge: 0
                }
            ]
        },
        {
            group: 'Keuangan & Donasi',
            items: [
                {
                    id: 'donations',
                    label: 'Riwayat Donatur',
                    shortcut: '2',
                    icon: BanknotesIcon,
                    total: donationList.length,
                    badge: getUnreadBadge('donations', donationList.length)
                },
                {
                    id: 'kas',
                    label: 'Buku Kas Umum',
                    shortcut: '3',
                    icon: ArrowsRightLeftIcon,
                    total: kasList.length,
                    badge: 0
                },
                {
                    id: 'payments',
                    label: 'Rekening',
                    shortcut: '8',
                    icon: KeyIcon,
                    total: getActiveBankAccounts(paymentSettings).length + 1,
                    badge: 0
                }
            ]
        },
        {
            group: 'Manajemen Sosial & Program',
            items: [
                {
                    id: 'programs',
                    label: 'Program Donasi Publik',
                    shortcut: '4',
                    icon: RectangleStackIcon,
                    total: programList.length,
                    badge: getUnreadBadge('programs', programList.length)
                },
                {
                    id: 'anak',
                    label: 'Data Anak Asuh',
                    shortcut: '5',
                    icon: UserGroupIcon,
                    total: anakList.length,
                    badge: getUnreadBadge('anak', anakList.length)
                },
                {
                    id: 'pengajuan_adopsi',
                    label: 'Pengajuan Adopsi',
                    shortcut: '6',
                    icon: SparklesIcon,
                    total: cotaApplications.filter((c) => c.status === 'MENUNGGU_VERIFIKASI').length,
                    badge: cotaApplications.filter((c) => c.status === 'MENUNGGU_VERIFIKASI').length
                },
                {
                    id: 'gallery',
                    label: 'Galeri Kegiatan',
                    shortcut: '6',
                    icon: PhotoIcon,
                    total: galleryList.length,
                    badge: getUnreadBadge('gallery', galleryList.length)
                },
                {
                    id: 'laporan',
                    label: 'Laporan LPJ & Export',
                    shortcut: '7',
                    icon: DocumentChartBarIcon,
                    total: 0,
                    badge: 0
                },
                {
                    id: 'riwayat',
                    label: 'Riwayat Perubahan Data',
                    shortcut: '9',
                    icon: ClockIcon,
                    total: historyList.length,
                    badge: 0
                }
            ]
        }
    ];

    const menuItems = menuGroups.flatMap((g) => g.items);

    const chartDataConfig = {
        labels: keuanganChart.chart.labels,
        datasets: [
            {
                label: 'Pemasukan Donasi & Kas',
                data: keuanganChart.chart.income,
                borderColor: '#0D6B41',
                backgroundColor: 'rgba(13, 107, 65, 0.1)',
                borderWidth: 2,
                fill: true,
                tension: 0.35
            },
            {
                label: 'Realisasi Belanja Operasional',
                data: keuanganChart.chart.expense,
                borderColor: '#64748b',
                backgroundColor: 'rgba(100, 116, 139, 0.05)',
                borderWidth: 2,
                borderDash: [4, 4],
                fill: false,
                tension: 0.35
            }
        ]
    };

    const filteredDonations = donationList.filter((d) => {
        const matchSearch =
            (d.id || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (d.donorName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (d.program || '').toLowerCase().includes(searchQuery.toLowerCase());

        if (statusFilter === 'ALL') return matchSearch;
        const isPaid =
            (d.status || '').toLowerCase().includes('berhasil') ||
            (d.status || '').toLowerCase().includes('settlement');
        if (statusFilter === 'PAID') return matchSearch && isPaid;
        if (statusFilter === 'PENDING') return matchSearch && !isPaid;
        return matchSearch;
    });

    const filteredHistory = historyList.filter((h) => {
        const matchEntity = historyEntityFilter === 'ALL' || h.entity === historyEntityFilter;
        const q = historySearch.trim().toLowerCase();
        const matchSearch =
            !q ||
            String(h.summary || '').toLowerCase().includes(q) ||
            String(h.entityId || '').toLowerCase().includes(q) ||
            String(h.actor || '').toLowerCase().includes(q) ||
            String(ENTITY_LABELS[h.entity] || '').toLowerCase().includes(q);
        return matchEntity && matchSearch;
    });

    const handleRestoreHistory = (entry) => {
        if (!entry || !entry.before) return;
        const snapshot = entry.before;
        const actor = adminUser?.name || 'Admin';
        try {
            if (entry.entity === 'anak') {
                if (anakList.some((a) => String(a.id) === String(snapshot.id))) {
                    showToast('Data anak tersebut masih ada; pemulihan dilewati.');
                    return;
                }
                setAnakList((prev) => [snapshot, ...prev]);
            } else if (entry.entity === 'kas') {
                if (kasList.some((k) => k.id === snapshot.id)) {
                    showToast('Catatan kas tersebut masih ada; pemulihan dilewati.');
                    return;
                }
                setKasList((prev) => [snapshot, ...prev]);
            } else if (entry.entity === 'program') {
                if (programList.some((p) => String(p.id) === String(snapshot.id))) {
                    showToast('Program tersebut masih ada; pemulihan dilewati.');
                    return;
                }
                setProgramList((prev) => [snapshot, ...prev]);
            } else if (entry.entity === 'galeri') {
                if (galleryList.some((g) => String(g.id) === String(snapshot.id))) {
                    showToast('Postingan galeri tersebut masih ada; pemulihan dilewati.');
                    return;
                }
                setGalleryList((prev) => [snapshot, ...prev]);
            } else if (entry.entity === 'donasi') {
                if (findDonationSafe(snapshot.id)) {
                    showToast('Data donasi tersebut masih ada; pemulihan dilewati.');
                    return;
                }
                upsertDonation(snapshot, {
                    log: false
                });
                setDonationList(readDonationHistory());
            } else if (entry.entity === 'adopsi') {
                if (cotaApplications.some((c) => String(c.id) === String(snapshot.id))) {
                    showToast('Pengajuan adopsi tersebut masih ada; pemulihan dilewati.');
                    return;
                }
                const nextApps = [snapshot, ...cotaApplications];
                setCotaApplications(nextApps);
                localStorage.setItem('assholihin_adoption_applications', JSON.stringify(nextApps));
            } else if (entry.entity === 'pembayaran') {
                localStorage.setItem('assholihin_payment_settings', JSON.stringify(snapshot));
                const restored = readPaymentSettings();
                setPaymentSettings(restored);
                setQrisForm({ ...restored.qris });
                setBankRows(restored.banks.map((b) => ({ ...b })));
                window.dispatchEvent(new Event('assholihin-data-updated'));
            } else {
                showToast('Entitas riwayat ini belum mendukung pemulihan otomatis.');
                return;
            }
            logHistory({
                entity: entry.entity,
                action: 'pulihkan',
                entityId: snapshot.id || entry.entityId,
                summary: `Memulihkan ${ENTITY_LABELS[entry.entity] || entry.entity} dari riwayat (${entry.id})`,
                before: null,
                after: snapshot,
                actor,
                meta: { restoredFromHistoryId: entry.id }
            });
            showToast('Data berhasil dipulihkan dari riwayat.');
        } catch (err) {
            showToast('Gagal memulihkan data dari riwayat.');
        }
    };

    function findDonationSafe(id) {
        return readDonationHistory().some((d) => String(d.id) === String(id));
    }

    const eligibleAdoptionCount = anakList.filter((a) => evaluateChildAdoptionAI(a).score >= 75).length;

    return (
        <div className="min-h-screen bg-surface bg-subtle-animated flex flex-col lg:flex-row relative overflow-x-clip">
            {/* Soft ambient background orbs */}
            <div className="pointer-events-none fixed -top-24 right-10 w-80 h-80 rounded-full bg-emerald-200/25 blur-3xl animate-pulse-soft" />
            <div className="pointer-events-none fixed bottom-10 right-1/3 w-72 h-72 rounded-full bg-amber-100/30 blur-3xl animate-pulse-soft" />

            {/* Dynamic Island Toast Notification */}
            <DynamicIslandToast message={toastMessage} onClose={() => setToastMessage('')} />

            {/* Sidebar (Shadcn Admin Style AppSidebar with Collapsible Rail & Groups) */}
            <aside
                className={`fixed inset-y-0 left-0 z-40 bg-primary-dark text-white flex flex-col justify-between transition-all duration-300 ease-in-out border-r border-emerald-900/60 shadow-elevated lg:sticky lg:top-0 lg:h-screen shrink-0 ${sidebarCollapsed ? 'lg:w-[72px]' : 'lg:w-64'
                    } ${mobileSidebarOpen ? 'w-64 translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
            >
                <div className="flex flex-col h-full min-h-0">
                    {/* Sidebar Header: Workspace / Logo Info */}
                    <div className="p-4 border-b border-emerald-800/60 flex items-center justify-between shrink-0">
                        <div className="flex items-center gap-3 overflow-hidden">
                            <div className="w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center shrink-0 shadow-xs border border-white/20">
                                <img
                                    src={`${import.meta.env.BASE_URL}img/logo.png`}
                                    alt="Logo"
                                    className="w-full h-full object-contain"
                                />
                            </div>
                            {!sidebarCollapsed && (
                                <div className="truncate">
                                    <span className="font-heading font-extrabold text-sm text-white tracking-wide block leading-tight truncate">
                                        AS-SHOLIHIN
                                    </span>
                                    <span className="text-[11px] text-emerald-300/80 font-medium block truncate">
                                        Admin Management
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* Mobile Close Button */}
                        <button
                            type="button"
                            onClick={() => setMobileSidebarOpen(false)}
                            className="lg:hidden text-emerald-200 hover:text-white p-1 rounded-lg hover:bg-emerald-900/50"
                        >
                            <XMarkIcon className="w-5 h-5" />
                        </button>
                    </div>

                    {/* Sidebar Content: Grouped Navigation Items */}
                    <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
                        {menuGroups.map((grp, grpIdx) => (
                            <div key={grpIdx} className="space-y-1">
                                {!sidebarCollapsed ? (
                                    <div className="px-3 pt-2 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300/60 select-none">
                                        {grp.group}
                                    </div>
                                ) : (
                                    <div className="w-full h-px bg-emerald-800/40 my-2" />
                                )}

                                {grp.items.map((item) => {
                                    const Icon = item.icon;
                                    const active = activeMenu === item.id;
                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            title={sidebarCollapsed ? `${item.label} (Ctrl+K)` : undefined}
                                            onClick={() => {
                                                setActiveMenu(item.id);
                                                handleMarkMenuRead(item.id, item.total);
                                                setMobileSidebarOpen(false);
                                            }}
                                            className={`w-full flex items-center ${sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-3'
                                                } py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 group relative ${active
                                                    ? 'bg-primary text-white shadow-xs ring-1 ring-emerald-500/40'
                                                    : 'text-emerald-100/75 hover:bg-emerald-900/40 hover:text-white'
                                                }`}
                                        >
                                            <span className="flex items-center gap-3 truncate">
                                                <Icon className="w-5 h-5 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                                                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                                            </span>

                                            {!sidebarCollapsed && (
                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    {item.badge > 0 && (
                                                        <span
                                                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums animate-pulse ${active ? 'bg-white text-primary' : 'bg-emerald-500 text-white'
                                                                }`}
                                                        >
                                                            {item.badge}
                                                        </span>
                                                    )}
                                                </div>
                                            )}

                                            {sidebarCollapsed && item.badge > 0 && (
                                                <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-primary-dark animate-pulse" />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        ))}
                    </div>

                    {/* Sidebar Footer: Quick Web Link & User Nav */}
                    <div className="p-3 border-t border-emerald-800/60 bg-emerald-950/50 space-y-1.5 shrink-0">
                        <Link
                            to="/"
                            title={sidebarCollapsed ? 'Lihat Website Publik' : undefined}
                            className={`w-full flex items-center ${sidebarCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3'
                                } py-2 rounded-xl text-xs font-semibold text-emerald-200 hover:bg-emerald-900/50 hover:text-white transition-colors`}
                        >
                            <HomeIcon className="w-4 h-4 shrink-0" />
                            {!sidebarCollapsed && <span>Website Publik</span>}
                        </Link>

                        {/* Desktop Sidebar Rail/Toggle Button */}
                        <button
                            type="button"
                            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                            className="hidden lg:flex w-full items-center justify-center gap-2 py-1.5 text-xs text-emerald-300/70 hover:text-white hover:bg-emerald-900/40 rounded-lg transition-colors"
                        >
                            {sidebarCollapsed ? (
                                <ChevronRightIcon className="w-4 h-4" />
                            ) : (
                                <>
                                    <ChevronLeftIcon className="w-4 h-4" />
                                    <span className="text-[11px] font-medium">Perkecil Sidebar</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </aside>

            {/* Main Content Area (SidebarInset in Shadcn Admin) */}
            <div className="flex-1 flex flex-col min-w-0">
                {/* Header: Sticky Top Navigation with Breadcrumbs, Global Search, Actions */}
                <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30 transition-all">
                    <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
                        {/* Left: Mobile Trigger & Shadcn-style Breadcrumbs */}
                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={() => setMobileSidebarOpen(true)}
                                className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
                                aria-label="Buka Menu"
                            >
                                <Bars3Icon className="w-5 h-5" />
                            </button>

                            <button
                                type="button"
                                onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                                className="hidden lg:flex p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
                                title={sidebarCollapsed ? 'Perluas Sidebar' : 'Perkecil Sidebar'}
                            >
                                <Bars3Icon className="w-5 h-5" />
                            </button>

                            <div className="h-5 w-px bg-slate-200 hidden sm:block" />

                            {/* Breadcrumbs */}
                            <nav className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                                <span className="text-slate-400 hidden sm:inline">Admin</span>
                                <span className="text-slate-300 hidden sm:inline">/</span>
                                <span className="font-bold text-slate-900">
                                    {menuItems.find((m) => m.id === activeMenu)?.label || 'Dashboard'}
                                </span>
                            </nav>
                        </div>

                        {/* Right: Quick Search Button, Notification Bell, User Dropdown */}
                        <div className="flex items-center gap-2.5 sm:gap-3">
                            {/* Command Palette Trigger Button (Shadcn style Cmd+K) */}
                            <button
                                type="button"
                                onClick={() => setCommandPaletteOpen(true)}
                                className="hidden sm:inline-flex items-center gap-3 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs text-slate-500 hover:text-slate-800 transition-colors shadow-2xs"
                            >
                                <span className="flex items-center gap-1.5">
                                    <MagnifyingGlassIcon className="w-3.5 h-3.5 text-slate-400" />
                                    <span>Cari cepat menu...</span>
                                </span>
                                <kbd className="font-mono text-[10px] font-semibold bg-white border border-slate-200 rounded px-1.5 py-0.5 text-slate-500 shadow-2xs">
                                    ⌘K
                                </kbd>
                            </button>

                            {/* Mobile search icon */}
                            <button
                                type="button"
                                onClick={() => setCommandPaletteOpen(true)}
                                className="sm:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                            >
                                <MagnifyingGlassIcon className="w-5 h-5" />
                            </button>

                            {/* Sync Status Button */}
                            <button
                                type="button"
                                onClick={() => syncMidtransOrders(false)}
                                disabled={isSyncingMidtrans}
                                title="Sinkronkan Transaksi Midtrans"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors"
                            >
                                <ArrowPathIcon
                                    className={`w-4 h-4 text-primary ${isSyncingMidtrans ? 'animate-spin' : ''}`}
                                />
                                <span className="hidden md:inline">Sinkronkan</span>
                            </button>

                            {/* Live Notification Bell */}
                            <div className="relative">
                                <button
                                    type="button"
                                    onClick={handleToggleBellDropdown}
                                    className="relative p-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors"
                                    title="Notifikasi Masuk"
                                >
                                    <BellAlertIcon className="w-5 h-5 text-primary" />
                                    {unreadBellCount > 0 && (
                                        <span className="absolute -top-1 -right-1 px-1.5 py-0.2 rounded-full bg-red-600 text-white text-[10px] font-bold animate-pulse">
                                            {unreadBellCount}
                                        </span>
                                    )}
                                </button>

                                {showNotifDropdown && (
                                    <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-elevated z-50 overflow-hidden animate-fade-up">
                                        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                                            <span className="text-xs font-bold text-slate-900">
                                                Notifikasi ({notifications.length})
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setShowNotifDropdown(false)}
                                                className="text-[11px] text-slate-500 hover:text-slate-800"
                                            >
                                                Tutup
                                            </button>
                                        </div>
                                        <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                                            {notifications.length === 0 ? (
                                                <div className="p-6 text-center text-xs text-slate-400">
                                                    Belum ada notifikasi transaksi baru.
                                                </div>
                                            ) : (
                                                notifications.map((n) => (
                                                    <div
                                                        key={n.id}
                                                        onClick={() => {
                                                            setActiveMenu('donations');
                                                            handleMarkMenuRead('donations', donationList.length);
                                                            setShowNotifDropdown(false);
                                                        }}
                                                        className="p-3.5 hover:bg-slate-50 cursor-pointer transition-colors"
                                                    >
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="text-xs font-bold text-slate-900">
                                                                {n.title}
                                                            </span>
                                                            <span
                                                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${n.status === 'paid'
                                                                    ? 'bg-emerald-50 text-emerald-700'
                                                                    : 'bg-amber-50 text-amber-700'
                                                                    }`}
                                                            >
                                                                {n.status === 'paid' ? 'LUNAS' : 'BARU'}
                                                            </span>
                                                        </div>
                                                        <p className="text-[11px] text-slate-600 mt-1">{n.message}</p>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="h-6 w-px bg-slate-200 hidden sm:block" />

                            {/* User Profile Dropdown Menu (NavUser ala Shadcn Admin) */}
                            <div className="relative">
                                <button
                                    type="button"
                                    onClick={() => setShowUserDropdown(!showUserDropdown)}
                                    className="flex items-center gap-2.5 p-1 sm:px-2 py-1 rounded-xl hover:bg-slate-100 transition-colors border border-transparent hover:border-slate-200"
                                >
                                    <div className="w-8 h-8 rounded-full bg-primary text-white font-bold text-xs flex items-center justify-center shadow-2xs">
                                        A
                                    </div>
                                    <div className="hidden md:block text-left">
                                        <span className="text-xs font-bold text-slate-900 block leading-tight">
                                            {adminUser.name}
                                        </span>
                                        <span className="text-[10px] font-semibold text-primary block">
                                            admin@panti.com
                                        </span>
                                    </div>
                                    <ChevronDownIcon className="w-3.5 h-3.5 text-slate-400 hidden md:block" />
                                </button>

                                {showUserDropdown && (
                                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl border border-slate-200 shadow-elevated z-50 p-1.5 animate-fade-up">
                                        <div className="px-3 py-2 border-b border-slate-100 mb-1">
                                            <p className="text-xs font-bold text-slate-900 leading-none">
                                                {adminUser.name}
                                            </p>
                                            <p className="text-[11px] text-slate-500 mt-1 truncate">
                                                {adminUser.email}
                                            </p>
                                        </div>
                                        <Link
                                            to="/"
                                            onClick={() => setShowUserDropdown(false)}
                                            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                                        >
                                            <HomeIcon className="w-4 h-4 text-slate-500" />
                                            <span>Lihat Halaman Publik</span>
                                        </Link>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setShowUserDropdown(false);
                                                setCommandPaletteOpen(true);
                                            }}
                                            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                                        >
                                            <span className="flex items-center gap-2">
                                                <CommandLineIcon className="w-4 h-4 text-slate-500" />
                                                <span>Command Palette</span>
                                            </span>
                                            <kbd className="text-[10px] text-slate-400">⌘K</kbd>
                                        </button>
                                        <div className="h-px bg-slate-100 my-1" />
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setShowUserDropdown(false);
                                                handleAdminLogout();
                                            }}
                                            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
                                        >
                                            <ArrowRightOnRectangleIcon className="w-4 h-4" />
                                            <span>Keluar Sesi</span>
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </header>

                {/* Command Palette Modal (Cmd/Ctrl + K) ala Shadcn Admin */}
                {commandPaletteOpen && (
                    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-slate-900/50 backdrop-blur-xs animate-fade-up">
                        <div
                            className="fixed inset-0"
                            onClick={() => setCommandPaletteOpen(false)}
                        />
                        <div className="relative w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-elevated overflow-hidden z-10">
                            <div className="p-3 border-b border-slate-100 flex items-center gap-2.5">
                                <MagnifyingGlassIcon className="w-5 h-5 text-slate-400 shrink-0" />
                                <input
                                    type="text"
                                    autoFocus
                                    value={commandQuery}
                                    onChange={(e) => setCommandQuery(e.target.value)}
                                    placeholder="Ketik nama menu, aksi, atau program..."
                                    className="w-full text-sm bg-transparent outline-none text-slate-800 placeholder-slate-400"
                                />
                                <kbd className="text-[10px] font-mono font-semibold bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded border border-slate-200">
                                    ESC
                                </kbd>
                            </div>

                            <div className="max-h-72 overflow-y-auto p-2 space-y-1">
                                <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    Navigasi Cepat Menu Admin
                                </div>
                                {menuItems
                                    .filter((m) => m.label.toLowerCase().includes(commandQuery.toLowerCase()))
                                    .map((item) => {
                                        const Icon = item.icon;
                                        return (
                                            <button
                                                key={item.id}
                                                type="button"
                                                onClick={() => {
                                                    setActiveMenu(item.id);
                                                    handleMarkMenuRead(item.id, item.total);
                                                    setCommandPaletteOpen(false);
                                                    setCommandQuery('');
                                                }}
                                                className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-primary transition-colors text-left"
                                            >
                                                <span className="flex items-center gap-2.5">
                                                    <Icon className="w-4 h-4 text-primary" />
                                                    <span>{item.label}</span>
                                                </span>
                                                <span className="text-[10px] text-slate-400">Pilih →</span>
                                            </button>
                                        );
                                    })}

                                <div className="px-2 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    Aksi Singkat
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setCommandPaletteOpen(false);
                                        setActiveMenu('programs');
                                        setShowProgramForm(true);
                                    }}
                                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-primary transition-colors text-left"
                                >
                                    <span className="flex items-center gap-2.5">
                                        <RectangleStackIcon className="w-4 h-4 text-emerald-600" />
                                        <span>Buat Program Donasi Publik Baru</span>
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setCommandPaletteOpen(false);
                                        setActiveMenu('kas');
                                        setShowKasForm(true);
                                    }}
                                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-primary transition-colors text-left"
                                >
                                    <span className="flex items-center gap-2.5">
                                        <PlusIcon className="w-4 h-4 text-emerald-600" />
                                        <span>+ Catat Kas Baru</span>
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setCommandPaletteOpen(false);
                                        setActiveMenu('anak');
                                        setShowAnakForm(true);
                                    }}
                                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-primary transition-colors text-left"
                                >
                                    <span className="flex items-center gap-2.5">
                                        <SparklesIcon className="w-4 h-4 text-emerald-600" />
                                        <span>+ Tambah & Cek AI Kelayakan Adopsi Anak</span>
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setCommandPaletteOpen(false);
                                        handleExportCSV();
                                    }}
                                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-primary transition-colors text-left"
                                >
                                    <span className="flex items-center gap-2.5">
                                        <ArrowDownTrayIcon className="w-4 h-4 text-emerald-600" />
                                        <span>Unduh Laporan Keuangan LPJ (CSV)</span>
                                    </span>
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Page Body */}
                <main className="p-4 sm:p-6 lg:p-8 space-y-6 flex-1">
                    {/* ==================================================================== */}
                    {/* TAB 1: OVERVIEW DASHBOARD */}
                    {/* ==================================================================== */}
                    {activeMenu === 'overview' && (
                        <div className="space-y-6">
                            {/* 4 KPI Summary Cards */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-card min-w-0 overflow-hidden">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-xs font-semibold text-slate-500">Saldo Kas Aktif</span>
                                        <span className="p-2 rounded-lg bg-emerald-50 text-primary shrink-0">
                                            <BanknotesIcon className="w-5 h-5" />
                                        </span>
                                    </div>
                                    <div className="text-[clamp(1.05rem,1.6vw,1.35rem)] font-bold text-slate-900 tabular-nums min-w-0">
                                        <CountUp target={saldoAkhir} isCurrency />
                                    </div>
                                    <span className="text-[11px] text-emerald-700 font-semibold mt-1 block truncate">
                                        Rekening BSI &amp; Kas Tunai
                                    </span>
                                </div>

                                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-card min-w-0 overflow-hidden">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-xs font-semibold text-slate-500">Total Pemasukan</span>
                                        <span className="p-2 rounded-lg bg-blue-50 text-blue-700 shrink-0">
                                            <CheckBadgeIcon className="w-5 h-5" />
                                        </span>
                                    </div>
                                    <div className="text-[clamp(1.05rem,1.6vw,1.35rem)] font-bold text-slate-900 tabular-nums min-w-0">
                                        <CountUp target={basePemasukan} isCurrency />
                                    </div>
                                    <span className="text-[11px] text-slate-500 mt-1 block truncate">
                                        Akumulasi Donasi &amp; Kas Masuk
                                    </span>
                                </div>

                                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-card min-w-0 overflow-hidden">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-xs font-semibold text-slate-500">Realisasi Pengeluaran</span>
                                        <span className="p-2 rounded-lg bg-amber-50 text-amber-700 shrink-0">
                                            <ArrowsRightLeftIcon className="w-5 h-5" />
                                        </span>
                                    </div>
                                    <div className="text-[clamp(1.05rem,1.6vw,1.35rem)] font-bold text-slate-900 tabular-nums min-w-0">
                                        <CountUp target={basePengeluaran} isCurrency />
                                    </div>
                                    <span className="text-[11px] text-slate-500 mt-1 block truncate">
                                        Pendidikan, Pangan &amp; Asrama
                                    </span>
                                </div>

                                <div
                                    onClick={() => setActiveMenu('anak')}
                                    className="bg-white p-5 rounded-2xl border border-slate-200 shadow-card cursor-pointer hover:border-primary/40 transition-all min-w-0 overflow-hidden"
                                >
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-xs font-semibold text-slate-500">
                                            Anak Asuh &amp; AI Adopsi
                                        </span>
                                        <span className="p-2 rounded-lg bg-primary-light text-primary shrink-0">
                                            <SparklesIcon className="w-5 h-5" />
                                        </span>
                                    </div>
                                    <div className="text-[clamp(1.05rem,1.6vw,1.35rem)] font-bold text-slate-900 tabular-nums flex items-baseline gap-1.5 min-w-0">
                                        <CountUp target={anakList.length} suffix=" Santri" />
                                        <span className="text-xs font-semibold text-emerald-700 shrink-0">
                                            ({eligibleAdoptionCount} Layak)
                                        </span>
                                    </div>
                                    <span className="text-[11px] text-primary font-semibold mt-1 block truncate">
                                        Klik untuk Analisis AI &rarr;
                                    </span>
                                </div>
                            </div>

                            {/* Chart + Recent Midtrans Orders */}
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                                <div className="lg:col-span-7 bg-white p-6 rounded-2xl border border-slate-200 shadow-card">
                                    <div className="flex items-center justify-between mb-4">
                                        <div>
                                            <h3 className="text-base font-bold text-slate-900">
                                                Arus Kas Yayasan (Pemasukan vs Pengeluaran)
                                            </h3>
                                            <p className="text-xs text-slate-500">
                                                Data terhubung dengan grafik halaman transparansi publik
                                            </p>
                                        </div>
                                        <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200">
                                            Tahun Buku 2026
                                        </span>
                                    </div>
                                    <div className="h-72">
                                        <Line
                                            data={chartDataConfig}
                                            options={{
                                                responsive: true,
                                                maintainAspectRatio: false,
                                                plugins: { legend: { position: 'top' } }
                                            }}
                                        />
                                    </div>
                                </div>

                                <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-card flex flex-col justify-between">
                                    <div>
                                        <div className="flex items-center justify-between mb-4">
                                            <div>
                                                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                                                    <span>Donasi & Notifikasi Masuk</span>
                                                </h3>
                                                <p className="text-xs text-slate-500">
                                                    Otomatis terbaca saat donatur bertransaksi
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setActiveMenu('donations')}
                                                className="text-xs font-semibold text-primary hover:underline"
                                            >
                                                Lihat Semua
                                            </button>
                                        </div>

                                        <div className="divide-y divide-slate-100">
                                            {donationList.slice(0, 6).map((item) => {
                                                const isPaid =
                                                    (item.status || '').toLowerCase().includes('berhasil') ||
                                                    (item.status || '').toLowerCase().includes('settlement');
                                                return (
                                                    <div key={item.id} className="py-3 flex items-center justify-between gap-2">
                                                        <div className="min-w-0">
                                                            <p className="text-xs font-bold text-slate-900 truncate">
                                                                {item.donorName || 'Hamba Allah'}{' '}
                                                                <span className="font-mono font-normal text-slate-400">
                                                                    ({item.id})
                                                                </span>
                                                            </p>
                                                            <p className="text-[11px] text-slate-500 truncate">
                                                                {item.program} • {item.method}
                                                            </p>
                                                        </div>
                                                        <div className="text-right shrink-0">
                                                            <p className="text-xs font-bold text-primary tabular-nums">
                                                                {formatIDR(item.amount)}
                                                            </p>
                                                            <span
                                                                className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full ${isPaid
                                                                    ? 'bg-emerald-50 text-emerald-700'
                                                                    : 'bg-amber-50 text-amber-700'
                                                                    }`}
                                                            >
                                                                {isPaid ? 'Settlement' : 'Pending'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div className="pt-4 border-t border-slate-100 mt-4 flex items-center justify-between text-xs text-slate-500">
                                        <span>Endpoint Notifikasi Midtrans:</span>
                                        <span className="font-mono font-semibold text-emerald-700">/api/notification</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ==================================================================== */}
                    {/* TAB 2: MANAJEMEN DONASI & MIDTRANS */}
                    {/* ==================================================================== */}
                    {activeMenu === 'donations' && (
                        <div className="space-y-6">
                            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-card space-y-5">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                                    <div>
                                        <h2 className="text-lg font-bold text-slate-900">
                                            Riwayat Transaksi
                                        </h2>
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            Otomatis membaca setiap transaksi donatur yang masuk dari Midtrans maupun input sekretariat.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const next = !showManualDonationForm;
                                            setShowManualDonationForm(next);
                                            if (!next) setEditingDonationId(null);
                                            if (next) {
                                                setEditingDonationId(null);
                                                setManualDonationForm({
                                                    donorName: '',
                                                    programId: programList[0] ? String(programList[0].id) : '',
                                                    program: programList[0]?.title || 'Santunan & Pendidikan Anak Yatim',
                                                    amount: 100000,
                                                    method: 'Tunai / Kas Sekretariat',
                                                    status: 'Berhasil'
                                                });
                                            }
                                        }}
                                        className="btn-primary text-xs py-2 px-3.5"
                                    >
                                        <PlusIcon className="w-4 h-4" />
                                        <span>Catat Donasi Manual / Offline</span>
                                    </button>
                                </div>

                                {showManualDonationForm && (
                                    <form
                                        onSubmit={handleSaveManualDonation}
                                        className="p-5 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-4"
                                    >
                                        <div className="flex items-center justify-between">
                                            <h3 className="text-sm font-bold text-slate-900">
                                                {editingDonationId
                                                    ? `Edit Donasi ${editingDonationId}`
                                                    : 'Input Penerimaan Donasi Tunai / Transfer Manual'}
                                            </h3>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowManualDonationForm(false);
                                                    setEditingDonationId(null);
                                                }}
                                                className="text-xs text-slate-500 hover:text-slate-800"
                                            >
                                                Tutup
                                            </button>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Nama Donatur
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={manualDonationForm.donorName}
                                                    onChange={(e) =>
                                                        setManualDonationForm({
                                                            ...manualDonationForm,
                                                            donorName: e.target.value
                                                        })
                                                    }
                                                    placeholder="Misal: H. Sulaiman / Hamba Allah"
                                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Program Akad
                                                </label>
                                                <select
                                                    value={manualDonationForm.programId || ''}
                                                    onChange={(e) => {
                                                        const id = e.target.value;
                                                        const found = programList.find(
                                                            (p) => String(p.id) === String(id)
                                                        );
                                                        setManualDonationForm({
                                                            ...manualDonationForm,
                                                            programId: id,
                                                            program: found?.title || manualDonationForm.program
                                                        });
                                                    }}
                                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                                >
                                                    {programList.map((p) => (
                                                        <option key={p.id} value={String(p.id)}>
                                                            {p.title}
                                                        </option>
                                                    ))}
                                                    {!programList.some(
                                                        (p) => p.title === manualDonationForm.program
                                                    ) &&
                                                        manualDonationForm.program && (
                                                            <option value={manualDonationForm.programId || ''}>
                                                                {manualDonationForm.program}
                                                            </option>
                                                        )}
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Nominal Donasi (Rp)
                                                </label>
                                                <input
                                                    type="text"
                                                    inputMode="numeric"
                                                    required
                                                    value={manualDonationForm.amount ? new Intl.NumberFormat('id-ID').format(Number(String(manualDonationForm.amount).replace(/\D/g, '')) || 0) : ''}
                                                    onChange={(e) => {
                                                        const raw = e.target.value.replace(/\D/g, '');
                                                        setManualDonationForm({
                                                            ...manualDonationForm,
                                                            amount: raw ? Number(raw) : ''
                                                        });
                                                    }}
                                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold tabular-nums"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Metode Penerimaan
                                                </label>
                                                <select
                                                    value={manualDonationForm.method}
                                                    onChange={(e) =>
                                                        setManualDonationForm({
                                                            ...manualDonationForm,
                                                            method: e.target.value
                                                        })
                                                    }
                                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                                >
                                                    <option value="Tunai / Kas Sekretariat">Tunai / Kas Sekretariat</option>
                                                    <option value="Transfer Bank BSI">Transfer Bank BSI</option>
                                                    <option value="Transfer Bank BRI">Transfer Bank BRI</option>
                                                    <option value="QRIS Statis Panti">QRIS Statis Panti</option>
                                                </select>
                                            </div>
                                        </div>
                                        <div className="flex justify-end">
                                            <button type="submit" className="btn-primary text-xs py-2 px-4">
                                                {editingDonationId ? 'Simpan Perubahan Donasi' : 'Simpan & Terbitkan Kwitansi'}
                                            </button>
                                        </div>
                                    </form>
                                )}

                                <div className="flex flex-col sm:flex-row gap-3 justify-between">
                                    <div className="relative flex-1 max-w-md">
                                        <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                                        <input
                                            type="text"
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            placeholder="Cari Order ID, nama donatur, atau program..."
                                            className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-xs sm:text-sm focus:outline-none focus:border-primary"
                                        />
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {['ALL', 'PAID', 'PENDING'].map((st) => (
                                            <button
                                                key={st}
                                                type="button"
                                                onClick={() => setStatusFilter(st)}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${statusFilter === st
                                                    ? 'bg-primary text-white border-primary'
                                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                                    }`}
                                            >
                                                {st === 'ALL' ? 'Semua' : st === 'PAID' ? 'Berhasil (Lunas)' : 'Pending'}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                                <th className="py-3 pr-4">No. Referensi</th>
                                                <th className="py-3 px-4">Tanggal</th>
                                                <th className="py-3 px-4">Donatur</th>
                                                <th className="py-3 px-4">Program Akad</th>
                                                <th className="py-3 px-4">Nominal</th>
                                                <th className="py-3 px-4">Metode</th>
                                                <th className="py-3 px-4">Status</th>
                                                <th className="py-3 pl-4 text-right">Aksi / Kwitansi</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                                            {filteredDonations.map((item) => {
                                                const isPaid =
                                                    (item.status || '').toLowerCase().includes('berhasil') ||
                                                    (item.status || '').toLowerCase().includes('settlement');
                                                return (
                                                    <tr key={item.id} className="hover:bg-slate-50/80">
                                                        <td className="py-3.5 pr-4 font-mono font-semibold text-slate-800">
                                                            {item.id}
                                                        </td>
                                                        <td className="py-3.5 px-4 text-slate-600">{item.date}</td>
                                                        <td className="py-3.5 px-4 font-semibold text-slate-900">
                                                            {item.donorName || 'Hamba Allah'}
                                                        </td>
                                                        <td className="py-3.5 px-4 text-slate-700">{item.program}</td>
                                                        <td className="py-3.5 px-4 font-bold text-primary tabular-nums">
                                                            {formatIDR(item.amount)}
                                                        </td>
                                                        <td className="py-3.5 px-4 text-slate-600">{item.method}</td>
                                                        <td className="py-3.5 px-4">
                                                            <span
                                                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${isPaid
                                                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                                                                    }`}
                                                            >
                                                                <span
                                                                    className={`w-1.5 h-1.5 rounded-full ${isPaid ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
                                                                        }`}
                                                                />
                                                                {item.status}
                                                            </span>
                                                        </td>
                                                        <td className="py-3.5 pl-4 text-right whitespace-nowrap space-x-1.5">
                                                            {item.proofImage && (
                                                                <a
                                                                    href={item.proofImage}
                                                                    target="_blank"
                                                                    rel="noreferrer"
                                                                    className="inline-flex items-center px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold"
                                                                >
                                                                    Bukti
                                                                </a>
                                                            )}
                                                            {!isPaid && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleApproveDonationStatus(item.id)}
                                                                    className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                                                                >
                                                                    Verifikasi Lunas
                                                                </button>
                                                            )}
                                                            <a
                                                                href={`/success?order_id=${item.id}`}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                                                            >
                                                                <PrinterIcon className="w-4 h-4" />
                                                                <span>Kwitansi</span>
                                                            </a>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ==================================================================== */}
                    {/* TAB 3: BUKU KAS & PENGELUARAN PSAK 109 */}
                    {/* ==================================================================== */}
                    {activeMenu === 'kas' && (
                        <div className="space-y-6">
                            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-card space-y-5">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                                    <div>
                                        <h2 className="text-lg font-bold text-slate-900">
                                            Buku Kas Umum
                                        </h2>
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            Pencatatan mutasi kas masuk dan pengeluaran operasional harian asrama.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setShowKasForm(!showKasForm)}
                                        className="btn-primary text-xs py-2 px-3.5"
                                    >
                                        <PlusIcon className="w-4 h-4" />
                                        <span>Catat Mutasi Kas Baru</span>
                                    </button>
                                </div>

                                {showKasForm && (
                                    <form
                                        onSubmit={handleSaveKas}
                                        className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4"
                                    >
                                        <h3 className="text-sm font-bold text-slate-900">
                                            Formulir Pencatatan Mutasi Kas Yayasan
                                        </h3>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Jenis Mutasi
                                                </label>
                                                <select
                                                    value={kasForm.jenis}
                                                    onChange={(e) => setKasForm({ ...kasForm, jenis: e.target.value })}
                                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                                                >
                                                    <option value="KELUAR">KAS KELUAR (Belanja / Penyaluran)</option>
                                                    <option value="MASUK">KAS MASUK (Penerimaan Non-Gateway)</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Pos Akad / Kategori Kas
                                                </label>
                                                <select
                                                    value={kasForm.kategori}
                                                    onChange={(e) => setKasForm({ ...kasForm, kategori: e.target.value })}
                                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                                >
                                                    <option value="Pangan & Gizi Asrama">Pangan & Gizi Asrama</option>
                                                    <option value="Beasiswa & Pendidikan">Beasiswa & Pendidikan</option>
                                                    <option value="Operasional & Utilitas Asrama">Operasional & Utilitas Asrama</option>
                                                    <option value="Kesehatan Santri">Kesehatan Santri</option>
                                                    <option value="Dana Infaq & Sedekah">Dana Infaq & Sedekah</option>
                                                    <option value="Dana Zakat Maal">Dana Zakat Maal</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Nominal (Rp)
                                                </label>
                                                <input
                                                    type="text"
                                                    inputMode="numeric"
                                                    required
                                                    value={kasForm.nominal ? new Intl.NumberFormat('id-ID').format(Number(String(kasForm.nominal).replace(/\D/g, '')) || 0) : ''}
                                                    onChange={(e) => {
                                                        const raw = e.target.value.replace(/\D/g, '');
                                                        setKasForm({ ...kasForm, nominal: raw ? Number(raw) : '' });
                                                    }}
                                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold tabular-nums"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Penanggung Jawab
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={kasForm.pj}
                                                    onChange={(e) => setKasForm({ ...kasForm, pj: e.target.value })}
                                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                                />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                Uraian Lengkap Transaksi / Keperluan
                                            </label>
                                            <input
                                                type="text"
                                                required
                                                value={kasForm.uraian}
                                                onChange={(e) => setKasForm({ ...kasForm, uraian: e.target.value })}
                                                placeholder="Contoh: Pembelian 100 Kg beras & lauk pauk dapur asrama..."
                                                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                            />
                                        </div>
                                        <div className="flex justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setShowKasForm(false)}
                                                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600"
                                            >
                                                Batal
                                            </button>
                                            <button type="submit" className="btn-primary text-xs py-2 px-4">
                                                Simpan ke Buku Kas
                                            </button>
                                        </div>
                                    </form>
                                )}

                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                                <th className="py-3 pr-4">Kode Kas</th>
                                                <th className="py-3 px-4">Tanggal</th>
                                                <th className="py-3 px-4">Jenis</th>
                                                <th className="py-3 px-4">Kategori Pos</th>
                                                <th className="py-3 px-4">Uraian Transaksi</th>
                                                <th className="py-3 px-4">Penanggung Jawab</th>
                                                <th className="py-3 px-4 text-right">Nominal</th>
                                                <th className="py-3 pl-4 text-right">Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                                            {kasList.map((k) => (
                                                <tr key={k.id} className="hover:bg-slate-50/80">
                                                    <td className="py-3.5 pr-4 font-mono font-semibold text-slate-800">
                                                        {k.id}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-slate-600">{k.tanggal}</td>
                                                    <td className="py-3.5 px-4">
                                                        <span
                                                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${k.jenis === 'MASUK'
                                                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                                                                }`}
                                                        >
                                                            {k.jenis}
                                                        </span>
                                                    </td>
                                                    <td className="py-3.5 px-4 font-medium text-slate-800">
                                                        {k.kategori}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-slate-600">{k.uraian}</td>
                                                    <td className="py-3.5 px-4 text-slate-500">{k.pj}</td>
                                                    <td
                                                        className={`py-3.5 px-4 text-right font-bold tabular-nums ${k.jenis === 'MASUK' ? 'text-primary' : 'text-red-600'
                                                            }`}
                                                    >
                                                        {k.jenis === 'MASUK' ? '+' : '-'}
                                                        {formatIDR(k.nominal)}
                                                    </td>
                                                    <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500 border border-slate-200">
                                                            Terkunci
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ==================================================================== */}
                    {/* TAB 4: DATA ANAK ASUH & AI PENYELIDIKAN KELAYAKAN ADOPSI */}
                    {/* ==================================================================== */}
                    {activeMenu === 'anak' && (
                        <div className="space-y-6">
                            {/* AI Summary Header Cards */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="bg-white p-5 rounded-2xl border border-emerald-200 shadow-card">
                                    <span className="text-xs font-bold uppercase tracking-wider text-primary block">
                                        Layak Adopsi Resmi (PP 54/2007)
                                    </span>
                                    <div className="text-2xl font-bold text-slate-900 mt-1">
                                        {anakList.filter((a) => evaluateChildAdoptionAI(a).score >= 75).length} Anak
                                    </div>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Yatim piatu tanpa wali kerabat & dokumen Dinsos lengkap.
                                    </p>
                                </div>

                                <div className="bg-white p-5 rounded-2xl border border-amber-200 shadow-card">
                                    <span className="text-xs font-bold uppercase tracking-wider text-amber-700 block">
                                        Rekomendasi Orang Tua Asuh (Foster)
                                    </span>
                                    <div className="text-2xl font-bold text-slate-900 mt-1">
                                        {
                                            anakList.filter((a) => {
                                                const sc = evaluateChildAdoptionAI(a).score;
                                                return sc >= 45 && sc < 75;
                                            }).length
                                        }{' '}
                                        Anak
                                    </div>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Masih memiliki wali kandung dhuafa / fokus beasiswa SPP.
                                    </p>
                                </div>

                                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-card">
                                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
                                        Fokus Pembinaan Asrama
                                    </span>
                                    <div className="text-2xl font-bold text-slate-900 mt-1">
                                        {anakList.filter((a) => evaluateChildAdoptionAI(a).score < 45).length} Anak
                                    </div>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Usia remaja mandiri atau dokumen belum memenuhi syarat adopsi.
                                    </p>
                                </div>
                            </div>

                            {/* AI Detailed Investigation Panel (If a child is selected) */}
                            {selectedAnakForAI && (() => {
                                const fallback = evaluateChildAdoptionAI(selectedAnakForAI);
                                const childKey = `${selectedAnakForAI.id}_${selectedAnakForAI.nama}_${selectedAnakForAI.usia}_${selectedAnakForAI.statusWali || ''}_${selectedAnakForAI.dokumenHukum || ''}`;
                                const geminiData = geminiAnalysisMap[childKey];
                                const isLoading = geminiLoadingMap[selectedAnakForAI.id];

                                const score = geminiData ? geminiData.score : fallback.score;
                                const verdict = geminiData ? geminiData.verdict : fallback.verdict;
                                const summary = geminiData ? geminiData.summary : fallback.recommendation;
                                const isPass = score >= 75;
                                const isFoster = score >= 45 && score < 75;

                                return (
                                    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-card overflow-hidden transition-all duration-300">
                                        {/* Elegant Header */}
                                        <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold">
                                                    <SparklesIcon className="w-5 h-5 text-primary" />
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                                                            Penyelidikan AI Kelayakan Adopsi
                                                        </span>
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary border border-primary/20">
                                                            {geminiData?.source || 'Gemini 3.5 Flash'}
                                                        </span>
                                                    </div>
                                                    <h3 className="text-base font-bold text-slate-900">
                                                        {selectedAnakForAI.nama}{' '}
                                                        <span className="text-xs font-normal text-slate-500">
                                                            ({selectedAnakForAI.usia} Thn • {selectedAnakForAI.kategori})
                                                        </span>
                                                    </h3>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    disabled={isLoading}
                                                    onClick={() => requestGeminiAdoptionAnalysis(selectedAnakForAI, true)}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
                                                >
                                                    <ArrowPathIcon className={`w-3.5 h-3.5 text-primary ${isLoading ? 'animate-spin' : ''}`} />
                                                    <span>{isLoading ? 'Menganalisis...' : 'Analisis Ulang AI'}</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedAnakForAI(null)}
                                                    className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                                                    title="Tutup Panel"
                                                >
                                                    <XMarkIcon className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>

                                        <div className="p-6">
                                            {isLoading ? (
                                                <AiFlowLoader
                                                    title="Sedang menyelidiki latar belakang anak dengan Gemini 3.5 Flash..."
                                                    subtitle="Memeriksa kepatuhan PP No. 54/2007, nasab keluarga, usia, dan psikologis."
                                                />
                                            ) : (
                                                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                                                    {/* Left Column: Donut Score Gauge + Metadata Table */}
                                                    <div className="lg:col-span-4 space-y-4">
                                                        <div className="p-6 rounded-2xl bg-emerald-50/45 border border-emerald-100/90 text-center space-y-4">
                                                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                                                                Skor Kelayakan Adopsi
                                                            </span>

                                                            {/* Circular Donut Gauge */}
                                                            <div className="relative w-36 h-36 mx-auto flex items-center justify-center">
                                                                <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                                                                    <circle
                                                                        cx="60"
                                                                        cy="60"
                                                                        r="50"
                                                                        fill="none"
                                                                        stroke="#e2e8f0"
                                                                        strokeWidth="10"
                                                                    />
                                                                    <circle
                                                                        cx="60"
                                                                        cy="60"
                                                                        r="50"
                                                                        fill="none"
                                                                        stroke={isPass ? '#065f46' : isFoster ? '#d97706' : '#e11d48'}
                                                                        strokeWidth="10"
                                                                        strokeLinecap="round"
                                                                        strokeDasharray={314.16}
                                                                        strokeDashoffset={314.16 * (1 - score / 100)}
                                                                        className="transition-all duration-700"
                                                                    />
                                                                </svg>
                                                                <div className="absolute inset-0 flex flex-col items-center justify-center">
                                                                    <span className="text-3xl font-extrabold text-slate-900 leading-none">
                                                                        {score}
                                                                    </span>
                                                                    <span className="text-xs text-slate-500 mt-1">dari 100</span>
                                                                </div>
                                                            </div>

                                                            <div>
                                                                <span
                                                                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold text-white shadow-xs ${isPass
                                                                        ? 'bg-emerald-800'
                                                                        : isFoster
                                                                            ? 'bg-amber-600'
                                                                            : 'bg-rose-600'
                                                                        }`}
                                                                >
                                                                    <span>&#10003;</span>
                                                                    <span>{verdict}</span>
                                                                </span>
                                                            </div>
                                                        </div>

                                                        {/* Metadata Table */}
                                                        <div className="rounded-2xl bg-slate-50/70 border border-slate-200/80 divide-y divide-slate-200/70 px-4">
                                                            <div className="py-3 flex items-center justify-between gap-3 text-xs">
                                                                <span className="text-slate-500">Status nasab</span>
                                                                <span className="font-semibold text-slate-900 text-right">{selectedAnakForAI.statusWali}</span>
                                                            </div>
                                                            <div className="py-3 flex items-center justify-between gap-3 text-xs">
                                                                <span className="text-slate-500">Dokumen</span>
                                                                <span className="font-semibold text-slate-900 text-right">{selectedAnakForAI.dokumenHukum}</span>
                                                            </div>
                                                            <div className="py-3 flex items-center justify-between gap-3 text-xs">
                                                                <span className="text-slate-500">Psikososial</span>
                                                                <span className="font-semibold text-slate-900 text-right">{selectedAnakForAI.kondisiPsikologis}</span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Right Column: Ringkasan AI + 4 Aspek + Rekomendasi Bernomor */}
                                                    <div className="lg:col-span-8 space-y-5">
                                                        {/* Ringkasan AI */}
                                                        <div className="p-5 rounded-2xl bg-slate-50/60 border border-slate-200/80 space-y-2.5">
                                                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                                                                Ringkasan AI
                                                            </span>
                                                            <p className="text-sm text-slate-800 leading-relaxed">
                                                                {summary}
                                                            </p>
                                                            <p className="text-xs text-slate-600 leading-relaxed pt-1">
                                                                <strong className="text-slate-800">Latar belakang:</strong>{' '}
                                                                {selectedAnakForAI.latarBelakang || 'Anak masuk ke asrama panti asuhan untuk pemenuhan hak pengasuhan dan pendidikan.'}
                                                            </p>
                                                        </div>

                                                        {/* 4 Aspek Grid */}
                                                        <div>
                                                            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3">
                                                                Hasil Analisis 4 Aspek &middot; PP No. 54/2007 &amp; Permensos
                                                            </h4>
                                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                                {[
                                                                    {
                                                                        title: 'Status Wali & Nasab',
                                                                        desc: geminiData?.analysis?.wali || fallback.findings[0] || 'Kesesuaian hak perwalian terkonfirmasi.'
                                                                    },
                                                                    {
                                                                        title: 'Kesesuaian Usia',
                                                                        desc: geminiData?.analysis?.usia || fallback.findings[1] || 'Usia memenuhi kriteria pembinaan.'
                                                                    },
                                                                    {
                                                                        title: 'Legalitas Dokumen',
                                                                        desc: geminiData?.analysis?.dokumen || fallback.findings[2] || 'Dokumen administrasi dalam arsip.'
                                                                    },
                                                                    {
                                                                        title: 'Psikologis & Emosi',
                                                                        desc: geminiData?.analysis?.psikologis || fallback.findings[3] || 'Kesiapan adaptasi anak stabil.'
                                                                    }
                                                                ].map((aspect, i) => (
                                                                    <div key={i} className="p-4 rounded-2xl bg-white border border-slate-200/80 flex items-start gap-3">
                                                                        <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 text-xs font-bold mt-0.5">
                                                                            &#10003;
                                                                        </span>
                                                                        <div className="space-y-1">
                                                                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                                                                                {aspect.title}
                                                                            </span>
                                                                            <p className="text-xs text-slate-700 leading-relaxed">
                                                                                {aspect.desc}
                                                                            </p>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>

                                                        {/* Langkah Rekomendasi Bernomor */}
                                                        <div className="p-5 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-3">
                                                            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                                                Langkah Rekomendasi Bagi Pengurus Yayasan
                                                            </h4>
                                                            <ol className="space-y-2.5">
                                                                {(geminiData?.recommendations || [
                                                                    'Ajukan berkas permohonan ke Tim Pertimbangan Perizinan Pengangkatan Anak (PIPA) Dinas Sosial Provinsi.',
                                                                    'Laksanakan penyerahan pengasuhan sementara (uji coba pengasuhan) minimal 6 bulan dengan pemantauan Pekerja Sosial.',
                                                                    'Ajukan permohonan Penetapan Pengangkatan Anak ke Pengadilan Negeri atau Pengadilan Agama setempat.'
                                                                ]).map((rec, idx) => (
                                                                    <li key={idx} className="flex items-start gap-3 text-xs sm:text-sm text-slate-700">
                                                                        <span className="w-5 h-5 rounded-full bg-emerald-800 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                                                                            {idx + 1}
                                                                        </span>
                                                                        <span className="leading-relaxed">{rec}</span>
                                                                    </li>
                                                                ))}
                                                            </ol>
                                                        </div>

                                                        <div className="p-5 rounded-2xl bg-emerald-50/50 border border-emerald-200/80 space-y-3">
                                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                                <div>
                                                                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 block">
                                                                        Rekomendasi Anak yang Cocok (AI Matching)
                                                                    </span>
                                                                    <span className="text-[11px] text-slate-600">
                                                                        Preferensi pemohon: {selectedCotaForAI.prefUsiaAnak || selectedCotaForAI.usiaAnak || 'Semua Usia'} • {selectedCotaForAI.prefJkAnak || selectedCotaForAI.jkAnak || 'Semua Jenis Kelamin'} • {selectedCotaForAI.prefStatusAnak || selectedCotaForAI.statusAnak || 'Semua Status'}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                                                                {anakList
                                                                    .map((child) => {
                                                                        const childAi = evaluateChildAdoptionAI(child);
                                                                        const prefUsia = selectedCotaForAI.prefUsiaAnak || selectedCotaForAI.usiaAnak || 'Semua Usia';
                                                                        const prefJk = selectedCotaForAI.prefJkAnak || selectedCotaForAI.jkAnak || 'Semua Jenis Kelamin';
                                                                        const prefStatus = selectedCotaForAI.prefStatusAnak || selectedCotaForAI.statusAnak || 'Semua Status';
                                                                        const usiaOk =
                                                                            prefUsia === 'Semua Usia' ||
                                                                            (prefUsia.includes('Di bawah 6') && Number(child.usia) <= 6) ||
                                                                            (prefUsia.includes('6 - 12') && Number(child.usia) >= 6 && Number(child.usia) <= 12) ||
                                                                            (prefUsia.includes('Di atas 12') && Number(child.usia) > 12);
                                                                        const jkOk = prefJk === 'Semua Jenis Kelamin' || child.jk === prefJk;
                                                                        const statusOk = prefStatus === 'Semua Status' || child.kategori === prefStatus;
                                                                        const matchScore = (usiaOk ? 40 : 0) + (jkOk ? 30 : 0) + (statusOk ? 30 : 0);
                                                                        const pairedWithCurrent = String(selectedCotaForAI.pairedChildId) === String(child.id);
                                                                        const pairedOther = cotaApplications.find(
                                                                            (a) => a.id !== selectedCotaForAI.id && String(a.pairedChildId) === String(child.id)
                                                                        );
                                                                        return { child, childAi, matchScore, pairedWithCurrent, pairedOther };
                                                                    })
                                                                    .sort((a, b) => b.matchScore - a.matchScore || b.childAi.score - a.childAi.score)
                                                                    .map(({ child, childAi, matchScore, pairedWithCurrent, pairedOther }) => (
                                                                        <div
                                                                            key={child.id}
                                                                            className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${pairedWithCurrent
                                                                                ? 'bg-emerald-50 border-emerald-300'
                                                                                : 'bg-white border-slate-200/80'
                                                                                }`}
                                                                        >
                                                                            <div>
                                                                                <span className="font-bold text-slate-900">{child.nama}</span>
                                                                                <span className="block text-[11px] text-slate-500">
                                                                                    {child.jk} • {child.usia} Thn • {child.kategori} • Skor Kelayakan Anak: {childAi.score}%
                                                                                </span>
                                                                            </div>
                                                                            <div className="flex items-center gap-2">
                                                                                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${matchScore >= 70 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : matchScore >= 40 ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                                                                                    {matchScore}% Cocok
                                                                                </span>
                                                                                {pairedWithCurrent ? (
                                                                                    <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">
                                                                                        Terpasang
                                                                                    </span>
                                                                                ) : pairedOther ? (
                                                                                    <span className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-600 text-[11px] font-semibold">
                                                                                        Sudah Dipilih
                                                                                    </span>
                                                                                ) : (
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() => handlePairChild(selectedCotaForAI.id, child)}
                                                                                        className="px-2.5 py-1 rounded-lg bg-primary hover:bg-primary-hover text-white text-[11px] font-semibold transition-colors"
                                                                                    >
                                                                                        Pasangkan Anak
                                                                                    </button>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    ))}
                                                            </div>
                                                        </div>

                                                        <p className="text-[11px] text-slate-400">
                                                            Analisis ini dibuat oleh AI sebagai alat bantu. Keputusan akhir tetap pada Tim PIPA dan pengadilan.
                                                        </p>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })()}

                            {/* Main Table & CRUD Form */}
                            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-card space-y-5">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                                    <div>
                                        <h2 className="text-lg font-bold text-slate-900">
                                            Data Anak Asuh & Sistem AI Penyelidikan Kelayakan Adopsi
                                        </h2>
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            Klik tombol <strong>&ldquo;Cek AI Adopsi&rdquo;</strong> pada baris anak untuk melihat hasil penyelidikan latar belakang & rekomendasi hukum.
                                        </p>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold">
                                            <ArrowUpTrayIcon className="w-4 h-4 text-primary" />
                                            <span>Import .xlsx</span>
                                            <input type="file" accept=".xlsx,.xls" onChange={handleImportAnakXlsx} className="hidden" />
                                        </label>
                                        <button
                                            type="button"
                                            onClick={handleExportAnakXlsx}
                                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                                        >
                                            <ArrowDownTrayIcon className="w-4 h-4 text-primary" />
                                            <span>Export .xlsx</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setEditingAnakId(null);
                                                setAnakForm({
                                                    nama: '',
                                                    jk: 'Laki-laki',
                                                    usia: 6,
                                                    kategori: 'Yatim Piatu',
                                                    jenjang: 'SD Kelas 1',
                                                    sekolah: '',
                                                    hafalan: 'Juz 30',
                                                    kesehatan: 'Sehat Baik',
                                                    statusMukim: 'Mukim Asrama',
                                                    statusWali: 'Tanpa Wali / Terlantar',
                                                    dokumenHukum: 'Lengkap (Akta + Berita Acara Dinsos)',
                                                    kondisiPsikologis: 'Stabil & Siap Adaptasi',
                                                    latarBelakang: ''
                                                });
                                                setShowAnakForm(!showAnakForm);
                                            }}
                                            className="btn-primary text-xs py-2 px-3.5"
                                        >
                                            <PlusIcon className="w-4 h-4" />
                                            <span>Tambah Anak</span>
                                        </button>
                                    </div>
                                </div>

                                {showAnakForm && (
                                    <form
                                        onSubmit={handleSaveAnak}
                                        className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4"
                                    >
                                        <h3 className="text-sm font-bold text-slate-900">
                                            {editingAnakId
                                                ? 'Edit Profil & Parameter Latar Belakang Anak'
                                                : 'Input Data Anak & Parameter Penyelidikan AI Adopsi'}
                                        </h3>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Nama Lengkap Anak
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={anakForm.nama}
                                                    onChange={(e) => setAnakForm({ ...anakForm, nama: e.target.value })}
                                                    placeholder="Nama lengkap anak"
                                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Jenis Kelamin
                                                </label>
                                                <select
                                                    value={anakForm.jk}
                                                    onChange={(e) => setAnakForm({ ...anakForm, jk: e.target.value })}
                                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                                >
                                                    <option value="Laki-laki">Laki-laki (Putra)</option>
                                                    <option value="Perempuan">Perempuan (Putri)</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Usia (Tahun)
                                                </label>
                                                <input
                                                    type="number"
                                                    min="1"
                                                    max="22"
                                                    required
                                                    value={anakForm.usia}
                                                    onChange={(e) => setAnakForm({ ...anakForm, usia: e.target.value })}
                                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Status Kategori
                                                </label>
                                                <select
                                                    value={anakForm.kategori}
                                                    onChange={(e) =>
                                                        setAnakForm({ ...anakForm, kategori: e.target.value })
                                                    }
                                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                                >
                                                    <option value="Yatim Piatu">Yatim Piatu</option>
                                                    <option value="Yatim">Yatim</option>
                                                    <option value="Piatu">Piatu</option>
                                                    <option value="Dhuafa">Dhuafa</option>
                                                </select>
                                            </div>

                                            {/* Parameter Investigasi AI */}
                                            <div>
                                                <label className="block text-xs font-semibold text-primary mb-1">
                                                    [Parameter AI] Status Wali / Keluarga
                                                </label>
                                                <select
                                                    value={anakForm.statusWali}
                                                    onChange={(e) =>
                                                        setAnakForm({ ...anakForm, statusWali: e.target.value })
                                                    }
                                                    className="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-white text-xs"
                                                >
                                                    <option value="Tanpa Wali / Terlantar">Tanpa Wali / Terlantar</option>
                                                    <option value="Masih Ada Ibu Kandung (Dhuafa)">Masih Ada Ibu Kandung (Dhuafa)</option>
                                                    <option value="Masih Ada Wali / Kerabat">Masih Ada Wali / Kerabat</option>
                                                    <option value="Orang Tua Kandung Dhuafa Lengkap">Orang Tua Kandung Dhuafa Lengkap</option>
                                                </select>
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-primary mb-1">
                                                    [Parameter AI] Dokumen Hukum Adopsi
                                                </label>
                                                <select
                                                    value={anakForm.dokumenHukum}
                                                    onChange={(e) =>
                                                        setAnakForm({ ...anakForm, dokumenHukum: e.target.value })
                                                    }
                                                    className="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-white text-xs"
                                                >
                                                    <option value="Lengkap (Akta + Berita Acara Dinsos)">Lengkap (Akta + Berita Acara Dinsos)</option>
                                                    <option value="Sebagian (KK / Akta)">Sebagian (KK / Akta Tanpa Pelepasan)</option>
                                                    <option value="Belum Lengkap / Dalam Penelusuran">Belum Lengkap / Dalam Penelusuran</option>
                                                </select>
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-primary mb-1">
                                                    [Parameter AI] Asesmen Psikologis
                                                </label>
                                                <select
                                                    value={anakForm.kondisiPsikologis}
                                                    onChange={(e) =>
                                                        setAnakForm({ ...anakForm, kondisiPsikologis: e.target.value })
                                                    }
                                                    className="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-white text-xs"
                                                >
                                                    <option value="Stabil & Siap Adaptasi">Stabil & Siap Adaptasi Keluarga Baru</option>
                                                    <option value="Nyaman Bersama Teman Asrama">Lebih Nyaman Bersama Teman Asrama</option>
                                                    <option value="Butuh Pendampingan Konseling">Butuh Pendampingan Konseling Trauma</option>
                                                </select>
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Jenjang & Sekolah
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={anakForm.jenjang}
                                                    onChange={(e) =>
                                                        setAnakForm({ ...anakForm, jenjang: e.target.value })
                                                    }
                                                    placeholder="Misal: SD Kelas 1 / TK"
                                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-xs font-semibold text-primary mb-1">
                                                [Parameter AI] Kronologi & Latar Belakang Keluarga Anak
                                            </label>
                                            <textarea
                                                rows="2"
                                                required
                                                value={anakForm.latarBelakang}
                                                onChange={(e) =>
                                                    setAnakForm({ ...anakForm, latarBelakang: e.target.value })
                                                }
                                                placeholder="Tuliskan riwayat asal-usul anak, kondisi orang tua/wali, dan alasan masuk panti untuk dianalisis AI..."
                                                className="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-white text-xs"
                                            />
                                        </div>

                                        <div className="flex justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setShowAnakForm(false)}
                                                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600"
                                            >
                                                Batal
                                            </button>
                                            <button type="submit" className="btn-primary text-xs py-2 px-4">
                                                Simpan Data Anak
                                            </button>
                                        </div>
                                    </form>
                                )}

                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                                <th className="py-3 pr-3">No</th>
                                                <th className="py-3 px-3">Nama Anak</th>
                                                <th className="py-3 px-3">NIK</th>
                                                <th className="py-3 px-3">JK</th>
                                                <th className="py-3 px-3">Tempat / Tgl Lahir</th>
                                                <th className="py-3 px-3">Umur</th>
                                                <th className="py-3 px-3">Ibu / Bapak Kandung</th>
                                                <th className="py-3 px-3">Pendidikan</th>
                                                <th className="py-3 px-3">Tinggal / Dokumen</th>
                                                <th className="py-3 pl-3 text-right">Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 text-xs">
                                            {anakList.map((anak, idx) => (
                                                <tr key={anak.id} className="hover:bg-slate-50/80 transition-colors">
                                                    <td className="py-3 pr-3 font-mono text-slate-500">{idx + 1}</td>
                                                    <td className="py-3 px-3">
                                                        <span className="font-bold text-slate-900 block whitespace-nowrap">
                                                            {anak.nama}
                                                        </span>
                                                        <span className="text-[11px] text-slate-500">
                                                            {anak.kategori || '-'}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-3 font-mono text-slate-600 whitespace-nowrap">
                                                        {anak.nik || '-'}
                                                    </td>
                                                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                                                        {anak.jk === 'Perempuan' ? 'P' : 'L'}
                                                    </td>
                                                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                                                        <span className="block">{anak.tempatLahir || '-'}</span>
                                                        <span className="text-[11px] text-slate-400">{anak.tanggalLahir || '-'}</span>
                                                    </td>
                                                    <td className="py-3 px-3 font-mono text-slate-700 whitespace-nowrap">
                                                        {anak.usia} Thn
                                                    </td>
                                                    <td className="py-3 px-3 text-slate-700">
                                                        <span className="block whitespace-nowrap">Ibu: {anak.ibuKandung || '-'}</span>
                                                        <span className="block text-[11px] text-slate-400 whitespace-nowrap">Bapak: {anak.bapakKandung || '-'}</span>
                                                    </td>
                                                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                                                        {anak.jenjang || '-'}
                                                    </td>
                                                    <td className="py-3 px-3 text-slate-600">
                                                        <span className="block whitespace-nowrap">{anak.statusMukim || '-'}</span>
                                                        <span className="block text-[11px] text-slate-400 whitespace-nowrap">{anak.dokumenHukum || '-'}</span>
                                                    </td>
                                                    <td className="py-3 pl-3 text-right space-x-1 whitespace-nowrap">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleEditAnak(anak)}
                                                            className="text-slate-500 hover:text-primary p-1"
                                                            title="Edit"
                                                        >
                                                            <PencilSquareIcon className="w-4 h-4 inline" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteAnak(anak.id)}
                                                            className="text-slate-400 hover:text-red-600 p-1"
                                                            title="Hapus"
                                                        >
                                                            <TrashIcon className="w-4 h-4 inline" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ==================================================================== */}
                    {/* TAB: PENGAJUAN ADOPSI MASUK & ANALISIS AI */}
                    {/* ==================================================================== */}
                    {activeMenu === 'pengajuan_adopsi' && (
                        <div className="space-y-6">
                            {/* Pengaturan Nomor WhatsApp Admin (Masked Crypto-Style + Popup Settings) */}
                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">
                                        Notifikasi WhatsApp Admin &amp; Pemohon
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                        Nomor WA Admin disamarkan demi keamanan. Klik ikon pengaturan untuk mengganti &amp; memverifikasi nomor.
                                    </p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-bold text-slate-700">
                                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                        <span>{maskWaCrypto(adminWaNumber)}</span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setWaDraft(adminWaNumber);
                                            setWaOtpSent('');
                                            setWaOtpInput('');
                                            setShowWaModal(true);
                                        }}
                                        title="Pengaturan Nomor WA Admin"
                                        className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-300 text-slate-600 hover:text-primary transition-colors shadow-2xs"
                                    >
                                        <KeyIcon className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>

                            {/* Popup Modal Ganti & Verifikasi Nomor WA Admin */}
                            {showWaModal && (
                                <div
                                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
                                    onClick={() => setShowWaModal(false)}
                                >
                                    <div
                                        className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-elevated p-6 space-y-4"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                                            <div>
                                                <h3 className="text-base font-bold text-slate-900">
                                                    Ganti &amp; Verifikasi Nomor WA Admin
                                                </h3>
                                                <p className="text-xs text-slate-500">
                                                    Nomor saat ini: <span className="font-mono font-semibold">{maskWaCrypto(adminWaNumber)}</span>
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setShowWaModal(false)}
                                                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
                                            >
                                                <XMarkIcon className="w-4 h-4" />
                                            </button>
                                        </div>

                                        <form onSubmit={handleVerifyAndSaveWa} className="space-y-4">
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Nomor WhatsApp Baru
                                                </label>
                                                <div className="flex gap-2">
                                                    <input
                                                        type="tel"
                                                        required
                                                        value={waDraft}
                                                        onChange={(e) => setWaDraft(e.target.value)}
                                                        placeholder="62812xxxxxxxx"
                                                        className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:outline-none focus:border-primary"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={handleSendWaVerification}
                                                        className="px-3.5 py-2 rounded-xl bg-emerald-50 text-primary hover:bg-primary hover:text-white border border-emerald-200 text-xs font-semibold transition-colors whitespace-nowrap"
                                                    >
                                                        Kirim Kode
                                                    </button>
                                                </div>
                                            </div>

                                            {waOtpSent && (
                                                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                                                    <label className="block text-xs font-semibold text-slate-700">
                                                        Masukkan 6 Digit Kode Verifikasi
                                                    </label>
                                                    <input
                                                        type="text"
                                                        required
                                                        maxLength={6}
                                                        value={waOtpInput}
                                                        onChange={(e) => setWaOtpInput(e.target.value)}
                                                        placeholder="Contoh: 123456"
                                                        className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono tracking-widest text-center focus:outline-none focus:border-primary"
                                                    />
                                                </div>
                                            )}

                                            <div className="flex justify-end gap-2 pt-1">
                                                <button
                                                    type="button"
                                                    onClick={() => setShowWaModal(false)}
                                                    className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-600"
                                                >
                                                    Batal
                                                </button>
                                                <button
                                                    type="submit"
                                                    disabled={!waOtpSent}
                                                    className="btn-primary text-xs py-2 px-4 disabled:opacity-50"
                                                >
                                                    Verifikasi &amp; Simpan
                                                </button>
                                            </div>
                                        </form>
                                    </div>
                                </div>
                            )}

                            {/* Panel Detail Analisis AI COTA (Dengan Animasi Scanning) */}
                            {selectedCotaForAI && (() => {
                                const liveAi = cotaGeminiMap[selectedCotaForAI.id];
                                const pct = liveAi?.score ?? evaluateCotaCompatibility(selectedCotaForAI);
                                const reasons = liveAi?.reasons?.length ? liveAi.reasons : getCotaAnalysisReasons(selectedCotaForAI);
                                return (
                                    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-card overflow-hidden">
                                        <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className={`w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center ${cotaAiAnalyzing ? 'animate-pulse' : ''}`}>
                                                    <SparklesIcon className={`w-5 h-5 ${cotaAiAnalyzing ? 'animate-spin' : ''}`} />
                                                </div>
                                                <div>
                                                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
                                                        {cotaAiAnalyzing ? 'AI Sedang Memeriksa Data Pemohon...' : 'Hasil Analisis AI Kelayakan'}
                                                    </span>
                                                    <h3 className="text-base font-bold text-slate-900">
                                                        {selectedCotaForAI.namaLengkap} ({selectedCotaForAI.usia} Thn)
                                                    </h3>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setSelectedCotaForAI(null)}
                                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                                            >
                                                <XMarkIcon className="w-4 h-4" />
                                            </button>
                                        </div>

                                        {cotaAiAnalyzing ? (
                                            <AiFlowLoader
                                                title="Sedang menganalisis kelayakan pemohon dengan Gemini 3.5 Flash..."
                                                subtitle="Memeriksa kepatuhan PP No. 54/2007, stabilitas keluarga, ekonomi, dan dokumen legal."
                                            />
                                        ) : (
                                            <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                                                {/* Left: Circular Donut Gauge + Metadata + Decision */}
                                                <div className="lg:col-span-4 space-y-4">
                                                    <div className="p-6 rounded-2xl bg-emerald-50/45 border border-emerald-100/90 text-center space-y-4">
                                                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                                                            Skor Kelayakan Pemohon
                                                        </span>

                                                        <div className="relative w-36 h-36 mx-auto flex items-center justify-center">
                                                            <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                                                                <circle cx="60" cy="60" r="50" fill="none" stroke="#e2e8f0" strokeWidth="10" />
                                                                <circle
                                                                    cx="60"
                                                                    cy="60"
                                                                    r="50"
                                                                    fill="none"
                                                                    stroke={pct >= 75 ? '#065f46' : pct >= 50 ? '#d97706' : '#e11d48'}
                                                                    strokeWidth="10"
                                                                    strokeLinecap="round"
                                                                    strokeDasharray={314.16}
                                                                    strokeDashoffset={314.16 * (1 - pct / 100)}
                                                                    className="transition-all duration-700"
                                                                />
                                                            </svg>
                                                            <div className="absolute inset-0 flex flex-col items-center justify-center">
                                                                <span className="text-3xl font-extrabold text-slate-900 leading-none">{pct}</span>
                                                                <span className="text-xs text-slate-500 mt-1">dari 100</span>
                                                            </div>
                                                        </div>

                                                        <div>
                                                            <span
                                                                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold text-white shadow-xs ${pct >= 75 ? 'bg-emerald-800' : pct >= 50 ? 'bg-amber-600' : 'bg-rose-600'
                                                                    }`}
                                                            >
                                                                <span>&#10003;</span>
                                                                <span>
                                                                    {pct >= 75 ? 'Layak Lanjut Verifikasi' : pct >= 50 ? 'Perlu Tinjauan Dinsos' : 'Belum Memenuhi Syarat'}
                                                                </span>
                                                            </span>
                                                        </div>

                                                        {selectedCotaForAI.status === 'MENUNGGU_VERIFIKASI' && (
                                                            <div className="flex gap-2 pt-2">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        handleCotaDecision(selectedCotaForAI.id, 'DITERIMA');
                                                                        setSelectedCotaForAI(null);
                                                                    }}
                                                                    className="flex-1 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                                                                >
                                                                    Terima &amp; Kirim WA
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        handleCotaDecision(selectedCotaForAI.id, 'DITOLAK');
                                                                        setSelectedCotaForAI(null);
                                                                    }}
                                                                    className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                                                                >
                                                                    Tolak
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div className="rounded-2xl bg-slate-50/70 border border-slate-200/80 divide-y divide-slate-200/70 px-4 text-xs">
                                                        <div className="py-2.5 flex justify-between gap-2">
                                                            <span className="text-slate-500">Status</span>
                                                            <span className="font-semibold text-slate-900 text-right">{selectedCotaForAI.statusNikah}</span>
                                                        </div>
                                                        <div className="py-2.5 flex justify-between gap-2">
                                                            <span className="text-slate-500">Pekerjaan</span>
                                                            <span className="font-semibold text-slate-900 text-right">{selectedCotaForAI.pekerjaanFinal || selectedCotaForAI.pekerjaan}</span>
                                                        </div>
                                                        <div className="py-2.5 flex justify-between gap-2">
                                                            <span className="text-slate-500">Hunian</span>
                                                            <span className="font-semibold text-slate-900 text-right">{selectedCotaForAI.tempatTinggalFinal || selectedCotaForAI.tempatTinggal}</span>
                                                        </div>
                                                    </div>

                                                    {/* Data lengkap dokumen yang diunggah pemohon dari form publik */}
                                                    <div className="rounded-2xl bg-white border border-slate-200/80 p-4 space-y-2.5">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                                                Dokumen Terunggah
                                                            </span>
                                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                                {countUploadedDocuments(selectedCotaForAI)}/{ADOPTION_DOCUMENTS.length} Berkas
                                                            </span>
                                                        </div>
                                                        <p className="text-[11px] text-slate-500 leading-relaxed">
                                                            Status kelengkapan: <strong className="text-slate-700">{selectedCotaForAI.kesiapanDokumen || '-'}</strong>
                                                        </p>
                                                        <div className="space-y-1.5">
                                                            {ADOPTION_DOCUMENTS.map((doc) => {
                                                                const file = selectedCotaForAI.dokumenUploads?.[doc.key];
                                                                return (
                                                                    <div
                                                                        key={doc.key}
                                                                        className="flex items-center justify-between gap-2 text-[11px] py-1 border-b border-slate-100 last:border-b-0"
                                                                    >
                                                                        <span className="text-slate-600 truncate">{doc.label}</span>
                                                                        {file?.dataUrl ? (
                                                                            <a
                                                                                href={file.dataUrl}
                                                                                download={file.name || doc.key}
                                                                                target="_blank"
                                                                                rel="noreferrer"
                                                                                className="text-primary font-semibold hover:underline shrink-0"
                                                                                title={file.name || doc.label}
                                                                            >
                                                                                Lihat Berkas
                                                                            </a>
                                                                        ) : (
                                                                            <span className="text-slate-400 shrink-0">Belum ada</span>
                                                                        )}
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Right: Ringkasan AI + 4 Aspek */}
                                                <div className="lg:col-span-8 space-y-4">
                                                    <div className="p-5 rounded-2xl bg-slate-50/60 border border-slate-200/80 space-y-2">
                                                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                                                            Ringkasan AI
                                                        </span>
                                                        <p className="text-sm text-slate-800 leading-relaxed">
                                                            {liveAi?.summary || 'Hasil pra-skrining awal berdasarkan PP No. 54 Tahun 2007 dan Permensos No. 110/HUK/2009.'}
                                                        </p>
                                                        <p className="text-xs text-slate-600 pt-1">
                                                            <strong className="text-slate-800">Alasan pengajuan:</strong>{' '}
                                                            {selectedCotaForAI.alasanAdopsiFinal || selectedCotaForAI.alasanAdopsi}
                                                        </p>
                                                    </div>

                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                        {reasons.map((r, idx) => (
                                                            <div key={idx} className="p-4 rounded-2xl bg-white border border-slate-200/80 flex items-start gap-3">
                                                                <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 text-xs font-bold mt-0.5">
                                                                    &#10003;
                                                                </span>
                                                                <div className="space-y-1 flex-1 min-w-0">
                                                                    <div className="flex items-center justify-between gap-2">
                                                                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{r.title}</span>
                                                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                                                                            {r.status}
                                                                        </span>
                                                                    </div>
                                                                    <p className="text-xs text-slate-700 leading-relaxed">{r.desc}</p>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>

                                                    <div className="p-5 rounded-2xl bg-emerald-50/50 border border-emerald-200/80 space-y-3">
                                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                                            <div>
                                                                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 block">
                                                                    Rekomendasi Anak yang Cocok (AI Matching)
                                                                </span>
                                                                <span className="text-[11px] text-slate-600">
                                                                    Preferensi pemohon: {selectedCotaForAI.prefUsiaAnak || selectedCotaForAI.usiaAnak || 'Semua Usia'} • {selectedCotaForAI.prefJkAnak || selectedCotaForAI.jkAnak || 'Semua Jenis Kelamin'} • {selectedCotaForAI.prefStatusAnak || selectedCotaForAI.statusAnak || 'Semua Status'}
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                                                            {anakList
                                                                .map((child) => {
                                                                    const childAi = evaluateChildAdoptionAI(child);
                                                                    const prefUsia = selectedCotaForAI.prefUsiaAnak || selectedCotaForAI.usiaAnak || 'Semua Usia';
                                                                    const prefJk = selectedCotaForAI.prefJkAnak || selectedCotaForAI.jkAnak || 'Semua Jenis Kelamin';
                                                                    const prefStatus = selectedCotaForAI.prefStatusAnak || selectedCotaForAI.statusAnak || 'Semua Status';
                                                                    const usiaOk =
                                                                        prefUsia === 'Semua Usia' ||
                                                                        (prefUsia.includes('Di bawah 6') && Number(child.usia) <= 6) ||
                                                                        (prefUsia.includes('6 - 12') && Number(child.usia) >= 6 && Number(child.usia) <= 12) ||
                                                                        (prefUsia.includes('Di atas 12') && Number(child.usia) > 12);
                                                                    const jkOk = prefJk === 'Semua Jenis Kelamin' || child.jk === prefJk;
                                                                    const statusOk = prefStatus === 'Semua Status' || child.kategori === prefStatus;
                                                                    const matchScore = (usiaOk ? 40 : 0) + (jkOk ? 30 : 0) + (statusOk ? 30 : 0);
                                                                    const pairedWithCurrent = String(selectedCotaForAI.pairedChildId) === String(child.id);
                                                                    const pairedOther = cotaApplications.find(
                                                                        (a) => a.id !== selectedCotaForAI.id && String(a.pairedChildId) === String(child.id)
                                                                    );
                                                                    return { child, childAi, matchScore, pairedWithCurrent, pairedOther };
                                                                })
                                                                .sort((a, b) => b.matchScore - a.matchScore || b.childAi.score - a.childAi.score)
                                                                .map(({ child, childAi, matchScore, pairedWithCurrent, pairedOther }) => (
                                                                    <div
                                                                        key={child.id}
                                                                        className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${pairedWithCurrent
                                                                            ? 'bg-emerald-50 border-emerald-300'
                                                                            : 'bg-white border-slate-200/80'
                                                                            }`}
                                                                    >
                                                                        <div>
                                                                            <span className="font-bold text-slate-900">{child.nama}</span>
                                                                            <span className="block text-[11px] text-slate-500">
                                                                                {child.jk} • {child.usia} Thn • {child.kategori} • Skor Kelayakan Anak: {childAi.score}%
                                                                            </span>
                                                                        </div>
                                                                        <div className="flex items-center gap-2">
                                                                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${matchScore >= 70 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : matchScore >= 40 ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                                                                                {matchScore}% Cocok
                                                                            </span>
                                                                            {pairedWithCurrent ? (
                                                                                <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">
                                                                                    Terpasang
                                                                                </span>
                                                                            ) : pairedOther ? (
                                                                                <span className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-600 text-[11px] font-semibold">
                                                                                    Sudah Dipilih
                                                                                </span>
                                                                            ) : (
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => handlePairChild(selectedCotaForAI.id, child)}
                                                                                    className="px-2.5 py-1 rounded-lg bg-primary hover:bg-primary-hover text-white text-[11px] font-semibold transition-colors"
                                                                                >
                                                                                    Pasangkan Anak
                                                                                </button>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                        </div>
                                                    </div>

                                                    <p className="text-[11px] text-slate-400">
                                                        Analisis ini dibuat oleh AI sebagai alat bantu pra-skrining. Keputusan akhir tetap pada Dinas Sosial, Tim PIPA, dan Pengadilan.
                                                    </p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })()}

                            {/* Tabel Daftar Pengajuan Masuk */}
                            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-card space-y-4">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                                    <div>
                                        <h2 className="text-lg font-bold text-slate-900">
                                            Daftar Pengajuan Adopsi Masuk
                                        </h2>
                                        <p className="text-xs text-slate-500">
                                            Klik <strong>Analisis AI</strong> untuk melihat alasan kelayakan sebelum memutuskan Terima atau Tolak.
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 text-slate-700">
                                            {cotaApplications.length} Pengajuan
                                        </span>
                                    </div>
                                </div>

                                {showCotaForm && (
                                    <form onSubmit={handleSaveCota} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                                        <h3 className="text-sm font-bold text-slate-900">
                                            {editingCotaId ? 'Edit Data Pengajuan COTA' : 'Tambah Pengajuan COTA Manual'}
                                        </h3>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                            <input
                                                type="text"
                                                required
                                                value={cotaForm.namaLengkap}
                                                onChange={(e) => setCotaForm({ ...cotaForm, namaLengkap: e.target.value })}
                                                placeholder="Nama Lengkap Pemohon"
                                                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                            />
                                            <input
                                                type="number"
                                                min="21"
                                                max="65"
                                                required
                                                value={cotaForm.usia}
                                                onChange={(e) => setCotaForm({ ...cotaForm, usia: e.target.value })}
                                                placeholder="Usia"
                                                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                            />
                                            <input
                                                type="tel"
                                                required
                                                value={cotaForm.whatsapp}
                                                onChange={(e) => setCotaForm({ ...cotaForm, whatsapp: e.target.value })}
                                                placeholder="No. WhatsApp (0812...)"
                                                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                            />
                                            <input
                                                type="text"
                                                required
                                                value={cotaForm.pekerjaan}
                                                onChange={(e) => setCotaForm({ ...cotaForm, pekerjaan: e.target.value })}
                                                placeholder="Pekerjaan"
                                                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                            />
                                            <select
                                                value={cotaForm.penghasilan}
                                                onChange={(e) => setCotaForm({ ...cotaForm, penghasilan: e.target.value })}
                                                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                            >
                                                <option value="< Rp 3.500.000 / bulan">&lt; Rp 3.500.000 / bulan</option>
                                                <option value="Rp 3.500.000 - Rp 7.500.000 / bulan">Rp 3.500.000 - Rp 7.500.000 / bulan</option>
                                                <option value="Rp 7.500.000 - Rp 15.000.000 / bulan">Rp 7.500.000 - Rp 15.000.000 / bulan</option>
                                                <option value="> Rp 15.000.000 / bulan">&gt; Rp 15.000.000 / bulan</option>
                                            </select>
                                            <input
                                                type="text"
                                                required
                                                value={cotaForm.alasanAdopsi}
                                                onChange={(e) => setCotaForm({ ...cotaForm, alasanAdopsi: e.target.value })}
                                                placeholder="Alasan Pengajuan Adopsi"
                                                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                            />
                                        </div>
                                        <div className="flex justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setShowCotaForm(false)}
                                                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600"
                                            >
                                                Batal
                                            </button>
                                            <button type="submit" className="btn-primary text-xs py-1.5 px-4">
                                                Simpan Data COTA
                                            </button>
                                        </div>
                                    </form>
                                )}

                                {cotaApplications.length === 0 ? (
                                    <p className="text-xs text-slate-500 py-8 text-center">
                                        Belum ada pengajuan adopsi masuk dari halaman publik.
                                    </p>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                                    <th className="py-3 pr-4">Pemohon</th>
                                                    <th className="py-3 px-4">Pekerjaan &amp; Penghasilan</th>
                                                    <th className="py-3 px-4">Keputusan AI</th>
                                                    <th className="py-3 pl-4 text-right">Aksi</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                                                {cotaApplications.map((app) => {
                                                    const liveAi = cotaGeminiMap[app.id];
                                                    const pct = liveAi?.score ?? evaluateCotaCompatibility(app);
                                                    return (
                                                        <tr key={app.id} className="hover:bg-slate-50/80 transition-colors">
                                                            <td className="py-3.5 pr-4">
                                                                <div className="flex items-center gap-3">
                                                                    <div className="w-9 h-9 rounded-full bg-emerald-50 border border-emerald-200 text-primary font-bold text-xs flex items-center justify-center shrink-0">
                                                                        {(app.namaLengkap || 'P').slice(0, 2).toUpperCase()}
                                                                    </div>
                                                                    <div>
                                                                        <span className="font-bold text-slate-900 block">{app.namaLengkap}</span>
                                                                        <span className="text-xs text-slate-500">
                                                                            {app.usia} Thn • WA: {maskWaCrypto(app.whatsapp)}
                                                                        </span>
                                                                        <span className="text-[11px] text-slate-500 block">
                                                                            Dokumen: {countUploadedDocuments(app)}/{ADOPTION_DOCUMENTS.length} berkas
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td className="py-3.5 px-4 text-xs text-slate-700">
                                                                <span className="font-semibold block">{app.pekerjaanFinal || app.pekerjaan}</span>
                                                                <span className="text-slate-500">{app.penghasilan}</span>
                                                            </td>
                                                            <td className="py-3.5 px-4">
                                                                <div className="space-y-1.5 min-w-[140px]">
                                                                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border ${getScoreBadgeClass(pct)}`}>
                                                                        {pct}% Akurasi AI
                                                                    </span>
                                                                    <div className="w-28 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                                        <div className={`h-full rounded-full ${getScoreBarClass(pct)}`} style={{ width: `${pct}%` }} />
                                                                    </div>
                                                                    <span className="block text-[11px] text-slate-500 line-clamp-1 max-w-[200px]">
                                                                        {liveAi?.summary || (pct >= 75 ? 'Sangat layak lanjut tahap verifikasi.' : pct >= 50 ? 'Cukup layak, perlu tinjauan.' : 'Belum memenuhi kriteria standar.')}
                                                                    </span>
                                                                </div>
                                                            </td>
                                                            <td className="py-3.5 pl-4 text-right whitespace-nowrap space-x-2">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleTriggerCotaAI(app)}
                                                                    className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white border border-emerald-200 text-xs font-semibold transition-colors"
                                                                >
                                                                    Analisis AI
                                                                </button>
                                                                <select
                                                                    value={app.status || 'MENUNGGU_VERIFIKASI'}
                                                                    onChange={(e) => handleCotaDecision(app.id, e.target.value)}
                                                                    className={`px-2.5 py-1.5 rounded-full text-xs font-bold border cursor-pointer outline-none ${app.status === 'DITERIMA'
                                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                                        : app.status === 'DITOLAK'
                                                                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                                                                            : 'bg-amber-50 text-amber-700 border-amber-200'
                                                                        }`}
                                                                >
                                                                    <option value="MENUNGGU_VERIFIKASI">MENUNGGU</option>
                                                                    <option value="DITERIMA">DITERIMA</option>
                                                                    <option value="DITOLAK">DITOLAK</option>
                                                                </select>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ==================================================================== */}
                    {/* TAB 5: GALERI KEGIATAN */}
                    {/* ==================================================================== */}
                    {activeMenu === 'gallery' && (
                        <div className="space-y-6">
                            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-card space-y-5">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                                    <div>
                                        <h2 className="text-lg font-bold text-slate-900">
                                            Manajemen Galeri & Dokumentasi Kegiatan Panti
                                        </h2>
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            Upload foto langsung dari komputer/HP Anda, edit postingan, atau hapus dokumentasi kegiatan.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEditingGalleryId(null);
                                            setGalleryForm({
                                                title: '',
                                                category: 'Pendidikan & Tahfidz',
                                                date: 'November 2026',
                                                description: '',
                                                image_url: ''
                                            });
                                            setShowGalleryForm(!showGalleryForm);
                                        }}
                                        className="btn-primary text-xs py-2 px-3.5"
                                    >
                                        <PlusIcon className="w-4 h-4" />
                                        <span>Tambah Postingan Galeri</span>
                                    </button>
                                </div>

                                {showGalleryForm && (
                                    <form
                                        onSubmit={handleSaveGallery}
                                        className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4"
                                    >
                                        <div className="flex items-center justify-between">
                                            <h3 className="text-sm font-bold text-slate-900">
                                                {editingGalleryId
                                                    ? 'Edit Postingan Dokumentasi Galeri'
                                                    : 'Tambah Postingan Kegiatan Baru'}
                                            </h3>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowGalleryForm(false);
                                                    setEditingGalleryId(null);
                                                }}
                                                className="text-xs text-slate-500 hover:text-slate-800"
                                            >
                                                <XMarkIcon className="w-4 h-4" />
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Judul Kegiatan
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={galleryForm.title}
                                                    onChange={(e) =>
                                                        setGalleryForm({ ...galleryForm, title: e.target.value })
                                                    }
                                                    placeholder="Judul dokumentasi..."
                                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Kategori Program
                                                </label>
                                                <select
                                                    value={galleryForm.category}
                                                    onChange={(e) =>
                                                        setGalleryForm({ ...galleryForm, category: e.target.value })
                                                    }
                                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                                >
                                                    <option value="Pendidikan & Tahfidz">Pendidikan & Tahfidz</option>
                                                    <option value="Beasiswa Sekolah">Beasiswa Sekolah</option>
                                                    <option value="Pangan & Gizi Asrama">Pangan & Gizi Asrama</option>
                                                    <option value="Keagamaan & Doa Bersama">Keagamaan & Doa Bersama</option>
                                                    <option value="Sosial Kemanusiaan">Sosial Kemanusiaan</option>
                                                    <option value="Asrama & Kemandirian">Asrama & Kemandirian</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Bulan / Tanggal Kegiatan
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={galleryForm.date}
                                                    onChange={(e) =>
                                                        setGalleryForm({ ...galleryForm, date: e.target.value })
                                                    }
                                                    placeholder="Misal: November 2026"
                                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                                            <div className="space-y-2">
                                                <label className="block text-xs font-semibold text-slate-700">
                                                    Upload File Gambar (JPG / PNG / WEBP)
                                                </label>
                                                <label className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-slate-300 rounded-xl bg-white hover:border-primary cursor-pointer transition-colors">
                                                    <ArrowUpTrayIcon className="w-6 h-6 text-primary mb-1" />
                                                    <span className="text-xs font-semibold text-slate-700">
                                                        Klik untuk Pilih Foto dari Perangkat Anda
                                                    </span>
                                                    <span className="text-[11px] text-slate-400">
                                                        Atau tempel URL gambar di kolom sebelah kanan
                                                    </span>
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        onChange={handleImageFileUpload}
                                                        className="hidden"
                                                    />
                                                </label>
                                            </div>

                                            <div className="space-y-2">
                                                <label className="block text-xs font-semibold text-slate-700">
                                                    Atau URL Gambar & Pratinjau Foto
                                                </label>
                                                <input
                                                    type="text"
                                                    value={galleryForm.image_url}
                                                    onChange={(e) =>
                                                        setGalleryForm({ ...galleryForm, image_url: e.target.value })
                                                    }
                                                    placeholder="https://images.unsplash.com/..."
                                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                                />
                                                {galleryForm.image_url && (
                                                    <div className="relative h-28 w-48 rounded-lg overflow-hidden border border-slate-200 bg-white">
                                                        <img
                                                            src={galleryForm.image_url}
                                                            alt="Preview"
                                                            className="w-full h-full object-cover"
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                Keterangan / Deskripsi Kegiatan
                                            </label>
                                            <textarea
                                                rows="3"
                                                required
                                                value={galleryForm.description}
                                                onChange={(e) =>
                                                    setGalleryForm({ ...galleryForm, description: e.target.value })
                                                }
                                                placeholder="Jelaskan secara singkat pelaksanaan kegiatan..."
                                                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                            />
                                        </div>

                                        <div className="flex justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowGalleryForm(false);
                                                    setEditingGalleryId(null);
                                                }}
                                                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600"
                                            >
                                                Batal
                                            </button>
                                            <button type="submit" className="btn-primary text-xs py-2 px-4">
                                                {editingGalleryId ? 'Simpan Perubahan Postingan' : 'Publikasikan ke Galeri'}
                                            </button>
                                        </div>
                                    </form>
                                )}

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                                    {galleryList.map((item) => (
                                        <div
                                            key={item.id}
                                            className="rounded-xl border border-slate-200 overflow-hidden bg-white flex flex-col justify-between shadow-xs"
                                        >
                                            <div>
                                                <div className="h-44 bg-slate-100 relative overflow-hidden">
                                                    <img
                                                        src={item.image_url}
                                                        alt={item.title}
                                                        className="w-full h-full object-cover"
                                                    />
                                                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-slate-900/80 text-white text-[10px] font-semibold">
                                                        {item.category}
                                                    </span>
                                                </div>
                                                <div className="p-4">
                                                    <span className="text-[11px] text-slate-400 font-medium">
                                                        {item.date}
                                                    </span>
                                                    <h3 className="text-sm font-bold text-slate-900 mt-0.5 line-clamp-2">
                                                        {item.title}
                                                    </h3>
                                                    <p className="text-xs text-slate-600 mt-1.5 line-clamp-2">
                                                        {item.description}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                                                <button
                                                    type="button"
                                                    onClick={() => handleEditGallery(item)}
                                                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                                                >
                                                    <PencilSquareIcon className="w-4 h-4" />
                                                    <span>Edit Postingan</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteGallery(item.id)}
                                                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
                                                >
                                                    <TrashIcon className="w-4 h-4" />
                                                    <span>Hapus</span>
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ==================================================================== */}
                    {/* TAB PROGRAM: PENGELOLA PROGRAM DONASI PUBLIK */}
                    {/* ==================================================================== */}
                    {activeMenu === 'programs' && (
                        <div className="space-y-6">
                            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-card space-y-6">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
                                    <div>
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-primary block">
                                            Pengaturan Konten Web Publik
                                        </span>
                                        <h2 className="text-lg sm:text-xl font-heading font-bold text-slate-900">
                                            Kelola Program Donasi ({programList.length} Program Aktif)
                                        </h2>
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            Semua program yang Anda tambahkan, ubah, atau hapus di sini otomatis langsung tampil pada halaman publik website.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEditingProgramId(null);
                                            setProgramForm({
                                                title: '',
                                                category: 'Pendidikan',
                                                description: '',
                                                collected: 0,
                                                target: 25000000,
                                                donors: 0
                                            });
                                            setShowProgramForm(true);
                                        }}
                                        className="btn-primary text-xs py-2.5 px-4 self-start sm:self-auto"
                                    >
                                        <PlusIcon className="w-4 h-4" />
                                        <span>Buat Program Donasi Baru</span>
                                    </button>
                                </div>

                                {showProgramForm && (
                                    <form
                                        onSubmit={handleSaveProgram}
                                        className="p-5 rounded-2xl border border-emerald-200 bg-emerald-50/40 space-y-4 animate-fade-up"
                                    >
                                        <div className="flex items-center justify-between">
                                            <h3 className="text-sm font-bold text-slate-900">
                                                {editingProgramId ? 'Edit Program Donasi Publik' : 'Form Tambah Program Donasi Baru'}
                                            </h3>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowProgramForm(false);
                                                    setEditingProgramId(null);
                                                }}
                                                className="text-xs text-slate-500 hover:text-slate-800"
                                            >
                                                Batal
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                            <div className="sm:col-span-2">
                                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Judul Program Donasi
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={programForm.title}
                                                    onChange={(e) =>
                                                        setProgramForm({ ...programForm, title: e.target.value })
                                                    }
                                                    placeholder="Contoh: Beasiswa Pendidikan Santri Yatim Piatu"
                                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Kategori Program
                                                </label>
                                                <select
                                                    value={programForm.category}
                                                    onChange={(e) =>
                                                        setProgramForm({ ...programForm, category: e.target.value })
                                                    }
                                                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
                                                >
                                                    <option value="Pendidikan">Pendidikan</option>
                                                    <option value="Pangan & Gizi">Pangan & Gizi</option>
                                                    <option value="Sarana Asrama">Sarana Asrama</option>
                                                    <option value="Sosial Yatim">Sosial Yatim</option>
                                                    <option value="Kesehatan">Kesehatan</option>
                                                    <option value="Kafalah Yatim">Kafalah Yatim</option>
                                                </select>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                    Target Dana (Rp)
                                                </label>
                                                <input
                                                    type="text"
                                                    inputMode="numeric"
                                                    required
                                                    value={programForm.target ? new Intl.NumberFormat('id-ID').format(Number(String(programForm.target).replace(/\D/g, '')) || 0) : ''}
                                                    disabled={Boolean(editingProgramId)}
                                                    onChange={(e) => {
                                                        const raw = e.target.value.replace(/\D/g, '');
                                                        setProgramForm({ ...programForm, target: raw ? Number(raw) : '' });
                                                    }}
                                                    className={`w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 font-mono ${editingProgramId ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : 'bg-white'
                                                        }`}
                                                />
                                            </div>
                                            {editingProgramId && (
                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                        Tambah Target Dana (Rp)
                                                    </label>
                                                    <input
                                                        type="text"
                                                        inputMode="numeric"
                                                        value={programForm.addTarget ? new Intl.NumberFormat('id-ID').format(Number(String(programForm.addTarget).replace(/\D/g, '')) || 0) : ''}
                                                        onChange={(e) => {
                                                            const raw = e.target.value.replace(/\D/g, '');
                                                            setProgramForm({ ...programForm, addTarget: raw ? Number(raw) : '' });
                                                        }}
                                                        placeholder="Misal: 5.000.000"
                                                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 font-mono"
                                                    />
                                                    {Number(programForm.addTarget) > 0 && (
                                                        <span className="block text-[10px] font-semibold text-emerald-700 mt-1">
                                                            Target baru: {formatIDR((Number(programForm.target) || 0) + Number(programForm.addTarget))}
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                            <div className={`${editingProgramId ? 'sm:col-span-1' : 'sm:col-span-2'} rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-[11px] text-emerald-900 leading-relaxed`}>
                                                <strong>Nominal terkumpul &amp; jumlah donatur dihitung otomatis</strong> dari
                                                donasi berstatus <em>Berhasil</em> yang memilih program ini di halaman publik
                                                maupun donasi manual admin. Tidak dapat diisi manual.
                                                {editingProgramId && (() => {
                                                    const current = programListWithProgress.find(
                                                        (p) => String(p.id) === String(editingProgramId)
                                                    );
                                                    if (!current) return null;
                                                    return (
                                                        <span className="block mt-1 font-semibold">
                                                            Saat ini: {formatIDR(current.collected)} dari{' '}
                                                            {current.donors} donatur
                                                            {current.pendingAmount > 0
                                                                ? ` • Menunggu verifikasi: ${formatIDR(current.pendingAmount)}`
                                                                : ''}
                                                        </span>
                                                    );
                                                })()}
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                Deskripsi Singkat Program (Tampil di kartu publik)
                                            </label>
                                            <textarea
                                                rows="2"
                                                required
                                                value={programForm.description}
                                                onChange={(e) =>
                                                    setProgramForm({ ...programForm, description: e.target.value })
                                                }
                                                placeholder="Contoh: Menjamin biaya SPP, buku, dan perlengkapan santri SD hingga SMA..."
                                                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
                                            />
                                        </div>

                                        <div className="flex justify-end gap-2 pt-1">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowProgramForm(false);
                                                    setEditingProgramId(null);
                                                }}
                                                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 bg-white hover:bg-slate-50"
                                            >
                                                Batal
                                            </button>
                                            <button type="submit" className="btn-primary text-xs py-2 px-4">
                                                {editingProgramId ? 'Simpan Perubahan Program' : 'Publikasikan Program'}
                                            </button>
                                        </div>
                                    </form>
                                )}

                                <div className="space-y-8">
                                    {/* Program Masih Berjalan */}
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between">
                                            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                                                Program Masih Berjalan
                                            </h3>
                                            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                                                {programListWithProgress.filter((p) => p.status !== 'SELESAI' && (p.collected || 0) < (p.target || 1)).length} Aktif
                                            </span>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                            {programListWithProgress
                                                .filter((p) => p.status !== 'SELESAI' && (p.collected || 0) < (p.target || 1))
                                                .map((item) => {
                                                    const percentage = Math.min(
                                                        100,
                                                        Math.max(0, Math.round(((item.collected || 0) / (item.target || 1)) * 100))
                                                    );
                                                    return (
                                                        <div
                                                            key={item.id}
                                                            className="rounded-2xl border border-slate-200 p-5 bg-white shadow-card flex flex-col justify-between hover:border-emerald-300 transition-all"
                                                        >
                                                            <div>
                                                                <div className="flex items-center justify-between mb-3">
                                                                    <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-primary border border-emerald-200 text-xs font-bold">
                                                                        {item.category}
                                                                    </span>
                                                                    <span className="text-xs font-medium text-slate-400">
                                                                        {item.donors || 0} Donatur
                                                                    </span>
                                                                </div>
                                                                <h3 className="text-base font-bold text-slate-900">
                                                                    {item.title}
                                                                </h3>
                                                                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                                                                    {item.description}
                                                                </p>
                                                                <p className="text-[11px] text-emerald-700 mt-2 font-medium">
                                                                    Terkumpul otomatis dari {item.donationsCount || 0} donasi terverifikasi
                                                                    {item.pendingAmount > 0
                                                                        ? ` • + ${formatIDR(item.pendingAmount)} (${item.pendingCount} pengajuan) menunggu verifikasi`
                                                                        : ''}
                                                                </p>
                                                            </div>

                                                            <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
                                                                <div>
                                                                    <div className="flex justify-between text-xs mb-1.5">
                                                                        <span className="font-bold text-primary tabular-nums">
                                                                            {formatIDR(item.collected || 0)}
                                                                        </span>
                                                                        <span className="text-slate-500 tabular-nums">
                                                                            Target {formatIDR(item.target || 0)} ({percentage}%)
                                                                        </span>
                                                                    </div>
                                                                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                                                        <div
                                                                            className="h-full bg-primary rounded-full"
                                                                            style={{ width: `${percentage}%` }}
                                                                        />
                                                                    </div>
                                                                </div>

                                                                <div className="flex items-center justify-between pt-2 gap-2">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleEditProgram(item)}
                                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200 text-xs font-semibold transition-all"
                                                                    >
                                                                        <PencilSquareIcon className="w-4 h-4" />
                                                                        <span>Edit Keterangan</span>
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleMarkProgramDone(item.id)}
                                                                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white border border-emerald-200 text-xs font-semibold transition-all"
                                                                    >
                                                                        <CheckCircleIcon className="w-4 h-4" />
                                                                        <span>Selesaikan Program</span>
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                        </div>
                                    </div>

                                    {/* Histori Program Selesai */}
                                    {programListWithProgress.some((p) => p.status === 'SELESAI' || (p.collected || 0) >= (p.target || 1)) && (
                                        <div className="space-y-3 pt-6 border-t border-slate-200">
                                            <div className="flex items-center justify-between">
                                                <h3 className="text-sm font-bold text-slate-600 uppercase tracking-wider">
                                                    Histori Program Selesai
                                                </h3>
                                                <span className="text-xs font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-full">
                                                    {programListWithProgress.filter((p) => p.status === 'SELESAI' || (p.collected || 0) >= (p.target || 1)).length} Selesai
                                                </span>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                                {programListWithProgress
                                                    .filter((p) => p.status === 'SELESAI' || (p.collected || 0) >= (p.target || 1))
                                                    .map((item) => {
                                                        const percentage = Math.min(
                                                            100,
                                                            Math.max(0, Math.round(((item.collected || 0) / (item.target || 1)) * 100))
                                                        );
                                                        return (
                                                            <div
                                                                key={item.id}
                                                                className="rounded-2xl border border-slate-200 p-5 bg-slate-50 opacity-75 grayscale-[0.4] flex flex-col justify-between"
                                                            >
                                                                <div>
                                                                    <div className="flex items-center justify-between mb-3">
                                                                        <span className="px-2.5 py-1 rounded-md bg-slate-200 text-slate-700 text-xs font-bold">
                                                                            {item.category}
                                                                        </span>
                                                                        <span className="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[11px] font-bold">
                                                                            Selesai
                                                                        </span>
                                                                    </div>
                                                                    <h3 className="text-base font-bold text-slate-700">
                                                                        {item.title}
                                                                    </h3>
                                                                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                                                                        {item.description}
                                                                    </p>
                                                                </div>
                                                                <div className="mt-5 pt-4 border-t border-slate-200 space-y-2">
                                                                    <div className="flex justify-between text-xs">
                                                                        <span className="font-bold text-slate-600 tabular-nums">
                                                                            {formatIDR(item.collected || 0)}
                                                                        </span>
                                                                        <span className="text-slate-500 tabular-nums">
                                                                            Target {formatIDR(item.target || 0)} ({percentage}%)
                                                                        </span>
                                                                    </div>
                                                                    <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                                                                        <div
                                                                            className="h-full bg-slate-400 rounded-full"
                                                                            style={{ width: `${percentage}%` }}
                                                                        />
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ==================================================================== */}
                    {/* TAB: PENGATURAN PEMBAYARAN (QRIS & REKENING BANK) */}
                    {/* ==================================================================== */}
                    {activeMenu === 'payments' && (
                        <div className="space-y-6">
                            <form
                                onSubmit={handleSavePaymentSettings}
                                className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-card space-y-6"
                            >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-5">
                                    <div>
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-primary block">
                                            Saluran Pembayaran Publik
                                        </span>
                                        <h2 className="text-lg sm:text-xl font-heading font-bold text-slate-900">
                                            Rekening Bank Resmi
                                        </h2>
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            Pengaturan ini langsung dipakai pada formulir donasi publik. Donasi via QRIS/transfer bank
                                            otomatis masuk ke Riwayat Donatur dengan status <strong>Menunggu Konfirmasi</strong>.
                                        </p>
                                    </div>
                                    <button type="submit" className="btn-primary text-xs py-2.5 px-4 self-start sm:self-auto">
                                        Simpan Pengaturan
                                    </button>
                                </div>

                                {/* Rekening Bank */}
                                <div className="pt-2 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h3 className="text-sm font-bold text-slate-900">
                                                Rekening Bank Yayasan
                                            </h3>
                                            <p className="text-[11px] text-slate-500">
                                                Rekening dengan nomor kosong atau nonaktif tidak ditampilkan ke publik.
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleAddBankRow}
                                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                        >
                                            <PlusIcon className="w-4 h-4" />
                                            <span>Tambah Rekening</span>
                                        </button>
                                    </div>

                                    {bankRows.length === 0 ? (
                                        <div className="p-4 rounded-xl border border-dashed border-slate-300 text-center text-xs text-slate-500">
                                            Belum ada rekening bank. Klik &ldquo;Tambah Rekening&rdquo; untuk menambahkan rekening
                                            resmi yayasan.
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            {bankRows.map((bank) => (
                                                <div
                                                    key={bank.id}
                                                    className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end p-4 rounded-xl border border-slate-200 bg-slate-50/50"
                                                >
                                                    <div className="md:col-span-3">
                                                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                                            Nama Bank
                                                        </label>
                                                        <input
                                                            type="text"
                                                            placeholder="Contoh: Bank Syariah Indonesia (BSI)"
                                                            value={bank.name}
                                                            onChange={(e) =>
                                                                handleUpdateBankRow(bank.id, 'name', e.target.value)
                                                            }
                                                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                                        />
                                                    </div>
                                                    <div className="md:col-span-3">
                                                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                                            Nomor Rekening
                                                        </label>
                                                        <input
                                                            type="text"
                                                            inputMode="numeric"
                                                            placeholder="Nomor rekening"
                                                            value={bank.accountNumber}
                                                            onChange={(e) =>
                                                                handleUpdateBankRow(
                                                                    bank.id,
                                                                    'accountNumber',
                                                                    e.target.value
                                                                )
                                                            }
                                                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                                                        />
                                                    </div>
                                                    <div className="md:col-span-3">
                                                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                                            Atas Nama
                                                        </label>
                                                        <input
                                                            type="text"
                                                            placeholder="Nama pemilik rekening"
                                                            value={bank.accountName}
                                                            onChange={(e) =>
                                                                handleUpdateBankRow(bank.id, 'accountName', e.target.value)
                                                            }
                                                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                                        />
                                                    </div>
                                                    <div className="md:col-span-3 flex items-center justify-between gap-2">
                                                        <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                                                            <input
                                                                type="checkbox"
                                                                checked={bank.enabled !== false}
                                                                onChange={(e) =>
                                                                    handleUpdateBankRow(
                                                                        bank.id,
                                                                        'enabled',
                                                                        e.target.checked
                                                                    )
                                                                }
                                                                className="rounded border-slate-300 text-primary focus:ring-primary"
                                                            />
                                                            Aktif
                                                        </label>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRemoveBankRow(bank.id)}
                                                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:underline"
                                                        >
                                                            <TrashIcon className="w-4 h-4" />
                                                            Hapus
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className="flex justify-end pt-2">
                                    <button type="submit" className="btn-primary text-xs py-2.5 px-5">
                                        Simpan Pengaturan Pembayaran
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}

                    {/* ==================================================================== */}
                    {/* TAB: RIWAYAT PERUBAHAN DATA (AUDIT TRAIL / HISTORY) */}
                    {/* ==================================================================== */}
                    {activeMenu === 'riwayat' && (
                        <div className="space-y-6">
                            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-card space-y-5">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-5">
                                    <div>
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-primary block">
                                            Jejak Audit &amp; Pemulihan
                                        </span>
                                        <h2 className="text-lg sm:text-xl font-heading font-bold text-slate-900">
                                            Riwayat Perubahan Data ({historyList.length} Catatan)
                                        </h2>
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            Semua penambahan, perubahan, verifikasi, dan penghapusan data tercatat di sini.
                                            Data yang dihapus tetap dapat dilihat dan dipulihkan dari snapshot tersimpan.
                                        </p>
                                    </div>
                                </div>

                                <div className="flex flex-col lg:flex-row gap-3 justify-between">
                                    <div className="flex flex-wrap gap-1.5">
                                        {[
                                            { id: 'ALL', label: 'Semua' },
                                            ...Object.keys(ENTITY_LABELS).map((key) => ({
                                                id: key,
                                                label: ENTITY_LABELS[key]
                                            }))
                                        ].map((f) => (
                                            <button
                                                key={f.id}
                                                type="button"
                                                onClick={() => setHistoryEntityFilter(f.id)}
                                                className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${historyEntityFilter === f.id
                                                    ? 'bg-primary text-white border-primary'
                                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                                    }`}
                                            >
                                                {f.label}
                                            </button>
                                        ))}
                                    </div>
                                    <div className="relative w-full lg:w-72">
                                        <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                                        <input
                                            type="text"
                                            value={historySearch}
                                            onChange={(e) => setHistorySearch(e.target.value)}
                                            placeholder="Cari ringkasan, ID, atau aktor..."
                                            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-primary"
                                        />
                                    </div>
                                </div>

                                {filteredHistory.length === 0 ? (
                                    <div className="p-10 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                                        Belum ada riwayat perubahan yang cocok dengan filter.
                                    </div>
                                ) : (
                                    <div className="space-y-2.5">
                                        {filteredHistory.map((h) => {
                                            const actionStyle =
                                                h.action === 'hapus'
                                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                                    : h.action === 'tambah'
                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                        : h.action === 'pulihkan'
                                                            ? 'bg-sky-50 text-sky-700 border-sky-200'
                                                            : h.action === 'verifikasi'
                                                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                                                : 'bg-slate-100 text-slate-700 border-slate-200';
                                            return (
                                                <div
                                                    key={h.id}
                                                    className="p-4 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-colors"
                                                >
                                                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                                                        <div className="flex items-start gap-3 min-w-0">
                                                            <span
                                                                className={`mt-0.5 inline-flex shrink-0 px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wide ${actionStyle}`}
                                                            >
                                                                {ACTION_LABELS[h.action] || h.action}
                                                            </span>
                                                            <div className="min-w-0">
                                                                <p className="text-xs sm:text-sm font-semibold text-slate-900 break-words">
                                                                    {h.summary}
                                                                </p>
                                                                <p className="text-[11px] text-slate-500 mt-1">
                                                                    {ENTITY_LABELS[h.entity] || h.entity}
                                                                    {h.entityId ? ` • ID: ${h.entityId}` : ''} •{' '}
                                                                    {formatHistoryTime(h.timestamp)} • oleh {h.actor || 'Admin'}
                                                                </p>
                                                            </div>
                                                        </div>
                                                        {h.before && (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleRestoreHistory(h)}
                                                                className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                                            >
                                                                <ArrowPathIcon className="w-3.5 h-3.5" />
                                                                <span>
                                                                    {h.action === 'hapus'
                                                                        ? 'Pulihkan Data'
                                                                        : 'Pulihkan Versi Sebelumnya'}
                                                                </span>
                                                            </button>
                                                        )}
                                                    </div>
                                                    {(h.before || h.after) && (
                                                        <details className="mt-2 group">
                                                            <summary className="cursor-pointer text-[11px] font-semibold text-primary select-none">
                                                                Lihat detail snapshot
                                                            </summary>
                                                            <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-3">
                                                                {h.before && (
                                                                    <div>
                                                                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                                                            Sebelum
                                                                        </p>
                                                                        <pre className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-[10px] text-slate-700 overflow-auto max-h-52 whitespace-pre-wrap break-words">
                                                                            {JSON.stringify(h.before, null, 2)}
                                                                        </pre>
                                                                    </div>
                                                                )}
                                                                {h.after && (
                                                                    <div>
                                                                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                                                            Sesudah
                                                                        </p>
                                                                        <pre className="p-3 rounded-lg bg-emerald-50/50 border border-emerald-100 text-[10px] text-slate-700 overflow-auto max-h-52 whitespace-pre-wrap break-words">
                                                                            {JSON.stringify(h.after, null, 2)}
                                                                        </pre>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </details>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ==================================================================== */}
                    {/* TAB 6: LAPORAN LPJ & EXPORT */}
                    {/* ==================================================================== */}
                    {activeMenu === 'laporan' && (
                        <div className="space-y-6">
                            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-card space-y-6">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
                                    <div className="flex items-center gap-3.5">
                                        <img
                                            src={`${import.meta.env.BASE_URL}img/logo.png`}
                                            alt="Logo"
                                            className="w-12 h-12 object-contain"
                                        />
                                        <div>
                                            <span className="text-[11px] font-bold uppercase tracking-wider text-primary block">
                                                Laporan Pertanggungjawaban Publik
                                            </span>
                                            <h2 className="text-lg sm:text-xl font-heading font-bold text-slate-900">
                                                Yayasan Assholihin Candimulyo Jombang
                                            </h2>
                                            <p className="text-xs text-slate-500">
                                                LKSA Panti Asuhan As-Sholihin • Rekapitulasi Kas & Donasi Terverifikasi
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap gap-2 print:hidden">
                                        <button
                                            type="button"
                                            onClick={handleExportCSV}
                                            className="btn-secondary text-xs py-2 px-3.5"
                                        >
                                            <ArrowDownTrayIcon className="w-4 h-4" />
                                            <span>Unduh CSV / Excel</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => window.print()}
                                            className="btn-primary text-xs py-2 px-3.5"
                                        >
                                            <PrinterIcon className="w-4 h-4" />
                                            <span>Cetak LPJ Resmi (PDF)</span>
                                        </button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200">
                                        <span className="text-xs text-emerald-800 font-semibold block">
                                            Total Penerimaan Dana (Infaq, Zakat, Donasi)
                                        </span>
                                        <strong className="text-lg sm:text-xl font-bold text-primary tabular-nums mt-1 block">
                                            {formatIDR(basePemasukan)}
                                        </strong>
                                    </div>
                                    <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200">
                                        <span className="text-xs text-amber-900 font-semibold block">
                                            Total Realisasi Penyaluran & Operasional
                                        </span>
                                        <strong className="text-lg sm:text-xl font-bold text-amber-800 tabular-nums mt-1 block">
                                            {formatIDR(basePengeluaran)}
                                        </strong>
                                    </div>
                                    <div className="p-4 rounded-xl bg-slate-900 text-white">
                                        <span className="text-xs text-slate-300 font-semibold block">
                                            Saldo Akhir Kas Yayasan Terverifikasi
                                        </span>
                                        <strong className="text-lg sm:text-xl font-bold text-emerald-400 tabular-nums mt-1 block">
                                            {formatIDR(saldoAkhir)}
                                        </strong>
                                    </div>
                                </div>

                                <div>
                                    <h3 className="text-sm font-bold text-slate-900 mb-3">
                                        Rincian Mutasi Kas & Donasi Terbaru
                                    </h3>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse border border-slate-200 text-xs">
                                            <thead className="bg-slate-50">
                                                <tr className="border-b border-slate-200 font-bold text-slate-600">
                                                    <th className="p-3 border-r border-slate-200">No. Referensi</th>
                                                    <th className="p-3 border-r border-slate-200">Tanggal</th>
                                                    <th className="p-3 border-r border-slate-200">Kategori / Akad</th>
                                                    <th className="p-3 border-r border-slate-200">Uraian / Donatur</th>
                                                    <th className="p-3 text-right">Nominal</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-200">
                                                {kasList.map((k) => (
                                                    <tr key={k.id}>
                                                        <td className="p-3 border-r border-slate-200 font-mono">{k.id}</td>
                                                        <td className="p-3 border-r border-slate-200">{k.tanggal}</td>
                                                        <td className="p-3 border-r border-slate-200 font-semibold">
                                                            [{k.jenis}] {k.kategori}
                                                        </td>
                                                        <td className="p-3 border-r border-slate-200">{k.uraian}</td>
                                                        <td
                                                            className={`p-3 text-right font-bold tabular-nums ${k.jenis === 'MASUK' ? 'text-primary' : 'text-red-600'
                                                                }`}
                                                        >
                                                            {k.jenis === 'MASUK' ? '+' : '-'}
                                                            {formatIDR(k.nominal)}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
