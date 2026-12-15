'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Order } from '@/lib/types';
import { useStore } from '@/lib/store';
import { QrCode, CreditCard, Wallet, Copy, Check, ShieldCheck, X, Sparkles, ArrowRight, ExternalLink, Smartphone } from 'lucide-react';

type EwalletName = 'GoPay' | 'OVO' | 'ShopeePay' | 'Dana';

const EWALLET_OPTIONS: {
  name: EwalletName;
  color: string;
  activeRing: string;
  url: string;
  merchantCode: string;
  instruction: string;
}[] = [
  {
    name: 'GoPay',
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    activeRing: 'ring-2 ring-emerald-600 border-emerald-600',
    url: 'https://gopay.co.id/',
    merchantCode: '70001',
    instruction: 'Buka aplikasi Gojek / GoPay, pilih Bayar atau cek notifikasi tagihan yang masuk.',
  },
  {
    name: 'OVO',
    color: 'bg-purple-50 text-purple-700 border-purple-200',
    activeRing: 'ring-2 ring-purple-600 border-purple-600',
    url: 'https://www.ovo.id/',
    merchantCode: '39358',
    instruction: 'Buka aplikasi OVO, periksa notifikasi pembayaran di pojok kanan atas, lalu tekan Bayar.',
  },
  {
    name: 'ShopeePay',
    color: 'bg-orange-50 text-orange-700 border-orange-200',
    activeRing: 'ring-2 ring-orange-600 border-orange-600',
    url: 'https://shopeepay.co.id/',
    merchantCode: '12208',
    instruction: 'Buka aplikasi Shopee / ShopeePay, lalu konfirmasi tagihan dan masukkan PIN Anda.',
  },
  {
    name: 'Dana',
    color: 'bg-blue-50 text-blue-700 border-blue-200',
    activeRing: 'ring-2 ring-blue-600 border-blue-600',
    url: 'https://www.dana.id/',
    merchantCode: '8528',
    instruction: 'Buka aplikasi DANA, pilih menu Bayar / Top Up Kode Virtual, lalu selesaikan transaksi.',
  },
];

function buildQrisMatrix(seed: string): boolean[][] {
  const size = 21;
  const matrix: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        if (r === -1 || r === 7 || c === -1 || c === 7) {
          matrix[rr][cc] = false;
        } else if (r === 0 || r === 6 || c === 0 || c === 6) {
          matrix[rr][cc] = true;
        } else if (r >= 2 && r <= 4 && c >= 2 && c <= 4) {
          matrix[rr][cc] = true;
        } else {
          matrix[rr][cc] = false;
        }
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  for (let i = 8; i <= size - 9; i++) {
    matrix[6][i] = i % 2 === 0;
    matrix[i][6] = i % 2 === 0;
  }

  matrix[size - 8][8] = true;

  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inReserved =
        (r <= 7 && c <= 7) ||
        (r <= 7 && c >= size - 8) ||
        (r >= size - 8 && c <= 7) ||
        r === 6 ||
        c === 6 ||
        (r === size - 8 && c === 8);

      if (inReserved) continue;

      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      matrix[r][c] = (hash >>> 0) % 2 === 0;
    }
  }

  return matrix;
}

interface PaymentModalProps {
  order: Order;
  onClose: () => void;
}

