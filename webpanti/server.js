import http from 'node:http';
import mysql from 'mysql2/promise';

const PORT = process.env.API_PORT || 3001;
const MAX_BODY_BYTES = 1024 * 1024; // 1 MB

const pool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'panti_asuhan_db',
    waitForConnections: true,
    connectionLimit: 10
});

function sendJson(res, status, data) {
    res.writeHead(status, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': process.env.ALLOWED_ORIGIN || 'http://localhost:5173',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    res.end(JSON.stringify(data));
}

function readBody(req) {
    return new Promise((resolve, reject) => {
        let body = '';
        let size = 0;
        req.on('data', (chunk) => {
            size += chunk.length;
            if (size > MAX_BODY_BYTES) {
                reject(new Error('Payload terlalu besar (maksimal 1 MB)'));
                req.destroy();
                return;
            }
            body += chunk;
        });
        req.on('end', () => {
            try {
                resolve(body ? JSON.parse(body) : {});
            } catch {
                reject(new Error('Format JSON tidak valid'));
            }
        });
        req.on('error', reject);
    });
}

function calcAge(tanggalLahir) {
    if (!tanggalLahir) return null;
    const birth = new Date(tanggalLahir);
    if (Number.isNaN(birth.getTime())) return null;
    const diff = Date.now() - birth.getTime();
    if (diff < 0) return 0;
    return Math.floor(diff / (1000 * 60 * 60 * 24 * 365.25));
}

function mapStatusAnak(kategori) {
    if (kategori === 'Yatim Piatu') return 'YATIM_PIATU';
    if (kategori === 'Piatu') return 'PIATU';
    if (kategori === 'Dhuafa') return 'DHUAFA';
    return 'YATIM';
}

function mapKategoriAnak(statusAnak) {
    if (statusAnak === 'YATIM_PIATU') return 'Yatim Piatu';
    if (statusAnak === 'PIATU') return 'Piatu';
    if (statusAnak === 'DHUAFA') return 'Dhuafa';
    return 'Yatim';
}

function resolveTanggalLahir(body) {
    if (body.tanggalLahir) {
        const parsed = new Date(body.tanggalLahir);
        if (!Number.isNaN(parsed.getTime())) {
            return parsed.toISOString().slice(0, 10);
        }
    }
    const usiaNum = Number(body.usia);
    if (Number.isFinite(usiaNum) && usiaNum >= 0 && usiaNum <= 25) {
        const birthYear = new Date().getFullYear() - Math.floor(usiaNum);
        return `${birthYear}-01-01`;
    }
    return null;
}

function parseNumericId(pathname) {
    const raw = pathname.split('/').pop();
    if (!raw || !/^\d+$/.test(raw)) return null;
    return Number(raw);
}

const server = http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
        return sendJson(res, 204, {});
    }

    const url = new URL(req.url, `http://localhost:${PORT}`);
    const path = url.pathname;

    try {
        // Health check
        if (path === '/api/health' && req.method === 'GET') {
            await pool.query('SELECT 1');
            return sendJson(res, 200, { ok: true, database: process.env.DB_NAME || 'panti_asuhan_db' });
        }

        // GET /api/anak
        if (path === '/api/anak' && req.method === 'GET') {
            const [rows] = await pool.query('SELECT * FROM anak ORDER BY id_anak DESC');
            const mapped = rows.map((r) => ({
                id: r.id_anak,
                nik: r.nik || '',
                nama: r.nama || '',
                jk: r.jenis_kelamin === 'P' ? 'Perempuan' : 'Laki-laki',
                tanggalLahir: r.tanggal_lahir || '',
                usia: calcAge(r.tanggal_lahir),
                kategori: mapKategoriAnak(r.status_anak),
                jenjang: r.jenjang || '',
                sekolah: r.sekolah || '',
                alamatAsal: r.alamat_asal || '',
                hafalan: r.hafalan || '',
                kesehatan: r.kesehatan || '',
                statusMukim: r.status_mukim || 'Mukim Asrama',
                statusWali: r.nama_wali ? `Wali: ${r.nama_wali}` : 'Tanpa Wali / Terlantar',
                dokumenHukum: r.dokumen_hukum || 'Belum Diverifikasi',
                kondisiPsikologis: r.kondisi_psikologis || 'Belum Dinilai',
                latarBelakang: r.alasan_masuk || ''
            }));
            return sendJson(res, 200, mapped);
        }

        // POST /api/anak
        if (path === '/api/anak' && req.method === 'POST') {
            const body = await readBody(req);
            const nama = String(body.nama || '').trim();
            if (!nama || nama.length < 2) {
                return sendJson(res, 400, { error: 'Nama anak wajib diisi (minimal 2 karakter).' });
            }
            const tanggalLahir = resolveTanggalLahir(body);
            if (!tanggalLahir) {
                return sendJson(res, 400, { error: 'Tanggal lahir atau usia anak (0–25 tahun) tidak valid.' });
            }
            const jk = body.jk === 'Perempuan' ? 'P' : 'L';
            const statusAnak = mapStatusAnak(body.kategori);

            const [result] = await pool.query(
                `INSERT INTO anak (nama, jenis_kelamin, tanggal_lahir, status_anak, alasan_masuk, tanggal_masuk)
                 VALUES (?, ?, ?, ?, ?, CURDATE())`,
                [nama, jk, tanggalLahir, statusAnak, String(body.latarBelakang || '').trim()]
            );
            return sendJson(res, 201, { id: result.insertId, ...body, nama, tanggalLahir });
        }

        // PUT /api/anak/:id
        if (path.startsWith('/api/anak/') && req.method === 'PUT') {
            const id = parseNumericId(path);
            if (!id) {
                return sendJson(res, 400, { error: 'ID anak tidak valid.' });
            }
            const body = await readBody(req);
            const nama = String(body.nama || '').trim();
            if (!nama || nama.length < 2) {
                return sendJson(res, 400, { error: 'Nama anak wajib diisi (minimal 2 karakter).' });
            }
            const tanggalLahir = resolveTanggalLahir(body);
            if (!tanggalLahir) {
                return sendJson(res, 400, { error: 'Tanggal lahir atau usia anak (0–25 tahun) tidak valid.' });
            }
            const jk = body.jk === 'Perempuan' ? 'P' : 'L';
            const statusAnak = mapStatusAnak(body.kategori);

            const [result] = await pool.query(
                `UPDATE anak
                 SET nama = ?, jenis_kelamin = ?, tanggal_lahir = ?, status_anak = ?, alasan_masuk = ?
                 WHERE id_anak = ?`,
                [nama, jk, tanggalLahir, statusAnak, String(body.latarBelakang || '').trim(), id]
            );
            if (result.affectedRows === 0) {
                return sendJson(res, 404, { error: 'Data anak tidak ditemukan.' });
            }
            return sendJson(res, 200, { updated: true, id, ...body, nama, tanggalLahir });
        }

        // DELETE /api/anak/:id
        if (path.startsWith('/api/anak/') && req.method === 'DELETE') {
            const id = parseNumericId(path);
            if (!id) {
                return sendJson(res, 400, { error: 'ID anak tidak valid.' });
            }
            const [result] = await pool.query('DELETE FROM anak WHERE id_anak = ?', [id]);
            if (result.affectedRows === 0) {
                return sendJson(res, 404, { error: 'Data anak tidak ditemukan.' });
            }
            return sendJson(res, 200, { deleted: true, id });
        }

        // GET /api/kas
        if (path === '/api/kas' && req.method === 'GET') {
            const [rows] = await pool.query(
                'SELECT * FROM transaksi_kas ORDER BY tanggal DESC, id_transaksi DESC LIMIT 100'
            );
            return sendJson(res, 200, rows);
        }

        // GET /api/galeri
        if (path === '/api/galeri' && req.method === 'GET') {
            const [rows] = await pool.query(
                'SELECT * FROM foto_kegiatan ORDER BY tanggal_kegiatan DESC'
            );
            return sendJson(res, 200, rows);
        }

        // GET /api/donasi
        if (path === '/api/donasi' && req.method === 'GET') {
            const [rows] = await pool.query(
                'SELECT * FROM donasi ORDER BY tanggal_donasi DESC LIMIT 100'
            );
            return sendJson(res, 200, rows);
        }

        return sendJson(res, 404, { error: 'Endpoint tidak ditemukan' });
    } catch (err) {
        console.error('API Error:', err.message);
        const status = err.message.includes('Payload terlalu besar') ? 413 : 500;
        return sendJson(res, status, { error: err.message });
    }
});

server.listen(PORT, () => {
    console.log(`MySQL API Server berjalan di http://localhost:${PORT} (DB: ${process.env.DB_NAME || 'panti_asuhan_db'})`);
});
