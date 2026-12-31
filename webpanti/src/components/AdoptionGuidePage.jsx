import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
    BookOpenIcon,
    CheckCircleIcon,
    ClipboardDocumentCheckIcon,
    DocumentTextIcon,
    ScaleIcon,
    ShieldCheckIcon,
    UserGroupIcon,
    ArrowRightIcon,
    ChevronDownIcon,
    BuildingLibraryIcon,
    SparklesIcon,
    InformationCircleIcon
} from '@heroicons/react/24/outline';
import PageLayout from './PageLayout';
import { ADOPTION_DOCUMENTS } from '../lib/adoptionDocs';
import { ADOPTION_ELIGIBLE_THRESHOLD, BOBOT_KELAYAKAN_COTA } from '../lib/adoptionAssessment';

const LEGAL_BASES = [
    {
        code: 'UU No. 23/2002',
        title: 'Perlindungan Anak',
        desc: 'Menetapkan bahwa pengangkatan anak hanya dapat dilakukan untuk kepentingan terbaik anak dan berdasarkan adat kebiasaan setempat serta peraturan perundang-undangan.'
    },
    {
        code: 'PP No. 54/2007',
        title: 'Pelaksanaan Pengangkatan Anak',
        desc: 'Mengatur syarat rinci Calon Orang Tua Angkat (Pasal 13), syarat Calon Anak Angkat (Pasal 12), hingga alur izin pengasuhan sementara dan penetapan pengadilan.'
    },
    {
        code: 'Permensos No. 110/2009',
        title: 'Persyaratan Pengangkatan Anak',
        desc: 'Menjelaskan kelengkapan berkas administrasi, peran Lembaga Pengasuhan Anak (LKSA/Panti), serta kunjungan rumah (home visit) oleh Pekerja Sosial Dinas Sosial.'
    }
];

const SYSTEM_TUTORIAL_STEPS = [
    {
        num: '01',
        title: 'Daftar atau Masuk Akun Publik',
        badge: 'Persiapan Akun',
        desc: 'Buat akun baru atau masuk melalui halaman Login dengan email dan nomor WhatsApp aktif. Satu akun digunakan untuk memantau satu pengajuan aktif agar data tetap aman dan tidak tercampur.',
        tips: 'Pastikan nomor WhatsApp aktif untuk komunikasi lanjutan dari pengurus panti.'
    },
    {
        num: '02',
        title: 'Tahap 1 — Isi Data Pemohon & Unggah 6 Dokumen Wajib',
        badge: 'Di Formulir Online',
        desc: 'Lengkapi identitas sesuai KTP/KK (nama, NIK 16 digit, usia 30–55 tahun, status pernikahan, pekerjaan, penghasilan, alamat), lalu unggah 6 dokumen persyaratan dalam format JPG/PNG/WEBP atau PDF yang jelas.',
        tips: 'Jika berstatus menikah, data pasangan dan centang persetujuan pasangan wajib diisi. Setiap slot dokumen harus berisi berkas berbeda (tidak duplikat).'
    },
    {
        num: '03',
        title: 'Tahap 2 — Pilih Preferensi Umum Anak',
        badge: 'Privasi Terjaga',
        desc: 'Pilih rentang usia, jenis kelamin, dan status anak yang diharapkan. Demi melindungi privasi anak asuh, nama asli anak tidak ditampilkan di halaman publik.',
        tips: 'Pencocokan dengan data anak dilakukan oleh tim admin hanya bagi pemohon yang lolos pra-skrining.'
    },
    {
        num: '04',
        title: 'Penilaian Otomatis Sistem (Rule-Based)',
        badge: `Ambang > ${ADOPTION_ELIGIBLE_THRESHOLD}%`,
        desc: `Sistem menghitung skor kelayakan secara objektif dari aturan tertulis (bukan model AI acak). Pengajuan dengan skor di atas ${ADOPTION_ELIGIBLE_THRESHOLD}% dinyatakan Lolos Pra-Skrining; skor ${ADOPTION_ELIGIBLE_THRESHOLD}% ke bawah otomatis Ditolak Pra-Skrining.`,
        tips: 'Syarat usia (30–55 tahun) dan menikah minimal 5 tahun bersifat kritis. Bila belum memenuhi, pengajuan dapat diperbaiki dan diajukan ulang dari tahap awal.'
    },
    {
        num: '05',
        title: 'Verifikasi Lanjutan Bersama Panti & Dinas Sosial',
        badge: 'Proses Resmi',
        desc: 'Pemohon yang lolos pra-skrining akan dihubungi pengurus panti untuk pemeriksaan dokumen asli, wawancara, dan diteruskan ke alur resmi Dinas Sosial serta Pengadilan.',
        tips: 'Hasil lolos di website bukan keputusan akhir adopsi; penetapan sah tetap dikeluarkan oleh Pengadilan.'
    }
];

