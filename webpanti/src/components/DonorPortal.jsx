import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import DonationModal from './DonationModal';
import AuthPage from './AuthPage';
import DynamicIslandToast from './DynamicIslandToast';
import './AuthSlide.css';
import {
    readDonationHistory,
    writeDonationHistory,
    readDeletedDonationIds,
    isManualDonation,
    isFinalDonationStatus,
    updateDonation
} from '../lib/donations';
import {
    UserCircleIcon,
    Cog6ToothIcon,
    ClockIcon,
    CheckBadgeIcon,
    ArrowDownTrayIcon,
    ShieldCheckIcon,
    LockClosedIcon,
    ArrowRightOnRectangleIcon,
    UserPlusIcon,
    KeyIcon,
    CameraIcon,
    TrashIcon,
    XCircleIcon,
    EyeIcon,
    EyeSlashIcon
} from '@heroicons/react/24/outline';

// Durasi waktu tunggu pembayaran sesuai standar Payment Gateway (15 menit = 900.000 ms)
const PAYMENT_TIMEOUT_MS = 15 * 60 * 1000;

function getOrderTimestampMs(item) {
    if (item.created_at) {
        const parsed = new Date(item.created_at).getTime();
        if (!Number.isNaN(parsed)) return parsed;
    }
    if (item.id && item.id.startsWith('DONASI-')) {
        const parts = item.id.split('-');
        const ts = Number(parts[1]);
        if (!Number.isNaN(ts) && ts > 1600000000000) return ts;
    }
    try {
        const metaRaw = localStorage.getItem(`donasi_meta_${item.id}`);
        if (metaRaw) {
            const meta = JSON.parse(metaRaw);
            if (meta?.created_at) {
                const parsed = new Date(meta.created_at).getTime();
                if (!Number.isNaN(parsed)) return parsed;
            }
        }
    } catch {}
    return null;
}

function getOrderExpiryMs(item) {
    if (item.expires_at) {
        const parsed = new Date(item.expires_at).getTime();
        if (!Number.isNaN(parsed)) return parsed;
    }
    const createdMs = getOrderTimestampMs(item);
    if (createdMs) {
        return createdMs + PAYMENT_TIMEOUT_MS;
    }
    return null;
}

