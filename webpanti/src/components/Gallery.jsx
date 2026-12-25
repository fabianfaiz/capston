import { useState, useEffect } from 'react';
import GalleryModal from './GalleryModal';
import { readGallery, subscribeData } from '../lib/appData';

export default function Gallery() {
    // Sumber data sama dengan menu Galeri Kegiatan di Dashboard Admin
    const [gallery, setGallery] = useState(() => readGallery());
    const [selectedCategory, setSelectedCategory] = useState('Semua');
    const [selectedItem, setSelectedItem] = useState(null);

    useEffect(() => {
        const fetchGallery = () => setGallery(readGallery());
        fetchGallery();
        return subscribeData(fetchGallery);
    }, []);

    const categories = ['Semua', ...Array.from(new Set(gallery.map((item) => item.category).filter(Boolean)))];

    const filteredGallery =
        selectedCategory === 'Semua'
            ? gallery
            : gallery.filter((item) => item.category === selectedCategory);

    return (
        <section id="gallery" className="py-16 lg:py-24 bg-surface border-b border-slate-200/70">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
                    <div className="max-w-2xl">
                        <span className="text-xs font-bold uppercase tracking-wider text-primary">
                            Berita & Galeri Kegiatan Asrama
                        </span>
                        <h2 className="text-2xl sm:text-3xl font-heading font-bold text-slate-900 mt-1">
                            Dokumentasi Penyaluran & Aktivitas Santri
                        </h2>
                        <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">
                            Rekam jejak nyata penyaluran amanah donatur dalam kegiatan pendidikan, pemenuhan gizi, dan pembinaan karakter anak asuh Panti Asuhan As-Sholihin.
                        </p>
                    </div>
                </div>

                {/* Filter Kategori ala PondokYatim.or.id */}
                <div className="flex flex-wrap items-center gap-2 mb-8">
                    {categories.map((cat) => (
                        <button
                            key={cat}
                            type="button"
                            onClick={() => setSelectedCategory(cat)}
                            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                                selectedCategory === cat
                                    ? 'bg-primary text-white shadow-2xs'
                                    : 'bg-white text-slate-600 border border-slate-200 hover:border-primary/40 hover:text-slate-900'
                            }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredGallery.slice(0, 6).map((item) => (
                        <div
                            key={item.id}
                            onClick={() => setSelectedItem(item)}
                            className="card-surface overflow-hidden group cursor-pointer flex flex-col justify-between bg-white hover:border-primary/40 hover:shadow-card-hover transition-all"
                        >
                            <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                                <img
                                    src={item.image_url}
                                    alt={item.title}
                                    onError={(e) => {
                                        e.currentTarget.src = `${import.meta.env.BASE_URL}img/hero-bg.jpg`;
                                    }}
                                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                />
                            </div>
                            <div className="p-5 flex-1 flex flex-col justify-between">
                                <div>
                                    {item.date && (
                                        <span className="text-[11px] font-medium text-slate-400 block mb-1">
                                            {item.date} • Asrama Candimulyo Jombang
                                        </span>
                                    )}
                                    <h3 className="text-base font-bold text-slate-900 group-hover:text-primary transition-colors line-clamp-2">
                                        {item.title}
                                    </h3>
                                    <p className="text-xs text-slate-600 mt-1.5 line-clamp-2 leading-relaxed">
                                        {item.description}
                                    </p>
                                </div>
                                <span className="text-xs font-semibold text-primary mt-4 inline-block">
                                    Lihat Detail Dokumentasi →
                                </span>
                            </div>
                        </div>
                    ))}
                </div>

                <GalleryModal
                    isOpen={!!selectedItem}
                    onClose={() => setSelectedItem(null)}
                    item={selectedItem}
                />
            </div>
        </section>
    );
}
