import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircleIcon, XMarkIcon } from '@heroicons/react/24/solid';

export default function DynamicIslandToast({ message, onClose }) {
    if (typeof document === 'undefined') return null;

    return createPortal(
        <div className="fixed top-0 left-1/2 -translate-x-1/2 z-[10001] pointer-events-none flex justify-center">
            <AnimatePresence>
                {message && (
                    <motion.div
                        initial={{ y: '-100%', opacity: 0.85 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: '-100%', opacity: 0.85 }}
                        transition={{
                            duration: 0.4,
                            ease: [0.22, 1, 0.36, 1]
                        }}
                        className="pointer-events-auto relative bg-[#064e3b] text-white shadow-[0_14px_34px_rgba(6,78,59,0.32)] px-5 pt-2.5 pb-3.5 rounded-b-[26px] min-w-[290px] max-w-md flex items-center gap-3"
                    >
                        {/* Concave notch ears menyambung rapat tanpa celah ke tepi atas */}
                        <svg
                            className="absolute top-0 -left-[15px] w-4 h-4 text-[#064e3b] pointer-events-none"
                            viewBox="0 0 16 16"
                            fill="currentColor"
                        >
                            <path d="M16 0H0C8.837 0 16 7.163 16 16V0Z" />
                        </svg>
                        <svg
                            className="absolute top-0 -right-[15px] w-4 h-4 text-[#064e3b] pointer-events-none"
                            viewBox="0 0 16 16"
                            fill="currentColor"
                        >
                            <path d="M0 0H16C7.163 0 0 7.163 0 16V0Z" />
                        </svg>

                        <span className="w-7 h-7 rounded-full bg-emerald-400/20 border border-emerald-300/35 flex items-center justify-center shrink-0">
                            <CheckCircleIcon className="w-4 h-4 text-emerald-300" />
                        </span>

                        <div className="flex-1 min-w-0 pr-1 text-left">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-300 leading-none mb-0.5">
                                Notifikasi
                            </span>
                            <span className="block text-xs sm:text-sm font-medium tracking-tight text-white leading-snug">
                                {message}
                            </span>
                        </div>

                        {onClose && (
                            <button
                                type="button"
                                onClick={onClose}
                                aria-label="Tutup notifikasi"
                                className="p-1.5 rounded-full text-emerald-200 hover:text-white hover:bg-white/10 transition-colors shrink-0"
                            >
                                <XMarkIcon className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>,
        document.body
    );
}
