import { useState, useEffect } from 'react';
import { CheckBadgeIcon } from '@heroicons/react/24/solid';
import { readDonations, isPaidStatus, subscribeData } from '../lib/appData';

function mapVerifiedDonations() {
    return readDonations()
        .filter((d) => d && isPaidStatus(d.status))
        .map((d, idx) => {
            const name = d.donorName || d.name || 'Hamba Allah';
            return {
                id: d.id || `don-${idx}`,
                name,
                initial: name.substring(0, 2).toUpperCase(),
                amount: Number(d.amount || 0),
                time_ago: d.date || d.created_at || 'Terverifikasi Sistem',
                message: d.program || 'Donasi Panti Asuhan As-Sholihin'
            };
        })
        .slice(0, 8);
}

export default function RecentDonations() {
    // Sumber data sama dengan Riwayat Donatur di Dashboard Admin (hanya yang Berhasil/Lunas)
    const [donations, setDonations] = useState(() => mapVerifiedDonations());

    useEffect(() => {
        const refresh = () => setDonations(mapVerifiedDonations());
        refresh();
        const interval = setInterval(refresh, 30000);
        const unsubscribe = subscribeData(refresh);
        return () => {
            clearInterval(interval);
            unsubscribe();
        };
    }, []);

    const formatAmount = (amount) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0
        }).format(amount);
    };

    return (
        <div className="card-surface h-full flex flex-col justify-between overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/60">
                <div>
                    <h3 className="font-heading font-bold text-base text-slate-900 flex items-center gap-2">
                        <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" />
                        <span>Donasi Terverifikasi Terkini</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Pembaruan otomatis dari transaksi QRIS & Virtual Account
                    </p>
                </div>
            </div>

            {/* Clean Scrollable List */}
            <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto px-6">
                {donations.length === 0 && (
                    <div className="py-10 text-center text-xs text-slate-500">
                        Belum ada donasi terverifikasi. Donasi yang berhasil dibayar akan tampil di sini secara otomatis.
                    </div>
                )}
                {donations.map((donation, index) => (
                    <div key={`don-${donation.id || index}`} className="py-3.5 flex items-start gap-3.5">
                        <div className="w-9 h-9 rounded-full bg-primary-light text-primary font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 border border-emerald-200/60">
                            {donation.initial || 'HA'}
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                                <h4 className="text-sm font-semibold text-slate-900 truncate flex items-center gap-1">
                                    <span>{donation.name || 'Hamba Allah'}</span>
                                    <CheckBadgeIcon className="w-4 h-4 text-primary shrink-0" />
                                </h4>
                                <span className="text-sm font-bold text-primary tabular-nums shrink-0">
                                    {formatAmount(donation.amount || 0)}
                                </span>
                            </div>
                            {donation.message && (
                                <p className="text-xs text-slate-600 line-clamp-1 mt-0.5">
                                    &ldquo;{donation.message}&rdquo;
                                </p>
                            )}
                            <span className="text-[11px] text-slate-400 block mt-0.5">
                                {donation.time_ago || 'Terverifikasi Sistem'}
                            </span>
                        </div>
                    </div>
                ))}
            </div>

            {/* Footer Note */}
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-500">
                <span>Privasi donatur terjaga (Opsi Hamba Allah)</span>
            </div>
        </div>
    );
}
