import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    UserCircleIcon,
    UserPlusIcon,
    LockClosedIcon,
    KeyIcon,
    EyeIcon,
    EyeSlashIcon
} from '@heroicons/react/24/outline';
import { loginAccount, registerDonor } from '../lib/auth';
import './AuthSlide.css';

const AUTH_GALLERY_PHOTOS = [
    '1769857150_WhatsApp Image 2026-01-28 at 08.58.54.jpeg',
    '1769857455_WhatsApp Image 2026-01-28 at 08.58.10.jpeg',
    '1770135588_WhatsApp Image 2026-01-28 at 08.59.33.jpeg',
    '1770135608_WhatsApp Image 2026-01-28 at 09.00.22.jpeg',
    '1770441619_WhatsApp Image 2026-02-07 at 11.26.56.jpeg',
    '1770441654_WhatsApp Image 2026-02-07 at 11.26.57.jpeg'
].map((name) => `${import.meta.env.BASE_URL}gallery/${encodeURIComponent(name)}`);

function LoopingGallery() {
    return (
        <div className="auth-gallery-backdrop grid grid-cols-2 gap-3 p-4">
            <div className="auth-gallery-track-up">
                {[...AUTH_GALLERY_PHOTOS, ...AUTH_GALLERY_PHOTOS].map((src, idx) => (
                    <img
                        key={`up-${idx}`}
                        src={src}
                        alt=""
                        className="w-full h-32 object-cover rounded-2xl border border-white/15 shadow-md"
                    />
                ))}
            </div>
            <div className="auth-gallery-track-down">
                {[...AUTH_GALLERY_PHOTOS.slice().reverse(), ...AUTH_GALLERY_PHOTOS.slice().reverse()].map((src, idx) => (
                    <img
                        key={`down-${idx}`}
                        src={src}
                        alt=""
                        className="w-full h-32 object-cover rounded-2xl border border-white/15 shadow-md"
                    />
                ))}
            </div>
        </div>
    );
}

/**
 * Halaman login & daftar yang DIPAKAI BERSAMA oleh sisi publik (donatur)
 * dan sisi admin. Satu akun, satu halaman:
 * - Akun admin (admin@panti.com) → diarahkan ke Dashboard Admin.
 * - Akun donatur (email / nomor WhatsApp) → diarahkan ke Portal Donatur / beranda.
 */
