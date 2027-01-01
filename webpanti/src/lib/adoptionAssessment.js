// ============================================================================
// Penilaian kelayakan Calon Orang Tua Angkat (COTA) yang dipakai bersama
// halaman publik dan dashboard admin.
// Total bobot 100%: usia 30, status pernikahan 30, penghasilan 20, dokumen 20.
// ============================================================================

export const ADOPTION_ELIGIBLE_THRESHOLD = 75;

/**
 * Rubrik kelayakan COTA: total bobot 100%, tanpa nilai dasar +50 & tanpa minus.
 * Usia ideal 30, pernikahan >= 5 tahun 30, penghasilan mampu 20, dokumen lengkap 20.
 */
export function evaluateCotaCompatibility(app = {}) {
    let score = 0;

    const age = Number(app.usia || 30);
    if (age >= 30 && age <= 55) score += 30;
    else if ((age >= 25 && age <= 29) || (age >= 56 && age <= 60)) score += 15;

    const nikah = String(app.statusNikah || '').toLowerCase();
    if (nikah.includes('lebih dari 5') || nikah.includes('>= 5') || nikah.includes('5 tahun atau lebih')) score += 30;
    else if (nikah.includes('kurang dari 5')) score += 15;

    const gaji = String(app.penghasilan || '');
    const gajiMenengah = gaji.includes('3.500.000 - Rp 7.500.000');
    if (gaji.includes('> Rp 15') || (!gajiMenengah && gaji.includes('7.500'))) score += 20;
    else if (gajiMenengah) score += 10;

    const dok = String(app.kesiapanDokumen || '');
    if (dok.includes('Lengkap') && !dok.includes('Belum')) score += 20;
    else if (dok.includes('Sebagian')) score += 10;

    return Math.max(0, Math.min(100, score));
}
