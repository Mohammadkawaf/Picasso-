import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  Clock,
  Maximize2,
  X,
  FileCheck2,
  MessageCircle,
  Copy,
  Check,
  Pencil,
  Trash2,
  Save,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatSYP } from '../../utils/currency';
import { AdminRole, Order, TransferProof, TransferProofStatus } from '../../types';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import {
  buildWhatsAppPaymentConfirmationUrl,
  formatWhatsAppPaymentConfirmationText,
} from '../../config/storeConfig';

const PROOF_STATUS_META: Record<
  TransferProofStatus,
  { label: string; colorClass: string; Icon: React.FC<{ className?: string }> }
> = {
  pending_review: { label: 'بانتظار المراجعة', colorClass: 'text-amber-300', Icon: Clock },
  approved: { label: 'مؤكد (مدفوع)', colorClass: 'text-emerald-400', Icon: CheckCircle2 },
  rejected: { label: 'مرفوض', colorClass: 'text-red-400', Icon: XCircle },
};

export const AdminTransfersPage: React.FC = () => {
  const { role } = useOutletContext<{ role: AdminRole }>();
  const isManager = role === 'manager';

  const {
    transferProofs,
    orders,
    storeSettings,
    approveTransferProof,
    rejectTransferProof,
    updateTransferProofDetails,
    deleteTransferProof,
    showToast,
  } = useStore();

  const [filter, setFilter] = useState<'all' | TransferProofStatus>('all');
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [whatsAppOrder, setWhatsAppOrder] = useState<Order | null>(null);
  const [copiedWa, setCopiedWa] = useState(false);

  // Manager-only Edit / Delete states
  const [editingProof, setEditingProof] = useState<TransferProof | null>(null);
  const [editAmountSyp, setEditAmountSyp] = useState('');
  const [editSenderName, setEditSenderName] = useState('');
  const [editSenderPhone, setEditSenderPhone] = useState('');
  const [editTransactionRef, setEditTransactionRef] = useState('');
  const [editRejectionReason, setEditRejectionReason] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [deletingProof, setDeletingProof] = useState<TransferProof | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const filtered =
    filter === 'all'
      ? transferProofs
      : transferProofs.filter((p) => p.status === filter);

  const handleApproveProof = async (proof: TransferProof) => {
    await approveTransferProof(proof.id);
    const matchingOrder = orders.find((o) => o.id === proof.orderId);
    if (matchingOrder) {
      setWhatsAppOrder(matchingOrder);
    }
  };

  const handleConfirmReject = (proofId: string) => {
    if (!rejectReason.trim()) return;
    rejectTransferProof(proofId, rejectReason);
    setRejectingId(null);
    setRejectReason('');
  };

  const openEditModal = (proof: TransferProof) => {
    if (!isManager) return;
    setEditingProof(proof);
    setEditAmountSyp(String(proof.amountSyp));
    setEditSenderName(proof.senderName || '');
    setEditSenderPhone(proof.senderPhone || '');
    setEditTransactionRef(proof.transactionRef || '');
    setEditRejectionReason(proof.rejectionReason || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProof || !isManager) return;
    const amt = Math.round(Number(editAmountSyp));
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('يرجى إدخال مبلغ حوالة صحيح أكبر من صفر', 'error');
      return;
    }
    setSavingEdit(true);
    try {
      const ok = await updateTransferProofDetails({
        proofId: editingProof.id,
        amountSyp: amt,
        senderName: editSenderName.trim(),
        senderPhone: editSenderPhone.trim(),
        transactionRef: editTransactionRef.trim(),
        rejectionReason: editRejectionReason.trim(),
      });
      if (ok) setEditingProof(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingProof || !isManager) return;
    setDeletingBusy(true);
    try {
      await deleteTransferProof(deletingProof.id);
      setDeletingProof(null);
    } finally {
      setDeletingBusy(false);
    }
  };

  const handleCopyWhatsApp = async (order: Order) => {
    const text = formatWhatsAppPaymentConfirmationText(
      order,
      storeSettings.officialPickupAddress
    );
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement('textarea');
      el.value = text;
      el.setAttribute('readonly', '');
      el.style.position = 'absolute';
      el.style.left = '-9999px';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopiedWa(true);
    showToast('تم نسخ رسالة تأكيد الواتساب', 'success');
    setTimeout(() => setCopiedWa(false), 2200);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">مراجعة التحويلات</h1>
          <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
            مراجعة إيصالات وبيانات الحوالات المرسلة عبر شام كاش وتأكيد وصول المبلغ وإرسال تأكيد الواتساب.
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
            const matchingOrder = orders.find((o) => o.id === proof.orderId);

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

                  <div className="flex flex-wrap items-center gap-2">
                    <div className={`inline-flex items-center gap-1.5 text-xs font-semibold ${meta.colorClass}`}>
                      <StatusIcon className="w-4 h-4" />
                      <span>{meta.label}</span>
                    </div>

                    {isManager && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditModal(proof)}
                          aria-label={`تعديل إثبات ${proof.orderNumber}`}
                          className="min-h-[32px] px-2.5 rounded-lg bg-[#19191F] border border-white/10 text-[11px] font-semibold text-[#D4AF37] inline-flex items-center gap-1 hover:border-[#D4AF37]"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>تعديل</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingProof(proof)}
                          aria-label={`حذف إثبات ${proof.orderNumber}`}
                          className="min-h-[32px] px-2.5 rounded-lg bg-[#19191F] border border-red-500/25 text-[11px] font-semibold text-red-400 inline-flex items-center gap-1 hover:bg-red-500/10"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>حذف</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                  {/* Transfer + Order Details */}
                  <div className="md:col-span-7 space-y-2 text-xs text-[#B5B0A6]">
                    {matchingOrder && (
                      <div className="p-3 rounded-xl bg-[#19191F]/80 border border-white/[0.06] space-y-1.5 mb-2">
                        <p className="text-[#FAF8F5] font-semibold">
                          العميلة: {matchingOrder.customerName} ·{' '}
                          <span dir="ltr" className="tabular-nums text-[#D4AF37]">
                            {matchingOrder.customerPhone}
                          </span>{' '}
                          · {matchingOrder.city}
                        </p>
                        <ul className="space-y-0.5 text-[11px] text-[#B5B0A6]">
                          {matchingOrder.items.map((it, idx) => (
                            <li key={idx}>
                              • {it.productName} ({it.colorName}
                              {it.size ? ` · مقاس ${it.size}` : ''}) ×{it.quantity}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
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
                        onClick={() => handleApproveProof(proof)}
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

                {proof.status === 'approved' && matchingOrder && (
                  <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-emerald-300">
                      تم تأكيد الحوالة — يمكنكِ إرسال رسالة التأكيد للعميلة عبر واتساب.
                    </span>
                    <button
                      type="button"
                      onClick={() => setWhatsAppOrder(matchingOrder)}
                      className="min-h-[40px] px-4 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-bold inline-flex items-center gap-2 hover:bg-emerald-500/25 transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>تأكيد واتساب للعميلة</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Manager-Only Edit Transfer Modal */}
      {isManager && editingProof && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`تعديل إثبات التحويل ${editingProof.orderNumber}`}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveEdit}
            className="max-w-md w-full rounded-2xl bg-[#121216] border border-[#D4AF37]/35 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#FAF8F5]">
                تعديل بيانات التحويل — <span dir="ltr">{editingProof.orderNumber}</span>
              </h2>
              <button
                type="button"
                onClick={() => setEditingProof(null)}
                aria-label="إغلاق نافذة التعديل"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#B5B0A6] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#B5B0A6] mb-1">مبلغ الحوالة (ل.س) *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editAmountSyp}
                  onChange={(e) => setEditAmountSyp(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#D4AF37] font-bold tabular-nums focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">اسم صاحب الحوالة</label>
                <input
                  type="text"
                  value={editSenderName}
                  onChange={(e) => setEditSenderName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">رقم هاتف المحوّل</label>
                <input
                  type="tel"
                  dir="ltr"
                  value={editSenderPhone}
                  onChange={(e) => setEditSenderPhone(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] text-right focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">رقم العملية المرجعي</label>
                <input
                  type="text"
                  dir="ltr"
                  value={editTransactionRef}
                  onChange={(e) => setEditTransactionRef(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] text-right focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">ملاحظة / سبب الرفض</label>
                <input
                  type="text"
                  value={editRejectionReason}
                  onChange={(e) => setEditRejectionReason(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingProof(null)}
                className="min-h-[40px] px-4 rounded-xl bg-[#19191F] border border-white/10 text-xs text-[#B5B0A6]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="min-h-[40px] px-5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#E5C76B] disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingEdit ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manager-Only Delete Transfer Proof Confirmation */}
      <ConfirmDeleteModal
        open={Boolean(isManager && deletingProof)}
        title={`حذف إثبات التحويل (${deletingProof?.orderNumber || ''})`}
        description="هل أنت متأكد من حذف إثبات التحويل هذا نهائياً من السجل؟"
        loading={deletingBusy}
        onCancel={() => setDeletingProof(null)}
        onConfirm={handleConfirmDelete}
      />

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

      {/* WhatsApp Payment Confirmation Modal */}
      {whatsAppOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="رسالة تأكيد واتساب للعميلة"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="max-w-lg w-full rounded-2xl bg-[#121216] border border-[#D4AF37]/35 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageCircle className="w-5 h-5 text-emerald-400" />
                <h2 className="text-base font-bold text-[#FAF8F5]">
                  رسالة تأكيد واتساب للعميلة
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setWhatsAppOrder(null)}
                aria-label="إغلاق نافذة الواتساب"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#B5B0A6] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#FAF8F5] bg-[#19191F] border border-white/[0.08] rounded-xl p-4 max-h-64 overflow-y-auto">
              {formatWhatsAppPaymentConfirmationText(
                whatsAppOrder,
                storeSettings.officialPickupAddress
              )}
            </pre>

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => handleCopyWhatsApp(whatsAppOrder)}
                className="min-h-[42px] px-4 rounded-xl bg-[#19191F] border border-white/15 text-xs font-semibold text-[#FAF8F5] inline-flex items-center gap-2 hover:border-[#D4AF37]"
              >
                {copiedWa ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#D4AF37]" />
                    <span>نسخ رسالة الواتساب</span>
                  </>
                )}
              </button>

              <a
                href={buildWhatsAppPaymentConfirmationUrl(
                  whatsAppOrder,
                  storeSettings.officialPickupAddress
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-5 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-2 hover:bg-emerald-500 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>إرسال عبر واتساب</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

