import crypto from 'node:crypto';

// Enkripsi payload pengajuan adopsi (data pribadi + dokumen) sebelum disimpan di TiDB.
// Set ADOPTION_DATA_KEY di environment Vercel. Bila tidak ada, kunci diturunkan
// dari DB_PASSWORD (fallback lokal) agar data tetap terenkripsi.
function getKey() {
    const secret = process.env.ADOPTION_DATA_KEY || process.env.DB_PASSWORD;
    if (!secret) {
        if (process.env.NODE_ENV === 'production' || process.env.VERCEL === '1') {
            throw new Error('ADOPTION_DATA_KEY atau DB_PASSWORD wajib diset di environment produksi.');
        }
        return crypto.createHash('sha256').update('assholihin-adoption-local-dev-key').digest();
    }
    return crypto.createHash('sha256').update(String(secret)).digest();
}

const PREFIX = 'enc:v1:';

export function encryptJson(obj) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(obj), 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptJson(payload) {
    const text = String(payload ?? '');
    if (!text.startsWith(PREFIX)) {
        // Data lama/plain (mis. hasil migrasi manual) tetap bisa dibaca.
        return JSON.parse(text);
    }
    const parts = text.slice(PREFIX.length).split(':');
    if (parts.length !== 3) throw new Error('Format payload terenkripsi tidak valid');
    const [ivB64, tagB64, dataB64] = parts;
    const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), Buffer.from(ivB64, 'base64'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
    const decrypted = Buffer.concat([
        decipher.update(Buffer.from(dataB64, 'base64')),
        decipher.final()
    ]);
    return JSON.parse(decrypted.toString('utf8'));
}
