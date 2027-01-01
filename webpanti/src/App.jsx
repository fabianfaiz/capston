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

// Seluruh data aplikasi kini tersimpan dan tersinkron langsung ke TiDB
// melalui tidbStorage (/api/kv), sehingga tidak ada lagi logika sinkronisasi
// di komponen ini.
function App() {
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
