// ============================================================================
// Helper donasi bersama untuk sisi publik dan admin.
// Semua perubahan riwayat donasi (pengajuan baru, verifikasi, edit, hapus)
// ditulis ke key yang sama: `assholihin_donor_history`.
// ============================================================================

import { STORAGE_KEYS, isPaidStatus } from './appData';
import { logHistory } from './history';
import { storage } from './tidbStorage';

export const DELETED_DONATION_IDS_KEY = 'assholihin_deleted_donations';

export function readDeletedDonationIds() {
    try {
        const parsed = JSON.parse(storage.getItem(DELETED_DONATION_IDS_KEY) || '[]');
        return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
        return [];
    }
}

function writeDeletedDonationIds(ids) {
    try {
        storage.setItem(DELETED_DONATION_IDS_KEY, JSON.stringify(Array.from(new Set(ids.map(String)))));
    } catch {
        // ignore
    }
}

export function readDonationHistory() {
    try {
        const parsed = JSON.parse(storage.getItem(STORAGE_KEYS.donations) || '[]');
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

export function formatDateId(value) {
    const date = value ? new Date(value) : new Date();
    const safe = Number.isNaN(date.getTime()) ? new Date() : date;
    return new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    }).format(safe);
}

export function makeOrderId(prefix = 'DONASI') {
    return `${prefix}-${Date.now()}`;
}

/**
 * Normalisasi label metode donasi agar konsisten di halaman publik dan admin.
 * Metode gateway (VA, e-wallet, QRIS, bank transfer Midtrans) ditampilkan
 * dengan istilah standar "Online Payment", sedangkan input manual dipertahankan.
 */
export function formatDonationMethod(method) {
    const raw = String(method || '').trim();
    if (!raw) return 'Online Payment';
    const lower = raw.toLowerCase();
    if (
        lower.includes('tunai') ||
        lower.includes('kas sekretariat') ||
        lower.includes('qris manual') ||
        lower.includes('qris statis')
    ) {
        return raw.replace(/_/g, ' ');
    }
    return 'Online Payment';
}

function broadcast() {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new Event('assholihin-history-change'));
    window.dispatchEvent(new Event('assholihin-data-updated'));
}

export function writeDonationHistory(list) {
    try {
        storage.setItem(STORAGE_KEYS.donations, JSON.stringify(list));
    } catch {
        // abaikan
    }
    broadcast();
}

export function findDonation(orderId) {
    return readDonationHistory().find((d) => String(d.id) === String(orderId)) || null;
}

/**
 * Pindahkan id donasi (mis. saat server gateway mengembalikan order id berbeda)
 * lewat tidbStorage agar event & tombstone tetap konsisten.
 */
export function renameDonationId(oldId, newId) {
    if (!oldId || !newId || String(oldId) === String(newId)) return false;
    const list = readDonationHistory();
    let changed = false;
    const next = list.map((d) => {
        if (String(d.id) !== String(oldId)) return d;
        changed = true;
        return { ...d, id: newId };
    });
    if (!changed) return false;
    const deleted = readDeletedDonationIds().filter((x) => x !== String(newId));
    writeDeletedDonationIds(deleted);
    writeDonationHistory(next);
    return true;
}

/**
 * Simpan donasi baru atau perbarui yang sudah ada (berdasarkan id).
 */
