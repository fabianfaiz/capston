import crypto from 'crypto';
import { query, queryOne, setCorsHeaders } from './_lib/db.js';

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

async function ensureTable() {
    await query(`
        CREATE TABLE IF NOT EXISTS app_kv_store (
            kv_key VARCHAR(120) NOT NULL,
            kv_value LONGTEXT,
            updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (kv_key)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
}

function normalizePhone(raw) {
    let digits = String(raw || '').replace(/\D/g, '');
    if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
    if (digits.startsWith('8')) digits = `62${digits}`;
    return digits;
}

function hashOtp(phone, code) {
    const secret = process.env.ADOPTION_DATA_KEY || process.env.DB_PASSWORD || 'assholihin-otp';
    return crypto.createHash('sha256').update(`${phone}:${code}:${secret}`).digest('hex');
}

async function readOtp(phone) {
    const row = await queryOne('SELECT kv_value FROM app_kv_store WHERE kv_key = ?', [
        `wa_otp_${phone}`
    ]);
    if (!row) return null;
    try {
        return JSON.parse(row.kv_value);
    } catch {
        return null;
    }
}

async function writeOtp(phone, payload) {
    await query(
        `INSERT INTO app_kv_store (kv_key, kv_value)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE kv_value = VALUES(kv_value)`,
        [`wa_otp_${phone}`, JSON.stringify(payload)]
    );
}

async function deleteOtp(phone) {
    await query('DELETE FROM app_kv_store WHERE kv_key = ?', [`wa_otp_${phone}`]);
}

async function sendWhatsAppOtp(phone, code) {
    const token = process.env.FONNTE_TOKEN || process.env.WHATSAPP_GATEWAY_TOKEN || '';
    if (!token) {
        return {
            ok: false,
            error: 'Layanan OTP WhatsApp belum dikonfigurasi (FONNTE_TOKEN belum diatur di Vercel).'
        };
    }
    const endpoint = process.env.FONNTE_API_URL || 'https://api.fonnte.com/send';
    try {
        const form = new URLSearchParams();
        form.append('target', phone);
        form.append(
            'message',
            `Kode verifikasi Admin Panti Asuhan As-Sholihin: ${code}. Berlaku 5 menit. Jangan bagikan kode ini kepada siapa pun.`
        );
        const resp = await fetch(endpoint, {
            method: 'POST',
            headers: { Authorization: token },
            body: form
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || data?.status === false) {
            return {
                ok: false,
                error: data?.reason || data?.message || 'Gagal mengirim OTP melalui WhatsApp.'
            };
        }
        return { ok: true };
    } catch (err) {
        return { ok: false, error: err?.message || 'Gagal menghubungi layanan WhatsApp.' };
    }
}

async function handleWhatsAppOtp(req, res) {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const action = String(body.action || '');
    const phone = normalizePhone(body.phone);
    if (!/^62\d{8,13}$/.test(phone)) {
        return res.status(400).json({ ok: false, error: 'Nomor WhatsApp tidak valid.' });
    }

    await ensureTable();

    if (action === 'send') {
        const existing = await readOtp(phone);
        const now = Date.now();
        if (existing?.lastSentAt && now - existing.lastSentAt < RESEND_COOLDOWN_MS) {
            const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000);
            return res.status(429).json({
                ok: false,
                error: `Tunggu ${waitSec} detik sebelum meminta kode baru.`
            });
        }

        const code = String(crypto.randomInt(100000, 1000000));
        const sent = await sendWhatsAppOtp(phone, code);
        if (!sent.ok) {
            return res.status(503).json({ ok: false, error: sent.error });
        }

        await writeOtp(phone, {
            codeHash: hashOtp(phone, code),
            expiresAt: now + OTP_TTL_MS,
            lastSentAt: now,
            attempts: 0
        });
        return res.status(200).json({ ok: true, message: 'Kode OTP telah dikirim ke WhatsApp.' });
    }

    if (action === 'verify') {
        const code = String(body.code || '').replace(/\D/g, '');
        if (!/^\d{6}$/.test(code)) {
            return res.status(400).json({ ok: false, error: 'Masukkan 6 digit kode verifikasi.' });
        }

        const record = await readOtp(phone);
        if (!record) {
            return res
                .status(400)
                .json({ ok: false, error: 'Kode OTP tidak ditemukan. Silakan minta kode baru.' });
        }
        if (Date.now() > Number(record.expiresAt || 0)) {
            await deleteOtp(phone);
            return res
                .status(400)
                .json({ ok: false, error: 'Kode OTP sudah kedaluwarsa. Silakan minta kode baru.' });
        }
        if (Number(record.attempts || 0) >= MAX_ATTEMPTS) {
            await deleteOtp(phone);
            return res
                .status(429)
                .json({ ok: false, error: 'Terlalu banyak percobaan. Silakan minta kode baru.' });
        }
        if (record.codeHash !== hashOtp(phone, code)) {
            await writeOtp(phone, { ...record, attempts: Number(record.attempts || 0) + 1 });
            return res.status(400).json({ ok: false, error: 'Kode verifikasi tidak sesuai.' });
        }

        await deleteOtp(phone);
        return res.status(200).json({ ok: true, message: 'Nomor WhatsApp berhasil diverifikasi.' });
    }

    return res.status(400).json({ ok: false, error: 'Aksi tidak dikenal.' });
}

export default async function handler(req, res) {
    setCorsHeaders(res);
    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }

    const action = req.query?.action || '';

    try {
        if (action === 'whatsapp-otp') {
            if (req.method !== 'POST') {
                return res.status(405).json({ ok: false, error: 'Method not allowed' });
            }
            return await handleWhatsAppOtp(req, res);
        }

        if (action === 'health') {
            await ensureTable();
            return res.status(200).json({
                ok: true,
                database: process.env.DB_DATABASE || process.env.DB_NAME || 'capston'
            });
        }

        if (action === 'all') {
            await ensureTable();
            const rows = await query(
                'SELECT kv_key, kv_value FROM app_kv_store ORDER BY kv_key ASC'
            );
            return res.status(200).json({
                ok: true,
                items: (Array.isArray(rows) ? rows : []).map((row) => ({
                    key: row.kv_key,
                    value: row.kv_value
                }))
            });
        }

        if (action === 'kv') {
            const key = String(req.query?.key || '');
            if (!key) {
                return res.status(400).json({ ok: false, error: 'Missing key' });
            }

            await ensureTable();

            if (req.method === 'DELETE') {
                await query('DELETE FROM app_kv_store WHERE kv_key = ?', [key]);
                return res.status(200).json({ ok: true });
            }

            if (req.method === 'GET') {
                const row = await queryOne(
                    'SELECT kv_value FROM app_kv_store WHERE kv_key = ?',
                    [key]
                );
                if (!row) {
                    return res.status(200).json({ ok: true, data: null });
                }
                try {
                    return res.status(200).json({ ok: true, data: JSON.parse(row.kv_value) });
                } catch {
                    return res.status(200).json({ ok: true, data: row.kv_value });
                }
            }

            if (req.method === 'POST') {
                const rawBody =
                    typeof req.body === 'string'
                        ? req.body
                        : JSON.stringify(req.body ?? null);
                await query(
                    `INSERT INTO app_kv_store (kv_key, kv_value)
                     VALUES (?, ?)
                     ON DUPLICATE KEY UPDATE kv_value = VALUES(kv_value)`,
                    [key, rawBody]
                );
                return res.status(200).json({ ok: true });
            }
        }

        return res.status(404).json({ ok: false, error: 'Unknown action' });
    } catch (err) {
        console.error('API kv error:', err);
        return res.status(500).json({
            ok: false,
            error: err?.code || 'Database error',
            message: err?.message || String(err)
        });
    }
}
