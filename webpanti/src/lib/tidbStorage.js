// ============================================================================
// Penyimpanan terpusat berbasis TiDB (lewat /api/kv).
// Seluruh data aplikasi disimpan pada
// tabel app_kv_store di TiDB dan di-cache di memori agar komponen tetap bisa
// membaca secara sinkron setelah inisialisasi selesai.
// ============================================================================

const API_ENDPOINT = '/api/kv';
const INIT_TIMEOUT_MS = 10000;

const cache = new Map();
const queues = new Map();
let initPromise = null;
let hydrated = false;

function enqueueWrite(key, task) {
    const prev = queues.get(key) || Promise.resolve();
    const next = prev.catch(() => {}).then(task);
    queues.set(key, next);
    next.finally(() => {
        if (queues.get(key) === next) queues.delete(key);
    });
    return next;
}

function pushKey(key, value) {
    return enqueueWrite(key, async () => {
        try {
            if (typeof fetch !== 'function') return;
            await fetch(`${API_ENDPOINT}?action=kv&key=${encodeURIComponent(key)}`, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
                body: value
            });
        } catch {
            // Gagal jaringan tidak boleh menghentikan UI; data tetap di cache.
        }
    });
}

function deleteKey(key) {
    return enqueueWrite(key, async () => {
        try {
            if (typeof fetch !== 'function') return;
            await fetch(`${API_ENDPOINT}?action=kv&key=${encodeURIComponent(key)}`, {
                method: 'DELETE'
            });
        } catch {
            // abaikan
        }
    });
}

/**
 * Muat seluruh isi app_kv_store dari TiDB ke cache memori.
 * Dipanggil sekali sebelum aplikasi dirender (lihat main.jsx).
 */
export function initTiDBStorage() {
    if (initPromise) return initPromise;
    initPromise = (async () => {
        if (typeof fetch !== 'function') return;
        // Coba beberapa kali agar kegagalan jaringan/cold start sesaat tidak
        // membuat aplikasi memakai data default lalu menimpa data TiDB.
        for (let attempt = 0; attempt < 3; attempt += 1) {
            try {
                const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
                const timer = controller ? setTimeout(() => controller.abort(), INIT_TIMEOUT_MS) : null;
                const res = await fetch(`${API_ENDPOINT}?action=all&t=${Date.now()}`, {
                    cache: 'no-store',
                    ...(controller ? { signal: controller.signal } : {})
                });
                if (timer) clearTimeout(timer);
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const json = await res.json();
                if (!json?.ok || !Array.isArray(json.items)) throw new Error('Respons tidak valid');
                cache.clear();
                for (const item of json.items) {
                    if (!item || item.key === undefined || item.key === null) continue;
                    const key = String(item.key);
                    const raw =
                        typeof item.value === 'string'
                            ? item.value
                            : JSON.stringify(item.value ?? null);
                    cache.set(key, raw);
                }
                hydrated = true;
                return;
            } catch {
                // Coba lagi setelah jeda singkat sebelum menyerah.
                if (attempt < 2) {
                    await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
                }
            }
        }
        // Jika TiDB/API tetap tidak tersedia, aplikasi tetap tampil dengan data
        // default, tetapi semua penulisan ke server ditahan (lihat storage.setItem)
        // agar data yang sudah ada di TiDB tidak tertimpa data default kosong.
    })();
    return initPromise;
}

export function isTiDBStorageHydrated() {
    return hydrated;
}

/** Tunggu semua antrean penulisan selesai (dipakai saat pengujian/build). */
export async function flushTiDBStorage() {
    await Promise.all(Array.from(queues.values()).map((p) => p.catch(() => {})));
}

export const storage = {
    get length() {
        return cache.size;
    },
    key(index) {
        const keys = Array.from(cache.keys());
        return index >= 0 && index < keys.length ? keys[index] : null;
    },
    getItem(key) {
        const k = String(key);
        return cache.has(k) ? cache.get(k) : null;
    },
    setItem(key, value) {
        const k = String(key);
        const v = String(value);
        cache.set(k, v);
        // Jangan menulis ke TiDB sebelum seluruh data awal berhasil dimuat.
        // Tanpa penjagaan ini, kegagalan/timeout /api/kv saat load membuat UI
        // memakai data default (mis. kas kosong) lalu menimpa data asli di server.
        if (hydrated) pushKey(k, v);
    },
    removeItem(key) {
        const k = String(key);
        cache.delete(k);
        if (hydrated) deleteKey(k);
    },
    clear() {
        const keys = Array.from(cache.keys());
        cache.clear();
        if (hydrated) keys.forEach((k) => deleteKey(k));
    }
};

export default storage;