export function upsertDonation(entry, options = {}) {
    const { log = true, actor = 'Donatur (Publik)', action = 'tambah', summary } = options;
    const list = readDonationHistory();
    const idx = list.findIndex((d) => String(d.id) === String(entry.id));
    const before = idx >= 0 ? list[idx] : null;
    let next;
    if (idx >= 0) {
        next = list.map((d, i) => (i === idx ? { ...d, ...entry } : d));
    } else {
        next = [entry, ...list];
    }
    // Jika donasi dipulihkan/dibuat ulang dengan id yang sama, lepaskan tombstone.
    const deletedIds = readDeletedDonationIds();
    if (deletedIds.includes(String(entry.id))) {
        writeDeletedDonationIds(deletedIds.filter((x) => x !== String(entry.id)));
    }
    writeDonationHistory(next);

    if (log) {
        const nama = entry.donorName || entry.customer_name || before?.donorName || 'Hamba Allah';
        const nominal = Number(entry.amount || entry.nominal || before?.amount || 0);
        logHistory({
            entity: 'donasi',
            action: before ? action || 'ubah' : 'tambah',
            entityId: entry.id,
            summary:
                summary ||
                `${before ? 'Perubahan' : 'Pengajuan'} donasi ${entry.id} a.n. ${nama} (${new Intl.NumberFormat(
                    'id-ID',
                    { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }
                ).format(nominal)})`,
            before,
            after: idx >= 0 ? next[idx] : next[0],
            actor
        });
    }
    return { list: next, entry: idx >= 0 ? next[idx] : next[0], isNew: idx < 0 };
}

export function updateDonation(orderId, patch, options = {}) {
    const { log = true, actor = 'Admin', action = 'ubah', summary } = options;
    const list = readDonationHistory();
    const idx = list.findIndex((d) => String(d.id) === String(orderId));
    if (idx < 0) return { list, entry: null, changed: false };
    const before = list[idx];
    const after = { ...before, ...patch };
    const next = list.map((d, i) => (i === idx ? after : d));
    writeDonationHistory(next);
    if (log) {
        logHistory({
            entity: 'donasi',
            action,
            entityId: orderId,
            summary: summary || `Donasi ${orderId} diperbarui (${before.status || '-'} → ${after.status || '-'})`,
            before,
            after,
            actor
        });
    }
    return { list: next, entry: after, changed: true };
}

export function removeDonation(orderId, options = {}) {
    const { log = true, actor = 'Admin' } = options;
    const list = readDonationHistory();
    const before = list.find((d) => String(d.id) === String(orderId)) || null;
    if (!before) return { list, removed: null };
    const next = list.filter((d) => String(d.id) !== String(orderId));
    // Tandai id sebagai terhapus agar tidak muncul kembali saat sinkronisasi server.
    writeDeletedDonationIds([...readDeletedDonationIds(), String(orderId)]);
    writeDonationHistory(next);
    if (log) {
        logHistory({
            entity: 'donasi',
            action: 'hapus',
            entityId: orderId,
            summary: `Menghapus donasi ${orderId} a.n. ${before.donorName || 'Hamba Allah'} (${
                new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(
                    Number(before.amount || 0)
                )
            })`,
            before,
            after: null,
            actor
        });
    }
    return { list: next, removed: before };
}

export function isPaidDonation(donation) {
    return isPaidStatus(donation?.status);
}

/**
 * Deteksi donasi yang pembayarannya manual (QRIS statis / transfer bank / tunai).
 * Donasi manual TIDAK boleh dianggap kedaluwarsa otomatis oleh timer gateway
 * dan tidak boleh ditimpa statusnya oleh polling status Midtrans.
 */
export function isManualDonation(item) {
    if (!item || typeof item !== 'object') return false;
    if (item.mode === 'manual') return true;
    if (item.proofImage || item.proofName) return true;
    const status = String(item.status || '').toLowerCase();
    if (status.includes('konfirmasi')) return true;
    const method = String(item.method || '').toLowerCase();
    if (
        method.includes('qris manual') ||
        method.includes('tunai') ||
        method.includes('kas sekretariat') ||
        method.includes('transfer bank')
    ) {
        return true;
    }
    if (item.id) {
        try {
            const metaRaw = storage.getItem(`donasi_meta_${item.id}`);
            const meta = metaRaw ? JSON.parse(metaRaw) : null;
            if (meta?.mode === 'manual') return true;
        } catch {
            // abaikan
        }
    }
    return false;
}

export function isFinalDonationStatus(status) {
    const s = String(status || '').toLowerCase();
    return (
        s.includes('berhasil') ||
        s.includes('lunas') ||
        s.includes('batal') ||
        s.includes('gagal') ||
        s.includes('kedaluwarsa')
    );
}