const COTA_REQUIREMENTS = [
    {
        title: 'Usia 30–55 Tahun',
        desc: 'Berumur paling rendah 30 tahun dan paling tinggi 55 tahun saat pengajuan.',
        scope: 'Dinilai di Sistem'
    },
    {
        title: 'Status Pernikahan',
        desc: 'Menikah sah paling singkat 5 tahun dan bukan pasangan sejenis. Orang tua tunggal/lajang hanya dimungkinkan dengan izin khusus Menteri Sosial.',
        scope: 'Dinilai di Sistem'
    },
    {
        title: 'Kemampuan Ekonomi & Sosial',
        desc: 'Mampu secara ekonomi dan sosial menjamin masa depan anak (dibuktikan slip gaji / surat keterangan penghasilan).',
        scope: 'Dinilai di Sistem'
    },
    {
        title: 'Sehat Jasmani & Rohani',
        desc: 'Dibuktikan dengan surat keterangan dokter dari fasilitas kesehatan / rumah sakit pemerintah.',
        scope: 'Unggah Dokumen'
    },
    {
        title: 'Berkelakuan Baik (SKCK)',
        desc: 'Tidak pernah dihukum karena tindak kejahatan, dibuktikan dengan SKCK kepolisian yang masih berlaku.',
        scope: 'Unggah Dokumen'
    },
    {
        title: 'Kesamaan Agama',
        desc: 'Memiliki agama yang sama dengan calon anak angkat. Bila asal-usul anak tidak diketahui, disesuaikan agama mayoritas setempat.',
        scope: 'Verifikasi Dinsos'
    },
    {
        title: 'Jumlah Anak Sebelumnya',
        desc: 'Belum memiliki anak, atau hanya memiliki satu orang anak (kandung maupun angkat).',
        scope: 'Verifikasi Dinsos'
    },
    {
        title: 'Pernyataan Tertulis',
        desc: 'Menyatakan bahwa pengangkatan anak semata-mata demi kepentingan terbaik anak.',
        scope: 'Di Formulir Online'
    },
    {
        title: 'Masa Pengasuhan Awal (6 Bulan)',
        desc: 'Telah mengasuh calon anak angkat minimal 6 bulan sejak Izin Pengasuhan Sementara diterbitkan instansi sosial.',
        scope: 'Tahap Resmi Dinsos'
    }
];

const CAA_REQUIREMENTS = [
    {
        title: 'Usia di Bawah 6 Tahun',
        desc: 'Merupakan prioritas utama untuk pengangkatan anak demi adaptasi tumbuh kembang yang optimal.',
        priority: 'Prioritas Utama'
    },
    {
        title: 'Usia 6 hingga Belum 12 Tahun',
        desc: 'Dapat diajukan sepanjang terdapat alasan mendesak demi kepentingan terbaik anak.',
        priority: 'Prioritas Kedua'
    },
    {
        title: 'Usia 12 hingga Belum 18 Tahun',
        desc: 'Dapat diajukan sepanjang anak memerlukan perlindungan khusus dengan pendampingan Pekerja Sosial.',
        priority: 'Perlindungan Khusus'
    },
    {
        title: 'Status Pengasuhan Sah',
        desc: 'Anak yatim piatu atau anak terlantar dalam asuhan keluarga/wali atau Lembaga Pengasuhan Anak berizin resmi.',
        priority: 'Wajib Hukum'
    },
    {
        title: 'Persetujuan Anak & Wali',
        desc: 'Wajib mendapat persetujuan anak (bila sudah mampu menyampaikan pendapat) serta izin tertulis wali/pengurus panti yang sah.',
        priority: 'Wajib Hukum'
    }
];

