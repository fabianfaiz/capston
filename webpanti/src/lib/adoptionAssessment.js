// ============================================================================
// Penilaian & pencocokan adopsi (dipakai bersama admin dan halaman publik).
// - evaluateChildAdoptionAI : skor kelayakan anak (rule-based, total 100%).
// - evaluateCotaCompatibility : skor kelayakan Calon Orang Tua Angkat (100%).
// - matchChildrenForApplication : rekomendasi anak layak adopsi untuk satu
//   pengajuan COTA berdasarkan preferensi (usia, jenis kelamin, status) dan
//   identitas anak bila diisi. Tidak menampilkan nama anak ke publik.
// ============================================================================

import { ADOPTION_DOCUMENTS } from './adoptionDocs.js';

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
 * ============================================================================
 * RUBRIK KELAYAKAN CALON ORANG TUA ANGKAT (COTA) — 100% ATURAN DETERMINISTIK
 * ============================================================================
 * Seluruh poin dihitung dari field yang benar-benar diisi pemohon pada
 * formulir publik (/pengajuan-adopsi). Tidak ada model AI, tidak ada nilai
 * dasar, tidak ada pengurangan, dan tidak ada field yang dikarang sistem
 * (agama, jumlah anak, kesehatan, SKCK, dsb. tidak dinilai karena tidak ada
 * di formulir publik).
 *
 * Total bobot = 100%:
 *   - Usia pemohon               30%  (WAJIB 30–55 tahun; di luar itu 0 poin)
 *   - Status pernikahan          30%  (WAJIB menikah >= 5 tahun; lainnya 0 poin)
 *   - Kelengkapan dokumen unggah 26%  (proporsional berkas unik / 6)
 *   - Penghasilan bulanan         7%  (>= Rp 7.500.000; menengah = separuh)
 *   - Tempat tinggal              4%
 *   - Pekerjaan                   3%
 *
 * Ambang keputusan: skor >= 75% => DITERIMA, skor < 75% => DITOLAK.
 * Syarat kritis (usia & status pernikahan) bersifat mutlak: jika salah satu
 * gagal, skor maksimum = 40% sehingga tidak mungkin mencapai ambang 75%.
 * Dokumen dihitung hanya dari berkas unik (duplikat tidak dihitung).
 * Keputusan dihitung ulang di server (lihat api/adoption.js) dan tidak dapat
 * dimanipulasi dari sisi klien.
 */
export const BOBOT_KELAYAKAN_COTA = {
    usia: 30,
    statusNikah: 30,
    penghasilan: 7,
    dokumen: 26,
    tempatTinggal: 4,
    pekerjaan: 3
};

export const STATUS_NIKAH_COTA_OPTIONS = [
    'Menikah (>= 5 Tahun)',
    'Menikah (< 5 Tahun)',
    'Belum Menikah / Lajang',
    'Janda / Duda (Orang Tua Tunggal)'
];

function nilaiUsiaCota(rawAge) {
    const age = Number(rawAge);
    if (!Number.isFinite(age) || age <= 0) {
        return { earned: 0, status: 'Tidak Memenuhi', desc: 'Usia pemohon tidak diisi atau tidak valid.' };
    }
    if (age >= 30 && age <= 55) {
        return {
            earned: BOBOT_KELAYAKAN_COTA.usia,
            status: 'Memenuhi',
            desc: `Usia ${age} tahun berada pada rentang 30–55 tahun sesuai PP No. 54/2007 Pasal 13.`
        };
    }
    return {
        earned: 0,
        status: 'Tidak Memenuhi',
        desc: `Usia ${age} tahun di luar rentang wajib 30–55 tahun (PP No. 54/2007 Pasal 13): tidak memenuhi syarat.`
    };
}

function nilaiStatusNikahCota(rawStatus) {
    const s = String(rawStatus || '').trim();
    if (!s) {
        return { earned: 0, status: 'Tidak Memenuhi', desc: 'Status pernikahan belum dipilih pada formulir.' };
    }
    const low = s.toLowerCase();
    if (s.includes('>= 5')) {
        return {
            earned: BOBOT_KELAYAKAN_COTA.statusNikah,
            status: 'Memenuhi',
            desc: 'Sudah menikah minimal 5 tahun: menunjukkan stabilitas pengasuhan jangka panjang.'
        };
    }
    if (low.includes('belum menikah') || low.includes('lajang')) {
        return {
            earned: 0,
            status: 'Tidak Memenuhi',
            desc: 'Belum menikah / lajang belum memenuhi syarat utama pengangkatan anak sebagai pasangan suami-istri.'
        };
    }
    if (low.includes('janda') || low.includes('duda')) {
        return {
            earned: 0,
            status: 'Tidak Memenuhi',
            desc: 'Orang tua tunggal (janda/duda) tidak memenuhi syarat umum adopsi bersama pasangan dan wajib melalui jalur khusus Dinas Sosial.'
        };
    }
    if (low.includes('menikah')) {
        return {
            earned: 0,
            status: 'Tidak Memenuhi',
            desc: 'Sudah menikah namun kurang dari 5 tahun: belum memenuhi syarat masa pernikahan minimal 5 tahun (PP No. 54/2007 Pasal 13).'
        };
    }
    return {
        earned: 0,
        status: 'Tidak Memenuhi',
        desc: 'Status pernikahan tidak dikenali.'
    };
}