export default function PaymentModal({ order, onClose }: PaymentModalProps) {
  const router = useRouter();
  const updateOrderStatus = useStore((state) => state.updateOrderStatus);
  const showToast = useStore((state) => state.showToast);

  const getInitialTab = (): 'qris' | 'va' | 'ewallet' => {
    const method = order.paymentMethod.toLowerCase();
    if (method.includes('virtual account') || method === 'va') return 'va';
    if (method.includes('e-wallet') || method.includes('ewallet')) return 'ewallet';
    return 'qris';
  };

  const [activeTab, setActiveTab] = useState<'qris' | 'va' | 'ewallet'>(getInitialTab);
  const [selectedBank, setSelectedBank] = useState<'BCA' | 'BRI' | 'BNI' | 'SeaBank'>('BCA');
  const [selectedEwallet, setSelectedEwallet] = useState<EwalletName>('GoPay');
  const [ewalletPhone, setEwalletPhone] = useState(order.customerPhone || '');
  const [copied, setCopied] = useState(false);
  const [copiedEwallet, setCopiedEwallet] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const qrisMatrix = useMemo(() => buildQrisMatrix(order.id), [order.id]);

  const activeEwallet = EWALLET_OPTIONS.find((ew) => ew.name === selectedEwallet) ?? EWALLET_OPTIONS[0];
  const ewalletPayCode = `${activeEwallet.merchantCode}${ewalletPhone.replace(/\D/g, '') || '081234567890'}`;

  const formatRupiah = (num: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(num);
  };

  const vaNumbers = {
    BCA: `88019${Math.floor(10000000 + Math.random() * 90000000)}`,
    BRI: `12809${Math.floor(10000000 + Math.random() * 90000000)}`,
    BNI: `98801${Math.floor(10000000 + Math.random() * 90000000)}`,
    SeaBank: `78901${Math.floor(10000000 + Math.random() * 90000000)}`,
  };

  const handleCopyVA = () => {
    navigator.clipboard.writeText(vaNumbers[selectedBank]);
    setCopied(true);
    showToast(`Nomor VA ${selectedBank} berhasil disalin!`);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyEwalletCode = () => {
    navigator.clipboard.writeText(ewalletPayCode);
    setCopiedEwallet(true);
    showToast(`Kode pembayaran ${selectedEwallet} berhasil disalin!`);
    setTimeout(() => setCopiedEwallet(false), 2000);
  };

  const handleSimulateSuccessPayment = () => {
    setIsProcessing(true);
    setTimeout(() => {
      updateOrderStatus(order.id, 'Diproses');
      showToast('🎉 Pembayaran Berhasil Terverifikasi! Pesanan Anda LANGSUNG DIPROSES otomatis oleh Dapur Metro.');
      setIsProcessing(false);
      onClose();
      router.push(`/pesanan/${order.id}`);
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-950/80 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-red-500/20">
        
        {/* Header Midtrans / Xendit simulated bar */}
        <div className="red-gradient-bg px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-white/20 backdrop-blur flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h3 className="font-extrabold text-base tracking-tight leading-none">
                Payment Gateway Midtrans / Xendit
              </h3>
              <p className="text-[11px] text-red-100 font-medium">
                Sistem Pembayaran Otomatis 24 Jam
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Amount Summary */}
        <div className="bg-red-50/80 px-6 py-3 border-b border-red-100 flex items-center justify-between">
          <div>
            <span className="text-xs text-gray-500 font-semibold block">Total Tagihan Pesanan</span>
            <span className="text-xs text-red-600 font-bold">ID #{order.id}</span>
          </div>
          <div className="text-right">
            <span className="text-xl font-extrabold text-red-600">{formatRupiah(order.totalAmount)}</span>
          </div>
        </div>

        {/* Tab Selection */}
        <div className="flex border-b border-gray-100 bg-gray-50">
          <button
            onClick={() => setActiveTab('qris')}
            className={`flex-1 py-3 px-2 text-xs font-bold flex items-center justify-center gap-1.5 border-b-2 transition-all ${
              activeTab === 'qris'
                ? 'border-red-600 text-red-600 bg-white'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <QrCode className="w-4 h-4" />
            <span>QRIS Instant</span>
          </button>
          <button
            onClick={() => setActiveTab('va')}
            className={`flex-1 py-3 px-2 text-xs font-bold flex items-center justify-center gap-1.5 border-b-2 transition-all ${
              activeTab === 'va'
                ? 'border-red-600 text-red-600 bg-white'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>Virtual Account</span>
          </button>
          <button
            onClick={() => setActiveTab('ewallet')}
            className={`flex-1 py-3 px-2 text-xs font-bold flex items-center justify-center gap-1.5 border-b-2 transition-all ${
              activeTab === 'ewallet'
                ? 'border-red-600 text-red-600 bg-white'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <Wallet className="w-4 h-4" />
            <span>E-Wallet</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-6 space-y-4">
          {/* 1. QRIS TAB */}
          {activeTab === 'qris' && (
            <div className="text-center space-y-4">
              <p className="text-xs text-gray-600">
                Scan kode QRIS ini menggunakan <span className="font-bold text-gray-800">GoPay, OVO, ShopeePay, Dana, BCA Mobile</span>, atau aplikasi m-Banking Anda.
              </p>
              <div className="inline-block w-60 p-4 bg-white border-2 border-black rounded-2xl shadow-sm text-black">
                {/* Standard Monochrome QRIS Header */}
                <div className="flex items-center justify-between border-b border-black pb-2 mb-2.5">
                  <span className="text-xl font-black tracking-tight text-black leading-none">
                    QRIS
                  </span>
                  <div className="text-[8px] font-bold uppercase tracking-wide text-gray-800 text-right leading-tight">
                    <div>QR Code Standar</div>
                    <div>Pembayaran Nasional</div>
                  </div>
                </div>

                {/* Merchant Identity */}
                <div className="mb-2.5">
                  <p className="text-[11px] font-extrabold tracking-wide text-black uppercase leading-tight">
                    BARENGKU OFFICIAL
                  </p>
                  <p className="text-[10px] font-mono text-gray-700">
                    NMID: ID102948201938
                  </p>
                </div>

                {/* Standard Black & White QR Code */}
                <div className="bg-white p-2 border border-gray-200 rounded-lg inline-block">
                  <svg
                    viewBox="0 0 21 21"
                    className="w-40 h-40 block"
                    shapeRendering="crispEdges"
                    role="img"
                    aria-label="Kode QRIS Pembayaran"
                  >
                    <rect width="21" height="21" fill="#ffffff" />
                    {qrisMatrix.map((row, r) =>
                      row.map((isDark, c) =>
                        isDark ? (
                          <rect
                            key={`${r}-${c}`}
                            x={c}
                            y={r}
                            width="1"
                            height="1"
                            fill="#000000"
                          />
                        ) : null
                      )
                    )}
                  </svg>
                </div>

                {/* Standard QRIS Footer */}
                <p className="text-[9px] font-bold tracking-wider text-black uppercase mt-2.5">
                  SATU QRIS UNTUK SEMUA
                </p>
              </div>
              <div className="text-xs text-amber-700 bg-amber-50 p-2.5 rounded-xl border border-amber-200">
                ⚡ Verifikasi pembayaran berlangsung otomatis tanpa perlu unggah bukti transfer.
              </div>
            </div>
          )}

          {/* 2. VA TAB */}
          {activeTab === 'va' && (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-2">
                {(['BCA', 'BRI', 'BNI', 'SeaBank'] as const).map((bank) => (
                  <button
                    key={bank}
                    onClick={() => setSelectedBank(bank)}
                    className={`py-2 px-1 rounded-xl text-xs font-bold border transition-all ${
                      selectedBank === bank
                        ? 'border-red-600 bg-red-50 text-red-600'
                        : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    {bank}
                  </button>
                ))}
              </div>

              <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 space-y-2">
                <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
                  <span>Nomor Virtual Account ({selectedBank}):</span>
                  <span className="text-emerald-600 font-bold">Status: Menunggu</span>
                </div>
                <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-gray-300">
                  <span className="font-mono text-lg font-bold tracking-wider text-gray-900">
                    {vaNumbers[selectedBank]}
                  </span>
                  <button
                    onClick={handleCopyVA}
                    className="flex items-center gap-1 text-xs font-bold text-red-600 hover:text-red-700 px-3 py-1.5 rounded-lg bg-red-50"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? 'Tersalin' : 'Salin'}</span>
                  </button>
                </div>
                <ol className="text-[11px] text-gray-500 list-decimal pl-4 space-y-1 pt-1">
                  <li>Buka M-Banking / ATM Bank {selectedBank}.</li>
                  <li>Pilih menu Bayar / Transfer ke Virtual Account.</li>
                  <li>Masukkan nomor VA di atas dan lunasi senilai {formatRupiah(order.totalAmount)}.</li>
                </ol>
              </div>
            </div>
          )}

          {/* 3. E-WALLET TAB */}
          {activeTab === 'ewallet' && (
            <div className="space-y-4">
              <p className="text-xs text-gray-600">Pilih aplikasi E-Wallet favorit Anda untuk membuka pembayaran:</p>
              <div className="grid grid-cols-2 gap-3">
                {EWALLET_OPTIONS.map((ew) => {
                  const isSelected = selectedEwallet === ew.name;
                  return (
                    <button
                      type="button"
                      key={ew.name}
                      onClick={() => {
                        setSelectedEwallet(ew.name);
                        setCopiedEwallet(false);
                        showToast(`Metode ${ew.name} dipilih. Silakan buka aplikasi ${ew.name}.`);
                      }}
                      className={`p-3 rounded-2xl border ${ew.color} ${
                        isSelected ? ew.activeRing : 'hover:scale-[1.02]'
                      } flex items-center justify-between font-bold text-sm cursor-pointer transition-all text-left`}
                    >
                      <span>{ew.name}</span>
                      <span className="text-xs underline">
                        {isSelected ? 'Dipilih' : 'Buka App'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Selected E-Wallet Detail Panel */}
              <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-gray-800">
                    Pembayaran via {activeEwallet.name}
                  </span>
                  <span className="text-emerald-600 font-bold">Status: Menunggu</span>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-600 flex items-center gap-1">
                    <Smartphone className="w-3.5 h-3.5 text-red-600" />
                    <span>Nomor HP Terdaftar di {activeEwallet.name}</span>
                  </label>
                  <input
                    type="tel"
                    value={ewalletPhone}
                    onChange={(e) => setEwalletPhone(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-300 text-xs font-semibold text-gray-900 focus:ring-2 focus:ring-red-500 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-gray-300">
                  <div>
                    <span className="text-[10px] text-gray-500 block font-medium">
                      Kode Bayar / VA {activeEwallet.name}
                    </span>
                    <span className="font-mono text-sm font-extrabold tracking-wider text-gray-900">
                      {ewalletPayCode}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyEwalletCode}
                    className="flex items-center gap-1 text-xs font-bold text-red-600 hover:text-red-700 px-3 py-1.5 rounded-lg bg-red-50"
                  >
                    {copiedEwallet ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedEwallet ? 'Tersalin' : 'Salin'}</span>
                  </button>
                </div>

                <p className="text-[11px] text-gray-500 leading-relaxed">
                  {activeEwallet.instruction} Nominal: <strong className="text-gray-800">{formatRupiah(order.totalAmount)}</strong>.
                </p>

                <a
                  href={activeEwallet.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => showToast(`Membuka ${activeEwallet.name}... Setelah membayar, klik tombol konfirmasi di bawah.`)}
                  className="w-full py-2.5 px-4 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Buka Aplikasi / Web {activeEwallet.name}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          )}

          {/* SIMULATOR ACTION BUTTON FOR USER TESTING */}
          <div className="pt-2 border-t border-gray-100">
            <button
              onClick={handleSimulateSuccessPayment}
              disabled={isProcessing}
              className="w-full py-3.5 px-4 red-gradient-bg hover:bg-red-700 text-white rounded-2xl font-extrabold text-sm shadow-xl shadow-red-500/30 flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-[0.99] transition-all"
            >
              {isProcessing ? (
                <span>Memproses Webhook Midtrans...</span>
              ) : (
                <>
                  <Sparkles className="w-5 h-5 text-amber-300 animate-spin" />
                  <span>Simulasikan Pembayaran Berhasil (Webhook)</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </>
              )}
            </button>
            <p className="text-[10px] text-center text-gray-400 mt-2">
              *Dalam versi produksi, Webhook Payment Gateway akan langsung mengubah status order secara otomatis real-time.
            </p>
          </div>

        </div>

      </div>
    </div>
  );
}
