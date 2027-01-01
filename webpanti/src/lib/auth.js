import { STORAGE_KEYS } from './appData';
import { storage } from './tidbStorage';
import { setSessionItem } from './session';

// Akun admin default (sama dengan seed database: admin@panti.com / password)
export const DEFAULT_ADMIN_ACCOUNTS = [
    {
        id: 1,
        name: 'Administrator As-Sholihin',
        email: 'admin@panti.com',
        password: 'password',
        role: 'ADMIN',
        jabatan: 'Administrator Utama Yayasan'
    }
];

// Akun donatur demo bawaan
export const DEFAULT_DONOR_USERS = [
    {
        id: 101,
        fullName: 'H. Ahmad Syarifuddin',
        displayName: 'H. Ahmad Syarifuddin',
        email: 'donatur@panti.com',
        whatsapp: '081234567890',
        password: 'password',
        birthDate: '1985-05-15',
        address: 'Candimulyo, Jombang',
        avatarUrl: '',
        alwaysAnonymous: false,
        waReceiptNotification: true,
        monthlyLpjEmail: true
    },
    {
        id: 102,
        fullName: 'Ibu Hj. Siti Aminah',
        displayName: 'Hamba Allah',
        email: 'donatur@gmail.com',
        whatsapp: '081298765432',
        password: 'password',
        birthDate: '1990-08-20',
        address: 'Jombang Kota',
        avatarUrl: '',
        alwaysAnonymous: true,
        waReceiptNotification: true,
        monthlyLpjEmail: true
    }
];

/**
 * Simpan daftar akun donatur ke TiDB lewat tidbStorage (write-through).
 */
function saveRegisteredUsers(users) {
    storage.setItem(STORAGE_KEYS.donorUsers, JSON.stringify(users));
    try {
        window.dispatchEvent(new Event('assholihin-data-updated'));
    } catch {
        // ignore
    }
}

/**
 * Ambil daftar akun donatur terdaftar. Akun demo selalu tersedia.
 */
export function getRegisteredUsers() {
    const defaultUsers = DEFAULT_DONOR_USERS.map((u) => ({ ...u }));
    try {
        const raw = storage.getItem(STORAGE_KEYS.donorUsers);
        const parsed = raw ? JSON.parse(raw) : null;
        if (!Array.isArray(parsed) || parsed.length === 0) {
            storage.setItem(STORAGE_KEYS.donorUsers, JSON.stringify(defaultUsers));
            return defaultUsers;
        }
        defaultUsers.forEach((def) => {
            if (!parsed.some((p) => String(p.email || '').toLowerCase() === def.email.toLowerCase())) {
                parsed.push(def);
            }
        });
        return parsed;
    } catch {
        return defaultUsers;
    }
}

/**
 * Login terpadu untuk Donatur (publik) dan Admin.
 * - Admin login memakai email admin â†’ menyimpan sesi admin.
 * - Donatur login memakai email / nomor WhatsApp â†’ menyimpan sesi donatur.
 */
export function loginAccount(identifier, password) {
    const id = String(identifier || '').trim();
    const pass = String(password || '');

    if (!id || !pass) {
        return { ok: false, error: 'Email/Nomor WhatsApp dan kata sandi wajib diisi.' };
    }

    // 1) Cek akun admin
    const admin = DEFAULT_ADMIN_ACCOUNTS.find(
        (acc) => acc.email.toLowerCase() === id.toLowerCase() && acc.password === pass
    );
    if (admin) {
        try {
            setSessionItem(STORAGE_KEYS.adminSession, JSON.stringify(admin));
        } catch {
            // ignore
        }
        return { ok: true, role: 'ADMIN', user: admin };
    }

    // 2) Cek akun donatur
    const users = getRegisteredUsers();
    const found = users.find(
        (u) =>
            (String(u.email || '').toLowerCase() === id.toLowerCase() || String(u.whatsapp || '') === id) &&
            u.password === pass
    );
    if (found) {
        try {
            setSessionItem(STORAGE_KEYS.donorSession, JSON.stringify(found));
        } catch {
            // ignore
        }
        return { ok: true, role: 'DONATUR', user: found };
    }

    return {
        ok: false,
        error: 'Akun tidak ditemukan atau kata sandi salah. Jika belum memiliki akun, silakan klik "Daftar".'
    };
}

/**
 * Pendaftaran akun donatur baru (publik).
 */
export function registerDonor({ fullName, email, whatsapp, password, confirmPassword, alwaysAnonymous = false }) {
    const name = String(fullName || '').trim();
    const mail = String(email || '').trim();
    const wa = String(whatsapp || '').trim();
    const pass = String(password || '');

    if (!name || !mail || !wa || !pass) {
        return { ok: false, error: 'Semua kolom pendaftaran wajib diisi.' };
    }
    if (pass.length < 6) {
        return { ok: false, error: 'Kata sandi minimal 6 karakter.' };
    }
    if (confirmPassword !== undefined && pass !== confirmPassword) {
        return { ok: false, error: 'Konfirmasi kata sandi tidak cocok.' };
    }

    const users = getRegisteredUsers();
    const exists = users.find(
        (u) =>
            String(u.email || '').toLowerCase() === mail.toLowerCase() ||
            String(u.whatsapp || '') === wa
    );
    if (exists) {
        return { ok: false, error: 'Email atau Nomor WhatsApp sudah terdaftar. Silakan masuk (Login).' };
    }

    const newUser = {
        id: Date.now(),
        fullName: name,
        displayName: alwaysAnonymous ? 'Hamba Allah' : name,
        email: mail,
        whatsapp: wa,
        password: pass,
        birthDate: '',
        address: '',
        avatarUrl: '',
        alwaysAnonymous: !!alwaysAnonymous,
        waReceiptNotification: true,
        monthlyLpjEmail: true
    };

    try {
        // Jangan buat sesi otomatis: pemohon diarahkan ke halaman login dulu.
        saveRegisteredUsers([...users, newUser]);
    } catch {
        // ignore
    }

    return { ok: true, role: 'DONATUR', user: newUser };
}
