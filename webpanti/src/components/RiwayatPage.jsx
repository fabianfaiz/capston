import { getSessionItem } from '../lib/session';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
    ArrowDownTrayIcon,
    ClockIcon,
    XCircleIcon
} from '@heroicons/react/24/outline';
import PageLayout from './PageLayout';
import {
    readDonationHistory,
    updateDonation,
    isManualDonation
} from '../lib/donations';

const PAYMENT_TIMEOUT_MS = 15 * 60 * 1000;

function getOrderExpiryMs(item) {
    if (item.expires_at) {
        const ms = Date.parse(item.expires_at);
        if (!Number.isNaN(ms)) return ms;
    }
    const createdMs = item.created_at ? Date.parse(item.created_at) : null;
    if (createdMs && !Number.isNaN(createdMs)) {
        return createdMs + PAYMENT_TIMEOUT_MS;
    }
    return null;
}

function formatCountdown(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const s = String(totalSec % 60).padStart(2, '0');
    return `${m}:${s}`;
}

export default function RiwayatPage() {
    const [authUser, setAuthUser] = useState(() => {
        try {
            const raw = getSessionItem('assholihin_auth_session');
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    });
    const [historyList, setHistoryList] = useState(() => readDonationHistory());
    const [nowMs, setNowMs] = useState(Date.now());

    useEffect(() => {
        const syncAuth = () => {
            try {
                const raw = getSessionItem('assholihin_auth_session');
                setAuthUser(raw ? JSON.parse(raw) : null);
            } catch {
                setAuthUser(null);
            }
        };
        const syncData = () => setHistoryList(readDonationHistory());
        window.addEventListener('storage', syncData);
        window.addEventListener('assholihin-data-updated', syncData);
        window.addEventListener('assholihin-auth-change', syncAuth);
        const timer = setInterval(() => setNowMs(Date.now()), 1000);
        return () => {
            clearInterval(timer);
            window.removeEventListener('storage', syncData);
            window.removeEventListener('assholihin-data-updated', syncData);
            window.removeEventListener('assholihin-auth-change', syncAuth);
        };
    }, []);

    const formatIDR = (val) =>
        new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0
        }).format(val || 0);

    const handleManualCancelOrder = (orderId) => {
        if (!window.confirm('Batalkan pengajuan donasi ini?')) return;
        updateDonation(
            orderId,
            { status: 'Dibatalkan Donatur' },
            {
                log: true,
                actor: authUser?.name || authUser?.email || 'Donatur',
                action: 'status',
                summary: `Donatur membatalkan pengajuan donasi ${orderId}`
            }
        );
        setHistoryList(readDonationHistory());
    };

    const filteredHistory = authUser
        ? historyList.filter((item) => {
              if (item.userId && authUser.id && String(item.userId) === String(authUser.id)) {
                  return true;
              }
              if (item.userId) return false;
              const uEmail = String(authUser.email || '').trim().toLowerCase();
              const uWa = String(authUser.whatsapp || authUser.phone || authUser.no_wa || '').replace(/\D/g, '');
              const iEmail = String(item.email || item.customer_email || '').trim().toLowerCase();
              const iWa = String(item.no_wa || item.customer_phone || item.whatsapp || '').replace(/\D/g, '');
              if (uEmail && iEmail && uEmail === iEmail) return true;
              if (uWa && iWa && uWa === iWa) return true;
              return false;
          })
        : [];

    return (
        <PageLayout>
            <section className="py-10 lg:py-14 bg-surface min-h-[70vh]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    {!authUser ? (
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-8 text-center max-w-md mx-auto space-y-4">
                            <h1 className="text-xl font-heading font-bold text-slate-900">
                                Riwayat &amp; E-Kwitansi Donasi
                            </h1>
                            <p className="text-sm text-slate-600">
                                Silakan login terlebih dahulu untuk melihat riwayat donasi dan melanjutkan pembayaran Anda.
                            </p>
                            <Link to="/portal-donatur" className="btn-primary inline-flex px-6 py-2.5 text-sm">
                                Masuk ke Akun Donatur
                            </Link>
                        </div>
                    ) : (
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-6 sm:p-8 space-y-6">
                            <div>
                                <span className="text-xs font-bold uppercase tracking-wider text-primary">
                                    Akun Donatur
                                </span>
                                <h1 className="text-xl sm:text-2xl font-heading font-bold text-slate-900 mt-0.5">
                                    Riwayat Donasi &amp; Unduh E-Kwitansi Resmi
                                </h1>
                                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                                    Batas waktu pembayaran Payment Gateway adalah <strong>15 menit</strong>. Jika halaman tidak sengaja tertutup, klik <strong>Lanjutkan Pembayaran</strong> untuk membuka kembali nomor VA Anda.
                                </p>
                            </div>

                            {filteredHistory.length === 0 ? (
                                <div className="p-8 text-center rounded-xl bg-slate-50 border border-dashed border-slate-200 text-sm text-slate-500">
                                    Belum ada riwayat donasi pada akun ini.
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                                <th className="py-3 pr-4">No. Referensi</th>
                                                <th className="py-3 px-4">Tanggal</th>
                                                <th className="py-3 px-4">Program Akad</th>
                                                <th className="py-3 px-4">Nominal</th>
                                                <th className="py-3 px-4">Metode</th>
                                                <th className="py-3 px-4">Status &amp; Waktu Bayar</th>
                                                <th className="py-3 pl-4 text-right">Aksi / E-Kwitansi</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                                            {filteredHistory.map((item) => {
                                                const st = (item.status || '').toLowerCase();
                                                const isPaid = st.includes('berhasil') || st.includes('settlement');
                                                const isManual = isManualDonation(item);
                                                const expiryMs = isManual ? null : getOrderExpiryMs(item);
                                                const remainingMs = expiryMs ? expiryMs - nowMs : null;
                                                const isTimedOut = !isManual && !isPaid && remainingMs !== null && remainingMs <= 0;
                                                const isFailed =
                                                    st.includes('batal') ||
                                                    st.includes('gagal') ||
                                                    st.includes('kedaluwarsa') ||
                                                    isTimedOut;

                                                const filteredHistory = authUser
        ? historyList.filter((item) => {
              if (item.userId && authUser.id && String(item.userId) === String(authUser.id)) {
                  return true;
              }
              if (item.userId) return false;
              const uEmail = String(authUser.email || '').trim().toLowerCase();
              const uWa = String(authUser.whatsapp || authUser.phone || authUser.no_wa || '').replace(/\D/g, '');
              const iEmail = String(item.email || item.customer_email || '').trim().toLowerCase();
              const iWa = String(item.no_wa || item.customer_phone || item.whatsapp || '').replace(/\D/g, '');
              if (uEmail && iEmail && uEmail === iEmail) return true;
              if (uWa && iWa && uWa === iWa) return true;
              return false;
          })
        : [];

    return (
                                                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                                                        <td className="py-3.5 pr-4 font-mono font-semibold text-slate-800">
                                                            {item.id}
                                                        </td>
                                                        <td className="py-3.5 px-4 text-slate-600">{item.date}</td>
                                                        <td className="py-3.5 px-4 font-medium text-slate-900">
                                                            {item.program}
                                                        </td>
                                                        <td className="py-3.5 px-4 font-bold text-primary tabular-nums">
                                                            {formatIDR(item.amount)}
                                                        </td>
                                                        <td className="py-3.5 px-4 text-slate-600">
                                                            {item.method}
                                                        </td>
                                                        <td className="py-3.5 px-4">
                                                            <div className="flex flex-col items-start gap-1">
                                                                <span
                                                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                                                                        isPaid
                                                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                                            : isFailed
                                                                            ? 'bg-red-50 text-red-700 border border-red-200'
                                                                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                                                                    }`}
                                                                >
                                                                    <span
                                                                        className={`w-1.5 h-1.5 rounded-full ${
                                                                            isPaid
                                                                                ? 'bg-emerald-500'
                                                                                : isFailed
                                                                                ? 'bg-red-500'
                                                                                : 'bg-amber-500 animate-pulse'
                                                                        }`}
                                                                    />
                                                                    {isPaid
                                                                        ? 'Berhasil'
                                                                        : isFailed
                                                                        ? 'Gagal / Dibatalkan'
                                                                        : isManual
                                                                        ? 'Menunggu Konfirmasi Admin'
                                                                        : 'Menunggu Pembayaran'}
                                                                </span>

                                                                {!isPaid && !isFailed && !isManual && remainingMs !== null && remainingMs > 0 && (
                                                                    <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-amber-700 bg-amber-100/70 px-2 py-0.5 rounded">
                                                                        <ClockIcon className="w-3.5 h-3.5" />
                                                                        <span>Sisa waktu: {formatCountdown(remainingMs)}</span>
                                                                    </span>
                                                                )}

                                                                {isFailed && (
                                                                    <span className="text-[10px] text-red-600 font-medium">
                                                                        {st.includes('batal')
                                                                            ? 'Dibatalkan oleh donatur'
                                                                            : 'Melewati batas waktu / dibatalkan'}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                                                            {isPaid ? (
                                                                <a
                                                                    href={`/success?order_id=${item.id}`}
                                                                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                                                                >
                                                                    <ArrowDownTrayIcon className="w-4 h-4" />
                                                                    <span>Unduh PDF</span>
                                                                </a>
                                                            ) : isFailed ? (
                                                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400">
                                                                    <XCircleIcon className="w-4 h-4 text-red-400" />
                                                                    <span>Tidak Berlaku</span>
                                                                </span>
                                                            ) : isManual ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleManualCancelOrder(item.id)}
                                                                    className="text-[11px] font-semibold text-red-600 hover:underline"
                                                                >
                                                                    Batalkan
                                                                </button>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        if (item.token && window.snap) {
                                                                            window.snap.pay(item.token, {
                                                                                onSuccess: () => {
                                                                                    window.location.href = `/success?order_id=${item.id}`;
                                                                                },
                                                                                onPending: () => {
                                                                                    window.location.href = `/pending?order_id=${item.id}`;
                                                                                }
                                                                            });
                                                                        } else if (item.payment_url) {
                                                                            window.open(item.payment_url, '_blank', 'noopener,noreferrer');
                                                                        } else {
                                                                            window.location.href = `/pending?order_id=${item.id}`;
                                                                        }
                                                                    }}
                                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-primary text-white text-[11px] font-semibold hover:bg-primary-hover transition-colors"
                                                                >
                                                                    <span>Lanjutkan Pembayaran</span>
                                                                </button>
                                                            )}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </section>
        </PageLayout>
    );
}
