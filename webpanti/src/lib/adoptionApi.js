// Klien API pengajuan adopsi (Vercel Serverless + TiDB).
// Semua penilaian & penyimpanan data pengajuan dilakukan di server (api/adoption.js).
async function request(action, { method = 'GET', query = {}, body } = {}) {
    const params = new URLSearchParams({ action, ...query });
    try {
        const res = await fetch(`/api/adoption?${params.toString()}`, {
            method,
            headers: method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
            body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined
        });

        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
            return { ok: false, unavailable: true, status: res.status, error: 'API adopsi tidak tersedia.' };
        }
        const json = await res.json();
        if (res.status === 404 || res.status === 405) {
            return { ok: false, unavailable: true, status: res.status, error: json?.error || 'API adopsi tidak tersedia.' };
        }
        return { ...json, status: res.status, ok: res.ok && json?.ok !== false };
    } catch (err) {
        return {
            ok: false,
            unavailable: true,
            network: true,
            error: err?.message || 'Gagal terhubung ke server.'
        };
    }
}

export function fetchAdoptionList() {
    return request('list');
}

export function fetchAdoptionByUser(userId) {
    return request('by-user', { query: { userId } });
}

export function submitAdoptionApplication(application, userId) {
    return request('submit', { method: 'POST', body: { application, userId } });
}

export function upsertAdoptionApplication(application) {
    return request('upsert', { method: 'POST', body: { application } });
}

export function deleteAdoptionApplication(id) {
    return request('delete', { method: 'POST', body: { id } });
}
