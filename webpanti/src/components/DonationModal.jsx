import { Fragment, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, Transition } from '@headlessui/react';
import {
    XMarkIcon,
    LockClosedIcon,
    CheckCircleIcon,
    QrCodeIcon,
    BuildingLibraryIcon,
    DocumentArrowUpIcon,
    ClipboardDocumentIcon,
    ArrowLeftIcon
} from '@heroicons/react/24/outline';
import axios from 'axios';
import {
    readPrograms,
    readPaymentSettings,
    getActiveBankAccounts
} from '../lib/appData';
import {
    makeOrderId,
    formatDateId,
    upsertDonation,
    updateDonation,
    readDonationHistory,
    renameDonationId
} from '../lib/donations';

const PREDEFINED_AMOUNTS = [
    { label: 'Rp 25.000', value: 25000 },
    { label: 'Rp 50.000', value: 50000 },
    { label: 'Rp 100.000', value: 100000 },
    { label: 'Rp 250.000', value: 250000 },
    { label: 'Rp 500.000', value: 500000 },
    { label: 'Rp 1.000.000', value: 1000000 }
];

const formatIDR = (val) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0
    }).format(Number(val) || 0);

export default function DonationModal({ isOpen, setIsOpen, initialData }) {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [paymentMethod, setPaymentMethod] = useState('gateway'); // 'gateway' | 'qris' | 'bank'
    const [isAnonymous, setIsAnonymous] = useState(false);
    const [activePrograms, setActivePrograms] = useState([]);
    const [paymentSettings, setPaymentSettings] = useState(() => readPaymentSettings());
    const [manualOrder, setManualOrder] = useState(null);
    const [proof, setProof] = useState({ dataUrl: '', name: '' });
    const [submitted, setSubmitted] = useState(false);
    const [infoMessage, setInfoMessage] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [copiedField, setCopiedField] = useState('');
    const [formData, setFormData] = useState({
        nama: '',
        email: '',
        nominal: 50000,
        programId: '',
        program: 'Santunan & Pendidikan Anak Yatim',
        pesan: '',
        no_wa: '',
        bankId: ''
    });

    const refreshSettings = () => {
        const programs = readPrograms().filter(
            (p) => p.status !== 'SELESAI' && (p.collected || 0) < (p.target || 1)
        );
        const settings = readPaymentSettings();
        const banks = getActiveBankAccounts(settings);
        setActivePrograms(programs);
        setPaymentSettings(settings);
        setFormData((prev) => {
            let programId = prev.programId;
            if (!programId || !programs.some((p) => String(p.id) === String(programId))) {
                const match = programs.find((p) => p.title === prev.program) || programs[0];
                programId = match ? String(match.id) : '';
            }
            const bankId =
                prev.bankId && banks.some((b) => String(b.id) === String(prev.bankId))
                    ? prev.bankId
                    : banks[0]
                    ? String(banks[0].id)
                    : '';
            return { ...prev, programId, bankId };
        });
    };

    useEffect(() => {
        if (!isOpen) return;
        setManualOrder(null);
        setProof({ dataUrl: '', name: '' });
        setSubmitted(false);
        setInfoMessage('');
        setErrorMessage('');
        setPaymentMethod('gateway');
        refreshSettings();
        try {
            const raw = localStorage.getItem('assholihin_auth_session');
            const user = raw ? JSON.parse(raw) : null;
            if (user) {
                setFormData((prev) => ({
                    ...prev,
                    nama: user.displayName || user.fullName || user.name || prev.nama,
                    no_wa: user.phone || user.no_wa || user.whatsapp || prev.no_wa,
                    email: user.email || prev.email
                }));
            }
        } catch {
            // ignore
        }
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen || !initialData) return;
        setFormData((prev) => {
            const match = activePrograms.find((p) => p.title === initialData.program);
            return {
                ...prev,
                nominal: initialData.amount || prev.nominal,
                program: initialData.program || prev.program,
                programId: match ? String(match.id) : prev.programId
            };
        });
    }, [initialData, isOpen, activePrograms]);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleAmountClick = (amount) => {
        setFormData({ ...formData, nominal: amount });
    };

    const handleProgramChange = (e) => {
        const programId = e.target.value;
        const found = activePrograms.find((p) => String(p.id) === String(programId));
        setFormData({ ...formData, programId, program: found?.title || formData.program });
    };

    const activeBanks = getActiveBankAccounts(paymentSettings);
    const qrisEnabled = paymentSettings?.qris?.enabled !== false;
    const selectedProgram =
        activePrograms.find((p) => String(p.id) === String(formData.programId)) || null;
    const programTitle = selectedProgram?.title || formData.program;
    const programId = selectedProgram?.id || formData.programId || '';
    const nominal = Math.max(10000, Number(formData.nominal) || 0);
    const donorName = isAnonymous ? 'Hamba Allah' : formData.nama || 'Hamba Allah';
    const donorEmail = formData.email || 'donatur@assholihin.or.id';

    const resetForm = () => {
        setFormData({
            nama: '',
            email: '',
            nominal: 50000,
            programId: activePrograms[0] ? String(activePrograms[0].id) : '',
            program: activePrograms[0]?.title || 'Santunan & Pendidikan Anak Yatim',
            pesan: '',
            no_wa: '',
            bankId: activeBanks[0] ? String(activeBanks[0].id) : ''
        });
        setIsAnonymous(false);
        setProof({ dataUrl: '', name: '' });
        setSubmitted(false);
        setManualOrder(null);
        setInfoMessage('');
        setErrorMessage('');
    };

    const closeModal = () => {
        setIsOpen(false);
    };

    const createManualOrder = (methodLabel, methodType, extraMeta = {}) => {
        const orderId = extraMeta.orderId || makeOrderId('DONASI');
        const nowIso = new Date().toISOString();
        const activeUserId = (() => {
            try {
                const u = JSON.parse(localStorage.getItem('assholihin_auth_session') || 'null');
                return u?.id || '';
            } catch {
                return '';
            }
        })();
        const metaObj = {
            order_id: orderId,
            userId: activeUserId,
            mode: 'manual',
            payment_method: methodType === 'bank' ? 'TRANSFER BANK' : 'QRIS',
            method: methodLabel,
            customer_name: donorName,
            customer_email: donorEmail,
            no_wa: formData.no_wa || '',
            amount: nominal,
            program: programTitle,
            programId,
            pesan: formData.pesan || '',
            status: 'Menunggu Konfirmasi',
            created_at: nowIso,
            expires_at: null
        };
        try {
            localStorage.setItem(`donasi_meta_${orderId}`, JSON.stringify(metaObj));
        } catch {
            // ignore
        }

        const existing = readDonationHistory().find((d) => String(d.id) === String(orderId));
        const entry = {
            id: orderId,
            userId: activeUserId,
            donorName,
            email: donorEmail,
            no_wa: formData.no_wa || '',
            date: formatDateId(nowIso),
            program: programTitle,
            programId,
            amount: nominal,
            method: methodLabel,
            mode: 'manual',
            status: 'Menunggu Konfirmasi',
            note: formData.pesan || '',
            source: 'Publik',
            created_at: nowIso,
            expires_at: null
        };

        if (existing) {
            updateDonation(orderId, entry, {
                log: true,
                actor: 'Donatur (Publik)',
                action: 'ubah',
                summary: `Pengajuan donasi ${orderId} dialihkan ke ${methodLabel}`
            });
        } else {
            upsertDonation(entry, {
                log: true,
                actor: 'Donatur (Publik)',
                summary: `Pengajuan donasi ${orderId} a.n. ${donorName} (${formatIDR(nominal)}) untuk ${programTitle} via ${methodLabel}`
            });
        }

        setManualOrder({
            orderId,
            amount: nominal,
            program: programTitle,
            methodType,
            methodLabel,
            bankId: methodType === 'bank' ? formData.bankId : '',
            donorName
        });
        if (formData.bankId) {
            const bank = activeBanks.find((b) => String(b.id) === String(formData.bankId));
            if (bank) setManualOrder((prev) => ({ ...prev, bank }));
        }
        setProof({ dataUrl: '', name: '' });
        setSubmitted(false);
    };

    const handleManualSubmit = (e) => {
        e.preventDefault();
        setErrorMessage('');
        if (paymentMethod === 'bank' && !formData.bankId) {
            setErrorMessage('Rekening bank belum dikonfigurasi admin. Silakan gunakan QRIS.');
            return;
        }
        const bank = activeBanks.find((b) => String(b.id) === String(formData.bankId));
        const methodLabel =
            paymentMethod === 'bank'
                ? `Transfer ${bank?.name || 'Bank'}`
                : `QRIS Manual (${paymentSettings?.qris?.nmid || 'QRIS Resmi'})`;
        createManualOrder(methodLabel, paymentMethod === 'bank' ? 'bank' : 'qris');
    };

    const handleGatewaySubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setErrorMessage('');
        setInfoMessage('');

        const orderId = makeOrderId('DONASI');
        const nowIso = new Date().toISOString();
        const expiresAtIso = new Date(Date.now() + 15 * 60 * 1000).toISOString();
        const activeUserId = (() => {
            try {
                const u = JSON.parse(localStorage.getItem('assholihin_auth_session') || 'null');
                return u?.id || '';
            } catch {
                return '';
            }
        })();
        const metaObj = {
            order_id: orderId,
            userId: activeUserId,
            mode: 'gateway',
            customer_name: donorName,
            customer_email: donorEmail,
            no_wa: formData.no_wa || '',
            amount: nominal,
            program: programTitle,
            programId,
            pesan: formData.pesan || '',
            method: 'MIDTRANS SNAP',
            status: 'Menunggu Pembayaran',
            created_at: nowIso,
            expires_at: expiresAtIso
        };
        try {
            localStorage.setItem('last_order_id', orderId);
            localStorage.setItem(`donasi_meta_${orderId}`, JSON.stringify(metaObj));
        } catch {
            // ignore
        }

        // Catat pengajuan lebih dulu agar admin selalu mendeteksi donasi yang masuk,
        // walaupun gateway otomatis sedang tidak tersedia.
        upsertDonation(
            {
                id: orderId,
                userId: activeUserId,
                donorName,
                email: donorEmail,
                no_wa: formData.no_wa || '',
                date: formatDateId(nowIso),
                program: programTitle,
                programId,
                amount: nominal,
                method: 'MIDTRANS SNAP',
                mode: 'gateway',
                status: 'Menunggu Pembayaran',
                note: formData.pesan || '',
                source: 'Publik',
                created_at: nowIso,
                expires_at: expiresAtIso
            },
            {
                log: true,
                actor: 'Donatur (Publik)',
                summary: `Pengajuan donasi ${orderId} a.n. ${donorName} (${formatIDR(nominal)}) untuk ${programTitle}`
            }
        );

        try {
            const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api';
            const response = await axios.post(`${baseUrl}/v1/donation`, {
                order_id: orderId,
                donor_name: donorName,
                nama: donorName,
                donor_email: donorEmail,
                email: donorEmail,
                amount: nominal,
                nominal,
                program: programTitle,
                program_id: programId,
                no_wa: formData.no_wa,
                pesan: formData.pesan
                    ? `[${programTitle}] ${formData.pesan}`
                    : `Donasi ${programTitle}`
            });

            const snapToken = response.data.token || response.data.data?.token;
            const paymentUrl = response.data.payment_url || response.data.data?.payment_url;
            const gatewayOrderId = response.data.invoice_number || response.data.data?.order_id || orderId;

            if (!snapToken && !paymentUrl) {
                throw new Error(response.data.message || 'Token pembayaran gateway belum tersedia');
            }

            // Bila server mengembalikan order id berbeda, migrasikan catatan lokal.
            if (gatewayOrderId !== orderId) {
                const oldMeta = localStorage.getItem(`donasi_meta_${orderId}`);
                localStorage.setItem(`donasi_meta_${gatewayOrderId}`, oldMeta || JSON.stringify(metaObj));
                localStorage.removeItem(`donasi_meta_${orderId}`);
                const list = readDonationHistory();
                const oldEntry = list.find((d) => String(d.id) === String(orderId));
                if (oldEntry) {
                    renameDonationId(orderId, gatewayOrderId);
                } else {
                    upsertDonation(
                        {
                            id: gatewayOrderId,
                            userId: (() => {
                                try {
                                    const u = JSON.parse(localStorage.getItem('assholihin_auth_session') || 'null');
                                    return u?.id ?? '';
                                } catch {
                                    return '';
                                }
                            })(),
                            donorName,
                            email: donorEmail,
                            no_wa: formData.no_wa || '',
                            date: formatDateId(nowIso),
                            program: programTitle,
                            programId,
                            amount: nominal,
                            method: 'MIDTRANS SNAP',
                            mode: 'gateway',
                            status: 'Menunggu Pembayaran',
                            note: formData.pesan || '',
                            source: 'Publik',
                            created_at: nowIso,
                            expires_at: expiresAtIso
                        },
                        { log: false }
                    );
                }
            }

            const finalOrderId = gatewayOrderId;
            const metaUpdate = { ...metaObj, order_id: finalOrderId, payment_url: paymentUrl || '', token: snapToken || '' };
            try {
                localStorage.setItem(`donasi_meta_${finalOrderId}`, JSON.stringify(metaUpdate));
            } catch {}
            updateDonation(
                finalOrderId,
                {
                    payment_url: paymentUrl || '',
                    token: snapToken || '',
                    status: 'Menunggu Pembayaran'
                },
                { log: false }
            );

            if (snapToken && window.snap) {
                setIsOpen(false);
                setLoading(false);
                window.snap.pay(snapToken, {
                    onSuccess: (result) => {
                        const id = result.order_id || finalOrderId;
                        updateDonation(
                            id,
                            {
                                method: (result.payment_type || 'Midtrans Snap').replace(/_/g, ' ').toUpperCase(),
                                status: 'Berhasil'
                            },
                            {
                                log: true,
                                actor: 'Sistem Midtrans',
                                action: 'verifikasi',
                                summary: `Pembayaran ${id} berhasil via Midtrans`
                            }
                        );
                        window.location.href = `/success?order_id=${id}`;
                    },
                    onPending: (result) => {
                        const id = result.order_id || finalOrderId;
                        updateDonation(
                            id,
                            {
                                method: (result.payment_type || 'Midtrans Snap').replace(/_/g, ' ').toUpperCase(),
                                status: 'Menunggu Pembayaran'
                            },
                            { log: false }
                        );
                        window.location.href = `/pending?order_id=${id}`;
                    },
                    onError: (result) => {
                        console.error('Midtrans Payment Error:', result);
                    },
                    onClose: () => {
                        console.log('Popup Midtrans ditutup oleh donatur');
                    }
                });
            } else if (paymentUrl) {
                setIsOpen(false);
                window.location.href = paymentUrl;
            } else {
                throw new Error('Token pembayaran Midtrans belum tersedia');
            }
        } catch (error) {
            console.error('Donation Error:', error);
            // Fallback: sambungkan pengajuan yang sama ke QRIS / transfer bank manual.
            setLoading(false);
            setPaymentMethod(qrisEnabled ? 'qris' : 'bank');
            createManualOrder(
                qrisEnabled ? 'QRIS Resmi (Manual)' : 'Transfer Bank (Manual)',
                qrisEnabled ? 'qris' : 'bank',
                { orderId }
            );
            setInfoMessage(
                'Gateway otomatis sedang tidak tersedia. Pengajuan Anda tetap tersimpan — silakan selesaikan pembayaran melalui QRIS atau transfer bank lalu unggah bukti transfer.'
            );
        }
    };

    const handleProofChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            setErrorMessage('Bukti transfer harus berupa gambar JPG/PNG.');
            return;
        }
        if (file.size > 2.5 * 1024 * 1024) {
            setErrorMessage('Ukuran bukti transfer maksimal 2,5 MB.');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            setProof({ dataUrl: String(reader.result || ''), name: file.name });
            setErrorMessage('');
        };
        reader.readAsDataURL(file);
    };

    const handleSubmitProof = (e) => {
        e.preventDefault();
        if (!manualOrder) return;
        if (!proof.dataUrl) {
            setErrorMessage('Silakan unggah foto bukti transfer terlebih dahulu.');
            return;
        }
        const { orderId, methodLabel } = manualOrder;
        try {
            const metaRaw = localStorage.getItem(`donasi_meta_${orderId}`);
            const meta = metaRaw ? JSON.parse(metaRaw) : {};
            localStorage.setItem(
                `donasi_meta_${orderId}`,
                JSON.stringify({
                    ...meta,
                    order_id: orderId,
                    mode: 'manual',
                    method: methodLabel,
                    proofImage: proof.dataUrl,
                    proofName: proof.name,
                    status: 'Menunggu Konfirmasi',
                    uploaded_at: new Date().toISOString()
                })
            );
        } catch {}

        updateDonation(
            orderId,
            {
                proofImage: proof.dataUrl,
                proofName: proof.name,
                method: methodLabel,
                mode: 'manual',
                status: 'Menunggu Konfirmasi'
            },
            {
                log: true,
                actor: 'Donatur (Publik)',
                action: 'ubah',
                summary: `Bukti transfer diunggah untuk donasi ${orderId} via ${methodLabel}`
            }
        );
        setSubmitted(true);
        setErrorMessage('');
    };

    const copyText = async (text, field) => {
        try {
            await navigator.clipboard.writeText(String(text));
            setCopiedField(field);
            setTimeout(() => setCopiedField(''), 2000);
        } catch {
            // ignore
        }
    };

    const adminWa = (() => {
        try {
            return localStorage.getItem('assholihin_admin_wa') || '6281234567890';
        } catch {
            return '6281234567890';
        }
    })();

    const methodCards = [
        {
            id: 'gateway',
            title: 'Checkout Otomatis',
            desc: 'VA / E-Wallet / QRIS via Midtrans',
            icon: BuildingLibraryIcon,
            disabled: false
        },
        {
            id: 'bank',
            title: 'Transfer Bank',
            desc: activeBanks.length ? 'Transfer ke rekening yayasan' : 'Belum ada rekening aktif',
            icon: BuildingLibraryIcon,
            disabled: activeBanks.length === 0
        }
    ];

    return (
        <Transition show={isOpen} as={Fragment}>
            <Dialog onClose={closeModal} className="relative z-50">
                <Transition.Child
                    as={Fragment}
                    enter="ease-out duration-200"
                    enterFrom="opacity-0"
                    enterTo="opacity-100"
                    leave="ease-in duration-150"
                    leaveFrom="opacity-100"
                    leaveTo="opacity-0"
                >
                    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs" />
                </Transition.Child>

                <div className="fixed inset-0 overflow-y-auto">
                    <div className="flex min-h-full items-center justify-center p-4">
                        <Transition.Child
                            as={Fragment}
                            enter="ease-out duration-200"
                            enterFrom="opacity-0 scale-95"
                            enterTo="opacity-100 scale-100"
                            leave="ease-in duration-150"
                            leaveFrom="opacity-100 scale-100"
                            leaveTo="opacity-0 scale-95"
                        >
                            <Dialog.Panel className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 shadow-elevated overflow-hidden">
                                {/* Modal Header */}
                                <div className="px-6 py-4 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between">
                                    <div>
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                                            {manualOrder ? 'Selesaikan Pembayaran' : 'Formulir Donasi Resmi'}
                                        </span>
                                        <Dialog.Title className="text-base sm:text-lg font-bold text-slate-900">
                                            Panti Asuhan As-Sholihin Jombang
                                        </Dialog.Title>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={closeModal}
                                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 transition-colors"
                                    >
                                        <XMarkIcon className="w-5 h-5" />
                                    </button>
                                </div>

                                {!manualOrder ? (
                                    <form
                                        onSubmit={paymentMethod === 'gateway' ? handleGatewaySubmit : handleManualSubmit}
                                        className="p-6 space-y-5"
                                    >
                                        {/* Metode Pembayaran */}
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-2">
                                                Metode Pembayaran
                                            </label>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                {methodCards.map((m) => {
                                                    const Icon = m.icon;
                                                    const active = paymentMethod === m.id;
                                                    return (
                                                        <button
                                                            key={m.id}
                                                            type="button"
                                                            disabled={m.disabled}
                                                            onClick={() => setPaymentMethod(m.id)}
                                                            className={`text-left p-3 rounded-xl border transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                                                                active
                                                                    ? 'border-primary bg-primary-light ring-1 ring-primary'
                                                                    : 'border-slate-200 hover:bg-slate-50'
                                                            }`}
                                                        >
                                                            <Icon className={`w-4 h-4 mb-1 ${active ? 'text-primary' : 'text-slate-500'}`} />
                                                            <div className="text-xs font-bold text-slate-900">{m.title}</div>
                                                            <div className="text-[10px] text-slate-500 leading-snug">{m.desc}</div>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        {/* Selected Program */}
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                                                Akad &amp; Program Penyaluran
                                            </label>
                                            <select
                                                name="programId"
                                                value={formData.programId}
                                                onChange={handleProgramChange}
                                                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50/50 text-sm font-semibold text-slate-800 focus:outline-none focus:border-primary"
                                            >
                                                {activePrograms.length > 0 ? (
                                                    activePrograms.map((p) => (
                                                        <option key={p.id} value={String(p.id)}>
                                                            {p.title} ({p.category})
                                                        </option>
                                                    ))
                                                ) : (
                                                    <option value="">Santunan &amp; Pendidikan Anak Yatim</option>
                                                )}
                                            </select>
                                        </div>

                                        {/* Nominal Selection */}
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-600 mb-2">
                                                Pilih Nominal Donasi <span className="text-rose-500">*</span>
                                            </label>
                                            <div className="grid grid-cols-3 gap-2 mb-3">
                                                {PREDEFINED_AMOUNTS.map((item) => (
                                                    <button
                                                        key={item.value}
                                                        type="button"
                                                        onClick={() => handleAmountClick(item.value)}
                                                        className={`py-2 px-3 rounded-lg text-xs font-semibold border tabular-nums transition-all ${
                                                            Number(formData.nominal) === item.value
                                                                ? 'border-primary bg-primary-light text-primary ring-1 ring-primary'
                                                                : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                                                        }`}
                                                    >
                                                        {item.label}
                                                    </button>
                                                ))}
                                            </div>
                                            <div className="relative">
                                                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-sm font-bold text-slate-400">
                                                    Rp
                                                </span>
                                                <input
                                                    type="text"
                                                    inputMode="numeric"
                                                    name="nominal"
                                                    required
                                                    value={formData.nominal ? new Intl.NumberFormat('id-ID').format(Number(String(formData.nominal).replace(/\D/g, '')) || 0) : ''}
                                                    onChange={(e) => {
                                                        const raw = e.target.value.replace(/\D/g, '');
                                                        setFormData({ ...formData, nominal: raw ? Number(raw) : '' });
                                                    }}
                                                    placeholder="Masukkan nominal lainnya"
                                                    className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 text-sm font-bold text-slate-900 focus:outline-none focus:border-primary tabular-nums"
                                                />
                                            </div>
                                        </div>

                                        {/* Pilihan Bank (jika Transfer Bank) */}
                                        {paymentMethod === 'bank' && activeBanks.length > 0 && (
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                                                    Pilih Rekening Tujuan
                                                </label>
                                                <select
                                                    name="bankId"
                                                    value={formData.bankId}
                                                    onChange={handleChange}
                                                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-800 focus:outline-none focus:border-primary"
                                                >
                                                    {activeBanks.map((b) => (
                                                        <option key={b.id} value={String(b.id)}>
                                                            {b.name} — {b.accountNumber} a.n. {b.accountName}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        )}

                                        {/* Donor Identity */}
                                        <div className="space-y-3 pt-1">
                                            <div className="flex items-center justify-between">
                                                <label className="text-xs font-semibold text-slate-600">
                                                    Identitas Donatur
                                                </label>
                                                <label className="inline-flex items-center gap-2 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={isAnonymous}
                                                        onChange={(e) => setIsAnonymous(e.target.checked)}
                                                        className="rounded border-slate-300 text-primary focus:ring-primary"
                                                    />
                                                    <span className="text-xs font-medium text-slate-700">
                                                        Sembunyikan nama (Hamba Allah)
                                                    </span>
                                                </label>
                                            </div>

                                            {!isAnonymous && (
                                                <div>
                                                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                                        Nama Lengkap <span className="text-rose-500">*</span>
                                                    </label>
                                                    <input
                                                        type="text"
                                                        name="nama"
                                                        required={!isAnonymous}
                                                        value={formData.nama}
                                                        onChange={handleChange}
                                                        placeholder="Nama Lengkap Anda"
                                                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-primary"
                                                    />
                                                </div>
                                            )}

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                                        No. WhatsApp <span className="text-rose-500">*</span>
                                                    </label>
                                                    <input
                                                        type="tel"
                                                        name="no_wa"
                                                        required
                                                        value={formData.no_wa}
                                                        onChange={handleChange}
                                                        placeholder="Untuk E-Kwitansi"
                                                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-primary"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                                        Email
                                                    </label>
                                                    <input
                                                        type="email"
                                                        name="email"
                                                        value={formData.email}
                                                        onChange={handleChange}
                                                        placeholder="contoh@email.com"
                                                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-primary"
                                                    />
                                                </div>
                                            </div>

                                            <div>
                                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                                    Doa atau Niat Kebaikan
                                                </label>
                                                <textarea
                                                    name="pesan"
                                                    rows="2"
                                                    value={formData.pesan}
                                                    onChange={handleChange}
                                                    placeholder="Tuliskan doa atau niat kebaikan untuk diaminkan bersama santri..."
                                                    className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-primary"
                                                />
                                            </div>
                                        </div>

                                        {errorMessage && (
                                            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                                                {errorMessage}
                                            </div>
                                        )}
                                        {infoMessage && (
                                            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs font-medium text-amber-800">
                                                {infoMessage}
                                            </div>
                                        )}

                                        {/* Summary & Submit */}
                                        <div className="pt-3 border-t border-slate-100">
                                            <div className="flex items-center justify-between text-sm mb-4">
                                                <span className="text-slate-600 font-medium">Total Donasi:</span>
                                                <span className="text-lg font-bold text-primary tabular-nums">
                                                    {formatIDR(nominal)}
                                                </span>
                                            </div>

                                            <button
                                                type="submit"
                                                disabled={loading}
                                                className="w-full py-3 px-5 rounded-lg bg-primary hover:bg-primary-hover text-white font-semibold text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                                            >
                                                {loading ? (
                                                    <span>Memproses Koneksi Gateway...</span>
                                                ) : paymentMethod === 'gateway' ? (
                                                    <>
                                                        <LockClosedIcon className="w-4 h-4" />
                                                        <span>Bayar Sekarang ({formatIDR(nominal)})</span>
                                                    </>
                                                ) : paymentMethod === 'qris' ? (
                                                    <>
                                                        <QrCodeIcon className="w-4 h-4" />
                                                        <span>Lanjut ke QRIS ({formatIDR(nominal)})</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <BuildingLibraryIcon className="w-4 h-4" />
                                                        <span>Lanjut Transfer Bank ({formatIDR(nominal)})</span>
                                                    </>
                                                )}
                                            </button>
                                            <p className="text-[11px] text-slate-400 text-center mt-2.5">
                                                Pengajuan otomatis tercatat di sistem admin. Status donasi dapat dipantau di Portal Donatur.
                                            </p>
                                        </div>
                                    </form>
                                ) : (
                                    /* ================= LANGKAH 2: QRIS / TRANSFER BANK ================= */
                                    <div className="p-6 space-y-5">
                                        <div className="flex items-start justify-between gap-3 p-4 rounded-xl bg-primary-light/70 border border-emerald-200">
                                            <div>
                                                <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                                                    Kode Pengajuan
                                                </p>
                                                <p className="text-sm font-mono font-bold text-slate-900">{manualOrder.orderId}</p>
                                                <p className="text-xs text-slate-600 mt-1">
                                                    {manualOrder.program} • {manualOrder.donorName}
                                                </p>
                                            </div>
                                            <div className="text-right">
                                                <p className="text-[11px] font-semibold text-slate-500">Total Transfer</p>
                                                <p className="text-lg font-extrabold text-primary tabular-nums">
                                                    {formatIDR(manualOrder.amount)}
                                                </p>
                                            </div>
                                        </div>

                                        {infoMessage && (
                                            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs font-medium text-amber-800">
                                                {infoMessage}
                                            </div>
                                        )}

                                        {submitted ? (
                                            <div className="text-center space-y-4 py-4">
                                                <div className="mx-auto w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center">
                                                    <CheckCircleIcon className="w-8 h-8 text-emerald-600" />
                                                </div>
                                                <div>
                                                    <h3 className="text-base font-bold text-slate-900">
                                                        Bukti Transfer Terkirim!
                                                    </h3>
                                                    <p className="text-xs text-slate-600 mt-1 max-w-sm mx-auto">
                                                        Pengajuan <span className="font-mono font-semibold">{manualOrder.orderId}</span> sudah
                                                        masuk ke Dashboard Admin dengan status <strong>Menunggu Konfirmasi</strong>. E-Kwitansi
                                                        terbit otomatis setelah admin memverifikasi pembayaran.
                                                    </p>
                                                </div>
                                                <div className="flex flex-col sm:flex-row gap-2 justify-center">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setIsOpen(false);
                                                            navigate('/portal-donatur');
                                                        }}
                                                        className="btn-primary justify-center text-xs py-2.5 px-5"
                                                    >
                                                        Lihat Riwayat di Portal Donatur
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={resetForm}
                                                        className="px-5 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                                    >
                                                        Donasi Lagi
                                                    </button>
                                                </div>
                                            </div>
                                        ) : manualOrder.methodType === 'bank' ? (
                                            <div className="space-y-3">
                                                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                                                    <BuildingLibraryIcon className="w-5 h-5 text-primary" />
                                                    <span>Transfer ke Rekening Resmi Yayasan</span>
                                                </div>
                                                {activeBanks.map((bank) => (
                                                    <div
                                                        key={bank.id}
                                                        className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 flex items-center justify-between gap-3"
                                                    >
                                                        <div>
                                                            <p className="text-xs font-semibold text-slate-500">{bank.name}</p>
                                                            <p className="text-lg font-mono font-extrabold tracking-wide text-slate-900">
                                                                {bank.accountNumber}
                                                            </p>
                                                            <p className="text-xs text-slate-600">a.n. {bank.accountName}</p>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => copyText(bank.accountNumber, bank.id)}
                                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                                                        >
                                                            <ClipboardDocumentIcon className="w-4 h-4" />
                                                            <span>{copiedField === bank.id ? 'Tersalin' : 'Salin'}</span>
                                                        </button>
                                                    </div>
                                                ))}
                                                <button
                                                    type="button"
                                                    onClick={() => copyText(manualOrder.amount, 'amount')}
                                                    className="w-full py-2 rounded-lg border border-dashed border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                                >
                                                    {copiedField === 'amount'
                                                        ? 'Nominal tersalin!'
                                                        : `Salin Nominal: ${formatIDR(manualOrder.amount)}`}
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="text-center space-y-3">
                                                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-[11px] font-semibold border border-emerald-200">
                                                    <CheckCircleIcon className="w-4 h-4 text-emerald-600" />
                                                    <span>
                                                        QRIS Resmi (NMID: {paymentSettings?.qris?.nmid || 'ID1026507480998'})
                                                    </span>
                                                </div>
                                                <div className="max-w-[240px] mx-auto p-3 bg-white rounded-xl border border-slate-200 shadow-sm">
                                                    <img
                                                        src={`${import.meta.env.BASE_URL}${paymentSettings?.qris?.image || 'img/qris_assholihin.jpg'}`}
                                                        alt="QRIS LKSA As Sholihin"
                                                        className="w-full h-auto rounded-lg"
                                                    />
                                                </div>
                                                <p className="text-xs font-semibold text-slate-900">
                                                    {paymentSettings?.qris?.merchantName || 'LKSA AS SHOLIHIN — Candimulyo Jombang'}
                                                </p>
                                                <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                                                    Scan menggunakan BCA Mobile, Livin&apos; Mandiri, BRImo, BSI Mobile, GoPay, OVO,
                                                    DANA, atau ShopeePay. Nominal yang dibayarkan sebesar{' '}
                                                    <strong>{formatIDR(manualOrder.amount)}</strong>.
                                                </p>
                                            </div>
                                        )}

                                        {!submitted && (
                                            <form onSubmit={handleSubmitProof} className="space-y-3 pt-2 border-t border-slate-100">
                                                <label className="block text-xs font-semibold text-slate-700">
                                                    Unggah Bukti Transfer (JPG/PNG, maks. 2,5 MB) *
                                                </label>
                                                <label className="cursor-pointer flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50 text-xs font-semibold text-primary transition-colors">
                                                    <DocumentArrowUpIcon className="w-5 h-5" />
                                                    <span>{proof.name || 'Pilih Foto Bukti Transfer'}</span>
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        onChange={handleProofChange}
                                                        className="hidden"
                                                    />
                                                </label>
                                                {proof.dataUrl && (
                                                    <img
                                                        src={proof.dataUrl}
                                                        alt="Pratinjau bukti transfer"
                                                        className="max-h-40 mx-auto rounded-lg border border-slate-200"
                                                    />
                                                )}
                                                {errorMessage && (
                                                    <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                                                        {errorMessage}
                                                    </div>
                                                )}
                                                <div className="flex flex-col sm:flex-row gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setManualOrder(null)}
                                                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                                    >
                                                        <ArrowLeftIcon className="w-4 h-4" />
                                                        <span>Ubah Metode</span>
                                                    </button>
                                                    <button
                                                        type="submit"
                                                        className="btn-primary flex-1 justify-center py-2.5 text-sm"
                                                    >
                                                        Kirim Bukti Transfer
                                                    </button>
                                                </div>
                                                <a
                                                    href={`https://wa.me/${adminWa}?text=${encodeURIComponent(
                                                        `Assalamu'alaikum Admin Panti Asuhan As-Sholihin, saya telah melakukan donasi ${formatIDR(
                                                            manualOrder.amount
                                                        )} untuk program ${manualOrder.program}. Kode pengajuan: ${
                                                            manualOrder.orderId
                                                        }. Mohon konfirmasi pencatatan kasnya. Terima kasih.`
                                                    )}`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="block text-center text-[11px] font-semibold text-primary hover:underline pt-1"
                                                >
                                                    Sudah transfer? Konfirmasi juga via WhatsApp Admin
                                                </a>
                                            </form>
                                        )}
                                    </div>
                                )}
                            </Dialog.Panel>
                        </Transition.Child>
                    </div>
                </div>
            </Dialog>
        </Transition>
    );
}
