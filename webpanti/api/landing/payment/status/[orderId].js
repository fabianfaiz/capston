import { setCorsHeaders } from '../../../_lib/db.js';
import { ordersStore, notificationsStore, getMidtransAuthHeader, API_URL } from '../../../_lib/ordersStore.js';

export default async function handler(req, res) {
    setCorsHeaders(res);
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    const { orderId } = req.query;
    const authHeader = getMidtransAuthHeader();

    let existing = ordersStore.get(orderId);
    const isNew = !existing;

    if (isNew) {
        existing = {
            order_id: orderId,
            customer_name: 'Donatur As-Sholihin',
            customer_email: 'donatur@assholihin.or.id',
            program: 'Santunan & Pendidikan Anak Yatim',
            amount: 0,
            status: 'pending',
            payment_channel: 'MIDTRANS SNAP',
            created_at: new Date().toISOString()
        };
    }

    const prevStatus = existing.status;
    let found = !isNew;

    try {
        const response = await fetch(`${API_URL}/${encodeURIComponent(orderId)}/status`, {
            headers: {
                'Accept': 'application/json',
                'Authorization': authHeader
            }
        });
        const midtransStatus = await response.json();

        if (midtransStatus && midtransStatus.transaction_status) {
            found = true;
            const txStatus = midtransStatus.transaction_status;
            if (txStatus === 'settlement' || txStatus === 'capture') {
                existing.status = 'paid';
            } else if (txStatus === 'pending') {
                existing.status = 'pending';
            } else if (['deny', 'cancel', 'expire', 'failure'].includes(txStatus)) {
                existing.status = txStatus === 'expire' ? 'expired' : 'failed';
            }

            if (midtransStatus.gross_amount) {
                existing.amount = parseFloat(midtransStatus.gross_amount);
            }
            if (midtransStatus.payment_type) {
                existing.payment_channel = midtransStatus.payment_type.replace(/_/g, ' ').toUpperCase();
            }
            if (midtransStatus.transaction_time) {
                existing.created_at = midtransStatus.transaction_time;
            }
            if (
                midtransStatus.customer_details &&
                midtransStatus.customer_details.first_name &&
                (!existing.customer_name || existing.customer_name === 'Donatur As-Sholihin')
            ) {
                existing.customer_name = midtransStatus.customer_details.first_name;
            }
        }
    } catch {
        // Gagal menghubungi Midtrans: pakai data yang sudah tersimpan di store.
    }

    // Jangan mengarang data default (nominal 50.000, status pending) untuk order yang
    // tidak dikenal. Frontend akan memakai catatan lokalnya sendiri.
    if (!found) {
        return res.status(404).json({
            success: false,
            status: 'error',
            message: 'Order tidak ditemukan pada penyedia pembayaran.'
        });
    }

    ordersStore.set(orderId, existing);

    if (prevStatus !== 'paid' && existing.status === 'paid') {
        notificationsStore.unshift({
            id: `NOTIF-${Date.now()}`,
            order_id: orderId,
            title: `Pembayaran Lunas: ${existing.customer_name}`,
            message: `${existing.customer_name} melunasi donasi Rp ${Number(existing.amount).toLocaleString('id-ID')} via ${existing.payment_channel}`,
            status: 'paid',
            amount: existing.amount,
            donor_name: existing.customer_name,
            time: new Date().toISOString(),
            read: false
        });
    }

    return res.status(200).json({
        success: true,
        data: existing
    });
}