const OFFICIAL_FLOW = [
    {
        step: 'Tahap 1',
        title: 'Pengajuan & Home Visit Dinsos',
        desc: 'Pendaftaran melalui panti asuhan resmi / Dinas Sosial untuk verifikasi berkas asli dan survei kelayakan rumah.'
    },
    {
        step: 'Tahap 2',
        title: 'Izin Pengasuhan Sementara',
        desc: 'Jika layak, Dinas Sosial menerbitkan surat izin pengasuhan percobaan selama 6 bulan di bawah pengawasan pekerja sosial.'
    },
    {
        step: 'Tahap 3',
        title: 'SK Izin Pengangkatan Anak',
        desc: 'Setelah 6 bulan berjalan baik, Kepala Dinas Sosial Provinsi (atau Menteri Sosial untuk kasus khusus) menerbitkan SK izin.'
    },
    {
        step: 'Tahap 4',
        title: 'Penetapan Pengadilan',
        desc: 'Sidang permohonan penetapan adopsi di Pengadilan Negeri atau Pengadilan Agama hingga terbit penetapan yang sah.'
    },
    {
        step: 'Tahap 5',
        title: 'Pencatatan Sipil (Dukcapil)',
        desc: 'Pelaporan salinan penetapan pengadilan ke Dukcapil untuk catatan pinggir Akta Kelahiran dan pembaruan Kartu Keluarga.'
    }
];

const EXTRA_OFFLINE_DOCS = [
    'Akta Kelahiran calon orang tua angkat',
    'Surat persetujuan keluarga besar (suami & istri) bermeterai',
    'Laporan sosial dari Pekerja Sosial (terbit setelah home visit Dinsos)',
    'Akta kematian orang tua kandung anak / surat penyerahan panti (disiapkan pihak panti)'
];

const SCORE_WEIGHTS = [
    { label: 'Usia Pemohon (30–55 Tahun)', weight: BOBOT_KELAYAKAN_COTA.usia, note: 'Syarat mutlak' },
    { label: 'Status Pernikahan (≥ 5 Tahun)', weight: BOBOT_KELAYAKAN_COTA.statusNikah, note: 'Syarat mutlak' },
    { label: 'Kelengkapan 6 Dokumen Unik', weight: BOBOT_KELAYAKAN_COTA.dokumen, note: 'Proporsional' },
    { label: 'Penghasilan Bulanan', weight: BOBOT_KELAYAKAN_COTA.penghasilan, note: '≥ Rp 7,5 jt penuh' },
    { label: 'Status Tempat Tinggal', weight: BOBOT_KELAYAKAN_COTA.tempatTinggal, note: 'Milik sendiri penuh' },
    { label: 'Pekerjaan', weight: BOBOT_KELAYAKAN_COTA.pekerjaan, note: 'Stabilitas pendapatan' }
];

const FAQ_ITEMS = [
    {
        q: 'Apakah pengajuan di website ini langsung mengesahkan adopsi?',
        a: `Tidak. Formulir online merupakan tahap pra-skrining awal oleh Panti Asuhan As-Sholihin. Jika skor Anda di atas ${ADOPTION_ELIGIBLE_THRESHOLD}%, pengurus akan menghubungi Anda untuk verifikasi berkas asli dan melanjutkan proses resmi ke Dinas Sosial serta Pengadilan.`
    },
    {
        q: 'Apakah skor tepat 75% dinyatakan lolos?',
        a: `Belum. Sesuai aturan sistem terbaru, pengajuan dinyatakan Lolos Pra-Skrining hanya jika skor kelayakan lebih dari ${ADOPTION_ELIGIBLE_THRESHOLD}%. Skor ${ADOPTION_ELIGIBLE_THRESHOLD}% atau di bawahnya otomatis ditolak dan dapat diperbaiki untuk diajukan ulang.`
    },
    {
        q: 'Mengapa saya tidak bisa memilih nama anak secara langsung?',
        a: 'Demi menjaga privasi, keselamatan, dan psikologis anak sesuai prinsip perlindungan anak. Pemohon cukup memilih preferensi umum (usia, jenis kelamin, status), kemudian pencocokan dilakukan oleh tim admin yang berwenang.'
    },
    {
        q: 'Apa bedanya adopsi dengan menjadi Orang Tua Asuh (Donatur)?',
        a: 'Adopsi adalah pengangkatan anak secara hukum melalui penetapan pengadilan. Sedangkan Orang Tua Asuh (Donatur) adalah dukungan rutin biaya pendidikan dan kebutuhan hidup santri tanpa memutus status hukum anak dengan keluarga atau panti.'
    },
    {
        q: 'Apakah penilaian kelayakan memakai AI?',
        a: 'Tidak. Penilaian di sistem 100% menggunakan logika aturan tertulis (rule-based) yang bobotnya ditampilkan secara transparan di halaman ini agar adil, konsisten, dan mudah dipahami.'
    }
];

