import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    PointElement,
    LineElement,
    Title,
    Tooltip,
    Legend,
    Filler
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import {
    UserGroupIcon,
    BanknotesIcon,
    ArrowTrendingUpIcon,
    ArrowTrendingDownIcon,
    DocumentCheckIcon
} from '@heroicons/react/24/outline';
import useLandingData from '../hooks/useLandingData';
import RecentDonations from './RecentDonations';
import CountUp from './CountUp';
import { chartShadowPlugin, makeAreaGradient } from '../lib/chartShadowPlugin';

ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    PointElement,
    LineElement,
    Title,
    Tooltip,
    Legend,
    Filler
);

export default function Stats() {
    const { stats, chartData, loading, year, setYear, formatCurrency, formatCurrencyShort } = useLandingData();

    const options = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'top',
                align: 'end',
                labels: {
                    usePointStyle: true,
                    boxWidth: 8,
                    font: {
                        family: "'Plus Jakarta Sans', 'Inter', sans-serif",
                        size: 12,
                        weight: '600'
                    },
                    padding: 16
                }
            },
            tooltip: {
                mode: 'index',
                intersect: false,
                backgroundColor: '#0f172a',
                titleColor: '#f8fafc',
                bodyColor: '#e2e8f0',
                padding: 12,
                cornerRadius: 8,
                callbacks: {
                    label: function (context) {
                        if (context.parsed.y === null || context.parsed.y === undefined) return null;
                        let label = context.dataset.label || '';
                        if (label) label += ': ';
                        label += new Intl.NumberFormat('id-ID', {
                            style: 'currency',
                            currency: 'IDR',
                            minimumFractionDigits: 0
                        }).format(context.parsed.y);
                        return label;
                    }
                }
            }
        },
        scales: {
            x: {
                grid: { display: false },
                ticks: {
                    font: { family: "'Inter', sans-serif", size: 11 },
                    color: '#64748b'
                }
            },
            y: {
                beginAtZero: true,
                border: { display: false },
                grid: { color: '#f1f5f9' },
                ticks: {
                    callback: function (value) {
                        return formatCurrencyShort(value);
                    },
                    font: { family: "'Inter', sans-serif", size: 11 },
                    color: '#64748b'
                }
            }
        },
        interaction: {
            mode: 'nearest',
            axis: 'x',
            intersect: false
        },
        elements: {
            point: {
                radius: 3,
                hoverRadius: 5
            }
        }
    };

    const data = {
        labels: chartData.labels || [],
        datasets: [
            {
                label: 'Donasi & Kas Masuk',
                data: chartData.income || [],
                borderColor: '#0D6B41',
                backgroundColor: makeAreaGradient(
                    'rgba(13, 107, 65, 0.38)',
                    'rgba(13, 107, 65, 0.0)'
                ),
                borderWidth: 2.5,
                tension: 0.4,
                fill: true,
                pointRadius: 0,
                pointHoverRadius: 5,
                pointHitRadius: 18,
                pointBackgroundColor: '#0D6B41',
                pointBorderColor: '#ffffff',
                pointBorderWidth: 2,
                spanGaps: false
            },
            {
                label: 'Realisasi Belanja Panti',
                data: chartData.expense || [],
                borderColor: '#64748b',
                backgroundColor: makeAreaGradient(
                    'rgba(100, 116, 139, 0.28)',
                    'rgba(100, 116, 139, 0.0)'
                ),
                borderWidth: 2.5,
                tension: 0.4,
                fill: true,
                pointRadius: 0,
                pointHoverRadius: 5,
                pointHitRadius: 18,
                pointBackgroundColor: '#64748b',
                pointBorderColor: '#ffffff',
                pointBorderWidth: 2,
                spanGaps: false
            }
        ]
    };

    const metricCards = [
        {
            title: 'Anak Asuh Terbina',
            raw: stats.anak ?? 0,
            isCurrency: false,
            suffix: 'Santri',
            subtitle: 'Mukim Asrama & Non-Mukim',
            icon: UserGroupIcon,
            color: 'text-primary bg-primary-light'
        },
        {
            title: 'Saldo Kas Terverifikasi',
            raw: stats.total_keuangan ?? 0,
            isCurrency: true,
            suffix: '',
            subtitle: 'Rekening Bank & Kas Operasional',
            icon: BanknotesIcon,
            color: 'text-emerald-700 bg-emerald-50'
        },
        {
            title: 'Total Pemasukan Donasi',
            raw: stats.pemasukan ?? 0,
            isCurrency: true,
            suffix: '',
            subtitle: 'Akumulasi Seluruh Kas Masuk & Donasi',
            icon: ArrowTrendingUpIcon,
            color: 'text-blue-700 bg-blue-50'
        },
        {
            title: 'Realisasi Penyaluran Kas',
            raw: stats.pengeluaran ?? 0,
            isCurrency: true,
            suffix: '',
            subtitle: 'Pangan, Pendidikan & Asrama',
            icon: ArrowTrendingDownIcon,
            color: 'text-amber-700 bg-amber-50'
        }
    ];

    return (
        <section id="transparency" className="py-16 lg:py-24 bg-white border-b border-slate-200/70">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                {/* Section Header */}
                <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
                    <div className="max-w-2xl">
                        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary mb-1">
                            <DocumentCheckIcon className="w-4 h-4" />
                            <span>Laporan Keuangan Terbuka</span>
                        </div>
                        <h2 className="text-2xl sm:text-3xl font-heading font-bold text-slate-900">
                            Portal Transparansi Dana & Realisasi Kas
                        </h2>
                        <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">
                            Seluruh donasi yang masuk melalui Payment Gateway maupun transfer manual tercatat otomatis ke dalam buku kas dan dilaporkan secara terbuka kepada publik.
                        </p>
                    </div>

                    {/* Year Filter */}
                    <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-500">Tahun Buku:</span>
                        <select
                            value={year}
                            onChange={(e) => setYear(Number(e.target.value))}
                            className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-800 focus:outline-none focus:border-primary"
                        >
                            {stats.available_years.map((yr) => (
                                <option key={yr} value={yr}>
                                    {yr}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* 4 KPI Summary Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
                    {metricCards.map((card, idx) => {
                        const Icon = card.icon;
                        return (
                            <div key={idx} className="card-surface p-5 min-w-0 overflow-hidden">
                                <div className="flex items-center justify-between mb-3">
                                    <span className="text-xs font-semibold text-slate-500">{card.title}</span>
                                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${card.color}`}>
                                        <Icon className="w-5 h-5" />
                                    </div>
                                </div>
                                <div className="text-[clamp(1.1rem,1.8vw,1.5rem)] font-bold text-slate-900 tabular-nums flex items-baseline gap-1.5 min-w-0">
                                    {loading ? (
                                        '...'
                                    ) : (
                                        <CountUp target={card.raw} isCurrency={card.isCurrency} />
                                    )}
                                    {card.suffix && <span className="text-sm font-semibold text-slate-500 shrink-0">{card.suffix}</span>}
                                </div>
                                <p className="text-xs text-slate-500 mt-1 truncate">{card.subtitle}</p>
                            </div>
                        );
                    })}
                </div>

                {/* Main Split: Cash Flow Chart (7 Cols) + Live Donor Ledger (5 Cols) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                    {/* Chart Panel */}
                    <div className="lg:col-span-7 card-surface p-6 flex flex-col justify-between">
                        <div>
                            <div className="mb-6">
                                <div>
                                    <h3 className="text-base font-bold text-slate-900">
                                        Grafik Arus Kas Masuk vs Pengeluaran Operasional
                                    </h3>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Rekapitulasi bulanan terintegrasi database kas internal panti
                                    </p>
                                </div>
                            </div>

                            <div className="h-[300px] sm:h-[340px] w-full">
                                {chartData?.hasData === false ? (
                                    <div className="h-full w-full rounded-xl border border-dashed border-slate-200 bg-slate-50/60 flex flex-col items-center justify-center text-center px-6">
                                        <p className="text-sm font-semibold text-slate-700">
                                            Belum ada transaksi kas pada tahun {year}
                                        </p>
                                        <p className="text-xs text-slate-500 mt-1">
                                            Grafik akan terisi otomatis setelah donasi masuk atau pengeluaran dicatat.
                                        </p>
                                    </div>
                                ) : (
                                    <Line data={data} options={options} plugins={[chartShadowPlugin]} />
                                )}
                            </div>
                        </div>

                        {/* Allocation Breakdown Footer */}
                        <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-3 gap-4 text-xs">
                            {(stats.alokasi || []).map((item) => (
                                <div key={item.label}>
                                    <span className="text-slate-500 block">{item.label}</span>
                                    <strong className="text-slate-900 font-bold text-sm tabular-nums">
                                        {item.persen}% Dana Kas
                                    </strong>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Recent Verified Donations List */}
                    <div className="lg:col-span-5">
                        <RecentDonations />
                    </div>
                </div>
            </div>
        </section>
    );
}
