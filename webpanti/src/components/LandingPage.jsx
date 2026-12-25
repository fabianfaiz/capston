import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import AuthGateModal, { isDonorLoggedIn } from './AuthGateModal';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Navbar from './Navbar';
import Hero from './Hero';
import AboutSection from './AboutSection';
import Contact from './Contact';
import Footer from './Footer';
import DonationModal from './DonationModal';
import IntroVideoOverlay from './IntroVideoOverlay';

gsap.registerPlugin(ScrollTrigger);

function LandingPage() {
    const mainRef = useRef(null);
    const navigate = useNavigate();
    const [showAuthGate, setShowAuthGate] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [initialDonation, setInitialDonation] = useState(null);
    const [showIntro, setShowIntro] = useState(() => {
        try {
            return sessionStorage.getItem('assholihin_show_intro') === '1';
        } catch {
            return false;
        }
    });

    const handleCloseIntro = () => {
        setShowIntro(false);
        try {
            sessionStorage.removeItem('assholihin_show_intro');
        } catch {
            // ignore
        }
    };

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

    useEffect(() => {
        // Tunggu intro video selesai agar animasi masuk terlihat
        if (showIntro) return undefined;
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;

        const ctx = gsap.context(() => {
            // 1) Navbar turun halus saat halaman dibuka
            gsap.from(document.querySelector('header'), { y: -70, opacity: 0, duration: 0.7, ease: 'power3.out' });

            const sections = gsap.utils.toArray('main section');
            sections.forEach((sec, index) => {
                const heads = sec.querySelectorAll('h1, h2');
                const lead = sec.querySelectorAll('h1 ~ p, h2 ~ p');

                if (index === 0) {
                    // Hero: teks masuk berurutan + parallax lembut
                    const heroItems = sec.querySelectorAll('h1, h1 ~ p, h1 ~ div, h1 ~ a, h1 ~ button');
                    gsap.from(heroItems, {
                        y: 40,
                        opacity: 0,
                        duration: 0.9,
                        stagger: 0.14,
                        ease: 'power3.out',
                        delay: 0.15
                    });
                    const heroImg = sec.querySelector('img');
                    if (heroImg) {
                        gsap.to(heroImg, {
                            yPercent: 8,
                            ease: 'none',
                            scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom top', scrub: true }
                        });
                    }
                    return;
                }

                // 3) Judul & paragraf pembuka section
                if (heads.length) {
                    gsap.from([...heads, ...lead], {
                        y: 34,
                        opacity: 0,
                        duration: 0.8,
                        stagger: 0.1,
                        ease: 'power3.out',
                        scrollTrigger: { trigger: sec, start: 'top 82%', once: true }
                    });
                }

                // 4) Kartu / item grid muncul berurutan (stagger) saat terlihat
                const cards = sec.querySelectorAll(
                    '.card-surface, [class*="grid"] > div, [class*="grid"] > article, [class*="grid"] > a'
                );
                if (cards.length) {
                    gsap.set(cards, { opacity: 0, y: 40, scale: 0.97 });
                    ScrollTrigger.batch(cards, {
                        start: 'top 92%',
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

            // 5) Gambar galeri: reveal dengan zoom-out halus
            gsap.utils.toArray('#gallery img').forEach((img) => {
                gsap.from(img, {
                    scale: 1.18,
                    duration: 1.1,
                    ease: 'power2.out',
                    scrollTrigger: { trigger: img, start: 'top 92%', once: true }
                });
            });
        }, mainRef);

        // Hitung ulang posisi setelah gambar/komponen lazy selesai dimuat
        const refresh = () => ScrollTrigger.refresh();
        window.addEventListener('load', refresh);
        const timer = setTimeout(refresh, 800);

        return () => {
            clearTimeout(timer);
            window.removeEventListener('load', refresh);
            ctx.revert();
        };
    }, [showIntro]);

    return (
        <div className="font-sans text-slate-800 bg-white min-h-screen flex flex-col">
            {showIntro && <IntroVideoOverlay onClose={handleCloseIntro} />}
            <Navbar onDonateClick={() => handleOpenDonate()} />

            <main ref={mainRef} className="flex-1">
                <Hero onDonateClick={(data) => handleOpenDonate(data)} />

                <AboutSection />

                <Contact />

                {/* Section Pengajuan Adopsi Anak Online (Paling Bawah Beranda) */}
                <section id="ajukan-adopsi" className="py-12 lg:py-16 bg-gradient-to-b from-white to-mint/40 border-t border-slate-200/70">
                    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div className="bg-white rounded-2xl border border-emerald-200/80 shadow-card p-6 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6">
                            <div className="space-y-2 text-center md:text-left">
                                <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-primary">
                                    Program Calon Orang Tua Angkat
                                </span>
                                <h2 className="text-xl sm:text-2xl font-heading font-bold text-slate-900">
                                    Ajukan Permohonan Adopsi Anak Secara Resmi
                                </h2>
                                <p className="text-xs sm:text-sm text-slate-600 max-w-xl leading-relaxed">
                                    Lengkapi formulir pengajuan adopsi online sesuai ketentuan PP No. 54 Tahun 2007. Tim kami akan meninjau kelayakan dan menghubungi Anda melalui WhatsApp.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    if (isDonorLoggedIn()) navigate('/pengajuan-adopsi');
                                    else setShowAuthGate(true);
                                }}
                                className="btn-primary text-sm py-3 px-6 shrink-0 whitespace-nowrap"
                            >
                                Ajukan Adopsi Sekarang
                            </button>
                        </div>
                    </div>
                </section>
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

export default LandingPage;