function nilaiPenghasilanCota(rawGaji) {
    const gaji = String(rawGaji || '');
    if (gaji.includes('7.500') || gaji.includes('> Rp 15')) {
        return {
            earned: BOBOT_KELAYAKAN_COTA.penghasilan,
            status: 'Memenuhi',
            desc: `Penghasilan ${gaji || '-'} dinilai mampu memenuhi kebutuhan anak.`
        };
    }
    if (gaji.includes('3.500.000 - Rp 7.500.000')) {
        return {
            earned: Math.round(BOBOT_KELAYAKAN_COTA.penghasilan / 2),
            status: 'Perlu Tinjauan',
            desc: `Penghasilan ${gaji} berada di batas menengah; kemampuan ekonomi perlu ditinjau.`
        };
    }
    return {
        earned: 0,
        status: 'Tidak Memenuhi',
        desc: `Penghasilan ${gaji || '-'} berada di bawah batas kemampuan ekonomi yang disyaratkan.`
    };
}

function nilaiDokumenCota(app) {
    const total = ADOPTION_DOCUMENTS.length;
    const uploads = app?.dokumenUploads || {};
    // Hitung berkas unik: satu berkas yang sama tidak boleh dipakai untuk beberapa slot.
    const seen = new Set();
    let uploaded = 0;
    for (const doc of ADOPTION_DOCUMENTS) {
        const url = uploads?.[doc.key]?.dataUrl;
        if (typeof url === 'string' && url.length > 0 && !seen.has(url)) {
            uploaded += 1;
            seen.add(url);
        }
    }
    const earned = Math.round((uploaded / total) * BOBOT_KELAYAKAN_COTA.dokumen);
    return {
        uploaded,
        total,
        earned,
        status: uploaded === total ? 'Memenuhi' : uploaded > 0 ? 'Perlu Tinjauan' : 'Tidak Memenuhi',
        desc: `${uploaded} dari ${total} dokumen persyaratan terunggah (berkas unik) di formulir publik (${BOBOT_KELAYAKAN_COTA.dokumen} × ${uploaded}/${total} = ${earned} poin).`
    };
}

function nilaiTempatTinggalCota(rawTempat) {
    const s = String(rawTempat || '');
    if (s.includes('Milik Sendiri')) {
        return {
            earned: BOBOT_KELAYAKAN_COTA.tempatTinggal,
            status: 'Memenuhi',
            desc: 'Rumah milik sendiri: hunian permanen yang menunjang kestabilan pengasuhan anak.'
        };
    }
    if (s.includes('Dinas')) {
        return { earned: 3, status: 'Memenuhi', desc: 'Rumah dinas: hunian tersedia selama masa kerja pemohon.' };
    }
    if (s.includes('Keluarga') || s.includes('Orang Tua')) {
        return { earned: 2, status: 'Perlu Tinjauan', desc: 'Rumah keluarga / orang tua: perlu konfirmasi izin dan kestabilan hunian.' };
    }
    if (s.includes('Kontrak') || s.includes('Sewa')) {
        return { earned: 1, status: 'Perlu Tinjauan', desc: 'Kontrak / sewa tahunan: hunian bersifat sementara dan perlu ditinjau.' };
    }
    return { earned: 0, status: 'Tidak Memenuhi', desc: 'Status tempat tinggal belum dipilih pada formulir.' };
}

function nilaiPekerjaanCota(app) {
    const kerja = String(app.pekerjaanFinal || app.pekerjaan || '').trim();
    const low = kerja.toLowerCase();
    if (!low) {
        return { earned: 0, status: 'Tidak Memenuhi', desc: 'Pekerjaan belum diisi pada formulir.' };
    }
    if (low.includes('asn') || low.includes('pns') || low.includes('tni') || low.includes('polri')) {
        return { earned: BOBOT_KELAYAKAN_COTA.pekerjaan, status: 'Memenuhi', desc: `Pekerjaan ${kerja}: pendapatan tetap dan stabil.` };
    }
    if (low.includes('pegawai') || low.includes('bumn') || low.includes('wirausaha') || low.includes('pengusaha')) {
        return { earned: 3, status: 'Memenuhi', desc: `Pekerjaan ${kerja}: penghasilan relatif stabil.` };
    }
    return { earned: 2, status: 'Perlu Tinjauan', desc: `Pekerjaan ${kerja}: stabilitas penghasilan perlu ditinjau.` };
}

