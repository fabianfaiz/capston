import { getSessionItem } from '../lib/session';
import { useNavigate } from 'react-router-dom';
import { LockClosedIcon, XMarkIcon } from '@heroicons/react/24/outline';

export function isDonorLoggedIn() {
    try {
        return !!getSessionItem('assholihin_auth_session');
    } catch {
        return false;
    }
}

export default function AuthGateModal({ open, onClose }) {
    const navigate = useNavigate();
    if (!open) return null;

    return (
        <div
            className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="relative w-full max-w-sm bg-white rounded-2xl shadow-elevated border border-slate-200 p-6 text-center animate-fade-up"
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Tutup"
                    className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                    <XMarkIcon className="w-4 h-4" />
                </button>
                <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 text-primary flex items-center justify-center mb-3">
                    <LockClosedIcon className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-heading font-bold text-slate-900">Sudah punya akun?</h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                    Kalau belum, yuk daftar! Fitur ini hanya bisa diakses oleh pengguna yang sudah terdaftar.
                </p>
                <div className="mt-5 grid grid-cols-2 gap-2.5">
                    <button
                        type="button"
                        onClick={() => {
                            onClose();
                            navigate('/portal-donatur');
                        }}
                        className="btn-outline justify-center py-2.5 text-sm"
                    >
                        Masuk
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            onClose();
                            navigate('/portal-donatur?mode=register');
                        }}
                        className="btn-primary justify-center py-2.5 text-sm"
                    >
                        Daftar
                    </button>
                </div>
            </div>
        </div>
    );
}
