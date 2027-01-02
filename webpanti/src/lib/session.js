// ============================================================================
// Sesi login disimpan di cookie. Data akun tetap di TiDB
// melalui tidbStorage. Cookie hanya menyimpan identitas ringan sesi agar tidak
// melebihi batas ukuran cookie ketika user punya foto profil/base64.
// ============================================================================

import { storage } from './tidbStorage.js';

const DONOR_SESSION_KEY = 'assholihin_auth_session';
const ADMIN_SESSION_KEY = 'assholihin_admin_session';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7; // 7 hari

function readCookie(name) {
    try {
        if (typeof document === 'undefined') return null;
        const prefix = `${encodeURIComponent(name)}=`;
        const found = String(document.cookie || '')
            .split(';')
            .map((part) => part.trim())
            .find((part) => part.startsWith(prefix));
        if (!found) return null;
        return decodeURIComponent(found.slice(prefix.length));
    } catch {
        return null;
    }
}

function writeCookie(name, value) {
    try {
        if (typeof document === 'undefined') return;
        const encoded = encodeURIComponent(value);
        const secure = typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
        document.cookie = `${encodeURIComponent(name)}=${encoded}; Path=/; Max-Age=${COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
    } catch {
        // abaikan
    }
}

function removeCookie(name) {
    try {
        if (typeof document === 'undefined') return;
        document.cookie = `${encodeURIComponent(name)}=; Path=/; Max-Age=0; SameSite=Lax`;
    } catch {
        // abaikan
    }
}

function toSessionPayload(key, parsed) {
    if (!parsed || typeof parsed !== 'object') return parsed;
    if (key === DONOR_SESSION_KEY) {
        return { id: parsed.id ?? '', email: parsed.email ?? '', role: parsed.role ?? 'DONATUR' };
    }
    if (key === ADMIN_SESSION_KEY) {
        return {
            id: parsed.id ?? 1,
            name: parsed.name ?? 'Administrator As-Sholihin',
            email: parsed.email ?? 'admin@panti.com',
            role: 'ADMIN',
            jabatan: parsed.jabatan ?? 'Administrator Utama Yayasan'
        };
    }
    return parsed;
}

function resolveDonorSession(payload) {
    if (!payload || typeof payload !== 'object') return null;
    try {
        const raw = storage.getItem('assholihin_registered_users');
        const users = raw ? JSON.parse(raw) : [];
        if (Array.isArray(users)) {
            const byId =
                payload.id !== undefined && payload.id !== null && payload.id !== ''
                    ? users.find((u) => String(u.id) === String(payload.id))
                    : null;
            const byEmail = payload.email
                ? users.find(
                      (u) =>
                          String(u.email || '').toLowerCase() === String(payload.email).toLowerCase()
                  )
                : null;
            const user = byId || byEmail;
            if (user) return user;
        }
    } catch {
        // fallback ke payload ringan
    }
    return {
        id: payload.id ?? '',
        fullName: payload.email || 'Donatur',
        displayName: payload.email || 'Donatur',
        email: payload.email || '',
        whatsapp: '',
        role: 'DONATUR'
    };
}

/** Baca nilai sesi (format JSON string, sama seperti getItem sebelumnya). */
export function getSessionItem(key) {
    const raw = readCookie(key);
    if (!raw) return null;
    try {
        const parsed = JSON.parse(raw);
        if (key === DONOR_SESSION_KEY) {
            const user = resolveDonorSession(parsed);
            return user ? JSON.stringify(user) : null;
        }
        if (key === ADMIN_SESSION_KEY) {
            return JSON.stringify(parsed);
        }
        return raw;
    } catch {
        return null;
    }
}

/** Simpan sesi; hanya identitas ringan yang ditulis ke cookie. */
export function setSessionItem(key, value) {
    if (value === null || value === undefined) {
        removeCookie(key);
        return;
    }
    try {
        const parsed = typeof value === 'string' ? JSON.parse(value) : value;
        writeCookie(key, JSON.stringify(toSessionPayload(key, parsed)));
    } catch {
        // abaikan
    }
}

export function removeSessionItem(key) {
    removeCookie(key);
}

export default { getSessionItem, setSessionItem, removeSessionItem };