export function evaluateCotaApplication(app = {}) {
    const usia = nilaiUsiaCota(app.usia);
    const statusNikah = nilaiStatusNikahCota(app.statusNikah);
    const penghasilan = nilaiPenghasilanCota(app.penghasilan);
    const dokumen = nilaiDokumenCota(app);
    const tempatTinggal = nilaiTempatTinggalCota(app.tempatTinggalFinal || app.tempatTinggal);
    const pekerjaan = nilaiPekerjaanCota(app);

    const criteria = [
        { key: 'usia', title: 'Usia Pemohon', max: BOBOT_KELAYAKAN_COTA.usia, ...usia },
        { key: 'statusNikah', title: 'Status Pernikahan', max: BOBOT_KELAYAKAN_COTA.statusNikah, ...statusNikah },
        { key: 'penghasilan', title: 'Penghasilan Bulanan', max: BOBOT_KELAYAKAN_COTA.penghasilan, ...penghasilan },
        { key: 'dokumen', title: 'Kelengkapan Dokumen', max: BOBOT_KELAYAKAN_COTA.dokumen, ...dokumen },
        { key: 'tempatTinggal', title: 'Tempat Tinggal', max: BOBOT_KELAYAKAN_COTA.tempatTinggal, ...tempatTinggal },
        { key: 'pekerjaan', title: 'Pekerjaan', max: BOBOT_KELAYAKAN_COTA.pekerjaan, ...pekerjaan }
    ];

    const score = Math.max(0, Math.min(100, criteria.reduce((total, c) => total + c.earned, 0)));
    const accepted = score >= ADOPTION_ELIGIBLE_THRESHOLD;
    const decision = accepted ? 'DITERIMA' : 'DITOLAK';
    const verdict = accepted
        ? 'LOLOS PRA-SKRINING — LAYAK LANJUT VERIFIKASI'
        : 'DITOLAK PRA-SKRINING — BELUM MEMENUHI 75%';
    const summary = accepted
        ? `Skor kelayakan ${score}% telah mencapai ambang ${ADOPTION_ELIGIBLE_THRESHOLD}%. Pengajuan dinyatakan LOLOS PRA-SKRINING untuk tahap verifikasi berkas, Home Visit, dan Dinas Sosial. Keputusan akhir tetap pada Dinas Sosial, Tim PIPA, dan Pengadilan.`
        : `Skor kelayakan ${score}% masih di bawah ambang ${ADOPTION_ELIGIBLE_THRESHOLD}%. Pengajuan dinyatakan DITOLAK PRA-SKRINING secara otomatis.`;

    return {
        score,
        threshold: ADOPTION_ELIGIBLE_THRESHOLD,
        accepted,
        decision,
        verdict,
        summary,
        criteria,
        reasons: criteria.map(({ title, status, desc }) => ({ title, status, desc })),
        documents: { uploaded: dokumen.uploaded, total: dokumen.total }
    };
}

/**
 * Kompatibilitas: hanya mengembalikan skor 0-100 dari rubrik COTA yang sama.
 */
export function evaluateCotaCompatibility(app = {}) {
    return evaluateCotaApplication(app).score;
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
    if (pref.includes('bawah') || pref.includes('sampai dengan')) {
        const nums = pref.match(/\d+/);
        if (nums) return [0, Number(nums[0])];
    }
    if (pref.includes('kurang dari')) {
        const nums = pref.match(/\d+/);
        if (nums) return [0, Math.max(0, Number(nums[0]) - 1)];
    }
    if (pref.includes('atas')) {
        const nums = pref.match(/\d+/);
        if (nums) return [Number(nums[0]), 99];
    }
    if (pref.includes('lebih dari')) {
        const nums = pref.match(/\d+/);
        if (nums) return [Number(nums[0]) + 1, 99];
    }
    const nums = pref.match(/\d+/g) || [];
    if (nums.length >= 2) return [Number(nums[0]), Number(nums[1])];
    // Preferensi satu angka (mis. "6 Tahun") berarti usia tepat 6 tahun.
    if (nums.length === 1) return [Number(nums[0]), Number(nums[0])];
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
