// ============================================================================
// Penilaian & pencocokan adopsi (dipakai bersama admin dan halaman publik).
// - evaluateChildAdoptionAI : skor kelayakan anak (rule-based, total 100%).
// - evaluateCotaCompatibility : skor kelayakan Calon Orang Tua Angkat (100%).
// - matchChildrenForApplication : rekomendasi anak layak adopsi untuk satu
//   pengajuan COTA berdasarkan preferensi (usia, jenis kelamin, status) dan
//   identitas anak bila diisi. Tidak menampilkan nama anak ke publik.
// ============================================================================

export const ADOPTION_ELIGIBLE_THRESHOLD = 75;

/**
 * Bobot penilaian kelayakan adopsi anak — total maksimum 100%.
 * Tidak ada nilai dasar (+50) dan tidak ada bobot minus; kriteria yang
 * tidak terpenuhi bernilai 0.
 */
export const BOBOT_ADOPSI_ANAK = {
    waliTanpaWali: 35, // Yatim piatu & tanpa wali/kerabat
    waliKerabat: 20, // Yatim piatu namun masih ada kerabat jauh
    usiaDini: 30, // <= 6 tahun
    usiaSekolah: 20, // 7 - 12 tahun
    dokumenLengkap: 20,
    dokumenSebagian: 10,
    psikologisStabil: 15
};

