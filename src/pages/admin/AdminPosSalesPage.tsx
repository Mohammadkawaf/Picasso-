import React, { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Clock,
  Download,
  Pencil,
  Plus,
  Printer,
  Save,
  Search,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatSYP } from '../../utils/currency';
import { AdminRole, Order, OrderStatus } from '../../types';
import { OrderReceiptModal } from '../../components/common/OrderReceiptModal';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';

type PeriodFilter = 'all' | 'today' | 'week' | 'month';

const parseOrderDate = (ord: Order): Date | null => {
  const raw = (ord.createdAtIso || ord.createdAt || '').trim();
  if (!raw) return null;
  const normalized =
    /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(raw) && !raw.includes('T')
      ? raw.replace(' ', 'T')
      : raw;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const formatExactDateTime = (ord: Order): { dateLabel: string; timeLabel: string; csvTimestamp: string } => {
  const parsed = parseOrderDate(ord);
  if (!parsed) {
    return {
      dateLabel: ord.createdAt || '—',
      timeLabel: '',
      csvTimestamp: ord.createdAt || '',
    };
  }
  const dateLabel = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(parsed);
  const timeLabel = new Intl.DateTimeFormat('ar-u-nu-latn', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(parsed);
  const time24 = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(parsed);

  return {
    dateLabel,
    timeLabel,
    csvTimestamp: `${dateLabel} ${time24}`,
  };
};

const normalizeDigits = (raw: string): string =>
  raw
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[^\d]/g, '');

export const AdminPosSalesPage: React.FC = () => {
  const { role } = useOutletContext<{ role: AdminRole }>();
  const isManager = role === 'manager';

  const { orders, storeSettings, updateOrderDetails, deleteOrder, showToast } = useStore();

  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

  // Manager-only Edit / Delete states
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editCustomerName, setEditCustomerName] = useState('');
  const [editCustomerPhone, setEditCustomerPhone] = useState('');
  const [editTotalAmount, setEditTotalAmount] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editStatus, setEditStatus] = useState<OrderStatus>('delivered');
  const [savingEdit, setSavingEdit] = useState(false);

  const [deletingOrder, setDeletingOrder] = useState<Order | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const inStoreOrders = useMemo(() => {
    return orders
      .filter((o) => o.channel === 'in_store')
      .slice()
      .sort((a, b) => {
        const da = parseOrderDate(a)?.getTime() ?? 0;
        const db = parseOrderDate(b)?.getTime() ?? 0;
        return db - da;
      });
  }, [orders]);

  const filteredSales = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfWeek = startOfToday - 6 * 24 * 60 * 60 * 1000;
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    const q = searchQuery.trim().toLowerCase();

    return inStoreOrders.filter((ord) => {
      if (periodFilter !== 'all') {
        const d = parseOrderDate(ord);
        if (!d) return false;
        if (periodFilter === 'today') {
          if (
            d.getFullYear() !== currentYear ||
            d.getMonth() !== currentMonth ||
            d.getDate() !== now.getDate()
          ) {
            return false;
          }
        } else if (periodFilter === 'week') {
          if (d.getTime() < startOfWeek) return false;
        } else if (periodFilter === 'month') {
          if (d.getFullYear() !== currentYear || d.getMonth() !== currentMonth) {
            return false;
          }
        }
      }

      if (!q) return true;
      const itemHit = ord.items.some(
        (item) =>
          item.productName.toLowerCase().includes(q) ||
          item.colorName.toLowerCase().includes(q) ||
          (item.size || '').toLowerCase().includes(q)
      );
      return (
        ord.orderNumber.toLowerCase().includes(q) ||
        ord.customerName.toLowerCase().includes(q) ||
        ord.customerPhone.toLowerCase().includes(q) ||
        (ord.notes || '').toLowerCase().includes(q) ||
        itemHit
      );
    });
  }, [inStoreOrders, periodFilter, searchQuery]);

  const summary = useMemo(() => {
    const active = filteredSales.filter((o) => o.status !== 'cancelled');
    const cancelledCount = filteredSales.length - active.length;
    const totalRevenue = active.reduce((sum, o) => sum + o.totalAmount, 0);
    const totalUnits = active.reduce(
      (sum, o) => sum + o.items.reduce((acc, item) => acc + item.quantity, 0),
      0
    );
    return {
      completedCount: active.length,
      cancelledCount,
      totalRevenue,
      totalUnits,
    };
  }, [filteredSales]);

  const openEditModal = (ord: Order) => {
    if (!isManager) return;
    setEditingOrder(ord);
    setEditCustomerName(ord.customerName);
    setEditCustomerPhone(ord.customerPhone);
    setEditTotalAmount(String(ord.totalAmount));
    setEditNotes(ord.notes || '');
    setEditStatus(ord.status);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder || !isManager) return;
    const cleanDigits = normalizeDigits(editTotalAmount);
    const total = cleanDigits ? Number(cleanDigits) : 0;
    if (!Number.isFinite(total) || total <= 0) {
      showToast('يرجى إدخال مبلغ إجمالي صحيح أكبر من صفر', 'error');
      return;
    }
    setSavingEdit(true);
    try {
      const ok = await updateOrderDetails({
        orderId: editingOrder.id,
        customerName: editCustomerName.trim() || 'زبونة المحل (بيع مباشر)',
        customerPhone: editCustomerPhone.trim(),
        city: editingOrder.city,
        address: editingOrder.address,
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

  const handleExportCsv = () => {
    if (filteredSales.length === 0) {
      showToast('لا توجد عمليات بيع لتصديرها في الفلتر الحالي', 'info');
      return;
    }

    const escapeCsv = (value: string | number) => {
      const str = String(value ?? '');
      return `"${str.replace(/"/g, '""')}"`;
    };

    const headers = [
      'رقم الفاتورة',
      'التاريخ والوقت بالضبط',
      'تفاصيل القطع المباعة',
      'الزبونة',
      'الهاتف',
      'الملاحظات',
      'الإجمالي (SYP)',
      'الحالة',
    ];

    const rows = filteredSales.map((ord) => {
      const { csvTimestamp } = formatExactDateTime(ord);
      const itemsSummary = ord.items
        .map(
          (i) =>
            `${i.productName} (${i.colorName}${i.size ? ` - مقاس ${i.size}` : ''}) ×${i.quantity} [${i.unitPrice} ل.س]`
        )
        .join(' | ');
      return [
        escapeCsv(ord.orderNumber),
        escapeCsv(csvTimestamp),
        escapeCsv(itemsSummary),
        escapeCsv(ord.customerName),
        escapeCsv(ord.customerPhone || '—'),
        escapeCsv(ord.notes || '—'),
        escapeCsv(ord.totalAmount),
        escapeCsv(ord.status === 'cancelled' ? 'ملغاة' : 'مكتملة'),
      ].join(',');
    });

    const csvContent = `\uFEFF${headers.map(escapeCsv).join(',')}\n${rows.join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `picasso-pos-sales-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('تم تصدير سجل مبيعات المحل CSV بنجاح', 'success');
  };

  const PERIOD_TABS: { key: PeriodFilter; label: string }[] = [
    { key: 'all', label: `الكل (${inStoreOrders.length})` },
    { key: 'today', label: 'اليوم' },
    { key: 'week', label: 'آخر 7 أيام' },
    { key: 'month', label: 'هذا الشهر' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 text-xs text-[#D4AF37] hover:underline"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة إلى لوحة الإحصائيات</span>
          </Link>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Store className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">
                سجل مبيعات المحل المباشرة (POS)
              </h1>
              <p className="text-xs text-[#B5B0A6]">
                جميع عمليات البيع داخل الفرع مرتبة زمنياً مع التاريخ والوقت الدقيق وتفاصيل القطع.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/admin/pos"
            className="min-h-[42px] px-4 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#E5C76B] transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>تسجيل بيع جديد</span>
          </Link>
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[42px] px-4 rounded-xl bg-[#121216] border border-[#D4AF37]/40 text-xs font-bold text-[#D4AF37] inline-flex items-center gap-2 hover:bg-[#D4AF37]/10 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>تصدير CSV ({filteredSales.length})</span>
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 sm:p-5 rounded-2xl bg-[#121216] border border-emerald-500/25">
          <p className="text-xs text-[#B5B0A6]">إجمالي المبيعات (حسب الفلتر)</p>
          <p className="text-xl sm:text-2xl font-bold text-emerald-300 mt-1.5 tabular-nums">
            {formatSYP(summary.totalRevenue)}
          </p>
          <p className="text-[11px] text-[#7C776E] mt-1">يشمل العمليات المكتملة غير الملغاة</p>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-[#121216] border border-white/[0.08]">
          <p className="text-xs text-[#B5B0A6]">عدد عمليات البيع</p>
          <p className="text-xl sm:text-2xl font-bold text-[#FAF8F5] mt-1.5 tabular-nums">
            {summary.completedCount} عملية
          </p>
          <p className="text-[11px] text-[#7C776E] mt-1 tabular-nums">
            {summary.cancelledCount > 0
              ? `بالإضافة إلى ${summary.cancelledCount} فاتورة ملغاة`
              : 'جميع الفواتير ضمن الفترة محدّدة'}
          </p>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-[#121216] border border-white/[0.08]">
          <p className="text-xs text-[#B5B0A6]">إجمالي القطع المباعة</p>
          <p className="text-xl sm:text-2xl font-bold text-[#D4AF37] mt-1.5 tabular-nums">
            {summary.totalUnits} قطعة
          </p>
          <p className="text-[11px] text-[#7C776E] mt-1">مجموع الكميات في الفواتير المكتملة</p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {PERIOD_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setPeriodFilter(tab.key)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                periodFilter === tab.key
                  ? 'bg-[#D4AF37] text-[#0A0A0C] font-bold'
                  : 'bg-[#121216] border border-white/10 text-[#B5B0A6] hover:text-[#FAF8F5]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#7C776E] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث برقم الفاتورة، القطعة، الزبونة..."
            className="w-full min-h-[40px] rounded-xl bg-[#121216] border border-white/10 pr-9 pl-3 text-xs text-[#FAF8F5] placeholder-[#7C776E] focus:outline-none focus:border-[#D4AF37]/60"
          />
        </div>
      </div>

      {/* Detailed Ledger Table */}
      <div className="rounded-2xl bg-[#121216] border border-white/[0.08] overflow-hidden">
        {filteredSales.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Store className="w-8 h-8 text-[#7C776E] mx-auto" />
            <p className="text-sm font-medium text-[#FAF8F5]">
              لا توجد عمليات بيع مطابقة للفلتر الحالي
            </p>
            <p className="text-xs text-[#7C776E]">
              جرّب تغيير الفترة الزمنية أو البحث بكلمة أخرى، أو سجّل عملية بيع جديدة من نقطة البيع.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs border-collapse min-w-[820px]">
              <thead>
                <tr className="bg-[#0E0E12] border-b border-white/[0.08] text-[#B5B0A6]">
                  <th className="py-3.5 px-4 font-semibold whitespace-nowrap">رقم الفاتورة</th>
                  <th className="py-3.5 px-4 font-semibold whitespace-nowrap">
                    التاريخ والوقت بالضبط
                  </th>
                  <th className="py-3.5 px-4 font-semibold">تفاصيل القطع المباعة</th>
                  <th className="py-3.5 px-4 font-semibold">الزبونة والملاحظات</th>
                  <th className="py-3.5 px-4 font-semibold whitespace-nowrap">الإجمالي</th>
                  <th className="py-3.5 px-4 font-semibold whitespace-nowrap">الحالة</th>
                  <th className="py-3.5 px-4 font-semibold whitespace-nowrap text-center">
                    إجراءات
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filteredSales.map((ord) => {
                  const { dateLabel, timeLabel } = formatExactDateTime(ord);
                  const isCancelled = ord.status === 'cancelled';

                  return (
                    <tr
                      key={ord.id}
                      className="hover:bg-white/[0.02] transition-colors align-top"
                    >
                      {/* Invoice # */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          dir="ltr"
                          className="inline-block font-mono font-bold text-[#D4AF37] tabular-nums"
                        >
                          {ord.orderNumber}
                        </span>
                      </td>

                      {/* Exact Date & Time */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 text-[#FAF8F5] font-medium">
                            <Calendar className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                            <span dir="ltr" className="tabular-nums">
                              {dateLabel}
                            </span>
                          </div>
                          {timeLabel && (
                            <div className="flex items-center gap-1.5 text-[#B5B0A6] text-[11px]">
                              <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              <span dir="ltr" className="tabular-nums">
                                {timeLabel}
                              </span>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Items Breakdown */}
                      <td className="py-3.5 px-4 min-w-[240px]">
                        <div className="space-y-1.5">
                          {ord.items.map((item, idx) => (
                            <div
                              key={`${ord.id}-item-${idx}`}
                              className="flex flex-wrap items-center justify-between gap-2 bg-[#19191F]/80 border border-white/[0.05] rounded-lg px-2.5 py-1.5"
                            >
                              <div className="text-[#FAF8F5]">
                                <span className="font-medium">{item.productName}</span>
                                <span className="text-[#B5B0A6]">
                                  {' '}
                                  — {item.colorName}
                                  {item.size ? ` • مقاس ${item.size}` : ''}
                                </span>
                              </div>
                              <div className="text-[11px] text-[#D4AF37] font-semibold tabular-nums whitespace-nowrap">
                                <span dir="ltr">×{item.quantity}</span> •{' '}
                                {formatSYP(item.unitPrice)}
                              </div>
                            </div>
                          ))}
                        </div>
                      </td>

                      {/* Customer & Notes */}
                      <td className="py-3.5 px-4 min-w-[170px]">
                        <p className="font-medium text-[#FAF8F5]">{ord.customerName}</p>
                        {ord.customerPhone && (
                          <p dir="ltr" className="text-[11px] text-[#B5B0A6] mt-0.5 tabular-nums text-right">
                            {ord.customerPhone}
                          </p>
                        )}
                        {ord.notes && (
                          <p className="text-[11px] text-[#7C776E] mt-1 leading-relaxed">
                            {ord.notes}
                          </p>
                        )}
                      </td>

                      {/* Total */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`font-bold tabular-nums ${
                            isCancelled ? 'text-[#7C776E] line-through' : 'text-emerald-300'
                          }`}
                        >
                          {formatSYP(ord.totalAmount)}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isCancelled ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold bg-red-500/15 text-red-300 border border-red-500/30">
                            ملغاة
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            مكتملة
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setReceiptOrder(ord)}
                            title="طباعة الفاتورة"
                            aria-label={`طباعة الفاتورة ${ord.orderNumber}`}
                            className="min-h-[34px] min-w-[34px] rounded-lg bg-[#19191F] border border-white/10 text-[#FAF8F5] hover:text-[#D4AF37] hover:border-[#D4AF37]/40 flex items-center justify-center transition-colors"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>

                          {isManager && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(ord)}
                                title="تعديل بيانات الفاتورة"
                                aria-label={`تعديل الفاتورة ${ord.orderNumber}`}
                                className="min-h-[34px] min-w-[34px] rounded-lg bg-[#19191F] border border-white/10 text-[#B5B0A6] hover:text-[#D4AF37] hover:border-[#D4AF37]/40 flex items-center justify-center transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingOrder(ord)}
                                title="حذف الفاتورة"
                                aria-label={`حذف الفاتورة ${ord.orderNumber}`}
                                className="min-h-[34px] min-w-[34px] rounded-lg bg-red-500/10 border border-red-500/25 text-red-300 hover:bg-red-500/20 flex items-center justify-center transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Receipt Preview & Print Modal */}
      <OrderReceiptModal
        order={receiptOrder}
        storeName={storeSettings.storeName}
        pickupAddress={storeSettings.officialPickupAddress}
        onClose={() => setReceiptOrder(null)}
      />

      {/* Manager-Only Edit Modal */}
      {isManager && editingOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`تعديل الفاتورة ${editingOrder.orderNumber}`}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveEdit}
            className="max-w-md w-full rounded-2xl bg-[#121216] border border-[#D4AF37]/30 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#FAF8F5]">
                تعديل فاتورة <span dir="ltr">{editingOrder.orderNumber}</span>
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

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#B5B0A6] mb-1">اسم الزبونة</label>
                <input
                  type="text"
                  value={editCustomerName}
                  onChange={(e) => setEditCustomerName(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl bg-[#0A0A0C] border border-white/10 px-3 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]/60"
                />
              </div>

              <div>
                <label className="block text-[#B5B0A6] mb-1">رقم الهاتف</label>
                <input
                  type="tel"
                  dir="ltr"
                  value={editCustomerPhone}
                  onChange={(e) => setEditCustomerPhone(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl bg-[#0A0A0C] border border-white/10 px-3 text-[#FAF8F5] text-right focus:outline-none focus:border-[#D4AF37]/60"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#B5B0A6] mb-1">الإجمالي النهائي (ل.س)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={editTotalAmount}
                    onChange={(e) => setEditTotalAmount(normalizeDigits(e.target.value))}
                    className="w-full min-h-[42px] rounded-xl bg-[#0A0A0C] border border-white/10 px-3 text-[#FAF8F5] text-right tabular-nums focus:outline-none focus:border-[#D4AF37]/60"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[#B5B0A6] mb-1">حالة الفاتورة</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as OrderStatus)}
                    className="w-full min-h-[42px] rounded-xl bg-[#0A0A0C] border border-white/10 px-3 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]/60"
                  >
                    <option value="delivered">مكتملة</option>
                    <option value="cancelled">ملغاة</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[#B5B0A6] mb-1">ملاحظات</label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full rounded-xl bg-[#0A0A0C] border border-white/10 p-3 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]/60"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                disabled={savingEdit}
                className="min-h-[40px] px-4 rounded-xl bg-[#19191F] text-xs font-medium text-[#B5B0A6] hover:text-white"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="min-h-[40px] px-4 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#E5C76B] disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingEdit ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manager-Only Delete Confirmation */}
      <ConfirmDeleteModal
        open={Boolean(isManager && deletingOrder)}
        title={`حذف فاتورة ${deletingOrder?.orderNumber || ''}`}
        description="سيتم حذف سجل هذه العملية نهائياً من قاعدة البيانات وسجل المبيعات."
        checkboxLabel="إعادة كمية القطع المباعة إلى المخزون تلقائياً"
        defaultCheckboxChecked={true}
        loading={deletingBusy}
        onCancel={() => setDeletingOrder(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
