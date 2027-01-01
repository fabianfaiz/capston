import { query, queryOne, setCorsHeaders } from './_lib/db.js';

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

export default async function handler(req, res) {
    setCorsHeaders(res);
    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }

    const action = req.query?.action || '';

    try {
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
