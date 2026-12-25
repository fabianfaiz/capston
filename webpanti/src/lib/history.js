// ============================================================================
// Riwayat / jejak audit seluruh data aplikasi.
// Setiap aksi tambah, ubah, hapus, verifikasi, dan pulihkan dicatat di
// localStorage `assholihin_data_history` (ikut tersinkron ke server lewat
// event `assholihin-data-updated`). Data yang dihapus tidak hilang tanpa jejak:
// snapshot sebelum perubahan disimpan pada entri riwayat.
// ============================================================================

import { readJson } from './appData';

export const HISTORY_KEY = 'assholihin_data_history';
const MAX_ENTRIES = 400;

export const ENTITY_LABELS = {
    anak: 'Data Anak Asuh',
    kas: 'Buku Kas Umum',
    program: 'Program Donasi',
    galeri: 'Galeri Kegiatan',
    donasi: 'Donasi / Transaksi',
    adopsi: 'Pengajuan Adopsi',
    pembayaran: 'Rekening & QRIS'
};

export const ACTION_LABELS = {
    tambah: 'Tambah',
    ubah: 'Ubah',
    hapus: 'Hapus',
    pulihkan: 'Pulihkan',
    verifikasi: 'Verifikasi',
    status: 'Ubah Status'
};

// Field besar (gambar base64 / berkas) tidak disimpan di riwayat agar kuota
// localStorage tidak penuh, tetapi jejaknya tetap dicatat.
const SKIP_KEYS = new Set([
    'proofImage',
    'dokumenUploads',
    'avatarUrl',
    'image_url'
]);

function sanitizeSnapshot(value, depth = 0) {
    if (value === null || value === undefined) return value;
    if (depth > 4) return '[objek]';
    if (typeof value === 'string') {
        if (value.startsWith('data:')) return `[berkas data ${value.length} karakter]`;
        return value.length > 400 ? `${value.slice(0, 400)}…` : value;
    }
    if (typeof value === 'number' || typeof value === 'boolean') return value;
    if (Array.isArray(value)) {
        return value.slice(0, 30).map((item) => sanitizeSnapshot(item, depth + 1));
    }
    if (typeof value === 'object') {
        const out = {};
        Object.keys(value).forEach((key) => {
            if (SKIP_KEYS.has(key)) {
                if (value[key]) out[`${key}_ada`] = true;
                return;
            }
            out[key] = sanitizeSnapshot(value[key], depth + 1);
        });
        return out;
    }
    return String(value);
}

export function readHistory() {
    const list = readJson(HISTORY_KEY, []);
    return Array.isArray(list) ? list : [];
}

export function logHistory({
    entity,
    action,
    entityId = '',
    summary = '',
    before = null,
    after = null,
    actor = 'Admin',
    meta = null
}) {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const entry = {
        id: `HIS-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
        timestamp: new Date().toISOString(),
        entity: entity || 'lainnya',
        action: action || 'ubah',
        entityId: entityId !== undefined && entityId !== null ? String(entityId) : '',
        summary: summary || `${ACTION_LABELS[action] || action} ${ENTITY_LABELS[entity] || entity}`,
        before: sanitizeSnapshot(before),
        after: sanitizeSnapshot(after),
        actor: actor || 'Admin',
        meta: sanitizeSnapshot(meta)
    };

    try {
        const list = readHistory();
        let next = [entry, ...list].slice(0, MAX_ENTRIES);
        // Pastikan muat di localStorage; jika penuh buang entri paling lama.
        for (let attempt = 0; attempt < 5; attempt += 1) {
            try {
                window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
                break;
            } catch {
                next = next.slice(0, Math.max(10, Math.floor(next.length * 0.7)));
            }
        }
        window.dispatchEvent(new Event('assholihin-history-log-updated'));
        window.dispatchEvent(new Event('assholihin-data-updated'));
    } catch {
        // Jangan sampai kegagalan pencatatan riwayat menghentikan aksi utama.
    }
    return entry;
}

export function subscribeHistory(callback) {
    if (typeof window === 'undefined') return () => {};
    const handler = () => callback();
    window.addEventListener('assholihin-history-log-updated', handler);
    window.addEventListener('storage', handler);
    window.addEventListener('assholihin-data-updated', handler);
    return () => {
        window.removeEventListener('assholihin-history-log-updated', handler);
        window.removeEventListener('storage', handler);
        window.removeEventListener('assholihin-data-updated', handler);
    };
}

export function formatHistoryTime(iso) {
    if (!iso) return '-';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return String(iso);
    return new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    }).format(date);
}
