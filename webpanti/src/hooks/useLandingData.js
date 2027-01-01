import { useState, useEffect, useCallback } from 'react';
import {
    readAnak,
    readKas,
    readDonations,
    computeKeuangan,
    getSelectableYears,
    subscribeData
} from '../lib/appData';

/**
 * Hook data publik. Sumber datanya SAMA dengan Dashboard Admin
 * (TiDB melalui API /api/kv), lalu dihitung dengan
 * fungsi computeKeuangan yang juga dipakai admin, sehingga angka di
 * halaman publik selalu identik dengan data admin.
 */
export default function useLandingData() {
    const buildData = useCallback((selectedYear) => {
        const anakList = readAnak();
        const kasList = readKas();
        const donations = readDonations();

        const all = computeKeuangan({ kasList, donations });
        const fallbackYear = all.defaultYear || all.latestYear || new Date().getFullYear();
        // Jika tahun terpilih tidak tersedia (mis. data baru selesai dimuat),
        // otomatis pakai tahun default yang punya data agar grafik tidak kosong.
        const yearToUse =
            selectedYear && all.availableYears.includes(Number(selectedYear))
                ? Number(selectedYear)
                : fallbackYear;
        const perYear = computeKeuangan({ kasList, donations, year: yearToUse });

        return {
            resolvedYear: yearToUse,
            stats: {
                anak: anakList.length,
                total_keuangan: all.saldo,
                pemasukan: all.totalPemasukan,
                pengeluaran: all.totalPengeluaran,
                alokasi: all.alokasi,
                year: yearToUse,
                available_years: getSelectableYears(all.availableYears)
            },
            chartData: perYear.chart
        };
    }, []);

    const [year, setYear] = useState(() => {
        const all = computeKeuangan({ kasList: readKas(), donations: readDonations() });
        return all.defaultYear || all.latestYear || new Date().getFullYear();
    });

    const [data, setData] = useState(() => buildData(year));
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const refresh = () => {
            const next = buildData(year);
            setData(next);
            // Hanya koreksi bila tahun terpilih memang tidak tersedia;
            // jangan menimpa pilihan user yang valid.
            if (next.resolvedYear && next.resolvedYear !== year) {
                setYear(next.resolvedYear);
            }
        };
        refresh();

        const unsubscribe = subscribeData(refresh);
        return unsubscribe;
    }, [year, buildData]);

    const formatCurrency = (value) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(value);
    };

    const formatCurrencyShort = (value) => {
        if (value >= 1000000000) {
            return (value / 1000000000).toFixed(1) + 'M';
        }
        if (value >= 1000000) {
            return (value / 1000000).toFixed(1) + 'jt';
        }
        return formatCurrency(value);
    };

    return {
        stats: data.stats,
        chartData: data.chartData,
        loading,
        error: null,
        year,
        setYear,
        formatCurrency,
        formatCurrencyShort
    };
}
