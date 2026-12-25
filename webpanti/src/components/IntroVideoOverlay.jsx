import { useEffect, useRef, useState } from 'react';

export default function IntroVideoOverlay({ onClose }) {
    const videoRef = useRef(null);
    const [isPortrait, setIsPortrait] = useState(
        typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
    );

    useEffect(() => {
        const handleResize = () => {
            setIsPortrait(window.innerHeight > window.innerWidth);
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const videoSrc = isPortrait
        ? `${import.meta.env.BASE_URL}gallery/video/potrait.mp4`
        : `${import.meta.env.BASE_URL}gallery/video/lanskap.mp4`;

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;
        video.muted = true;
        video.play().catch(() => {});
    }, [videoSrc]);

    return (
        <div className="fixed inset-0 z-[9999] w-screen h-screen bg-black flex items-center justify-center overflow-hidden">
            <video
                ref={videoRef}
                key={videoSrc}
                src={videoSrc}
                autoPlay
                muted
                playsInline
                preload="auto"
                onCanPlay={(e) => {
                    e.currentTarget.muted = true;
                    e.currentTarget.play().catch(() => {});
                }}
                onEnded={onClose}
                className="w-full h-full object-cover"
            />
        </div>
    );
}