export function evaluateChildAdoptionAI(child = {}) {
    let score = 0;
    const findings = [];
    const age = Number(child.usia || 10);
    const kategori = child.kategori || 'Yatim';
    const wali = child.statusWali || 'Masih Ada Wali / Kerabat';
    const dokumen = child.dokumenHukum || 'Sebagian (KK / Akta)';
    const psikologis = child.kondisiPsikologis || 'Stabil & Siap Adaptasi';
    const riwayatLatar =
        child.latarBelakang ||
        'Anak masuk ke panti karena keterbatasan ekonomi keluarga dan membutuhkan jaminan pendidikan.';

    // 1. Analisis Status Wali & Nasab Keluarga (maks. 35%)
    if (kategori === 'Yatim Piatu' && wali.includes('Tanpa Wali')) {
        score += BOBOT_ADOPSI_ANAK.waliTanpaWali;
        findings.push(
            'Status Yatim Piatu tanpa wali kerabat aktif: Memenuhi syarat prioritas perlindungan keluarga pengganti.'
        );
    } else if (kategori === 'Yatim Piatu') {
        score += BOBOT_ADOPSI_ANAK.waliKerabat;
        findings.push(
            'Status Yatim Piatu namun masih tercatat memiliki kerabat jauh: Memerlukan surat persetujuan pelepasan wali sebelum adopsi.'
        );
    } else if (kategori === 'Dhuafa' || wali.includes('Orang Tua Kandung')) {
        // Tidak ada pengurangan skor (0 poin) — diarahkan ke skema Orang Tua Asuh.
        findings.push(
            'Masih memiliki orang tua/wali kandung: Berdasarkan PP 54/2007 & perlindungan nasab, tidak direkomendasikan putus hubungan keluarga (adopsi), melainkan lewat skema Orang Tua Asuh (Beasiswa).'
        );
    } else {
        findings.push(
            `Kategori ${kategori} (${wali}): Masih memiliki ikatan keluarga kandung yang sah.`
        );
    }

    // 2. Analisis Usia Anak (PP No. 54 Tahun 2007: Prioritas < 6 thn, 6-12 thn, > 12 thn) (maks. 30%)
    if (age <= 6) {
        score += BOBOT_ADOPSI_ANAK.usiaDini;
        findings.push(
            `Usia ${age} tahun (Balita/Anak Dini): Sangat ideal untuk adaptasi psikologis pengangkatan anak resmi.`
        );
    } else if (age <= 12) {
        score += BOBOT_ADOPSI_ANAK.usiaSekolah;
        findings.push(
            `Usia ${age} tahun (Usia Sekolah Dasar): Memenuhi kriteria adopsi dengan pendampingan Pekerja Sosial.`
        );
    } else {
        findings.push(
            `Usia ${age} tahun (Remaja SMP/SMA): Anak sudah mandiri di asrama, lebih tepat difokuskan pada Beasiswa Pendidikan & Tahfidz daripada adopsi.`
        );
    }

    // 3. Analisis Dokumen Hukum & Berita Acara Dinsos (maks. 20%)
    if (dokumen.includes('Lengkap')) {
        score += BOBOT_ADOPSI_ANAK.dokumenLengkap;
        findings.push(
            'Dokumen Hukum Lengkap (Akta Kelahiran, Berita Acara Dinsos & Surat Penyerahan Resmi tersedia).'
        );
    } else if (dokumen.includes('Belum') || dokumen.includes('Sengketa')) {
        findings.push(
            'Dokumen Hukum Belum Lengkap / Dalam Penelusuran Keluarga: Secara legal belum dapat diajukan ke Sidang PIPA Dinsos.'
        );
    } else {
        score += BOBOT_ADOPSI_ANAK.dokumenSebagian;
        findings.push(
            'Dokumen Administrasi Dasar tersedia (KK/Akta), namun belum ada Berita Acara Pelepasan Wali untuk adopsi pengadilan.'
        );
    }

    // 4. Analisis Psikologis & Kesiapan Emosi (maks. 15%)
    if (psikologis.includes('Stabil')) {
        score += BOBOT_ADOPSI_ANAK.psikologisStabil;
        findings.push('Asesmen Psikologis: Emosi anak stabil dan terbuka terhadap lingkungan keluarga baru.');
    } else if (psikologis.includes('Trauma') || psikologis.includes('Konseling')) {
        findings.push(
            'Asesmen Psikologis: Anak masih dalam tahap pemulihan trauma/konseling, wajib tetap dalam pengawasan pengasuh asrama.'
        );
    } else {
        findings.push(
            'Asesmen Psikologis: Anak lebih nyaman tinggal bersama teman sebaya di asrama panti.'
        );
    }

    // Total bobot maksimum = 35 + 30 + 20 + 15 = 100
    const finalScore = Math.max(0, Math.min(100, score));

    let verdict = 'TIDAK LAYAK ADOPSI (FOKUS ASRAMA)';
    let badgeColor = 'bg-red-50 text-red-700 border-red-200';
    let recommendation =
        'Anak wajib tetap diasuh di dalam asrama Panti Asuhan As-Sholihin dan tidak dibuka untuk pengajuan adopsi COTA.';

    if (finalScore >= ADOPTION_ELIGIBLE_THRESHOLD) {
        verdict = 'LAYAK DIADOPSI (REKOMENDASI COTA)';
        badgeColor = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        recommendation =
            'Memenuhi syarat kelayakan PP No. 54/2007. Dapat dilanjutkan ke tahap verifikasi Calon Orang Tua Angkat, Home Visit Pekerja Sosial, dan Sidang Tim PIPA Dinsos.';
    } else if (finalScore >= 45) {
        verdict = 'DIALIHKAN KE ORANG TUA ASUH (FOSTER)';
        badgeColor = 'bg-amber-50 text-amber-800 border-amber-200';
        recommendation =
            'Tidak direkomendasikan untuk adopsi putus wali. Sangat direkomendasikan untuk Program Orang Tua Asuh (Kafalah SPP & Biaya Hidup Bulanan).';
    }

    return {
        score: finalScore,
        verdict,
        badgeColor,
        recommendation,
        findings,
        riwayatLatar
    };
}

/**
 * Rubrik kelayakan COTA: total bobot 100%, tanpa nilai dasar +50 & tanpa minus.
 * Usia ideal 30, pernikahan >= 5 tahun 30, penghasilan mampu 20, dokumen lengkap 20.
 */
export function evaluateCotaCompatibility(app = {}) {
    let score = 0;
    const age = Number(app.usia || 30);
    if (age >= 30 && age <= 55) score += 30;
    if ((app.statusNikah || '').includes('>= 5')) score += 30;
    if ((app.penghasilan || '').includes('7.500') || (app.penghasilan || '').includes('> Rp 15')) score += 20;
    if ((app.kesiapanDokumen || '').includes('Lengkap')) score += 20;

    return Math.max(0, Math.min(100, score));
}

