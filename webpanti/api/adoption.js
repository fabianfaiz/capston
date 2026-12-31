import { query, queryOne, setCorsHeaders } from './_lib/db.js';
import { encryptJson, decryptJson } from './_lib/crypto.js';
import { evaluateCotaApplication } from '../src/lib/adoptionAssessment.js';
import {
    sanitizeAdoptionApplication,
    validateAdoptionApplication
} from '../src/lib/adoptionValidation.js';

async function ensureTable() {
    await query(`
        CREATE TABLE IF NOT EXISTS adoption_applications (
            id VARCHAR(64) NOT NULL,
            user_id VARCHAR(120) NULL,
            status VARCHAR(32) NOT NULL DEFAULT 'DITOLAK',
            auto_score TINYINT UNSIGNED NOT NULL DEFAULT 0,
            payload LONGTEXT NOT NULL,
            created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (id),
            KEY idx_adoption_user (user_id),
            KEY idx_adoption_status (status)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
}

function rowToRecord(row) {
    let payload = {};
    try {
        payload = decryptJson(row.payload) || {};
    } catch (err) {
        console.error('Gagal mendekripsi pengajuan adopsi:', err?.message || err);
        payload = { decryptError: true };
    }
    return {
        ...payload,
        id: row.id,
        userId: row.user_id || payload.userId || null,
        status: row.status,
        autoScore: Number(row.auto_score) || 0,
        createdAt: payload.createdAt || row.created_at
    };
}

function normalizeRecord(app, evaluation, existing = null) {
    const now = new Date().toISOString();
    const sanitized = sanitizeAdoptionApplication(app);
    const merged = {
        ...(existing || {}),
        ...sanitized,
        id: (existing && existing.id) || sanitized.id || `COTA-${Date.now()}`,
        userId: sanitized.userId || (existing && existing.userId) || null,
        submittedBy: sanitized.userId || sanitized.submittedBy || (existing && existing.userId) || null,
        status: evaluation.decision,
        autoScore: evaluation.score,
        evaluatedAt: now,
        createdAt: (existing && existing.createdAt) || sanitized.createdAt || now
    };
    // Pastikan field kompatibilitas terisi
    if (!merged.prefUsiaAnak && merged.usiaAnak) merged.prefUsiaAnak = merged.usiaAnak;
    if (!merged.prefStatusAnak && merged.statusAnak) merged.prefStatusAnak = merged.statusAnak;
    if (!merged.pekerjaanFinal) {
        merged.pekerjaanFinal =
            merged.pekerjaan === 'Lainnya' ? merged.pekerjaanCustom || 'Lainnya' : merged.pekerjaan || '';
    }
    if (!merged.tempatTinggalFinal) merged.tempatTinggalFinal = merged.tempatTinggal || '';
    if (!merged.alasanAdopsiFinal) merged.alasanAdopsiFinal = merged.alasanAdopsi || '';
    return merged;
}

export default async function handler(req, res) {
    setCorsHeaders(res);
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }

    const action = req.query?.action || '';

    try {
        if (action === 'health') {
            await ensureTable();
            return res.status(200).json({ ok: true, database: 'TiDB' });
        }

        await ensureTable();

        if (req.method === 'GET' && action === 'list') {
            const rows = await query(
                'SELECT id, user_id, status, auto_score, payload, created_at FROM adoption_applications ORDER BY created_at DESC'
            );
            return res.status(200).json({ ok: true, data: rows.map(rowToRecord) });
        }

        if (req.method === 'GET' && action === 'by-user') {
            const userId = String(req.query?.userId || '').trim();
            if (!userId) {
                return res.status(400).json({ ok: false, error: 'userId wajib diisi' });
            }
            const rows = await query(
                'SELECT id, user_id, status, auto_score, payload, created_at FROM adoption_applications WHERE user_id = ? ORDER BY created_at DESC',
                [userId]
            );
            return res.status(200).json({ ok: true, data: rows.map(rowToRecord) });
        }

        if (req.method === 'POST' && action === 'evaluate') {
            const app = sanitizeAdoptionApplication(req.body?.application || req.body || {});
            const evaluation = evaluateCotaApplication(app);
            const errors = validateAdoptionApplication(app);
            return res.status(200).json({ ok: true, evaluation, errors, valid: errors.length === 0 });
        }

        if (req.method === 'POST' && action === 'submit') {
            const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
            const userId = String(body.userId || '').trim();
            if (!userId) {
                return res.status(400).json({ ok: false, error: 'Sesi akun tidak ditemukan. Silakan masuk kembali.' });
            }

            const app = sanitizeAdoptionApplication(body.application || {});
            app.userId = userId;
            app.submittedBy = userId;

            const errors = validateAdoptionApplication(app);
            if (errors.length > 0) {
                return res.status(400).json({ ok: false, error: errors[0], errors });
            }

            // Satu akun hanya boleh punya satu pengajuan aktif (DITERIMA / menunggu).
            const existingActive = await queryOne(
                `SELECT id, status FROM adoption_applications
                 WHERE user_id = ? AND status IN ('DITERIMA', 'MENUNGGU_VERIFIKASI')
                 ORDER BY created_at DESC LIMIT 1`,
                [userId]
            );
            if (existingActive) {
                return res.status(409).json({
                    ok: false,
                    error:
                        existingActive.status === 'DITERIMA'
                            ? `Akun ini sudah memiliki pengajuan yang lolos pra-skrining (${existingActive.id}). Pengajuan baru tidak dapat dikirim ulang.`
                            : `Akun ini masih memiliki pengajuan yang sedang ditinjau (${existingActive.id}).`
                });
            }

            // ID unik yang dibuat server (abaikan ID dari klien saat submit baru).
            const uniqueId = `COTA-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
            const evaluation = evaluateCotaApplication(app);
            const record = normalizeRecord({ ...app, id: uniqueId }, evaluation, null);
            record.id = uniqueId;

            await query(
                `INSERT INTO adoption_applications (id, user_id, status, auto_score, payload)
                 VALUES (?, ?, ?, ?, ?)`,
                [uniqueId, userId, record.status, record.autoScore, encryptJson(record)]
            );

            return res.status(200).json({ ok: true, data: record, evaluation });
        }

        if (req.method === 'POST' && action === 'upsert') {
            // Dipakai admin (tambah/edit manual atau migrasi data lama).
            const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
            const incoming = sanitizeAdoptionApplication(body.application || body || {});
            if (!incoming.id) {
                incoming.id = `COTA-${Date.now()}`;
            }
            const existingRow = await queryOne(
                'SELECT id, user_id, status, auto_score, payload, created_at FROM adoption_applications WHERE id = ?',
                [incoming.id]
            );
            const existing = existingRow ? rowToRecord(existingRow) : null;
            const mergedInput = { ...(existing || {}), ...incoming };
            const evaluation = evaluateCotaApplication(mergedInput);
            const record = normalizeRecord(mergedInput, evaluation, existing);
            record.id = incoming.id;

            if (existingRow) {
                await query(
                    `UPDATE adoption_applications
                     SET user_id = ?, status = ?, auto_score = ?, payload = ?
                     WHERE id = ?`,
                    [record.userId || null, record.status, record.autoScore, encryptJson(record), record.id]
                );
            } else {
                await query(
                    `INSERT INTO adoption_applications (id, user_id, status, auto_score, payload)
                     VALUES (?, ?, ?, ?, ?)`,
                    [record.id, record.userId || null, record.status, record.autoScore, encryptJson(record)]
                );
            }

            return res.status(200).json({ ok: true, data: record, evaluation });
        }

        if (req.method === 'POST' && action === 'delete') {
            const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
            const id = String(body.id || '').trim();
            if (!id) return res.status(400).json({ ok: false, error: 'id wajib diisi' });
            await query('DELETE FROM adoption_applications WHERE id = ?', [id]);
            return res.status(200).json({ ok: true });
        }

        return res.status(404).json({ ok: false, error: 'Unknown action' });
    } catch (err) {
        console.error('API adoption error:', err);
        return res.status(500).json({
            ok: false,
            error: err?.code || 'Database error',
            message: err?.message || String(err)
        });
    }
}
