import { useEffect, useRef, useState } from 'react';

function formatCompactIDR(val) {
    const abs = Math.abs(val);
    const sign = val < 0 ? '-' : '';
    if (abs >= 1_000_000_000_000) {
        return `${sign}Rp ${(abs / 1_000_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} T`;
    }
    if (abs >= 1_000_000_000) {
        return `${sign}Rp ${(abs / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} M`;
    }
    return `${sign}Rp ${Math.round(abs).toLocaleString('id-ID')}`;
}

export default function CountUp({
    target = 0,
    duration = 1400,
    isCurrency = false,
    prefix = '',
    suffix = '',
    className = ''
}) {
    const ref = useRef(null);
    const [n, setN] = useState(0);
    const numTarget = Number(target) || 0;

    useEffect(() => {
        const el = ref.current;
        if (!el) return undefined;

        let rafId = 0;
        const obs = new IntersectionObserver(
            ([entry]) => {
                if (!entry.isIntersecting) return;
                obs.disconnect();
                const t0 = performance.now();
                const step = (t) => {
                    const p = Math.min((t - t0) / duration, 1);
                    setN(Math.round(numTarget * (1 - Math.pow(1 - p, 3))));
                    if (p < 1) rafId = requestAnimationFrame(step);
                };
                rafId = requestAnimationFrame(step);
            },
            { threshold: 0.25 }
        );

        obs.observe(el);
        return () => {
            obs.disconnect();
            if (rafId) cancelAnimationFrame(rafId);
        };
    }, [numTarget, duration]);

    const fullTitle = isCurrency
        ? `Rp ${Math.round(numTarget).toLocaleString('id-ID')}`
        : `${prefix}${Math.round(numTarget).toLocaleString('id-ID')}${suffix}`;

    const display = isCurrency
        ? formatCompactIDR(n)
        : `${prefix}${n.toLocaleString('id-ID')}${suffix}`;

    return (
        <span
            ref={ref}
            title={fullTitle}
            className={`tabular-nums truncate block max-w-full ${className}`.trim()}
        >
            {display}
        </span>
    );
}
