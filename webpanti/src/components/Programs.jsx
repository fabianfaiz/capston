import { useState, useEffect } from 'react';
import {
    AcademicCapIcon,
    HeartIcon,
    HomeModernIcon,
    SparklesIcon,
    UserGroupIcon,
    ShieldCheckIcon
} from '@heroicons/react/24/outline';
import { readPrograms, subscribeData } from '../lib/appData';

function getCategoryIcon(cat = '') {
    const lower = cat.toLowerCase();
    if (lower.includes('pendidikan') || lower.includes('sekolah') || lower.includes('beasiswa')) return AcademicCapIcon;
    if (lower.includes('pangan') || lower.includes('gizi') || lower.includes('makan')) return HeartIcon;
    if (lower.includes('sarana') || lower.includes('asrama') || lower.includes('wakaf') || lower.includes('kamar')) return HomeModernIcon;
    if (lower.includes('sosial') || lower.includes('santunan') || lower.includes('kafalah')) return SparklesIcon;
    return UserGroupIcon;
}

export default function Programs({ onSelectProgram }) {
    // Sumber data sama dengan menu "Program Donasi Publik" di Dashboard Admin
    const [programs, setPrograms] = useState(() => readPrograms());
    const [showCompleted, setShowCompleted] = useState(false);

    useEffect(() => {
        const syncPrograms = () => setPrograms(readPrograms());
        syncPrograms();
        return subscribeData(syncPrograms);
    }, []);

    const isProgramDone = (p) => p.status === 'SELESAI' || (p.collected || 0) >= (p.target || 1);
    const activePrograms = programs.filter((p) => !isProgramDone(p));
    const completedPrograms = programs.filter((p) => isProgramDone(p));

    const formatIDR = (val) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0
        }).format(val);
    };

    return (
        <section id="programs" className="py-12 lg:py-16 bg-surface bg-subtle-animated border-b border-slate-200/70 relative overflow-hidden">
            <div className="pointer-events-none absolute top-10 -right-24 w-72 h-72 rounded-full bg-emerald-200/20 blur-3xl animate-pulse-soft" />
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
                    <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-primary">
                            Program Penyaluran
                        </span>
                        <h2 className="text-xl sm:text-2xl font-heading font-bold text-slate-900 mt-0.5">
                            Pilih Program Kebaikan Anda
                        </h2>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-500">
                        Klik program untuk langsung menyalurkan donasi terbaik.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {activePrograms.map((item) => {
                        const Icon = getCategoryIcon(item.category);
                        const percentage = Math.min(100, Math.round(((item.collected || 0) / (item.target || 1)) * 100));

                        return (
                            <div
                                key={item.id}
                                className="card-surface p-5 sm:p-6 flex flex-col justify-between hover:border-primary/40 transition-all"
                            >
                                <div>
                                    <div className="flex items-center justify-between gap-2 mb-3">
                                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary bg-primary-light px-2.5 py-1 rounded-md">
                                            <Icon className="w-4 h-4" />
                                            <span>{item.category}</span>
                                        </span>
                                        <span className="text-xs font-medium text-slate-400">
                                            {item.donors || 0} Donatur
                                        </span>
                                    </div>

                                    <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                                    <p className="text-xs text-slate-600 mt-1">{item.description}</p>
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

                                    <button
                                        type="button"
                                        onClick={() =>
                                            onSelectProgram &&
                                            onSelectProgram({
                                                program: item.title,
                                                amount: 100000
                                            })
                                        }
                                        className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-semibold transition-colors"
                                    >
                                        Donasi Program Ini
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {completedPrograms.length > 0 && (
                    <div className="mt-8">
                        <div className="flex justify-center">
                            <button
                                type="button"
                                onClick={() => setShowCompleted((prev) => !prev)}
                                className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 transition-colors"
                            >
                                {showCompleted
                                    ? 'Sembunyikan Program Selesai'
                                    : `Lihat Semua Program (${completedPrograms.length} Selesai)`}
                            </button>
                        </div>

                        {showCompleted && (
                            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-5">
                                {completedPrograms.map((item) => {
                                    const Icon = getCategoryIcon(item.category);
                                    const percentage = Math.min(100, Math.round(((item.collected || 0) / (item.target || 1)) * 100));

                                    return (
                                        <div
                                            key={item.id}
                                            className="rounded-2xl border border-slate-200 p-5 sm:p-6 bg-slate-50 opacity-75 grayscale-[0.4] flex flex-col justify-between"
                                        >
                                            <div>
                                                <div className="flex items-center justify-between gap-2 mb-3">
                                                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 bg-slate-200 px-2.5 py-1 rounded-md">
                                                        <Icon className="w-4 h-4" />
                                                        <span>{item.category}</span>
                                                    </span>
                                                    <span className="text-[11px] font-bold text-slate-700 bg-slate-200 px-2.5 py-0.5 rounded-full">
                                                        Selesai
                                                    </span>
                                                </div>

                                                <h3 className="text-base font-bold text-slate-700">{item.title}</h3>
                                                <p className="text-xs text-slate-500 mt-1">{item.description}</p>
                                            </div>

                                            <div className="mt-5 pt-4 border-t border-slate-200 space-y-3">
                                                <div>
                                                    <div className="flex justify-between text-xs mb-1.5">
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

                                                <button
                                                    type="button"
                                                    disabled
                                                    className="w-full py-2.5 px-4 rounded-xl bg-slate-200 text-slate-500 text-xs font-semibold cursor-not-allowed"
                                                >
                                                    Program Telah Selesai
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </section>
    );
}
