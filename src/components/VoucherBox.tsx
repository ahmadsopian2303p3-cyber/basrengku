'use client';

import { useState } from 'react';
import { Tag, X, CheckCircle2 } from 'lucide-react';
import { useStore } from '@/lib/store';
import { VOUCHERS, calculateVoucherDiscount, findVoucher } from '@/lib/data';

interface VoucherBoxProps {
  shippingFee?: number;
  compact?: boolean;
}

/**
 * Reusable voucher selector & input connected to the global store so discounts
 * persist seamlessly between the cart and checkout pages.
 */
export default function VoucherBox({ shippingFee = 0, compact = false }: VoucherBoxProps) {
  const appliedCoupon = useStore((state) => state.appliedCoupon);
  const applyCoupon = useStore((state) => state.applyCoupon);
  const removeCoupon = useStore((state) => state.removeCoupon);
  const getCartSubtotal = useStore((state) => state.getCartSubtotal);

  const [couponCode, setCouponCode] = useState('');

  const subtotal = getCartSubtotal();
  const activeVoucher = appliedCoupon ? findVoucher(appliedCoupon) : undefined;
  const discount = calculateVoucherDiscount(appliedCoupon, subtotal, shippingFee);

  const formatRupiah = (num: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(num);

  const handleApply = () => {
    if (!couponCode.trim()) return;
    if (applyCoupon(couponCode)) {
      setCouponCode('');
    }
  };

  return (
    <div className={`bg-white rounded-3xl border border-red-100 shadow-xs space-y-3 ${compact ? 'p-4' : 'p-5'}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-gray-700 font-bold">
          <Tag className="w-4 h-4 text-red-500 flex-shrink-0" />
          <span>Punya Kode Voucher / Promo?</span>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <input
            type="text"
            placeholder="Masukkan kode voucher..."
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleApply();
              }
            }}
            className="flex-1 sm:w-44 px-3.5 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-red-500 uppercase font-mono"
          />
          <button
            type="button"
            onClick={handleApply}
            className="px-4 py-2 bg-gray-900 text-white rounded-xl text-xs font-bold hover:bg-red-600 transition-colors shadow cursor-pointer"
          >
            Pasang
          </button>
        </div>
      </div>

      {/* Quick-pick available vouchers */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] text-gray-400 font-medium">Voucher tersedia:</span>
        {VOUCHERS.map((v) => {
          const isSelected = appliedCoupon === v.code;
          return (
            <button
              type="button"
              key={v.code}
              onClick={() => (isSelected ? removeCoupon() : applyCoupon(v.code))}
              title={v.description}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                isSelected
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
              }`}
            >
              <span>{v.code}</span>
              <span className="opacity-80">• {v.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active voucher status */}
      {activeVoucher && (
        <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 py-2.5 rounded-2xl text-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <div>
              <span className="font-extrabold">{activeVoucher.code}</span>
              <span className="mx-1">•</span>
              <span>
                {activeVoucher.type === 'shipping' && shippingFee === 0
                  ? 'Gratis Ongkir Rp 10.000 akan diterapkan di Checkout'
                  : `Hemat ${formatRupiah(discount)}`}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={removeCoupon}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-red-600 px-2 py-1 rounded-lg hover:bg-white transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Hapus</span>
          </button>
        </div>
      )}
    </div>
  );
}