export default function AdoptionGuidePage() {
    const [activeReqTab, setActiveReqTab] = useState('cota'); // 'cota' | 'caa'
    const [checkedDocs, setCheckedDocs] = useState({});
    const [openFaq, setOpenFaq] = useState(0);

    const allChecklistItems = [
        ...ADOPTION_DOCUMENTS.map((d) => ({ key: `online-${d.key}`, label: d.label, kind: 'Wajib Upload Online' })),
        ...EXTRA_OFFLINE_DOCS.map((label, idx) => ({ key: `offline-${idx}`, label, kind: 'Tahap Resmi / Dinsos' }))
    ];
    const checkedCount = allChecklistItems.filter((item) => checkedDocs[item.key]).length;
    const progressPct = Math.round((checkedCount / allChecklistItems.length) * 100);

    const toggleDoc = (key) => {
        setCheckedDocs((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    return (
        <PageLayout>
            {/* HERO SECTION */}
            <section className="relative overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 text-white py-16 lg:py-24">
                <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:20px_20px] pointer-events-none" />
                <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="max-w-3xl space-y-5">
                        <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs font-semibold tracking-wide text-emerald-100">
                            <ScaleIcon className="w-4 h-4" />
                            <span>Edukasi Resmi • UU No. 23/2002 &amp; PP No. 54/2007</span>
                        </span>
                        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-heading font-bold leading-tight text-white">
                            Panduan &amp; Tata Cara Mengajukan Permohonan Adopsi
                        </h1>
                        <p className="text-sm sm:text-base text-emerald-100/90 leading-relaxed max-w-2xl">
                            Pelajari syarat hukum di Indonesia, dokumen yang perlu disiapkan, serta tutorial langkah demi langkah mengajukan permohonan pra-skrining adopsi melalui sistem Panti Asuhan As-Sholihin secara aman dan transparan.
                        </p>
                        <div className="flex flex-wrap items-center gap-3 pt-2">
                            <Link
                                to="/pengajuan-adopsi"
                                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-emerald-900 font-bold text-sm hover:bg-emerald-50 transition-colors shadow-lg"
                            >
                                <span>Mulai Pengajuan Adopsi</span>
                                <ArrowRightIcon className="w-4 h-4" />
                            </Link>
                            <a
                                href="#tutorial"
                                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/10 border border-white/25 text-white font-semibold text-sm hover:bg-white/20 transition-colors"
                            >
                                <BookOpenIcon className="w-4 h-4" />
                                <span>Baca Tutorial Sistem</span>
                            </a>
                        </div>
                    </div>

                    {/* Ringkasan Angka Kunci */}
                    <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm p-4">
                            <p className="text-xs font-medium text-emerald-200 uppercase tracking-wider">Ambang Pra-Skrining</p>
                            <p className="text-2xl font-bold mt-1">&gt; {ADOPTION_ELIGIBLE_THRESHOLD}%</p>
                            <p className="text-xs text-emerald-100/80 mt-0.5">Skor &le; {ADOPTION_ELIGIBLE_THRESHOLD}% otomatis belum lolos</p>
                        </div>
                        <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm p-4">
                            <p className="text-xs font-medium text-emerald-200 uppercase tracking-wider">Dokumen Online</p>
                            <p className="text-2xl font-bold mt-1">{ADOPTION_DOCUMENTS.length} Berkas</p>
                            <p className="text-xs text-emerald-100/80 mt-0.5">KTP, KK, Akta Nikah, Sehat, SKCK, Slip Gaji</p>
                        </div>
                        <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm p-4">
                            <p className="text-xs font-medium text-emerald-200 uppercase tracking-wider">Metode Penilaian</p>
                            <p className="text-2xl font-bold mt-1">100% Rule-Based</p>
                            <p className="text-xs text-emerald-100/80 mt-0.5">Logika transparan, tanpa model AI acak</p>
                        </div>
                    </div>
                </div>
            </section>

            {/* DASAR HUKUM */}
            <section className="py-12 lg:py-16 bg-surface">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="max-w-2xl mb-8">
                        <span className="text-xs font-bold uppercase tracking-wider text-primary">Landasan Regulasi</span>
                        <h2 className="text-2xl sm:text-3xl font-heading font-bold text-slate-900 mt-1">
                            Dasar Hukum Pengangkatan Anak di Indonesia
                        </h2>
                        <p className="text-sm text-slate-600 mt-2">
                            Seluruh alur di Panti Asuhan As-Sholihin disusun selaras dengan regulasi perlindungan anak agar hak anak dan orang tua angkat terlindungi secara sah.
                        </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                        {LEGAL_BASES.map((item) => (
                            <article key={item.code} className="card-surface bg-white p-6 rounded-2xl border border-slate-200 shadow-card">
                                <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-primary">
                                    {item.code}
                                </span>
                                <h3 className="text-lg font-bold text-slate-900 mt-3">{item.title}</h3>
                                <p className="text-sm text-slate-600 mt-2 leading-relaxed">{item.desc}</p>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            {/* TUTORIAL PENGAJUAN DI SISTEM */}
            <section id="tutorial" className="py-12 lg:py-16 bg-white border-y border-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="max-w-2xl mb-10">
                        <span className="text-xs font-bold uppercase tracking-wider text-primary">Tutorial Sistem</span>
                        <h2 className="text-2xl sm:text-3xl font-heading font-bold text-slate-900 mt-1">
                            Cara Mengajukan Permohonan Adopsi di Website
                        </h2>
                        <p className="text-sm text-slate-600 mt-2">
                            Ikuti 5 langkah berurutan berikut. Pastikan data yang diisi sesuai dokumen resmi agar proses pra-skrining berjalan lancar.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                        <div className="lg:col-span-8 space-y-4">
                            {SYSTEM_TUTORIAL_STEPS.map((item) => (
                                <div
                                    key={item.num}
                                    className="flex gap-4 sm:gap-5 p-5 rounded-2xl border border-slate-200 bg-slate-50/60 hover:bg-white hover:shadow-sm transition-all"
                                >
                                    <div className="w-12 h-12 rounded-2xl bg-primary text-white font-heading font-bold text-base flex items-center justify-center shrink-0">
                                        {item.num}
                                    </div>
                                    <div className="space-y-1.5 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700">
                                                {item.badge}
                                            </span>
                                        </div>
                                        <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                                        <p className="text-xs text-slate-500 pt-1 flex items-start gap-1.5">
                                            <InformationCircleIcon className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                                            <span>{item.tips}</span>
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* PANEL BOBOT PENILAIAN */}
                        <aside className="lg:col-span-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-6 space-y-4 sticky top-24">
                            <div className="flex items-center gap-2">
                                <SparklesIcon className="w-5 h-5 text-primary" />
                                <h3 className="text-base font-bold text-slate-900">Transparansi Bobot Skor</h3>
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed">
                                Sistem menghitung skor dari <strong>100 poin</strong> berdasarkan kolom formulir Anda. Untuk lolos pra-skrining, skor wajib <strong>lebih dari {ADOPTION_ELIGIBLE_THRESHOLD}%</strong>.
                            </p>
                            <div className="space-y-3 pt-1">
                                {SCORE_WEIGHTS.map((row) => (
                                    <div key={row.label} className="space-y-1">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="font-semibold text-slate-800">{row.label}</span>
                                            <span className="font-bold text-primary tabular-nums">{row.weight}%</span>
                                        </div>
                                        <div className="w-full h-2 rounded-full bg-white overflow-hidden border border-emerald-100">
                                            <div
                                                className="h-full bg-primary rounded-full"
                                                style={{ width: `${row.weight}%` }}
                                            />
                                        </div>
                                        <p className="text-[11px] text-slate-500">{row.note}</p>
                                    </div>
                                ))}
                            </div>
                            <div className="pt-2 border-t border-emerald-200/80 text-xs text-emerald-900 leading-relaxed">
                                <strong>Penting:</strong> Jika usia di luar 30–55 tahun atau status belum menikah &ge; 5 tahun, skor maksimal hanya <strong>40%</strong> sehingga otomatis belum memenuhi syarat umum.
                            </div>
                        </aside>
                    </div>
                </div>
            </section>

            {/* SYARAT HUKUM (TABS: COTA & CAA) */}
            <section className="py-12 lg:py-16 bg-surface">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                        <div className="max-w-2xl">
                            <span className="text-xs font-bold uppercase tracking-wider text-primary">PP No. 54 Tahun 2007</span>
                            <h2 className="text-2xl sm:text-3xl font-heading font-bold text-slate-900 mt-1">
                                Persyaratan Hukum Adopsi
                            </h2>
                        </div>
                        <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200 shadow-xs self-start">
                            <button
                                type="button"
                                onClick={() => setActiveReqTab('cota')}
                                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 ${
                                    activeReqTab === 'cota'
                                        ? 'bg-primary text-white'
                                        : 'text-slate-600 hover:bg-slate-50'
                                }`}
                            >
                                <UserGroupIcon className="w-4 h-4" />
                                <span>Calon Orang Tua Angkat</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveReqTab('caa')}
                                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 ${
                                    activeReqTab === 'caa'
                                        ? 'bg-primary text-white'
                                        : 'text-slate-600 hover:bg-slate-50'
                                }`}
                            >
                                <ShieldCheckIcon className="w-4 h-4" />
                                <span>Calon Anak Angkat</span>
                            </button>
                        </div>
                    </div>

                    {activeReqTab === 'cota' ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {COTA_REQUIREMENTS.map((req) => (
                                <div key={req.title} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-2">
                                    <div className="flex items-start justify-between gap-2">
                                        <h3 className="text-sm font-bold text-slate-900">{req.title}</h3>
                                        <span className="shrink-0 px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600">
                                            {req.scope}
                                        </span>
                                    </div>
                                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{req.desc}</p>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {CAA_REQUIREMENTS.map((req) => (
                                <div key={req.title} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-2">
                                    <div className="flex items-start justify-between gap-2">
                                        <h3 className="text-sm font-bold text-slate-900">{req.title}</h3>
                                        <span className="shrink-0 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-semibold text-emerald-700">
                                            {req.priority}
                                        </span>
                                    </div>
                                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{req.desc}</p>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </section>

            {/* CHECKLIST DOKUMEN INTERAKTIF */}
            <section className="py-12 lg:py-16 bg-white border-y border-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                        <div className="lg:col-span-5 space-y-4">
                            <span className="text-xs font-bold uppercase tracking-wider text-primary inline-flex items-center gap-1.5">
                                <ClipboardDocumentCheckIcon className="w-4 h-4" />
                                <span>Checklist Kesiapan</span>
                            </span>
                            <h2 className="text-2xl sm:text-3xl font-heading font-bold text-slate-900">
                                Cek Kelengkapan Dokumen Anda
                            </h2>
                            <p className="text-sm text-slate-600 leading-relaxed">
                                Gunakan daftar centang ini untuk memastikan berkas Anda sudah siap sebelum mengisi formulir online. Untuk pasangan menikah, siapkan dokumen identitas, Surat Sehat, dan SKCK untuk suami dan istri.
                            </p>
                            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                                <div className="flex items-center justify-between text-xs font-semibold">
                                    <span className="text-slate-700">Progres Persiapan</span>
                                    <span className="text-primary tabular-nums">{checkedCount} / {allChecklistItems.length} berkas ({progressPct}%)</span>
                                </div>
                                <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                                    <div
                                        className="h-full bg-primary rounded-full transition-all duration-300"
                                        style={{ width: `${progressPct}%` }}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {allChecklistItems.map((item) => {
                                const isChecked = Boolean(checkedDocs[item.key]);
                                const isOnline = item.kind === 'Wajib Upload Online';
                                return (
                                    <label
                                        key={item.key}
                                        className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                                            isChecked
                                                ? 'bg-emerald-50/70 border-emerald-300'
                                                : 'bg-white border-slate-200 hover:bg-slate-50'
                                        }`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={isChecked}
                                            onChange={() => toggleDoc(item.key)}
                                            className="mt-0.5 w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary"
                                        />
                                        <div className="space-y-0.5">
                                            <span className={`block text-xs sm:text-sm font-semibold ${isChecked ? 'text-emerald-900 line-through' : 'text-slate-800'}`}>
                                                {item.label}
                                            </span>
                                            <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                                isOnline
                                                    ? 'bg-emerald-100 text-emerald-800'
                                                    : 'bg-slate-100 text-slate-600'
                                            }`}>
                                                {item.kind}
                                            </span>
                                        </div>
                                    </label>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </section>

            {/* ALUR RESMI 5 TAHAP */}
            <section className="py-12 lg:py-16 bg-surface">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="max-w-2xl mb-8">
                        <span className="text-xs font-bold uppercase tracking-wider text-primary inline-flex items-center gap-1.5">
                            <BuildingLibraryIcon className="w-4 h-4" />
                            <span>Setelah Lolos Pra-Skrining</span>
                        </span>
                        <h2 className="text-2xl sm:text-3xl font-heading font-bold text-slate-900 mt-1">
                            Alur Resmi Adopsi Hingga Pencatatan Sipil
                        </h2>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                        {OFFICIAL_FLOW.map((item) => (
                            <div key={item.step} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between space-y-2">
                                <div>
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                                        {item.step}
                                    </span>
                                    <h3 className="text-sm font-bold text-slate-900 mt-1">{item.title}</h3>
                                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{item.desc}</p>
                                </div>
                                <CheckCircleIcon className="w-5 h-5 text-emerald-500/80" />
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* FAQ */}
            <section className="py-12 lg:py-16 bg-white border-t border-slate-100">
                <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center mb-8">
                        <span className="text-xs font-bold uppercase tracking-wider text-primary">Pertanyaan Umum</span>
                        <h2 className="text-2xl sm:text-3xl font-heading font-bold text-slate-900 mt-1">
                            Yang Sering Ditanyakan Calon Pemohon
                        </h2>
                    </div>
                    <div className="space-y-3">
                        {FAQ_ITEMS.map((faq, idx) => {
                            const isOpen = openFaq === idx;
                            return (
                                <div key={faq.q} className="rounded-2xl border border-slate-200 bg-slate-50/50 overflow-hidden">
                                    <button
                                        type="button"
                                        onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                                        className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left"
                                    >
                                        <span className="text-sm font-bold text-slate-900">{faq.q}</span>
                                        <ChevronDownIcon
                                            className={`w-5 h-5 text-slate-500 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                                        />
                                    </button>
                                    {isOpen && (
                                        <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-200/70 pt-3 bg-white">
                                            {faq.a}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* CTA AKHIR */}
            <section className="py-14 bg-gradient-to-r from-emerald-900 to-teal-800 text-white">
                <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
                    <div className="space-y-2 text-center md:text-left">
                        <h2 className="text-2xl font-heading font-bold text-white">
                            Sudah Memahami Syarat &amp; Menyiapkan Berkas?
                        </h2>
                        <p className="text-sm text-emerald-100/90">
                            Lanjutkan ke formulir pengajuan pra-skrining resmi Panti Asuhan As-Sholihin.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
                        <Link
                            to="/pengajuan-adopsi"
                            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-emerald-900 font-bold text-sm hover:bg-emerald-50 transition-colors"
                        >
                            <DocumentTextIcon className="w-4 h-4" />
                            <span>Ajukan Permohonan</span>
                        </Link>
                        <Link
                            to="/kebijakan"
                            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 border border-white/25 text-white font-semibold text-sm hover:bg-white/20 transition-colors"
                        >
                            <span>Kebijakan Privasi</span>
                        </Link>
                    </div>
                </div>
            </section>
        </PageLayout>
    );
}