export default function AuthPage({ context = 'public', initialMode = 'login', onSuccess }) {
    const navigate = useNavigate();
    const location = useLocation();
    const queryMode = new URLSearchParams(location.search).get('mode');

    const [authMode, setAuthMode] = useState(
        queryMode === 'register' || initialMode === 'register' ? 'register' : 'login'
    );
    const [authError, setAuthError] = useState('');
    const [authSuccess, setAuthSuccess] = useState('');
    const [loginData, setLoginData] = useState({ identifier: '', password: '' });
    const [registerData, setRegisterData] = useState({
        fullName: '',
        email: '',
        whatsapp: '',
        password: '',
        confirmPassword: '',
        alwaysAnonymous: false
    });
    const [showLoginPassword, setShowLoginPassword] = useState(false);
    const [showRegisterPassword, setShowRegisterPassword] = useState(false);
    const [showRegisterConfirm, setShowRegisterConfirm] = useState(false);

    useEffect(() => {
        if (queryMode === 'register' || queryMode === 'login') {
            setAuthMode(queryMode);
        }
    }, [queryMode]);

    const clearModeQuery = () => {
        if (!queryMode) return;
        const params = new URLSearchParams(location.search);
        params.delete('mode');
        const qs = params.toString();
        navigate(`${location.pathname}${qs ? `?${qs}` : ''}`, { replace: true });
    };

    const switchMode = (mode) => {
        setAuthError('');
        setAuthSuccess('');
        setAuthMode(mode);
        clearModeQuery();
    };

    const handleAuthSuccess = (result) => {
        window.dispatchEvent(new Event('assholihin-auth-change'));
        if (typeof onSuccess === 'function') {
            onSuccess(result.user, result.role, authMode);
            return;
        }
        navigate(result.role === 'ADMIN' ? '/admin' : '/', { replace: true });
    };

    const handleLoginSubmit = (e) => {
        e.preventDefault();
        setAuthError('');
        setAuthSuccess('');

        const result = loginAccount(loginData.identifier, loginData.password);
        if (!result.ok) {
            setAuthError(result.error);
            return;
        }
        handleAuthSuccess(result);
    };

    const handleRegisterSubmit = (e) => {
        e.preventDefault();
        setAuthError('');
        setAuthSuccess('');

        const result = registerDonor(registerData);
        if (!result.ok) {
            setAuthError(result.error);
            return;
        }

        // Setelah daftar, arahkan ke halaman login dulu (tidak auto-login).
        const registeredEmail = result.user?.email || registerData.email;
        setLoginData({ identifier: registeredEmail, password: '' });
        setRegisterData({
            fullName: '',
            email: '',
            whatsapp: '',
            password: '',
            confirmPassword: '',
            alwaysAnonymous: false
        });
        setShowRegisterPassword(false);
        setShowRegisterConfirm(false);
        setAuthMode('login');
        clearModeQuery();
        setAuthSuccess(
            'Pendaftaran berhasil! Silakan masuk (login) menggunakan email dan kata sandi yang baru Anda daftarkan.'
        );
    };

    return (
        <div className="auth-slide-page">
            <div className={`auth-dark-card ${authMode === 'register' ? 'active' : ''}`}>
                {/* Tombol Kembali ke Beranda */}
                <button
                    type="button"
                    onClick={() => navigate('/')}
                    aria-label="Kembali ke Beranda"
                    className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-white/90 hover:bg-emerald-600 text-slate-700 hover:text-white border border-slate-200 shadow-sm backdrop-blur-md flex items-center justify-center transition-colors"
                >
                    <span className="text-lg leading-none">&times;</span>
                </button>

                {/* Form Login (Kiri) */}
                <div className="auth-form-pane login">
                    <form onSubmit={handleLoginSubmit} className="w-full max-w-sm space-y-4">
                        <div className="text-center mb-6">
                            <span className="inline-block mb-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold uppercase tracking-wider text-primary">
                                {context === 'admin' ? 'Portal Admin & Donatur' : 'Portal Donatur & Admin'}
                            </span>
                            <h1 className="text-2xl sm:text-3xl font-heading font-bold text-slate-900">
                                Selamat Datang
                            </h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-1">
                                Masuk dengan akun Donatur atau Admin Panti Asuhan As-Sholihin
                            </p>
                        </div>

                        {authError && authMode === 'login' && (
                            <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                                {authError}
                            </div>
                        )}
                        {authSuccess && authMode === 'login' && (
                            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
                                {authSuccess}
                            </div>
                        )}

                        <div className="relative">
                            <UserCircleIcon className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                required
                                value={loginData.identifier}
                                onChange={(e) => setLoginData({ ...loginData, identifier: e.target.value })}
                                placeholder="Email atau Nomor WhatsApp"
                                autoComplete="username"
                                className="auth-pill-input"
                            />
                        </div>

                        <div className="relative">
                            <LockClosedIcon className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type={showLoginPassword ? 'text' : 'password'}
                                required
                                value={loginData.password}
                                onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                                placeholder="Kata Sandi"
                                autoComplete="current-password"
                                className="auth-pill-input with-toggle"
                            />
                            <button
                                type="button"
                                onClick={() => setShowLoginPassword((prev) => !prev)}
                                aria-label={showLoginPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                title={showLoginPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                className="absolute right-3.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-primary hover:bg-emerald-50 transition-colors"
                            >
                                {showLoginPassword ? (
                                    <EyeSlashIcon className="w-4 h-4" />
                                ) : (
                                    <EyeIcon className="w-4 h-4" />
                                )}
                            </button>
                        </div>

                        <div className="pt-2">
                            <button
                                type="submit"
                                className="w-full py-3.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-700 hover:to-teal-600 text-white font-semibold text-sm shadow-md shadow-emerald-600/20 transition-all"
                            >
                                Masuk &rarr;
                            </button>
                        </div>

                        <p className="text-center text-[11px] text-slate-500 leading-relaxed">
                            Akun admin otomatis diarahkan ke Dashboard Admin. Akun donatur diarahkan ke Portal Donatur.
                        </p>

                        <p className="text-center text-xs sm:text-sm text-slate-500 pt-1">
                            Belum punya akun?{' '}
                            <button
                                type="button"
                                onClick={() => switchMode('register')}
                                className="text-primary hover:underline font-semibold"
                            >
                                Daftar
                            </button>
                        </p>
                    </form>
                </div>

                {/* Form Register (Kanan) */}
                <div className="auth-form-pane register">
                    <form onSubmit={handleRegisterSubmit} className="w-full max-w-sm space-y-3">
                        <div className="text-center mb-3">
                            <h1 className="text-2xl sm:text-3xl font-heading font-bold text-slate-900">
                                Daftar Akun
                            </h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-1">
                                Bergabung untuk berbagi kebaikan bersama kami
                            </p>
                        </div>

                        {authError && authMode === 'register' && (
                            <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                                {authError}
                            </div>
                        )}

                        <div className="relative">
                            <UserCircleIcon className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                required
                                value={registerData.fullName}
                                onChange={(e) => setRegisterData({ ...registerData, fullName: e.target.value })}
                                placeholder="Nama Lengkap"
                                autoComplete="name"
                                className="auth-pill-input"
                            />
                        </div>

                        <div className="relative">
                            <UserPlusIcon className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="tel"
                                required
                                value={registerData.whatsapp}
                                onChange={(e) => setRegisterData({ ...registerData, whatsapp: e.target.value })}
                                placeholder="Nomor WhatsApp (0812...)"
                                autoComplete="tel"
                                className="auth-pill-input"
                            />
                        </div>

                        <div className="relative">
                            <KeyIcon className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="email"
                                required
                                value={registerData.email}
                                onChange={(e) => setRegisterData({ ...registerData, email: e.target.value })}
                                placeholder="Alamat Email"
                                autoComplete="email"
                                className="auth-pill-input"
                            />
                        </div>

                        <div className="relative">
                            <LockClosedIcon className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type={showRegisterPassword ? 'text' : 'password'}
                                required
                                minLength={6}
                                value={registerData.password}
                                onChange={(e) => setRegisterData({ ...registerData, password: e.target.value })}
                                placeholder="Buat Kata Sandi (min. 6 karakter)"
                                autoComplete="new-password"
                                className="auth-pill-input with-toggle"
                            />
                            <button
                                type="button"
                                onClick={() => setShowRegisterPassword((prev) => !prev)}
                                aria-label={showRegisterPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                title={showRegisterPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                className="absolute right-3.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-primary hover:bg-emerald-50 transition-colors"
                            >
                                {showRegisterPassword ? (
                                    <EyeSlashIcon className="w-4 h-4" />
                                ) : (
                                    <EyeIcon className="w-4 h-4" />
                                )}
                            </button>
                        </div>

                        <div className="relative">
                            <LockClosedIcon className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type={showRegisterConfirm ? 'text' : 'password'}
                                required
                                minLength={6}
                                value={registerData.confirmPassword}
                                onChange={(e) => setRegisterData({ ...registerData, confirmPassword: e.target.value })}
                                placeholder="Ulangi Kata Sandi"
                                autoComplete="new-password"
                                className="auth-pill-input with-toggle"
                            />
                            <button
                                type="button"
                                onClick={() => setShowRegisterConfirm((prev) => !prev)}
                                aria-label={showRegisterConfirm ? 'Sembunyikan konfirmasi kata sandi' : 'Tampilkan konfirmasi kata sandi'}
                                title={showRegisterConfirm ? 'Sembunyikan konfirmasi kata sandi' : 'Tampilkan konfirmasi kata sandi'}
                                className="absolute right-3.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-primary hover:bg-emerald-50 transition-colors"
                            >
                                {showRegisterConfirm ? (
                                    <EyeSlashIcon className="w-4 h-4" />
                                ) : (
                                    <EyeIcon className="w-4 h-4" />
                                )}
                            </button>
                        </div>

                        <label className="flex items-center gap-2 text-xs text-slate-600 px-1 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={registerData.alwaysAnonymous}
                                onChange={(e) =>
                                    setRegisterData({ ...registerData, alwaysAnonymous: e.target.checked })
                                }
                                className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary"
                            />
                            <span>Sembunyikan nama saya di publik (Hamba Allah)</span>
                        </label>

                        <div className="pt-1">
                            <button
                                type="submit"
                                className="w-full py-3.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-700 hover:to-teal-600 text-white font-semibold text-sm shadow-md shadow-emerald-600/20 transition-all"
                            >
                                Daftar Sekarang &rarr;
                            </button>
                        </div>

                        <p className="text-center text-xs sm:text-sm text-slate-500 pt-1">
                            Sudah punya akun?{' '}
                            <button
                                type="button"
                                onClick={() => switchMode('login')}
                                className="text-primary hover:underline font-semibold"
                            >
                                Masuk
                            </button>
                        </p>
                    </form>
                </div>

                {/* Panel Visual Foto Galeri Loop yang Bergeser */}
                <div className="auth-visual-slider">
                    <LoopingGallery />
                    <div className="relative z-10 h-full w-full p-7 flex flex-col justify-between bg-gradient-to-t from-emerald-950/90 via-emerald-950/35 to-emerald-950/50">
                        <div>
                            <span className="inline-block px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-[11px] font-semibold tracking-wider uppercase text-emerald-200">
                                Panti Asuhan As-Sholihin
                            </span>
                        </div>
                        <div className="space-y-1.5">
                            <h2 className="text-xl sm:text-2xl font-heading font-bold text-white leading-snug">
                                {authMode === 'register'
                                    ? 'Mulai Langkah Kebaikan Hari Ini'
                                    : 'Berbagi Harapan Bersama As-Sholihin'}
                            </h2>
                            <p className="text-xs text-emerald-100/80 leading-relaxed">
                                Transparan, amanah, dan langsung tersalurkan untuk pendidikan serta pengasuhan santri.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
