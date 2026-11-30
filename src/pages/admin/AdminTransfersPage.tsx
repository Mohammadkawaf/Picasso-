import React, { useState } from 'react';
import { CheckCircle2, XCircle, Clock, Maximize2, X, FileCheck2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatSYP } from '../../utils/currency';
import { TransferProofStatus } from '../../types';

const PROOF_STATUS_META: Record<
  TransferProofStatus,
  { label: string; colorClass: string; Icon: React.FC<{ className?: string }> }
> = {
  pending_review: { label: 'بانتظار المراجعة', colorClass: 'text-amber-300', Icon: Clock },
  approved: { label: 'مؤكد (مدفوع)', colorClass: 'text-emerald-400', Icon: CheckCircle2 },
  rejected: { label: 'مرفوض', colorClass: 'text-red-400', Icon: XCircle },
};

export const AdminTransfersPage: React.FC = () => {
  const { transferProofs, approveTransferProof, rejectTransferProof } = useStore();

  const [filter, setFilter] = useState<'all' | TransferProofStatus>('all');
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const filtered =
    filter === 'all'
      ? transferProofs
      : transferProofs.filter((p) => p.status === filter);

  const handleConfirmReject = (proofId: string) => {
    if (!rejectReason.trim()) return;
    rejectTransferProof(proofId, rejectReason);
    setRejectingId(null);
    setRejectReason('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">مراجعة التحويلات</h1>
          <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
            مراجعة إيصالات وبيانات الحوالات المرسلة عبر شام كاش وتأكيد وصول المبلغ أو رفض الإثبات.
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {(
            [
              { id: 'all', label: `الكل (${transferProofs.length})` },
              { id: 'pending_review', label: 'بانتظار المراجعة' },
              { id: 'approved', label: 'مؤكد' },
              { id: 'rejected', label: 'مرفوض' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-[#D4AF37] text-[#0A0A0C] font-bold'
                  : 'bg-[#121216] border border-white/10 text-[#B5B0A6]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-16 text-center rounded-2xl bg-[#121216] border border-white/[0.08] space-y-3">
          <FileCheck2 className="w-12 h-12 text-[#7C776E] mx-auto stroke-[1.25]" />
          <p className="text-base font-semibold text-[#FAF8F5]">
            لا توجد حوالات في هذه القائمة حالياً
          </p>
          <p className="text-xs text-[#B5B0A6]">
            عند إرسال العميلات لإثباتات التحويل عبر شام كاش ستظهر هنا للمراجعة.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((proof) => {
            const meta = PROOF_STATUS_META[proof.status];
            const StatusIcon = meta.Icon;

            return (
              <article
                key={proof.id}
                className="bg-[#121216] border border-white/[0.08] rounded-2xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-bold text-[#FAF8F5] tabular-nums" dir="ltr">
                      {proof.orderNumber}
                    </span>
                    <span className="text-[#7C776E]" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-bold text-[#D4AF37] tabular-nums">
                      {formatSYP(proof.amountSyp)}
                    </span>
                    <span className="text-[#7C776E]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-[#B5B0A6] tabular-nums" dir="ltr">
                      {proof.submittedAt}
                    </span>
                  </div>

                  <div className={`inline-flex items-center gap-1.5 text-xs font-semibold ${meta.colorClass}`}>
                    <StatusIcon className="w-4 h-4" />
                    <span>{meta.label}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                  {/* Transfer Details */}
                  <div className="md:col-span-7 space-y-2 text-xs text-[#B5B0A6]">
                    <p>
                      اسم صاحب الحوالة:{' '}
                      <span className="text-[#FAF8F5] font-medium">
                        {proof.senderName || 'غير مُدخل (تم الاعتماد على صورة الإيصال)'}
                      </span>
                    </p>
                    <p>
                      رقم هاتف المحوّل:{' '}
                      <span className="text-[#FAF8F5] tabular-nums" dir="ltr">
                        {proof.senderPhone || '—'}
                      </span>
                    </p>
                    <p>
                      رقم العملية:{' '}
                      <span className="text-[#FAF8F5] tabular-nums" dir="ltr">
                        {proof.transactionRef || 'غير مُدخل'}
                      </span>
                    </p>
                    {proof.rejectionReason && (
                      <p className="text-red-300 pt-1">
                        سبب الرفض المسجل: {proof.rejectionReason}
                      </p>
                    )}
                  </div>

                  {/* Receipt Image Preview */}
                  <div className="md:col-span-5">
                    {proof.receiptImage ? (
                      <button
                        type="button"
                        onClick={() => setLightboxSrc(proof.receiptImage || null)}
                        className="group relative w-full h-32 rounded-xl overflow-hidden border border-white/10 bg-[#19191F]"
                      >
                        <img
                          src={proof.receiptImage}
                          alt={`إيصال الطلب ${proof.orderNumber}`}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-2 left-2 px-2.5 py-1 rounded-lg bg-black/80 text-[11px] text-[#D4AF37] inline-flex items-center gap-1">
                          <Maximize2 className="w-3 h-3" />
                          <span>عرض الإيصال</span>
                        </span>
                      </button>
                    ) : (
                      <div className="h-24 rounded-xl border border-white/[0.06] bg-[#19191F] flex items-center justify-center text-xs text-[#7C776E]">
                        لم تُرفق صورة إيصال (تم الإرسال ببيانات المحوّل)
                      </div>
                    )}
                  </div>
                </div>

                {/* Review Actions */}
                {proof.status === 'pending_review' && (
                  <div className="pt-3 border-t border-white/[0.06] space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => approveTransferProof(proof.id)}
                        className="min-h-[42px] px-5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold inline-flex items-center gap-2 hover:bg-[#E5C76B] transition-colors"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>تأكيد وصول المبلغ</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setRejectingId(proof.id);
                          setRejectReason('');
                        }}
                        className="min-h-[42px] px-5 rounded-xl bg-[#19191F] border border-red-500/35 text-red-300 text-xs font-semibold inline-flex items-center gap-2 hover:bg-red-500/10 transition-colors"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>رفض الإثبات</span>
                      </button>
                    </div>

                    {rejectingId === proof.id && (
                      <div className="p-4 rounded-xl bg-[#19191F] border border-red-500/30 space-y-3">
                        <label className="block text-xs font-medium text-red-200">
                          يرجى توضيح سبب الرفض (سيظهر للعميلة لإعادة الإرسال):
                        </label>
                        <input
                          type="text"
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          placeholder="مثال: صورة الإيصال غير واضحة أو المبلغ غير مطابق"
                          className="w-full h-10 px-3 rounded-lg bg-[#0E0E12] border border-white/10 text-xs text-[#FAF8F5] focus:outline-none focus:border-red-400"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleConfirmReject(proof.id)}
                            className="min-h-[38px] px-4 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-500"
                          >
                            تأكيد الرفض
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectingId(null)}
                            className="min-h-[38px] px-4 rounded-lg bg-[#121216] text-xs text-[#B5B0A6]"
                          >
                            إلغاء
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Receipt Lightbox Modal */}
      {lightboxSrc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="عرض صورة إيصال التحويل"
          className="fixed inset-0 z-50 bg-black/95 flex flex-col"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
            <span className="text-sm font-medium text-[#FAF8F5]">صورة إيصال التحويل</span>
            <button
              type="button"
              onClick={() => setLightboxSrc(null)}
              aria-label="إغلاق معاينة الإيصال"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-[#19191F] text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 overflow-auto flex items-center justify-center p-4">
            <img
              src={lightboxSrc}
              alt="إيصال التحويل المكبر"
              className="max-h-[82vh] max-w-full object-contain rounded-lg"
            />
          </div>
        </div>
      )}
    </div>
  );
};