export default function DonorPortal() {
    const navigate = useNavigate();
    const [authUser, setAuthUser] = useState(() => {
        try {
            const raw = localStorage.getItem('assholihin_auth_session');
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    });

    const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
    const [authError, setAuthError] = useState('');
    const [authSuccess, setAuthSuccess] = useState('');
    const [showLoginPassword, setShowLoginPassword] = useState(false);
    const [showRegisterPassword, setShowRegisterPassword] = useState(false);
    const [showRegisterConfirmPassword, setShowRegisterConfirmPassword] = useState(false);

    // Form State Login
    const [loginData, setLoginData] = useState({
        identifier: '',
        password: ''
    });

    // Form State Register
    const [registerData, setRegisterData] = useState({
        fullName: '',
        email: '',
        whatsapp: '',
        password: '',
        confirmPassword: '',
        alwaysAnonymous: false
    });

    const [activeTab, setActiveTab] = useState(() => {
        try {
            const params = new URLSearchParams(window.location.search);
            const t = params.get('tab');
            return t === 'settings' || t === 'profile' ? t : 'profile';
        } catch {
            return 'profile';
        }
    });
    const [isDonateOpen, setIsDonateOpen] = useState(false);
    const [savedMessage, setSavedMessage] = useState('');
    const [nowMs, setNowMs] = useState(Date.now());
    const fileInputRef = useRef(null);

    const [historyList, setHistoryList] = useState(() => readDonationHistory());

    // Tick setiap 1 detik untuk hitung mundur (countdown) pembayaran & auto-cancel saat lewat batas waktu
    useEffect(() => {
        const timer = setInterval(() => {
            const currentNow = Date.now();
            setNowMs(currentNow);

            try {
                const deletedIds = new Set(readDeletedDonationIds());
                const saved = readDonationHistory().filter(
                    (item) => item && item.id && !deletedIds.has(String(item.id))
                );
                const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api';

                saved.forEach((item) => {
                    // Donasi manual (QRIS statis / transfer bank) menunggu verifikasi admin,
                    // tidak boleh kedaluwarsa otomatis oleh timer gateway.
                    if (isManualDonation(item)) return;
                    const st = (item.status || '').toLowerCase();
                    const isPending =
                        !st.includes('berhasil') &&
                        !st.includes('settlement') &&
                        !st.includes('batal') &&
                        !st.includes('gagal') &&
                        !st.includes('kedaluwarsa') &&
                        !st.includes('konfirmasi');

                    if (!isPending) return;
                    const expiryMs = getOrderExpiryMs(item);
                    if (!expiryMs || currentNow < expiryMs) return;

                    // Panggil endpoint cancel payment gateway di background
                    fetch(`${baseUrl}/landing/payment/cancel`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ order_id: item.id })
                    }).catch(() => {});

                    updateDonation(
                        item.id,
                        { status: 'Gagal / Kedaluwarsa (Auto-Cancel)' },
                        {
                            log: true,
                            actor: 'Sistem Pembayaran',
                            action: 'status',
                            summary: `Transaksi ${item.id} kedaluwarsa otomatis (batas 15 menit)`
                        }
                    );
                });
            } catch {}
        }, 1000);

        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const refreshHistory = async () => {
            try {
                const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api';
                const deletedAtStart = new Set(readDeletedDonationIds());
                const formatDate = (value) =>
                    new Intl.DateTimeFormat('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric'
                    }).format(new Date(value || Date.now()));

                const readMeta = (id) => {
                    try {
                        const raw = localStorage.getItem(`donasi_meta_${id}`);
                        return raw ? JSON.parse(raw) : null;
                    } catch {
                        return null;
                    }
                };

                const mapMetaStatus = (meta) => {
                    const st = String(meta?.status || '').toLowerCase();
                    if (['paid', 'success', 'settlement', 'capture', 'berhasil', 'lunas'].some((k) => st.includes(k))) {
                        return 'Berhasil';
                    }
                    if (
                        ['expired', 'failed', 'cancelled', 'cancel', 'deny', 'gagal', 'batal', 'kedaluwarsa'].some((k) =>
                            st.includes(k)
                        )
                    ) {
                        return 'Gagal / Kedaluwarsa (Auto-Cancel)';
                    }
                    return meta?.mode === 'manual' ? 'Menunggu Konfirmasi' : 'Menunggu Pembayaran';
                };

                const saved = readDonationHistory().filter(
                    (d) => d && d.id && !deletedAtStart.has(String(d.id))
                );

                // 0. Scan seluruh donasi_meta_* di localStorage agar tidak ada pengajuan yang terlewat.
                //    Data yang sudah dihapus admin (tombstone) tidak boleh muncul kembali.
                for (let i = 0; i < localStorage.length; i++) {
                    const key = localStorage.key(i);
                    if (key && key.startsWith('donasi_meta_')) {
                        try {
                            const meta = JSON.parse(localStorage.getItem(key));
                            if (!meta || !meta.order_id) continue;
                            const id = String(meta.order_id);
                            if (deletedAtStart.has(id) || saved.some((s) => String(s.id) === id)) continue;

                            const createdAt = meta.created_at || new Date().toISOString();
                            const isManual = meta.mode === 'manual';
                            const expiresAt = isManual
                                ? null
                                : meta.expires_at ||
                                  new Date(new Date(createdAt).getTime() + PAYMENT_TIMEOUT_MS).toISOString();

                            saved.unshift({
                                id,
                                donorName: meta.customer_name || 'Hamba Allah',
                                email: meta.customer_email || '',
                                no_wa: meta.no_wa || '',
                                date: formatDate(createdAt),
                                program: meta.program || 'Santunan & Pendidikan Anak Yatim',
                                programId: meta.programId || '',
                                amount: Number(meta.amount || 0),
                                method: (meta.method || meta.payment_channel || (isManual ? 'Transfer Manual' : 'MIDTRANS SNAP')).replace(
                                    /_/g,
                                    ' '
                                ),
                                mode: meta.mode || 'gateway',
                                status: mapMetaStatus(meta),
                                proofImage: meta.proofImage || '',
                                proofName: meta.proofName || '',
                                note: meta.pesan || '',
                                created_at: createdAt,
                                expires_at: expiresAt
                            });
                        } catch {}
                    }
                }

                // 1. Ambil daftar order gateway dari server (/api/orders yang otomatis cek ke Midtrans)
                try {
                    const res = await fetch(`${baseUrl}/orders?t=${Date.now()}`);
                    if (res.ok) {
                        const serverOrders = await res.json();
                        if (Array.isArray(serverOrders)) {
                            serverOrders.forEach((so) => {
                                if (!so || !so.order_id) return;
                                const id = String(so.order_id);
                                if (deletedAtStart.has(id)) return;

                                const idx = saved.findIndex((item) => String(item.id) === id);
                                const existing = idx >= 0 ? saved[idx] : null;
                                const meta = readMeta(id);
                                // Donasi manual diverifikasi admin, jangan ditimpa data server.
                                if (existing && (isManualDonation(existing) || meta?.mode === 'manual')) return;
                                if (!existing && meta?.mode === 'manual') return;

                                const createdAt = so.created_at || new Date().toISOString();
                                const expiresAt =
                                    so.expires_at ||
                                    new Date(new Date(createdAt).getTime() + PAYMENT_TIMEOUT_MS).toISOString();
                                const isExpiredNow = Date.now() >= new Date(expiresAt).getTime();
                                const st = String(so.status || '').toLowerCase();

                                const mapped = {
                                    id,
                                    donorName: so.customer_name || 'Hamba Allah',
                                    date: formatDate(createdAt),
                                    program: so.program || 'Santunan & Pendidikan Anak Yatim',
                                    programId: so.programId || so.program_id || '',
                                    amount: Number(so.amount || 0),
                                    method: (so.payment_channel || so.method || 'MIDTRANS SNAP').replace(/_/g, ' '),
                                    mode: 'gateway',
                                    created_at: createdAt,
                                    expires_at: expiresAt,
                                    status:
                                        ['paid', 'success', 'settlement', 'capture'].includes(st)
                                            ? 'Berhasil'
                                            : ['expired', 'failed', 'cancelled', 'cancel', 'deny'].includes(st) || isExpiredNow
                                            ? 'Gagal / Kedaluwarsa (Auto-Cancel)'
                                            : 'Menunggu Pembayaran'
                                };

                                if (existing) {
                                    saved[idx] = { ...mapped, ...existing };
                                    saved[idx].status =
                                        mapped.status === 'Berhasil' || !isFinalDonationStatus(existing.status)
                                            ? mapped.status
                                            : existing.status;
                                    saved[idx].amount = Number(existing.amount || mapped.amount || 0);
                                    saved[idx].method = existing.method || mapped.method;
                                    saved[idx].donorName = existing.donorName || mapped.donorName;
                                    saved[idx].program = existing.program || mapped.program;
                                    saved[idx].programId = existing.programId || mapped.programId;
                                } else {
                                    saved.unshift(mapped);
                                }
                            });
                        }
                    }
                } catch {}

                // 2. Auto-check langsung ke API Midtrans hanya untuk transaksi gateway yang belum final.
                //    Transaksi manual (QRIS/transfer bank) tidak pernah diubah oleh polling ini.
                const statusTargets = saved.filter(
                    (item) =>
                        item &&
                        item.id &&
                        String(item.id).startsWith('DONASI-') &&
                        !isManualDonation(item) &&
                        !isFinalDonationStatus(item.status)
                );
                const statusUpdates = new Map();

                await Promise.all(
                    statusTargets.map(async (item) => {
                        try {
                            const expiryMs = getOrderExpiryMs(item);
                            const isExpiredLocal = expiryMs && Date.now() >= expiryMs;

                            const statusRes = await fetch(
                                `${baseUrl}/landing/payment/status/${encodeURIComponent(item.id)}?t=${Date.now()}`
                            );
                            if (statusRes.ok) {
                                const statusJson = await statusRes.json();
                                if (statusJson?.success && statusJson?.data) {
                                    const d = statusJson.data;
                                    const st = String(d.status || '').toLowerCase();
                                    const isPaidRemote = ['paid', 'success', 'settlement', 'capture'].includes(st);
                                    const isFailedRemote = ['expired', 'failed', 'cancelled', 'cancel', 'deny'].includes(st);

                                    statusUpdates.set(String(item.id), {
                                        ...item,
                                        donorName: item.donorName || d.customer_name || 'Hamba Allah',
                                        amount: Number(item.amount || d.amount || 0),
                                        method: (d.payment_channel || item.method || 'MIDTRANS SNAP').replace(/_/g, ' '),
                                        created_at: item.created_at || d.created_at,
                                        expires_at: item.expires_at || d.expires_at,
                                        status: isPaidRemote
                                            ? 'Berhasil'
                                            : isFailedRemote || isExpiredLocal
                                            ? 'Gagal / Kedaluwarsa (Auto-Cancel)'
                                            : 'Menunggu Pembayaran'
                                    });
                                }
                            }
                        } catch {}
                    })
                );

                statusUpdates.forEach((updatedItem, id) => {
                    const idx = saved.findIndex((item) => String(item.id) === id);
                    if (idx < 0) return;
                    if (isManualDonation(saved[idx])) return;
                    saved[idx] = updatedItem;
                });

                // 3. Buang tombstone terbaru & simpan hanya jika ada perubahan.
                const latestDeleted = new Set(readDeletedDonationIds());
                const nextList = saved.filter((d) => d && d.id && !latestDeleted.has(String(d.id)));
                const beforeRaw = readDonationHistory();
                let changed = false;
                try {
                    changed = JSON.stringify(beforeRaw) !== JSON.stringify(nextList);
                } catch {
                    changed = true;
                }
                if (changed) writeDonationHistory(nextList);
                setHistoryList((prev) => {
                    try {
                        return JSON.stringify(prev) === JSON.stringify(nextList) ? prev : nextList;
                    } catch {
                        return nextList;
                    }
                });
            } catch {
                // fallback to localStorage
            }
        };

        refreshHistory();
        const interval = setInterval(refreshHistory, 3000);
        window.addEventListener('assholihin-history-change', refreshHistory);
        window.addEventListener('storage', refreshHistory);
        return () => {
            clearInterval(interval);
            window.removeEventListener('assholihin-history-change', refreshHistory);
            window.removeEventListener('storage', refreshHistory);
        };
    }, [activeTab]);

    // Ambil daftar akun terdaftar di localStorage (dengan default demo account)
    const getRegisteredUsers = () => {
        const defaultUsers = [
            {
                id: 101,
                fullName: 'H. Ahmad Syarifuddin',
                displayName: 'H. Ahmad Syarifuddin',
                email: 'donatur@panti.com',
                whatsapp: '081234567890',
                password: 'password',
                birthDate: '1985-05-15',
                address: 'Candimulyo, Jombang',
                avatarUrl: '',
                alwaysAnonymous: false,
                waReceiptNotification: true,
                monthlyLpjEmail: true
            },
            {
                id: 102,
                fullName: 'Ibu Hj. Siti Aminah',
                displayName: 'Hamba Allah',
                email: 'donatur@gmail.com',
                whatsapp: '081298765432',
                password: 'password',
                birthDate: '1990-08-20',
                address: 'Jombang Kota',
                avatarUrl: '',
                alwaysAnonymous: true,
                waReceiptNotification: true,
                monthlyLpjEmail: true
            }
        ];

        try {
            const raw = localStorage.getItem('assholihin_registered_users');
            if (!raw) {
                localStorage.setItem('assholihin_registered_users', JSON.stringify(defaultUsers));
                return defaultUsers;
            }
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed) || parsed.length === 0) {
                localStorage.setItem('assholihin_registered_users', JSON.stringify(defaultUsers));
                return defaultUsers;
            }
            defaultUsers.forEach((def) => {
                if (!parsed.some((p) => p.email.toLowerCase() === def.email.toLowerCase())) {
                    parsed.push(def);
                }
            });
            return parsed;
        } catch {
            return defaultUsers;
        }
    };

    const persistUserUpdate = (updatedUser, msg = 'Data profil dan pengaturan berhasil diperbarui.') => {
        setAuthUser(updatedUser);
        localStorage.setItem('assholihin_auth_session', JSON.stringify(updatedUser));
        const users = getRegisteredUsers().map((u) => (u.id === updatedUser.id ? updatedUser : u));
        localStorage.setItem('assholihin_registered_users', JSON.stringify(users));
        window.dispatchEvent(new Event('assholihin-auth-change'));
        if (msg) {
            setSavedMessage(msg);
            setTimeout(() => setSavedMessage(''), 3500);
        }
    };

    const handleAvatarUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file || !authUser) return;
        if (file.size > 3 * 1024 * 1024) {
            setSavedMessage('Ukuran foto profil maksimal 3 MB.');
            setTimeout(() => setSavedMessage(''), 3500);
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === 'string') {
                const updated = { ...authUser, avatarUrl: reader.result };
                persistUserUpdate(updated, 'Foto profil Anda berhasil diperbarui!');
            }
        };
        reader.readAsDataURL(file);
    };

    const handleRemoveAvatar = () => {
        if (!authUser) return;
        const updated = { ...authUser, avatarUrl: '' };
        persistUserUpdate(updated, 'Foto profil telah dihapus.');
    };

    const handleRegisterSubmit = (e) => {
        e.preventDefault();
        setAuthError('');
        setAuthSuccess('');

        if (registerData.password.length < 6) {
            setAuthError('Kata sandi minimal 6 karakter.');
            return;
        }
        if (registerData.password !== registerData.confirmPassword) {
            setAuthError('Konfirmasi kata sandi tidak cocok.');
            return;
        }

        const users = getRegisteredUsers();
        const exists = users.find(
            (u) =>
                u.email.toLowerCase() === registerData.email.toLowerCase() ||
                u.whatsapp === registerData.whatsapp
        );

        if (exists) {
            setAuthError('Email atau Nomor WhatsApp sudah terdaftar. Silakan masuk (Login).');
            return;
        }

        const newUser = {
            id: Date.now(),
            fullName: registerData.fullName,
            displayName: registerData.alwaysAnonymous ? 'Hamba Allah' : registerData.fullName,
            email: registerData.email,
            whatsapp: registerData.whatsapp,
            password: registerData.password,
            birthDate: '',
            address: '',
            avatarUrl: '',
            alwaysAnonymous: registerData.alwaysAnonymous,
            waReceiptNotification: true,
            monthlyLpjEmail: true
        };

        const updatedUsers = [...users, newUser];
        localStorage.setItem('assholihin_registered_users', JSON.stringify(updatedUsers));
        localStorage.setItem('assholihin_auth_session', JSON.stringify(newUser));
        setAuthUser(newUser);
        window.dispatchEvent(new Event('assholihin-auth-change'));
    };

    const handleLoginSubmit = (e) => {
        e.preventDefault();
        setAuthError('');
        setAuthSuccess('');

        const users = getRegisteredUsers();
        const found = users.find(
            (u) =>
                (u.email.toLowerCase() === loginData.identifier.toLowerCase() ||
                    u.whatsapp === loginData.identifier) &&
                u.password === loginData.password
        );

        if (!found) {
            setAuthError(
                'Akun tidak ditemukan atau kata sandi salah. Jika belum memiliki akun, silakan klik tab "Daftar Akun Baru".'
            );
            return;
        }

        localStorage.setItem('assholihin_auth_session', JSON.stringify(found));
        sessionStorage.setItem('assholihin_show_intro', '1');
        window.dispatchEvent(new Event('assholihin-auth-change'));
        navigate('/', { replace: true });
    };

    const handleLogout = () => {
        localStorage.removeItem('assholihin_auth_session');
        setAuthUser(null);
        window.dispatchEvent(new Event('assholihin-auth-change'));
    };

    const handleProfileSave = (e) => {
        e.preventDefault();
        if (!authUser) return;
        persistUserUpdate(authUser, 'Data profil dan pengaturan berhasil diperbarui.');
    };

    const handleManualCancelOrder = async (orderId) => {
        try {
            const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api';
            await fetch(`${baseUrl}/landing/payment/cancel`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ order_id: orderId })
            }).catch(() => {});

            updateDonation(
                orderId,
                { status: 'Dibatalkan oleh Donatur' },
                {
                    log: true,
                    actor: 'Donatur',
                    action: 'status',
                    summary: `Transaksi ${orderId} dibatalkan oleh donatur`
                }
            );
        } catch {}
    };

    const formatIDR = (val) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0
        }).format(val);
    };

    const formatCountdown = (remainingMs) => {
        if (remainingMs <= 0) return '00:00';
        const totalSeconds = Math.floor(remainingMs / 1000);
        const mins = Math.floor(totalSeconds / 60);
        const secs = totalSeconds % 60;
        return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    };

    // Rekening tersimpan sudah dihapus sesuai permintaan; menyisakan 3 menu inti
    const navTabs = [
        { id: 'profile', label: 'Data Profil & Foto', icon: UserCircleIcon },
        { id: 'settings', label: 'Pengaturan Web & Privasi', icon: Cog6ToothIcon }
    ];

    if (!authUser) {
        // Halaman login publik memakai komponen yang sama dengan halaman login Admin
        return (
            <AuthPage
                context="public"
                onSuccess={(user, role) => {
                    if (role === 'ADMIN') {
                        navigate('/admin');
                        return;
                    }
                    setAuthUser(user);
                    // Login (bukan daftar baru) → kembali ke beranda dengan intro
                    if (sessionStorage.getItem('assholihin_show_intro') === '1') {
                        navigate('/', { replace: true });
                    }
                }}
            />
        );
    }


    return (
        <div className="min-h-screen flex flex-col bg-surface bg-subtle-animated relative overflow-hidden">
            {/* Ambient animated background orbs */}
            <div className="pointer-events-none fixed -top-28 -left-28 w-80 h-80 rounded-full bg-emerald-200/30 blur-3xl animate-pulse-soft" />
            <div className="pointer-events-none fixed bottom-10 -right-24 w-96 h-96 rounded-full bg-amber-100/40 blur-3xl animate-pulse-soft" />

            <Navbar onDonateClick={() => setIsDonateOpen(true)} />

            <main className="flex-1 py-10 lg:py-14 relative z-10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    {!authUser ? (
                        /* BELUM LOGIN: TAMPILKAN HALAMAN MASUK / DAFTAR AKUN DONATUR */
                        <div className="max-w-4xl mx-auto animate-fade-up">
                            <div className="grid grid-cols-1 lg:grid-cols-12 rounded-2xl bg-white border border-slate-200/90 shadow-elevated overflow-hidden">
                                {/* Left Info Column (5 Cols) */}
                                <div className="lg:col-span-5 bg-primary p-6 sm:p-8 text-white flex flex-col justify-between relative overflow-hidden">
                                    <div className="pointer-events-none absolute -bottom-16 -right-16 w-48 h-48 rounded-full bg-emerald-400/15 blur-2xl animate-pulse-soft" />
                                    <div className="space-y-4 relative z-10">
                                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-emerald-100 text-xs font-semibold">
                                            <ShieldCheckIcon className="w-4 h-4" />
                                            <span>Portal Resmi Muzakki & Donatur</span>
                                        </div>
                                        <h1 className="text-2xl font-heading font-bold leading-snug">
                                            Akun Donatur Panti Asuhan As-Sholihin
                                        </h1>
                                        <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
                                            Kelola foto dan identitas profil donatur, atur privasi nama (Hamba Allah), serta pantau status pembayaran & unduh E-Kwitansi resmi secara real-time.
                                        </p>
                                    </div>

                                    <div className="mt-8 pt-6 border-t border-white/15 space-y-2.5 text-xs text-emerald-100 relative z-10">
                                        <div className="flex items-center gap-2">
                                            <CheckBadgeIcon className="w-4 h-4 text-emerald-300 shrink-0" />
                                            <span>Upload Foto Profil & Identitas Donatur</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <CheckBadgeIcon className="w-4 h-4 text-emerald-300 shrink-0" />
                                            <span>Pengaturan Privasi Publik (Hamba Allah)</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <CheckBadgeIcon className="w-4 h-4 text-emerald-300 shrink-0" />
                                            <span>Pantau Timer Pembayaran & Unduh E-Kwitansi</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Right Auth Form Column (7 Cols) */}
                                <div className="lg:col-span-7 p-6 sm:p-8">
                                    {/* Mode Switch Tabs */}
                                    <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl mb-6">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setAuthMode('login');
                                                setAuthError('');
                                            }}
                                            className={`py-2.5 px-4 rounded-lg text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 ${
                                                authMode === 'login'
                                                    ? 'bg-white text-primary shadow-2xs'
                                                    : 'text-slate-600 hover:text-slate-900'
                                            }`}
                                        >
                                            <KeyIcon className="w-4 h-4" />
                                            <span>Masuk (Login)</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setAuthMode('register');
                                                setAuthError('');
                                            }}
                                            className={`py-2.5 px-4 rounded-lg text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 ${
                                                authMode === 'register'
                                                    ? 'bg-white text-primary shadow-2xs'
                                                    : 'text-slate-600 hover:text-slate-900'
                                            }`}
                                        >
                                            <UserPlusIcon className="w-4 h-4" />
                                            <span>Daftar Akun Baru</span>
                                        </button>
                                    </div>

                                    {authError && (
                                        <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                                            {authError}
                                        </div>
                                    )}

                                    {authSuccess && (
                                        <div className="mb-5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                                            {authSuccess}
                                        </div>
                                    )}

                                    {authMode === 'login' ? (
                                        <form onSubmit={handleLoginSubmit} className="space-y-4">
                                            <div>
                                                <h2 className="text-lg font-bold text-slate-900">
                                                    Masuk ke Akun Donatur
                                                </h2>
                                                <p className="text-xs text-slate-500 mt-0.5">
                                                    Masukkan Email atau Nomor WhatsApp yang telah Anda daftarkan.
                                                </p>
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                                                    Email atau Nomor WhatsApp
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={loginData.identifier}
                                                    onChange={(e) =>
                                                        setLoginData({ ...loginData, identifier: e.target.value })
                                                    }
                                                    placeholder="Contoh: 081234567890 atau nama@email.com"
                                                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-primary"
                                                />
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                                                    Kata Sandi (Password)
                                                </label>
                                                <div className="relative">
                                                    <input
                                                        type={showLoginPassword ? 'text' : 'password'}
                                                        required
                                                        value={loginData.password}
                                                        onChange={(e) =>
                                                            setLoginData({ ...loginData, password: e.target.value })
                                                        }
                                                        placeholder="Masukkan kata sandi Anda"
                                                        className="w-full pl-3.5 pr-11 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-primary"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowLoginPassword((v) => !v)}
                                                        aria-label={showLoginPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                                        title={showLoginPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
                                                    >
                                                        {showLoginPassword ? (
                                                            <EyeSlashIcon className="w-4 h-4" />
                                                        ) : (
                                                            <EyeIcon className="w-4 h-4" />
                                                        )}
                                                    </button>
                                                </div>
                                            </div>

                                            <button
                                                type="submit"
                                                className="w-full btn-primary py-3 justify-center"
                                            >
                                                <LockClosedIcon className="w-4 h-4" />
                                                <span>Masuk ke Portal Donatur</span>
                                            </button>

                                            <p className="text-xs text-center text-slate-500 pt-2">
                                                Belum punya akun donatur?{' '}
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setAuthMode('register');
                                                        setAuthError('');
                                                    }}
                                                    className="font-bold text-primary hover:underline"
                                                >
                                                    Daftar Akun Baru di sini
                                                </button>
                                            </p>
                                        </form>
                                    ) : (
                                        <form onSubmit={handleRegisterSubmit} className="space-y-4">
                                            <div>
                                                <h2 className="text-lg font-bold text-slate-900">
                                                    Pendaftaran Akun Donatur Baru
                                                </h2>
                                                <p className="text-xs text-slate-500 mt-0.5">
                                                    Lengkapi data di bawah ini untuk membuat akun donatur resmi.
                                                </p>
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-slate-600 mb-1">
                                                    Nama Lengkap (Sesuai KTP)
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={registerData.fullName}
                                                    onChange={(e) =>
                                                        setRegisterData({ ...registerData, fullName: e.target.value })
                                                    }
                                                    placeholder="Contoh: Ahmad Fauzi"
                                                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-primary"
                                                />
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                                                        Nomor WhatsApp Aktif
                                                    </label>
                                                    <input
                                                        type="tel"
                                                        required
                                                        value={registerData.whatsapp}
                                                        onChange={(e) =>
                                                            setRegisterData({
                                                                ...registerData,
                                                                whatsapp: e.target.value
                                                            })
                                                        }
                                                        placeholder="0812xxxxxxxx"
                                                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-primary"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                                                        Alamat Email
                                                    </label>
                                                    <input
                                                        type="email"
                                                        required
                                                        value={registerData.email}
                                                        onChange={(e) =>
                                                            setRegisterData({ ...registerData, email: e.target.value })
                                                        }
                                                        placeholder="nama@email.com"
                                                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-primary"
                                                    />
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                                                        Buat Kata Sandi
                                                    </label>
                                                    <div className="relative">
                                                        <input
                                                            type={showRegisterPassword ? 'text' : 'password'}
                                                            required
                                                            minLength={6}
                                                            value={registerData.password}
                                                            onChange={(e) =>
                                                                setRegisterData({
                                                                    ...registerData,
                                                                    password: e.target.value
                                                                })
                                                            }
                                                            placeholder="Minimal 6 karakter"
                                                            className="w-full pl-3.5 pr-11 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-primary"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => setShowRegisterPassword((v) => !v)}
                                                            aria-label={showRegisterPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                                            title={showRegisterPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
                                                        >
                                                            {showRegisterPassword ? (
                                                                <EyeSlashIcon className="w-4 h-4" />
                                                            ) : (
                                                                <EyeIcon className="w-4 h-4" />
                                                            )}
                                                        </button>
                                                    </div>
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                                                        Ulangi Kata Sandi
                                                    </label>
                                                    <div className="relative">
                                                        <input
                                                            type={showRegisterConfirmPassword ? 'text' : 'password'}
                                                            required
                                                            minLength={6}
                                                            value={registerData.confirmPassword}
                                                            onChange={(e) =>
                                                                setRegisterData({
                                                                    ...registerData,
                                                                    confirmPassword: e.target.value
                                                                })
                                                            }
                                                            placeholder="Ketik ulang sandi"
                                                            className="w-full pl-3.5 pr-11 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-primary"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => setShowRegisterConfirmPassword((v) => !v)}
                                                            aria-label={showRegisterConfirmPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                                            title={showRegisterConfirmPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
                                                        >
                                                            {showRegisterConfirmPassword ? (
                                                                <EyeSlashIcon className="w-4 h-4" />
                                                            ) : (
                                                                <EyeIcon className="w-4 h-4" />
                                                            )}
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>

                                            <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={registerData.alwaysAnonymous}
                                                    onChange={(e) =>
                                                        setRegisterData({
                                                            ...registerData,
                                                            alwaysAnonymous: e.target.checked
                                                        })
                                                    }
                                                    className="rounded border-slate-300 text-primary focus:ring-primary"
                                                />
                                                <span className="text-xs text-slate-600">
                                                    Aktifkan mode privasi <strong>Hamba Allah</strong> secara default saat berdonasi
                                                </span>
                                            </label>

                                            <button
                                                type="submit"
                                                className="w-full btn-primary py-3 justify-center"
                                            >
                                                <UserPlusIcon className="w-4 h-4" />
                                                <span>Buat Akun & Masuk Sekarang</span>
                                            </button>
                                        </form>
                                    )}
                                </div>
                            </div>
                        </div>
                    ) : (
                        /* SUDAH LOGIN: TAMPILKAN DASHBOARD AKUN DONATUR */
                        <div className="animate-fade-up">
                            {/* Top User Banner with Direct Photo Upload */}
                            <div className="card-surface p-6 sm:p-8 mb-8 bg-white">
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                                    <div className="flex items-center gap-4">
                                        <div className="relative group shrink-0">
                                            {authUser.avatarUrl ? (
                                                <img
                                                    src={authUser.avatarUrl}
                                                    alt={authUser.fullName}
                                                    className="w-16 h-16 rounded-full object-cover border-2 border-primary/30 shadow-xs"
                                                />
                                            ) : (
                                                <div className="w-16 h-16 rounded-full bg-primary text-white font-heading font-bold text-xl flex items-center justify-center">
                                                    {authUser.fullName
                                                        ? authUser.fullName.substring(0, 2).toUpperCase()
                                                        : 'DN'}
                                                </div>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => fileInputRef.current?.click()}
                                                title="Ganti Foto Profil"
                                                className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-white border border-slate-200 shadow-xs flex items-center justify-center text-primary hover:bg-primary hover:text-white transition-all"
                                            >
                                                <CameraIcon className="w-4 h-4" />
                                            </button>
                                            <input
                                                ref={fileInputRef}
                                                type="file"
                                                accept="image/*"
                                                onChange={handleAvatarUpload}
                                                className="hidden"
                                            />
                                        </div>

                                        <div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                                                    {authUser.fullName}
                                                </h1>
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                    <CheckBadgeIcon className="w-3.5 h-3.5" />
                                                    <span>Akun Donatur Aktif</span>
                                                </span>
                                            </div>
                                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                                                Tampilan Publik:{' '}
                                                <strong className="text-slate-700">
                                                    {authUser.alwaysAnonymous
                                                        ? 'Hamba Allah (Mode Anonim Aktif)'
                                                        : authUser.fullName}
                                                </strong>{' '}
                                                • WhatsApp: {authUser.whatsapp}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-3">
                                        <button
                                            type="button"
                                            onClick={handleLogout}
                                            className="btn-outline text-red-600 border-red-200 hover:bg-red-50 hover:border-red-300"
                                        >
                                            <ArrowRightOnRectangleIcon className="w-4 h-4" />
                                            <span>Keluar Akun</span>
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Dashboard Workspace Grid */}
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                                {/* Sidebar Menu (3 Cols) */}
                                <div className="lg:col-span-3 card-surface p-3 space-y-1 bg-white">
                                    {navTabs.map((tab) => {
                                        const Icon = tab.icon;
                                        const isActive = activeTab === tab.id;
                                        return (
                                            <button
                                                key={tab.id}
                                                type="button"
                                                onClick={() => setActiveTab(tab.id)}
                                                className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-xs sm:text-sm font-semibold transition-all text-left ${
                                                    isActive
                                                        ? 'bg-primary text-white shadow-2xs'
                                                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                                                }`}
                                            >
                                                <Icon className="w-5 h-5 shrink-0" />
                                                <span>{tab.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>

                                {/* Content Panel (9 Cols) */}
                                <div className="lg:col-span-9 card-surface p-6 sm:p-8 bg-white">
                                    <DynamicIslandToast message={savedMessage} onClose={() => setSavedMessage('')} />

                                    {/* TAB 1: DATA PROFIL & UPLOAD FOTO */}
                                    {activeTab === 'profile' && (
                                        <form onSubmit={handleProfileSave} className="space-y-6 animate-fade-up">
                                            <div className="border-b border-slate-100 pb-4">
                                                <h2 className="text-lg font-bold text-slate-900">
                                                    Data Profil & Identitas Donatur
                                                </h2>
                                                <p className="text-xs text-slate-500 mt-0.5">
                                                    Unggah foto profil Anda dan lengkapi identitas untuk pengisian otomatis saat checkout donasi.
                                                </p>
                                            </div>

                                            {/* Photo Upload Card */}
                                            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                                <div className="flex items-center gap-4">
                                                    {authUser.avatarUrl ? (
                                                        <img
                                                            src={authUser.avatarUrl}
                                                            alt={authUser.fullName}
                                                            className="w-16 h-16 rounded-full object-cover border-2 border-primary/30"
                                                        />
                                                    ) : (
                                                        <div className="w-16 h-16 rounded-full bg-primary-light text-primary font-heading font-bold text-xl flex items-center justify-center">
                                                            {authUser.fullName
                                                                ? authUser.fullName.substring(0, 2).toUpperCase()
                                                                : 'DN'}
                                                        </div>
                                                    )}
                                                    <div>
                                                        <h3 className="text-sm font-bold text-slate-900">
                                                            Foto Profil Donatur
                                                        </h3>
                                                        <p className="text-xs text-slate-500 mt-0.5">
                                                            Format JPG, PNG, atau WEBP (Maksimal 3 MB).
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => fileInputRef.current?.click()}
                                                        className="btn-outline py-2 px-3.5 text-xs bg-white"
                                                    >
                                                        <CameraIcon className="w-4 h-4 text-primary" />
                                                        <span>Upload Foto Baru</span>
                                                    </button>
                                                    {authUser.avatarUrl && (
                                                        <button
                                                            type="button"
                                                            onClick={handleRemoveAvatar}
                                                            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
                                                        >
                                                            <TrashIcon className="w-4 h-4" />
                                                            <span>Hapus</span>
                                                        </button>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                                                        Nama
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={authUser.displayName || ''}
                                                        onChange={(e) =>
                                                            setAuthUser({ ...authUser, displayName: e.target.value })
                                                        }
                                                        placeholder="Contoh: Hamba Allah"
                                                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-primary"
                                                    />
                                                </div>

                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                                                        Nomor WhatsApp Aktif (Penerima E-Kwitansi)
                                                    </label>
                                                    <input
                                                        type="tel"
                                                        required
                                                        value={authUser.whatsapp}
                                                        onChange={(e) =>
                                                            setAuthUser({ ...authUser, whatsapp: e.target.value })
                                                        }
                                                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-primary"
                                                    />
                                                </div>

                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                                                        Alamat Email Resmi
                                                    </label>
                                                    <input
                                                        type="email"
                                                        required
                                                        value={authUser.email}
                                                        onChange={(e) =>
                                                            setAuthUser({ ...authUser, email: e.target.value })
                                                        }
                                                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-primary"
                                                    />
                                                </div>

                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                                                        Tanggal Lahir (Untuk Jadwal Doa Milad Santri)
                                                    </label>
                                                    <input
                                                        type="date"
                                                        value={authUser.birthDate || ''}
                                                        onChange={(e) =>
                                                            setAuthUser({ ...authUser, birthDate: e.target.value })
                                                        }
                                                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-primary"
                                                    />
                                                </div>

                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                                                        Alamat Domisili
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={authUser.address || ''}
                                                        onChange={(e) =>
                                                            setAuthUser({ ...authUser, address: e.target.value })
                                                        }
                                                        placeholder="Kota / Kabupaten domisili Anda"
                                                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-primary"
                                                    />
                                                </div>
                                            </div>

                                            <div className="pt-4 border-t border-slate-100">
                                                <button type="submit" className="btn-primary">
                                                    Simpan Perubahan Profil
                                                </button>
                                            </div>
                                        </form>
                                    )}

                                    {/* TAB 2: PENGATURAN WEB & PRIVASI */}
                                    {activeTab === 'settings' && (
                                        <form onSubmit={handleProfileSave} className="space-y-6 animate-fade-up">
                                            <div className="border-b border-slate-100 pb-4">
                                                <h2 className="text-lg font-bold text-slate-900">
                                                    Pengaturan Akun Web & Privasi Donatur
                                                </h2>
                                                <p className="text-xs text-slate-500 mt-0.5">
                                                    Atur bagaimana identitas Anda ditampilkan pada portal transparansi publik dan bagaimana laporan dikirimkan.
                                                </p>
                                            </div>

                                            <div className="space-y-4">
                                                <label className="flex items-start justify-between gap-4 p-4 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50/60 transition-colors">
                                                    <div>
                                                        <span className="text-sm font-bold text-slate-900 block">
                                                            Selalu Samarkan Nama Saya (Mode Hamba Allah Default)
                                                        </span>
                                                        <span className="text-xs text-slate-500 mt-0.5 block">
                                                            Setiap kali Anda berdonasi, nama Anda di papan transparansi publik otomatis ditulis sebagai &ldquo;Hamba Allah&rdquo;.
                                                        </span>
                                                    </div>
                                                    <input
                                                        type="checkbox"
                                                        checked={!!authUser.alwaysAnonymous}
                                                        onChange={(e) =>
                                                            setAuthUser({
                                                                ...authUser,
                                                                alwaysAnonymous: e.target.checked
                                                            })
                                                        }
                                                        className="mt-1 h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                                                    />
                                                </label>

                                                <label className="flex items-start justify-between gap-4 p-4 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50/60 transition-colors">
                                                    <div>
                                                        <span className="text-sm font-bold text-slate-900 block">
                                                            Kirim E-Kwitansi & Doa Santri Otomatis via WhatsApp
                                                        </span>
                                                        <span className="text-xs text-slate-500 mt-0.5 block">
                                                            Terima bukti pembayaran sah ber-QR Code beberapa detik setelah pembayaran QRIS / Virtual Account terverifikasi.
                                                        </span>
                                                    </div>
                                                    <input
                                                        type="checkbox"
                                                        checked={authUser.waReceiptNotification !== false}
                                                        onChange={(e) =>
                                                            setAuthUser({
                                                                ...authUser,
                                                                waReceiptNotification: e.target.checked
                                                            })
                                                        }
                                                        className="mt-1 h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                                                    />
                                                </label>

                                                <label className="flex items-start justify-between gap-4 p-4 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50/60 transition-colors">
                                                    <div>
                                                        <span className="text-sm font-bold text-slate-900 block">
                                                            Berlangganan Laporan Keuangan Bulanan (E-LPJ PDF)
                                                        </span>
                                                        <span className="text-xs text-slate-500 mt-0.5 block">
                                                            Kirimkan rekapitulasi pemasukan dan bukti nota belanja operasional panti setiap awal bulan ke email saya.
                                                        </span>
                                                    </div>
                                                    <input
                                                        type="checkbox"
                                                        checked={authUser.monthlyLpjEmail !== false}
                                                        onChange={(e) =>
                                                            setAuthUser({
                                                                ...authUser,
                                                                monthlyLpjEmail: e.target.checked
                                                            })
                                                        }
                                                        className="mt-1 h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                                                    />
                                                </label>
                                            </div>

                                            <div className="pt-4 border-t border-slate-100">
                                                <button type="submit" className="btn-primary">
                                                    Simpan Pengaturan Privasi
                                                </button>
                                            </div>
                                        </form>
                                    )}

                                    {/* TAB 3: RIWAYAT DONASI, WAKTU TUNGGU PAYMENT GATEWAY & E-KWITANSI */}
                                    {activeTab === 'history' && (
                                        <div className="space-y-6 animate-fade-up">
                                            <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                                <div>
                                                    <h2 className="text-lg font-bold text-slate-900">
                                                        Riwayat Donasi & Unduh E-Kwitansi Resmi
                                                    </h2>
                                                    <p className="text-xs text-slate-500 mt-0.5">
                                                        Batas waktu pembayaran Payment Gateway adalah <strong>15 menit</strong>. Transaksi yang melewati batas waktu akan otomatis dibatalkan. Donasi QRIS/transfer bank manual berstatus <strong>Menunggu Konfirmasi</strong> hingga diverifikasi admin.
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="overflow-x-auto">
                                                <table className="w-full text-left border-collapse">
                                                    <thead>
                                                        <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                                            <th className="py-3 pr-4">No. Referensi</th>
                                                            <th className="py-3 px-4">Tanggal</th>
                                                            <th className="py-3 px-4">Program Akad</th>
                                                            <th className="py-3 px-4">Nominal</th>
                                                            <th className="py-3 px-4">Metode</th>
                                                            <th className="py-3 px-4">Status & Waktu Bayar</th>
                                                            <th className="py-3 pl-4 text-right">Aksi / E-Kwitansi</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                                                        {historyList
                                                            .filter((item) => {
                                                                if (!authUser) return false;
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
                                                            .map((item) => {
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
                                                                            {!isPaid && !isFailed && isManual && (
                                                                                <span className="text-[10px] text-amber-700 font-medium">
                                                                                    Bukti transfer sedang diverifikasi admin
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    </td>
                                                                    <td className="py-3.5 pl-4 text-right">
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
                                                                            <div className="flex items-center justify-end gap-2">
                                                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                                                                                    Menunggu Verifikasi
                                                                                </span>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => handleManualCancelOrder(item.id)}
                                                                                    className="text-[11px] font-semibold text-red-600 hover:underline"
                                                                                >
                                                                                    Batalkan
                                                                                </button>
                                                                            </div>
                                                                        ) : (
                                                                            <div className="flex items-center justify-end gap-2">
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
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => handleManualCancelOrder(item.id)}
                                                                                    className="text-[11px] font-semibold text-red-600 hover:underline"
                                                                                >
                                                                                    Batalkan
                                                                                </button>
                                                                            </div>
                                                                        )}
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </main>

            <Footer />
            <DonationModal isOpen={isDonateOpen} setIsOpen={setIsDonateOpen} />
        </div>
    );
}
