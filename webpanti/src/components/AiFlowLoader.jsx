import { SparklesIcon } from '@heroicons/react/24/outline';

export default function AiFlowLoader({ title, subtitle }) {
    return (
        <div className="relative overflow-hidden rounded-xl py-16 px-6 text-center bg-gradient-to-b from-white via-emerald-50/30 to-white">
            <style>{`
                @keyframes flowWaveA {
                    0% { transform: translateX(0%) translateY(0px) scaleY(1); }
                    50% { transform: translateX(-18%) translateY(-6px) scaleY(1.08); }
                    100% { transform: translateX(0%) translateY(0px) scaleY(1); }
                }
                @keyframes flowWaveB {
                    0% { transform: translateX(-12%) translateY(4px) scaleY(1.05); }
                    50% { transform: translateX(10%) translateY(-5px) scaleY(0.95); }
                    100% { transform: translateX(-12%) translateY(4px) scaleY(1.05); }
                }
                @keyframes flowWaveC {
                    0% { transform: translateX(8%) translateY(-3px); }
                    50% { transform: translateX(-14%) translateY(6px); }
                    100% { transform: translateX(8%) translateY(-3px); }
                }
            `}</style>

            {/* Google Flow-style layered emerald waves */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden opacity-70">
                <svg
                    className="w-[150%] max-w-none h-48"
                    viewBox="0 0 1200 220"
                    fill="none"
                    preserveAspectRatio="none"
                    style={{ animation: 'flowWaveA 7s ease-in-out infinite' }}
                >
                    <defs>
                        <linearGradient id="emeraldFlow1" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#10b981" stopOpacity="0" />
                            <stop offset="30%" stopColor="#34d399" stopOpacity="0.32" />
                            <stop offset="65%" stopColor="#059669" stopOpacity="0.28" />
                            <stop offset="100%" stopColor="#0d9488" stopOpacity="0" />
                        </linearGradient>
                    </defs>
                    <path
                        d="M0 130 C 220 40, 420 200, 650 110 C 860 30, 1020 180, 1200 100 L 1200 220 L 0 220 Z"
                        fill="url(#emeraldFlow1)"
                    />
                </svg>

                <svg
                    className="absolute w-[150%] max-w-none h-48"
                    viewBox="0 0 1200 220"
                    fill="none"
                    preserveAspectRatio="none"
                    style={{ animation: 'flowWaveB 9s ease-in-out infinite' }}
                >
                    <defs>
                        <linearGradient id="emeraldFlow2" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#059669" stopOpacity="0" />
                            <stop offset="40%" stopColor="#10b981" stopOpacity="0.26" />
                            <stop offset="75%" stopColor="#2dd4bf" stopOpacity="0.24" />
                            <stop offset="100%" stopColor="#059669" stopOpacity="0" />
                        </linearGradient>
                    </defs>
                    <path
                        d="M0 100 C 260 190, 480 30, 740 130 C 940 200, 1080 60, 1200 120 L 1200 220 L 0 220 Z"
                        fill="url(#emeraldFlow2)"
                    />
                </svg>

                <svg
                    className="absolute w-[140%] max-w-none h-40"
                    viewBox="0 0 1200 200"
                    fill="none"
                    preserveAspectRatio="none"
                    style={{ animation: 'flowWaveC 6s ease-in-out infinite' }}
                >
                    <path
                        d="M0 115 C 280 55, 520 175, 800 95 C 980 45, 1100 140, 1200 100"
                        stroke="#059669"
                        strokeOpacity="0.35"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                    />
                </svg>
            </div>

            {/* Clean centered typography */}
            <div className="relative z-10 max-w-lg mx-auto space-y-2.5">
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/90 border border-emerald-200 shadow-sm text-primary mx-auto mb-1">
                    <SparklesIcon className="w-5 h-5 animate-pulse" />
                </div>
                <p className="text-sm sm:text-base font-semibold text-slate-800 tracking-tight">
                    {title}
                </p>
                <p className="text-xs sm:text-sm text-slate-500">
                    {subtitle}
                </p>
            </div>
        </div>
    );
}
