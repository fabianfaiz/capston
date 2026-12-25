import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Navbar from './Navbar';
import Footer from './Footer';
import AuthGateModal, { isDonorLoggedIn } from './AuthGateModal';
import DonationModal from './DonationModal';

gsap.registerPlugin(ScrollTrigger);

export default function PageLayout({ children }) {
    const mainRef = useRef(null);
    const { pathname } = useLocation();
    const [showAuthGate, setShowAuthGate] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [initialDonation, setInitialDonation] = useState(null);

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'instant' });
    }, [pathname]);

    useEffect(() => {
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;

        const ctx = gsap.context(() => {
            const sections = gsap.utils.toArray('main section');
            sections.forEach((sec) => {
                const heads = sec.querySelectorAll('h1, h2');
                const lead = sec.querySelectorAll('h1 ~ p, h2 ~ p');

                if (heads.length) {
                    gsap.from([...heads, ...lead], {
                        y: 34,
                        opacity: 0,
                        duration: 0.8,
                        stagger: 0.1,
                        ease: 'power3.out',
                        scrollTrigger: { trigger: sec, start: 'top 88%', once: true }
                    });
                }

                const cards = sec.querySelectorAll(
                    '.card-surface, [class*="grid"] > div, [class*="grid"] > article, [class*="grid"] > a'
                );
                if (cards.length) {
                    gsap.set(cards, { opacity: 0, y: 40, scale: 0.97 });
                    ScrollTrigger.batch(cards, {
                        start: 'top 94%',
                        once: true,
                        onEnter: (batch) =>
                            gsap.to(batch, {
                                opacity: 1,
                                y: 0,
                                scale: 1,
                                duration: 0.7,
                                stagger: 0.12,
                                ease: 'back.out(1.3)',
                                overwrite: true,
                                clearProps: 'transform'
                            })
                    });
                }
            });

            gsap.utils.toArray('#gallery img').forEach((img) => {
                gsap.from(img, {
                    scale: 1.15,
                    duration: 1.0,
                    ease: 'power2.out',
                    scrollTrigger: { trigger: img, start: 'top 94%', once: true }
                });
            });
        }, mainRef);

        const timer = setTimeout(() => ScrollTrigger.refresh(), 500);
        return () => {
            clearTimeout(timer);
            ctx.revert();
        };
    }, [pathname]);

    const handleOpenDonate = (presetData = null) => {
        if (!isDonorLoggedIn()) {
            setShowAuthGate(true);
            return;
        }
        if (presetData && (presetData.amount || presetData.program)) {
            setInitialDonation(presetData);
        } else {
            setInitialDonation(null);
        }
        setIsModalOpen(true);
    };

    const handleRequireAuth = () => setShowAuthGate(true);

    return (
        <div className="font-sans text-slate-800 bg-white min-h-screen flex flex-col">
            <Navbar onDonateClick={() => handleOpenDonate()} />

            <main ref={mainRef} className="flex-1">
                {typeof children === 'function'
                    ? children({ onDonateClick: handleOpenDonate, onRequireAuth: handleRequireAuth })
                    : children}
            </main>

            <Footer />

            <AuthGateModal open={showAuthGate} onClose={() => setShowAuthGate(false)} />

            <DonationModal
                isOpen={isModalOpen}
                setIsOpen={setIsModalOpen}
                initialData={initialDonation}
            />
        </div>
    );
}
