import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  MessageCircle,
  Copy,
  Check,
  X,
  Printer,
  Download,
  Pencil,
  Trash2,
  Save,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatSYP } from '../../utils/currency';
import { AdminRole, Order, OrderStatus } from '../../types';
import { OrderReceiptModal } from '../../components/common/OrderReceiptModal';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import {
  buildWhatsAppPaymentConfirmationUrl,
  formatWhatsAppPaymentConfirmationText,
  getDeliveryMethodLabel,
} from '../../config/storeConfig';

const STATUS_OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: 'pending', label: 'بانتظار الدفع' },
  { value: 'payment_review', label: 'بانتظار مراجعة الدفع' },
  { value: 'paid', label: 'مدفوع' },
  { value: 'payment_rejected', label: 'مرفوض إثبات الدفع' },
  { value: 'confirmed', label: 'مؤكد' },
  { value: 'shipping', label: 'قيد التوصيل' },
  { value: 'delivered', label: 'تم التسليم' },
  { value: 'cancelled', label: 'ملغى' },
];

const STATUS_LABEL_MAP: Record<OrderStatus, string> = STATUS_OPTIONS.reduce(
  (acc, item) => ({ ...acc, [item.value]: item.label }),
  {} as Record<OrderStatus, string>
);

export const AdminOrdersPage: React.FC = () => {
  const { role } = useOutletContext<{ role: AdminRole }>();
  const isManager = role === 'manager';

  const {
    orders,
    storeSettings,
    updateOrderStatus,
    updateOrderDetails,
    deleteOrder,
    showToast,
  } = useStore();
  const [filterStatus, setFilterStatus] = useState<'all' | OrderStatus>('all');
  const [filterDelivery, setFilterDelivery] = useState<'all' | 'pickup' | 'home_delivery'>('all');
  const [whatsAppOrder, setWhatsAppOrder] = useState<Order | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [copiedWa, setCopiedWa] = useState(false);

  // Manager-only Edit / Delete states
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editCustomerName, setEditCustomerName] = useState('');
  const [editCustomerPhone, setEditCustomerPhone] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editTotalAmount, setEditTotalAmount] = useState('');
  const [editStatus, setEditStatus] = useState<OrderStatus>('pending');
  const [savingEdit, setSavingEdit] = useState(false);

  const [deletingOrder, setDeletingOrder] = useState<Order | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const filtered = orders.filter((o) => {
    const matchStatus = filterStatus === 'all' || o.status === filterStatus;
    const method = o.deliveryMethod === 'home_delivery' ? 'home_delivery' : 'pickup';
    const matchDelivery = filterDelivery === 'all' || method === filterDelivery;
    return matchStatus && matchDelivery;
  });

  const openEditModal = (ord: Order) => {
    if (!isManager) return;
    setEditingOrder(ord);
    setEditCustomerName(ord.customerName);
    setEditCustomerPhone(ord.customerPhone);
    setEditCity(ord.city);
    setEditAddress(ord.address);
    setEditNotes(ord.notes || '');
    setEditTotalAmount(String(ord.totalAmount));
    setEditStatus(ord.status);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder || !isManager) return;
    const total = Math.round(Number(editTotalAmount));
    if (!Number.isFinite(total) || total <= 0) {
      showToast('يرجى إدخال مبلغ إجمالي صحيح أكبر من صفر', 'error');
      return;
    }
    setSavingEdit(true);
    try {
      const ok = await updateOrderDetails({
        orderId: editingOrder.id,
        customerName: editCustomerName.trim(),
        customerPhone: editCustomerPhone.trim(),
        city: editCity.trim(),
        address: editAddress.trim(),
        notes: editNotes.trim(),
        totalAmount: total,
        status: editStatus,
      });
      if (ok) setEditingOrder(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async (restoreStock: boolean) => {
    if (!deletingOrder || !isManager) return;
    setDeletingBusy(true);
    try {
      await deleteOrder(deletingOrder.id, restoreStock);
      setDeletingOrder(null);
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

  const handleExportCsv = () => {
    if (filtered.length === 0) {
      showToast('لا توجد طلبات لتصديرها في الفلتر الحالي', 'info');
      return;
    }

    const escapeCsv = (value: string | number) => {
      const str = String(value ?? '');
      return `"${str.replace(/"/g, '""')}"`;
    };

    const headers = [
      'رقم الطلب',
      'التاريخ',
      'العميلة',
      'الهاتف',
      'طريقة الاستلام',
      'أجرة التوصيل (SYP)',
      'المحافظة',
      'العنوان',
      'الإجمالي (SYP)',
      'الحالة',
      'تفاصيل المنتجات',
    ];

    const rows = filtered.map((ord) => {
      const itemsSummary = ord.items
        .map(
          (i) =>
            `${i.productName} (${i.colorName}${i.size ? ` - ${i.size}` : ''}) x${i.quantity}`
        )
        .join(' | ');
      return [
        escapeCsv(ord.orderNumber),
        escapeCsv(ord.createdAt),
        escapeCsv(ord.customerName),
        escapeCsv(ord.customerPhone),
        escapeCsv(getDeliveryMethodLabel(ord)),
        escapeCsv(Number(ord.deliveryFeeSyp ?? 0)),
        escapeCsv(ord.city),
        escapeCsv(ord.address),
        escapeCsv(ord.totalAmount),
        escapeCsv(STATUS_LABEL_MAP[ord.status] || ord.status),
        escapeCsv(itemsSummary),
      ].join(',');
    });

    const csvContent = `\uFEFF${headers.map(escapeCsv).join(',')}\n${rows.join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `picasso-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('تم تصدير ملف الطلبات CSV بنجاح', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">إدارة الطلبات</h1>
            <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
              متابعة طلبات الشراء، طباعة الوصولات، تصدير CSV، وإرسال تأكيد الواتساب للعميلة.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[42px] px-4 rounded-xl bg-[#121216] border border-[#D4AF37]/40 text-xs font-bold text-[#D4AF37] inline-flex items-center gap-2 hover:bg-[#D4AF37]/10 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>تصدير CSV ({filtered.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setFilterStatus('all')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap ${
              filterStatus === 'all'
                ? 'bg-[#D4AF37] text-[#0A0A0C] font-bold'
                : 'bg-[#121216] border border-white/10 text-[#B5B0A6]'
            }`}
          >
            الكل ({orders.length})
          </button>
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFilterStatus(opt.value)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                filterStatus === opt.value
                  ? 'bg-[#D4AF37] text-[#0A0A0C] font-bold'
                  : 'bg-[#121216] border border-white/10 text-[#B5B0A6]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { value: 'all' as const, label: 'جميع طرق الاستلام' },
            { value: 'pickup' as const, label: 'استلام من المتجر' },
            { value: 'home_delivery' as const, label: 'توصيل للمنزل / شحن' },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFilterDelivery(opt.value)}
              className={`min-h-[34px] px-3 rounded-lg text-[11px] font-medium whitespace-nowrap ${
                filterDelivery === opt.value
                  ? 'bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#D4AF37] font-bold'
                  : 'bg-[#121216] border border-white/10 text-[#9B958B]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-[#121216] border border-white/[0.08] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-[#16161B] border-b border-white/[0.08] text-xs text-[#B5B0A6]">
              <tr>
                <th className="py-3.5 px-4 font-semibold">رقم الطلب</th>
                <th className="py-3.5 px-4 font-semibold">العميلة</th>
                <th className="py-3.5 px-4 font-semibold">المحافظة والعنوان</th>
                <th className="py-3.5 px-4 font-semibold">الإجمالي (SYP)</th>
                <th className="py-3.5 px-4 font-semibold">الحالة</th>
                <th className="py-3.5 px-4 font-semibold">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filtered.map((ord) => (
                <tr key={ord.id}>
                  <td
                    className="py-3.5 px-4 text-xs font-bold text-[#FAF8F5] tabular-nums whitespace-nowrap"
                    dir="ltr"
                  >
                    {ord.orderNumber}
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="text-sm font-medium text-[#FAF8F5]">{ord.customerName}</p>
                    <p className="text-xs text-[#7C776E] tabular-nums" dir="ltr">
                      {ord.customerPhone}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#B5B0A6]">
                    {ord.channel === 'in_store' ? (
                      <span>مبيع مباشر بالمحل</span>
                    ) : (
                      <div className="space-y-0.5">
                        <span
                          className={`block font-semibold ${
                            ord.deliveryMethod === 'home_delivery' ? 'text-[#D4AF37]' : 'text-[#FAF8F5]'
                          }`}
                        >
                          {ord.deliveryMethod === 'home_delivery'
                            ? `توصيل للمنزل (${Number(ord.deliveryFeeSyp || 0) > 0 ? formatSYP(Number(ord.deliveryFeeSyp)) : 'مجاني'})`
                            : 'استلام من المتجر'}
                        </span>
                        <span className="block text-[11px] text-[#9B958B]">
                          {ord.city} — {ord.address}
                        </span>
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-xs font-bold text-[#D4AF37] tabular-nums whitespace-nowrap">
                    {formatSYP(ord.totalAmount)}
                  </td>
                  <td className="py-3.5 px-4">
                    <select
                      value={ord.status}
                      onChange={(e) =>
                        updateOrderStatus(ord.id, e.target.value as OrderStatus)
                      }
                      aria-label={`تغيير حالة الطلب ${ord.orderNumber}`}
                      className="h-9 px-2.5 rounded-lg bg-[#19191F] border border-white/10 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setReceiptOrder(ord)}
                        className="min-h-[36px] px-3 rounded-lg bg-[#19191F] border border-white/15 text-[#FAF8F5] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors whitespace-nowrap"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>طباعة وصل</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setWhatsAppOrder(ord)}
                        className="min-h-[36px] px-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-emerald-500/25 transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>واتساب</span>
                      </button>

                      {isManager && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditModal(ord)}
                            aria-label={`تعديل الطلب ${ord.orderNumber}`}
                            className="min-h-[36px] px-2.5 rounded-lg bg-[#19191F] border border-white/15 text-[#D4AF37] text-xs font-semibold inline-flex items-center gap-1 hover:border-[#D4AF37] whitespace-nowrap"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>تعديل</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeletingOrder(ord)}
                            aria-label={`حذف الطلب ${ord.orderNumber}`}
                            className="min-h-[36px] px-2.5 rounded-lg bg-[#19191F] border border-red-500/30 text-red-400 text-xs font-semibold inline-flex items-center gap-1 hover:bg-red-500/10 whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>حذف</span>
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* WhatsApp Confirmation Modal */}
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
                  رسالة تأكيد واتساب — {whatsAppOrder.orderNumber}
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

      {/* Manager-Only Edit Order Modal */}
      {isManager && editingOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`تعديل الطلب ${editingOrder.orderNumber}`}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveEdit}
            className="max-w-lg w-full rounded-2xl bg-[#121216] border border-[#D4AF37]/35 p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#FAF8F5]">
                تعديل بيانات الطلب — <span dir="ltr">{editingOrder.orderNumber}</span>
              </h2>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                aria-label="إغلاق نافذة التعديل"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#B5B0A6] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[#B5B0A6] mb-1">اسم العميلة *</label>
                <input
                  type="text"
                  required
                  value={editCustomerName}
                  onChange={(e) => setEditCustomerName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">رقم الهاتف *</label>
                <input
                  type="tel"
                  dir="ltr"
                  required
                  value={editCustomerPhone}
                  onChange={(e) => setEditCustomerPhone(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] text-right focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">المحافظة *</label>
                <input
                  type="text"
                  required
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">الإجمالي (ل.س) *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editTotalAmount}
                  onChange={(e) => setEditTotalAmount(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#D4AF37] font-bold tabular-nums focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#B5B0A6] mb-1">العنوان التفصيلي *</label>
                <input
                  type="text"
                  required
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">حالة الطلب</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as OrderStatus)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">ملاحظات</label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full p-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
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

      {/* Manager-Only Delete Order Confirmation */}
      <ConfirmDeleteModal
        open={Boolean(isManager && deletingOrder)}
        title={`حذف الطلب ${deletingOrder?.orderNumber || ''}`}
        description="سيؤدي حذف الطلب إلى إزالته نهائياً مع كافة إثباتات التحويل المرتبطة به."
        checkboxLabel="إرجاع الكميات المخصومة إلى المخزون المتاح (إن كانت مخصومة مسبقاً)"
        defaultCheckboxChecked
        loading={deletingBusy}
        onCancel={() => setDeletingOrder(null)}
        onConfirm={handleConfirmDelete}
      />

      {/* Printable Order Receipt Modal */}
      <OrderReceiptModal
        order={receiptOrder}
        storeName={storeSettings.storeName}
        pickupAddress={storeSettings.officialPickupAddress}
        onClose={() => setReceiptOrder(null)}
      />
    </div>
  );
};

