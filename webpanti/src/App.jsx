import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import LandingPage from './components/LandingPage';
import ProgramPage from './components/ProgramPage';
import TransparansiPage from './components/TransparansiPage';
import GaleriPage from './components/GaleriPage';
import RiwayatPage from './components/RiwayatPage';
import DonorPortal from './components/DonorPortal';
import TransactionSuccess from './components/TransactionSuccess';
import PendingPage from './components/PendingPage';
import AdminDashboard from './components/AdminDashboard';
import LegalPolicyPage from './components/LegalPolicyPage';
import AdoptionApplicationPage from './components/AdoptionApplicationPage';
import AdoptionGuidePage from './components/AdoptionGuidePage';
import AuthPage from './components/AuthPage';

const SYNC_KEYS = [
    'assholihin_admin_anak_v3',
    'assholihin_admin_kas',
    'assholihin_donor_history',
    'assholihin_deleted_donations',
    // Pengajuan adopsi tidak lagi disinkronkan lewat /api/kv (berisi dokumen pribadi);
    // penyimpanan & penilaiannya ditangani /api/adoption di tabel TiDB terpisah + terenkripsi.
    'assholihin_admin_programs',
    'assholihin_admin_gallery',
    'assholihin_admin_wa',
    'assholihin_payment_settings',
    'assholihin_data_history'
];

function App() {
    useEffect(() => {
        const isLocal =
            typeof window !== 'undefined' &&
            (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
        if (isLocal) return;

        let apiAvailable = false;
        // Sinkronisasi otomatis dengan /api/kv (Vercel Serverless + TiDB Cloud MySQL)
        const pullFromServer = async () => {
            try {
                const health = await fetch('/api/kv?action=health');
                if (!health.ok) return;
                const hJson = await health.json();
                if (!hJson?.ok) return;
                apiAvailable = true;

                for (const key of SYNC_KEYS) {
                    const res = await fetch(`/api/kv?action=kv&key=${encodeURIComponent(key)}`);
                    if (!res.ok) continue;
                    const json = await res.json();
                    if (json?.ok && json.data !== null && json.data !== undefined) {
                        localStorage.setItem(
                            key,
                            typeof json.data === 'string' ? json.data : JSON.stringify(json.data)
                        );
                    }
                }
                // Buang donasi yang sudah dihapus admin (tombstone) bila server masih
                // menyimpan daftar lama, agar data terhapus tidak muncul kembali.
                try {
                    const tombstones = JSON.parse(
                        localStorage.getItem('assholihin_deleted_donations') || '[]'
                    );
                    if (Array.isArray(tombstones) && tombstones.length > 0) {
                        const deletedSet = new Set(tombstones.map(String));
                        const rawHistory = JSON.parse(
                            localStorage.getItem('assholihin_donor_history') || '[]'
                        );
                        if (Array.isArray(rawHistory)) {
                            const filtered = rawHistory.filter(
                                (d) => d && d.id && !deletedSet.has(String(d.id))
                            );
                            if (filtered.length !== rawHistory.length) {
                                localStorage.setItem(
                                    'assholihin_donor_history',
                                    JSON.stringify(filtered)
                                );
                            }
                        }
                    }
                } catch {
                    // abaikan
                }
                window.dispatchEvent(new Event('assholihin-data-updated'));
            } catch {
                // Fallback localStorage jika api.php tidak aktif
            }
        };

        const pushToServer = async () => {
            if (!apiAvailable) return;
            try {
                for (const key of SYNC_KEYS) {
                    const val = localStorage.getItem(key);
                    if (val === null) continue;
                    await fetch(`/api/kv?action=kv&key=${encodeURIComponent(key)}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: val
                    });
                }
            } catch {
                // ignore
            }
        };

        pullFromServer();
        window.addEventListener('assholihin-data-updated', pushToServer);
        return () => window.removeEventListener('assholihin-data-updated', pushToServer);
    }, []);

    return (
        <Router basename="/">
            <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/program" element={<ProgramPage />} />
                <Route path="/transparansi" element={<TransparansiPage />} />
                <Route path="/galeri" element={<GaleriPage />} />
                <Route path="/riwayat" element={<RiwayatPage />} />
                <Route path="/kebijakan" element={<LegalPolicyPage />} />
                <Route path="/panduan-adopsi" element={<AdoptionGuidePage />} />
                <Route path="/pengajuan-adopsi" element={<AdoptionApplicationPage />} />
                <Route path="/portal-donatur" element={<DonorPortal />} />
                <Route path="/login" element={<AuthPage />} />
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/login" element={<AdminDashboard />} />
                <Route path="/admin/dashboard" element={<AdminDashboard />} />
                <Route path="/payment" element={<Navigate to="/" replace />} />
                <Route path="/pending" element={<PendingPage />} />
                <Route path="/success" element={<TransactionSuccess />} />
            </Routes>
        </Router>
    );
}

export default App;
