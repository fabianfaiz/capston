import { getSessionItem } from '../lib/session';
import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
    Bars3Icon,
    XMarkIcon,
    UserCircleIcon,
    HeartIcon
} from '@heroicons/react/24/outline';
import clsx from 'clsx';

export default function Navbar({ onDonateClick }) {
    const [isOpen, setIsOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const [loggedUser, setLoggedUser] = useState(null);
    const location = useLocation();
    const isHome = location.pathname === '/';

    useEffect(() => {
        const handleScroll = () => {
            setScrolled(window.scrollY > 15);
        };
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    useEffect(() => {
        const checkAuth = () => {
            try {
                const raw = getSessionItem('assholihin_auth_session');
                setLoggedUser(raw ? JSON.parse(raw) : null);
            } catch {
                setLoggedUser(null);
            }
        };
        checkAuth();
        window.addEventListener('storage', checkAuth);
        window.addEventListener('assholihin-auth-change', checkAuth);
        return () => {
            window.removeEventListener('storage', checkAuth);
            window.removeEventListener('assholihin-auth-change', checkAuth);
        };
    }, [location.pathname]);

    const navLinks = [
        { name: 'Beranda', to: '/' },
        { name: 'Program', to: '/program' },
        { name: 'Transparansi', to: '/transparansi' },
        { name: 'Galeri', to: '/galeri' },
        ...(loggedUser ? [{ name: 'Riwayat', to: '/riwayat' }] : [])
    ];

    return (
        <header className="sticky top-0 w-full z-50 animate-nav-fade">
            <nav
                className={clsx(
                    'w-full border-b',
                    scrolled
                        ? 'bg-white/95 backdrop-blur-md border-slate-200/80 shadow-xs py-2.5'
                        : 'bg-white border-slate-100 py-3'
                )}
            >
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex justify-between items-center">
                    {/* Brand Identity */}
                    <Link to="/" className="flex items-center gap-2.5 group shrink-0">
                        <img
                            src={`${import.meta.env.BASE_URL}img/logo.png`}
                            alt="Logo Yayasan Assholihin"
                            className="h-10 w-10 rounded-lg object-contain border border-slate-200/60 p-0.5 bg-white"
                        />
                        <div className="flex flex-col">
                            <span className="font-heading font-bold text-base text-slate-900 tracking-tight leading-tight group-hover:text-primary transition-colors">
                                As-Sholihin
                            </span>
                            <span className="text-[11px] text-slate-500 font-medium">
                                Candimulyo Jombang
                            </span>
                        </div>
                    </Link>

                    {/* 4 Core Links Only */}
                    <div className="hidden md:flex items-center gap-2">
                        {navLinks.map((link) => {
                            const active =
                                link.to.includes('?')
                                    ? `${location.pathname}${location.search}` === link.to
                                    : location.pathname === link.to;
                            return (
                                <Link
                                    key={link.name}
                                    to={link.to}
                                    className={clsx(
                                        'px-3.5 py-1.5 rounded-lg text-sm font-semibold border transition-all',
                                        active
                                            ? 'bg-primary text-white border-slate-900 shadow-sm'
                                            : 'border-transparent text-slate-600 hover:bg-slate-50 hover:text-primary'
                                    )}
                                >
                                    {link.name}
                                </Link>
                            );
                        })}
                    </div>

                    {/* Action Buttons */}
                    <div className="hidden md:flex items-center gap-2.5">
                        {loggedUser ? (
                            <Link
                                to="/portal-donatur"
                                title="Profil Saya"
                                className="inline-flex items-center gap-2.5 pr-3 pl-1 py-1 rounded-full border border-slate-200/80 bg-white hover:bg-slate-50 shadow-xs transition-all"
                            >
                                <span className="relative inline-flex w-8 h-8 rounded-full p-0.5 bg-gradient-to-br from-emerald-400 to-emerald-700 shrink-0">
                                    {loggedUser.avatarUrl ? (
                                        <img
                                            src={loggedUser.avatarUrl}
                                            alt="Foto profil"
                                            className="w-full h-full rounded-full object-cover border-2 border-white"
                                        />
                                    ) : (
                                        <span className="w-full h-full rounded-full border-2 border-white bg-emerald-50 flex items-center justify-center">
                                            <UserCircleIcon className="w-5 h-5 text-primary" />
                                        </span>
                                    )}
                                </span>
                                <span className="text-xs font-semibold text-slate-700 max-w-[140px] truncate">
                                    {loggedUser.name || loggedUser.nama || loggedUser.email || 'Profil Saya'}
                                </span>
                            </Link>
                        ) : (
                            <Link
                                to="/portal-donatur?mode=register"
                                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 transition-all hover:-translate-y-0.5"
                            >
                                <UserCircleIcon className="w-4 h-4 text-primary" />
                                <span>Daftar</span>
                            </Link>
                        )}
                    </div>

                    {/* Mobile Menu Trigger */}
                    <button
                        onClick={() => setIsOpen(!isOpen)}
                        className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                        aria-label="Toggle Menu"
                    >
                        {isOpen ? <XMarkIcon className="h-6 w-6" /> : <Bars3Icon className="h-6 w-6" />}
                    </button>
                </div>

                {/* Mobile Dropdown */}
                {isOpen && (
                    <div className="md:hidden bg-white border-b border-slate-200 px-4 pt-2 pb-5 space-y-3">
                        <div className="flex flex-col space-y-1">
                            {navLinks.map((link) => {
                                const active =
                                    link.to.includes('?')
                                        ? `${location.pathname}${location.search}` === link.to
                                        : location.pathname === link.to;
                                return (
                                    <Link
                                        key={link.name}
                                        to={link.to}
                                        className={clsx(
                                            'px-3 py-2 rounded-lg text-sm font-semibold',
                                            active
                                                ? 'bg-primary text-white border border-slate-900 shadow-sm'
                                                : 'text-slate-700 hover:bg-slate-50 hover:text-primary'
                                        )}
                                        onClick={() => setIsOpen(false)}
                                    >
                                        {link.name}
                                    </Link>
                                );
                            })}
                        </div>
                        <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
                            <Link
                                to="/portal-donatur"
                                onClick={() => setIsOpen(false)}
                                className="btn-outline w-full justify-center py-2 text-xs"
                            >
                                {loggedUser?.avatarUrl ? (
                                    <span className="w-8 h-8 rounded-full p-0.5 bg-gradient-to-br from-emerald-400 to-emerald-700 inline-flex">
                                        <img
                                            src={loggedUser.avatarUrl}
                                            alt="Foto profil"
                                            className="w-full h-full rounded-full object-cover border-2 border-white"
                                        />
                                    </span>
                                ) : (
                                    <UserCircleIcon className="w-5 h-5 text-primary" />
                                )}
                                {!loggedUser && <span>Daftar</span>}
                                {loggedUser && <span>Profil Saya</span>}
                            </Link>
                            <button
                                className="btn-primary w-full justify-center py-2.5 text-xs"
                                onClick={() => {
                                    setIsOpen(false);
                                    if (onDonateClick) onDonateClick();
                                }}
                            >
                                <HeartIcon className="w-4 h-4" />
                                <span>Donasi Sekarang</span>
                            </button>
                        </div>
                    </div>
                )}
            </nav>
        </header>
    );
}