function normalizeText(value) {
    return String(value || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

function isNoPreference(value) {
    const s = normalizeText(value);
    return (
        !s ||
        s === 'semua' ||
        s === 'semua status' ||
        s === 'semua usia' ||
        s === 'semua jenis kelamin' ||
        s.includes('tidak ada preferensi')
    );
}

function parseAgeRange(app) {
    const pref = normalizeText(app?.prefUsiaAnak || app?.usiaAnak || '');
    if (!pref || isNoPreference(pref)) return null;
    if (pref.includes('lainnya')) {
        const custom = String(app?.usiaAnakCustom || '').match(/\d+/);
        if (custom) {
            const n = Number(custom[0]);
            return [n, n];
        }
        return null;
    }
    if (pref.includes('bawah') || pref.includes('kurang dari') || pref.includes('sampai dengan')) {
        const nums = pref.match(/\d+/);
        if (nums) return [0, Number(nums[0])];
    }
    const nums = pref.match(/\d+/g) || [];
    if (nums.length >= 2) return [Number(nums[0]), Number(nums[1])];
    if (nums.length === 1) return [0, Number(nums[0])];
    return null;
}

/**
 * Rekomendasi anak untuk satu pengajuan COTA.
 * Hanya anak dengan skor kelayakan >= 75 yang dipertimbangkan.
 * Mengembalikan array terurut: { child, assessment, matchScore, reasons }.
 */
export function matchChildrenForApplication(app, anakList) {
    const list = Array.isArray(anakList) ? anakList : [];
    const eligible = list
        .map((child) => ({ child, assessment: evaluateChildAdoptionAI(child) }))
        .filter((item) => item.assessment.score >= ADOPTION_ELIGIBLE_THRESHOLD);

    const typedName = normalizeText(app?.namaAnak);
    const prefJk = isNoPreference(app?.prefJkAnak) ? '' : normalizeText(app?.prefJkAnak);
    const prefStatus = isNoPreference(app?.prefStatusAnak || app?.statusAnak)
        ? ''
        : normalizeText(app?.prefStatusAnak || app?.statusAnak);
    const ageRange = parseAgeRange(app || {});
    const hasPreference = Boolean(typedName || prefJk || prefStatus || ageRange);

    const scored = eligible.map(({ child, assessment }) => {
        if (!hasPreference) {
            return {
                child,
                assessment,
                matchScore: 100,
                reasons: [
                    'Tidak ada preferensi khusus; seluruh anak dengan skor kelayakan ≥ 75 dipertimbangkan.'
                ]
            };
        }

        const reasons = [];
        let earned = 0;
        let total = 0;

        // Nama anak (hanya bila diisi, mis. data lama atau pengajuan manual admin)
        if (typedName) {
            total += 40;
            const childName = normalizeText(child.nama);
            if (childName && childName === typedName) {
                earned += 40;
                reasons.push('Nama anak sama persis');
            } else if (childName && (childName.includes(typedName) || typedName.includes(childName))) {
                earned += 25;
                reasons.push('Nama anak mendekati');
            }
        }

        // Jenis kelamin
        if (prefJk) {
            total += 25;
            const childJk = normalizeText(child.jk);
            const matched =
                childJk &&
                (childJk === prefJk || childJk.includes(prefJk) || prefJk.includes(childJk));
            if (matched) {
                earned += 25;
                reasons.push('Jenis kelamin sesuai preferensi');
            }
        }

        // Rentang usia
        if (ageRange) {
            total += 25;
            const age = Number(child.usia || 0);
            if (age >= ageRange[0] && age <= ageRange[1]) {
                earned += 25;
                reasons.push(`Usia ${age} tahun sesuai rentang preferensi`);
            }
        }

        // Status/kategori anak
        if (prefStatus) {
            total += 10;
            const childKategori = normalizeText(child.kategori);
            if (childKategori && childKategori === prefStatus) {
                earned += 10;
                reasons.push('Status/kategori anak sesuai preferensi');
            }
        }

        const matchScore = total > 0 ? Math.round((earned / total) * 100) : 0;
        if (reasons.length === 0) {
            reasons.push('Belum ada kriteria preferensi yang cocok');
        }
        return { child, assessment, matchScore, reasons };
    });

    return scored.sort((a, b) => {
        if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
        if (b.assessment.score !== a.assessment.score) return b.assessment.score - a.assessment.score;
        return Number(a.child.usia || 0) - Number(b.child.usia || 0);
    });
}
