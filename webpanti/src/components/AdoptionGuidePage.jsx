import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
    DocumentTextIcon,
    ScaleIcon,
    ShieldCheckIcon,
    UserGroupIcon,
    ArrowRightIcon,
    ChevronDownIcon
} from '@heroicons/react/24/outline';
import PageLayout from './PageLayout';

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

const FAQ_ITEMS = [
    {
        q: 'Apakah pengajuan di website ini langsung mengesahkan adopsi?',
        a: 'Tidak. Formulir online merupakan tahap awal pengajuan kepada Panti Asuhan As-Sholihin. Pengurus akan menghubungi Anda untuk verifikasi berkas asli dan melanjutkan proses resmi ke Dinas Sosial serta Pengadilan.'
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
        a: 'Tidak. Penilaian menggunakan aturan tertulis (rule-based) yang konsisten dan objektif.'
    }
];

export default function AdoptionGuidePage() {
    const [activeReqTab, setActiveReqTab] = useState('cota'); // 'cota' | 'caa'
    const [openFaq, setOpenFaq] = useState(0);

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
                            Pelajari syarat hukum di Indonesia dan dokumen yang perlu disiapkan untuk mengajukan permohonan adopsi melalui Panti Asuhan As-Sholihin secara aman dan transparan.
                        </p>
                        <div className="flex flex-wrap items-center gap-3 pt-2">
                            <Link
                                to="/pengajuan-adopsi"
                                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-emerald-900 font-bold text-sm hover:bg-emerald-50 transition-colors shadow-lg"
                            >
                                <span>Mulai Pengajuan Adopsi</span>
                                <ArrowRightIcon className="w-4 h-4" />
                            </Link>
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
                            Lanjutkan ke formulir pengajuan adopsi resmi Panti Asuhan As-Sholihin.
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
