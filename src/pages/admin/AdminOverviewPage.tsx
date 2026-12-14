import React, { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  ShoppingBag,
  ClipboardList,
  CalendarClock,
  TrendingUp,
  AlertTriangle,
  ShieldCheck,
  Bell,
  Store,
  BellRing,
  MessageCircle,
  Check,
  Ruler,
  Pencil,
  Trash2,
  Save,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatSYP } from '../../utils/currency';
import { buildStoreWhatsAppSupportUrl } from '../../config/storeConfig';
import { getNotificationTargetRoute } from '../../components/common/NotificationCenter';
import { AdminRole, StockAlert } from '../../types';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';

export const AdminOverviewPage: React.FC = () => {
  const { role } = useOutletContext<{ role: AdminRole }>();
  const isManager = role === 'manager';

  const {
    products,
    orders,
    reservations,
    transferProofs,
    notifications,
    stockAlerts,
    serverClockOffsetMs,
    markNotificationRead,
    updateStockAlertStatus,
    updateStockAlertDetails,
    deleteStockAlert,
    showToast,
  } = useStore();

  // Manager-only Edit / Delete states for stock alerts
  const [editingAlert, setEditingAlert] = useState<StockAlert | null>(null);
  const [editPhone, setEditPhone] = useState('');
  const [editSize, setEditSize] = useState('');
  const [editAlertStatus, setEditAlertStatus] = useState<StockAlert['status']>('waiting');
  const [savingAlert, setSavingAlert] = useState(false);

  const [deletingAlert, setDeletingAlert] = useState<StockAlert | null>(null);
  const [deletingAlertBusy, setDeletingAlertBusy] = useState(false);

  const confirmedStatuses = new Set(['paid', 'confirmed', 'shipping', 'delivered']);

  const onlineConfirmedRevenue = useMemo(
    () =>
      orders
        .filter((o) => o.channel !== 'in_store' && confirmedStatuses.has(o.status))
        .reduce((sum, o) => sum + o.totalAmount, 0),
    [orders]
  );

  const inStoreRevenue = useMemo(
    () =>
      orders
        .filter((o) => o.channel === 'in_store' && o.status !== 'cancelled')
        .reduce((sum, o) => sum + o.totalAmount, 0),
    [orders]
  );

  const pendingTransfers = transferProofs.filter((p) => p.status === 'pending_review');
  const waitingAlerts = stockAlerts.filter((a) => a.status === 'waiting');

  const expiringSoonReservations = useMemo(() => {
    const nowMs = Date.now() + serverClockOffsetMs;
    const threeHoursMs = 3 * 60 * 60 * 1000;
    return reservations.filter((r) => {
      if (r.status !== 'active' && r.status !== 'confirmed') return false;
      if (!r.expiresAtUtc) return false;
      const diff = new Date(r.expiresAtUtc).getTime() - nowMs;
      return diff > 0 && diff <= threeHoursMs;
    });
  }, [reservations, serverClockOffsetMs]);

  const activeReservationsCount = reservations.filter(
    (r) => r.status === 'active' || r.status === 'confirmed'
  ).length;
  const lowStockProducts = products.filter((p) => p.stock <= 5);

  const topSizes = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const ord of orders) {
      if (ord.status === 'cancelled') continue;
      for (const item of ord.items) {
        if (!item.size) continue;
        counts[item.size] = (counts[item.size] || 0) + item.quantity;
      }
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [orders]);

  const openEditAlertModal = (alert: StockAlert) => {
    if (!isManager) return;
    setEditingAlert(alert);
    setEditPhone(alert.contactPhone);
    setEditSize(alert.sizeLabel || '');
    setEditAlertStatus(alert.status);
  };

  const handleSaveAlertEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAlert || !isManager) return;
    if (!editPhone.trim()) {
      showToast('يرجى إدخال رقم الهاتف للتنبيه', 'error');
      return;
    }
    setSavingAlert(true);
    try {
      const ok = await updateStockAlertDetails({
        alertId: editingAlert.id,
        contactPhone: editPhone.trim(),
        sizeLabel: editSize.trim(),
        status: editAlertStatus,
      });
      if (ok) setEditingAlert(null);
    } finally {
      setSavingAlert(false);
    }
  };

  const handleConfirmDeleteAlert = async () => {
    if (!deletingAlert || !isManager) return;
    setDeletingAlertBusy(true);
    try {
      await deleteStockAlert(deletingAlert.id);
      setDeletingAlert(null);
    } finally {
      setDeletingAlertBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">مركز القيادة والإحصائيات</h1>
          <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
            متابعة فورية للحوالات المعلقة، الحجوزات القريبة من الانتهاء، المبيعات الإلكترونية ومبيعات المحل.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#121216] border border-[#D4AF37]/25 text-xs text-[#D4AF37] self-start">
          <ShieldCheck className="w-4 h-4" />
          <span>
            {role === 'manager' ? 'صلاحيات المدير العام الكاملة' : 'صلاحيات المشرف (المنشورات والطلبات والعملاء)'}
          </span>
        </div>
      </div>

      {/* Action Inbox: What needs attention RIGHT NOW */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Link
          to="/admin/transfers"
          className={`p-4 rounded-2xl border transition-colors ${
            pendingTransfers.length > 0
              ? 'bg-amber-500/10 border-amber-500/40 hover:border-amber-400'
              : 'bg-[#121216] border-white/[0.08] hover:border-[#D4AF37]/40'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-[#B5B0A6]">
            <span>حوالات شام كاش للمراجعة</span>
            <ClipboardList className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <p className="text-2xl font-bold text-[#FAF8F5] tabular-nums mt-2">
            {pendingTransfers.length}
          </p>
          <p className="text-[11px] text-[#D4AF37] mt-1">مراجعة فورية وتأكيد واتساب</p>
        </Link>

        <Link
          to="/admin/reservations"
          className={`p-4 rounded-2xl border transition-colors ${
            expiringSoonReservations.length > 0
              ? 'bg-amber-500/10 border-amber-500/40 hover:border-amber-400'
              : 'bg-[#121216] border-white/[0.08] hover:border-[#D4AF37]/40'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-[#B5B0A6]">
            <span>حجوزات تنتهي خلال 3 ساعات</span>
            <CalendarClock className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <p className="text-2xl font-bold text-[#FAF8F5] tabular-nums mt-2">
            {expiringSoonReservations.length}
          </p>
          <p className="text-[11px] text-[#9C978E] mt-1 tabular-nums">
            إجمالي الحجوزات النشطة: {activeReservationsCount}
          </p>
        </Link>

        <Link
          to="/admin/pos"
          className="p-4 rounded-2xl bg-[#121216] border border-[#D4AF37]/25 hover:border-[#D4AF37] transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[#B5B0A6]">
            <span>نقطة البيع المباشر بالمحل</span>
            <Store className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <p className="text-base font-bold text-[#D4AF37] mt-2">فتح البيع السريع POS</p>
          <p className="text-[11px] text-[#9C978E] mt-1">تسجيل مبيعات الفرع بضغطة زر</p>
        </Link>

        <Link
          to="/admin/inventory"
          className="p-4 rounded-2xl bg-[#121216] border border-white/[0.08] hover:border-[#D4AF37]/40 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[#B5B0A6]">
            <span>تنبيهات المخزون المنخفض</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-[#FAF8F5] tabular-nums mt-2">
            {lowStockProducts.length}
          </p>
          <p className="text-[11px] text-[#9C978E] mt-1 tabular-nums">
            من أصل {products.length} منتجاً
          </p>
        </Link>
      </section>

      {/* Revenue Split & Top Sizes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-[#121216] border border-white/[0.08]">
          <div className="flex items-center justify-between text-xs text-[#B5B0A6] mb-2">
            <span>مبيعات الموقع المؤكدة (شام كاش)</span>
            <TrendingUp className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <p className="text-xl font-bold text-[#D4AF37] tabular-nums">
            {formatSYP(onlineConfirmedRevenue)}
          </p>
          <p className="text-[11px] text-[#7C776E] mt-1">تشمل الطلبات المدفوعة والمؤكدة فقط</p>
        </div>

        <Link
          to="/admin/pos-sales"
          className="block p-5 rounded-2xl bg-[#121216] border border-white/[0.08] hover:border-emerald-400/50 transition-colors group"
        >
          <div className="flex items-center justify-between text-xs text-[#B5B0A6] mb-2">
            <span>مبيعات المحل المباشرة (POS)</span>
            <Store className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-xl font-bold text-emerald-300 tabular-nums">
            {formatSYP(inStoreRevenue)}
          </p>
          <div className="flex items-center justify-between gap-2 mt-1">
            <p className="text-[11px] text-[#7C776E] tabular-nums">
              {orders.filter((o) => o.channel === 'in_store').length} عملية بيع بالفرع
            </p>
            <span className="text-[11px] text-emerald-400/90 group-hover:text-emerald-300 font-medium">
              عرض السجل والتفاصيل ←
            </span>
          </div>
        </Link>

        <div className="p-5 rounded-2xl bg-[#121216] border border-white/[0.08] space-y-2.5">
          <div className="flex items-center justify-between text-xs text-[#B5B0A6]">
            <span>المقاسات الأكثر طلباً</span>
            <Ruler className="w-4 h-4 text-[#D4AF37]" />
          </div>
          {topSizes.length === 0 ? (
            <p className="text-xs text-[#7C776E]">لا توجد بيانات مقاسات مباعة كافية بعد.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {topSizes.map(([size, count]) => (
                <div
                  key={size}
                  className="px-3 py-1.5 rounded-xl bg-[#19191F] border border-white/10 text-xs flex items-center gap-1.5"
                >
                  <span className="font-bold text-[#D4AF37] tabular-nums">{size}</span>
                  <span className="text-[#7C776E]" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#FAF8F5] tabular-nums">{count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Stock Alert Requests ("نبهيني عند التوفر") */}
      <section className="bg-[#121216] border border-white/[0.08] rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#FAF8F5] flex items-center gap-2">
            <BellRing className="w-4 h-4 text-[#D4AF37]" />
            <span>طلبات التنبيه عند التوفر ({waitingAlerts.length} قيد الانتظار)</span>
          </h2>
        </div>

        {stockAlerts.length === 0 ? (
          <p className="text-xs text-[#7C776E] py-3">
            لا توجد طلبات تنبيه مسجلة من العميلات حالياً.
          </p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {stockAlerts.slice(0, 8).map((alert) => {
              const waHref = buildStoreWhatsAppSupportUrl(
                alert.contactPhone,
                `مرحباً عزيزتي، توفرت القطعة (${alert.productName || ''}${
                  alert.sizeLabel ? ` - مقاس ${alert.sizeLabel}` : ''
                }) الآن في متجر PICASSO – بيكاسو.`
              );
              return (
                <div
                  key={alert.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-bold text-[#FAF8F5]">
                      {alert.productName || 'منتج'}
                      {alert.colorName ? ` · ${alert.colorName}` : ''}
                      {alert.sizeLabel ? ` · مقاس ${alert.sizeLabel}` : ''}
                    </p>
                    <p className="text-[#B5B0A6] tabular-nums" dir="ltr">
                      {alert.contactPhone} · {alert.createdAt}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {alert.status === 'waiting' ? (
                      <>
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[34px] px-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold inline-flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>مراسلة واتساب</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => updateStockAlertStatus(alert.id, 'notified')}
                          className="min-h-[34px] px-3 rounded-lg bg-[#D4AF37] text-[#0A0A0C] font-bold inline-flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>تم الإبلاغ</span>
                        </button>
                      </>
                    ) : (
                      <span className="text-emerald-400 font-semibold">
                        {alert.status === 'cancelled' ? 'ملغى' : 'تم التنبيه'}
                      </span>
                    )}

                    {isManager && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditAlertModal(alert)}
                          aria-label={`تعديل طلب التنبيه ${alert.contactPhone}`}
                          className="min-h-[34px] px-2.5 rounded-lg bg-[#19191F] border border-white/15 text-[#D4AF37] font-semibold inline-flex items-center gap-1 hover:border-[#D4AF37]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>تعديل</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingAlert(alert)}
                          aria-label={`حذف طلب التنبيه ${alert.contactPhone}`}
                          className="min-h-[34px] px-2.5 rounded-lg bg-[#19191F] border border-red-500/30 text-red-400 font-semibold inline-flex items-center gap-1 hover:bg-red-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Two Column Split: Low Stock + Recent Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#121216] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#FAF8F5] flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-amber-400" />
              <span>منتجات قاربت على النفاد</span>
            </h2>
            <Link to="/admin/inventory" className="text-xs text-[#D4AF37] hover:underline">
              تحديث المخزون
            </Link>
          </div>

          {lowStockProducts.length === 0 ? (
            <p className="text-sm text-[#B5B0A6] py-4">جميع المنتجات متوفرة بكميات كافية.</p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {lowStockProducts.slice(0, 6).map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#FAF8F5] truncate">{p.name}</p>
                    <p className="text-xs text-[#B5B0A6]">{p.categoryName}</p>
                  </div>
                  <span className="text-xs font-bold text-amber-300 tabular-nums shrink-0">
                    متبقي {p.stock}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#121216] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#FAF8F5]">أحدث الطلبات والمبيعات</h2>
            <Link to="/admin/orders" className="text-xs text-[#D4AF37] hover:underline">
              عرض الكل
            </Link>
          </div>

          <div className="divide-y divide-white/[0.06]">
            {orders.slice(0, 5).map((ord) => (
              <div key={ord.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#FAF8F5] truncate">
                    {ord.customerName} ·{' '}
                    <span className="text-xs text-[#B5B0A6]">
                      {ord.channel === 'in_store' ? 'مبيع بالمحل' : ord.city}
                    </span>
                  </p>
                  <p className="text-xs text-[#7C776E] tabular-nums" dir="ltr">
                    {ord.orderNumber} · {ord.createdAt}
                  </p>
                </div>
                <span className="text-xs font-bold text-[#D4AF37] tabular-nums shrink-0">
                  {formatSYP(ord.totalAmount)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Staff Notifications Overview */}
      {notifications.length > 0 && (
        <div className="bg-[#121216] border border-[#D4AF37]/25 rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#FAF8F5] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#D4AF37]" />
              <span>أحدث التنبيهات الإدارية</span>
            </h2>
            <div className="flex items-center gap-3 text-xs">
              <span className="text-[#D4AF37] tabular-nums">
                {notifications.filter((n) => !n.isRead).length} غير مقروء
              </span>
              <Link to="/admin/notifications" className="text-[#FAF8F5] hover:text-[#D4AF37] hover:underline">
                عرض كل الإشعارات
              </Link>
            </div>
          </div>
          <div className="divide-y divide-white/[0.06]">
            {notifications.slice(0, 5).map((notif) => (
              <div
                key={notif.id}
                className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className={`font-semibold ${notif.isRead ? 'text-[#B5B0A6]' : 'text-[#FAF8F5]'}`}>
                    {notif.title}
                  </p>
                  <p className="text-[#7C776E]">{notif.body}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {!notif.isRead && (
                    <button
                      type="button"
                      onClick={() => void markNotificationRead(notif.id)}
                      className="text-[#D4AF37] hover:underline"
                    >
                      تمت القراءة
                    </button>
                  )}
                  <Link
                    to={getNotificationTargetRoute(notif, 'staff')}
                    onClick={() => {
                      if (!notif.isRead) void markNotificationRead(notif.id);
                    }}
                    className="text-[#FAF8F5] hover:text-[#D4AF37]"
                  >
                    فتح
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Manager-Only Edit Stock Alert Modal */}
      {isManager && editingAlert && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تعديل طلب التنبيه"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveAlertEdit}
            className="max-w-md w-full rounded-2xl bg-[#121216] border border-[#D4AF37]/35 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#FAF8F5]">
                تعديل طلب التنبيه — {editingAlert.productName || 'منتج'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingAlert(null)}
                aria-label="إغلاق نافذة التعديل"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#B5B0A6] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#B5B0A6] mb-1">رقم هاتف التواصل *</label>
                <input
                  type="tel"
                  dir="ltr"
                  required
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] text-right focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">المقاس المطلوب</label>
                <input
                  type="text"
                  value={editSize}
                  onChange={(e) => setEditSize(e.target.value)}
                  placeholder="مثال: 38 (اتركيه فارغاً إذا كان قياسياً)"
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] tabular-nums focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">الحالة</label>
                <select
                  value={editAlertStatus}
                  onChange={(e) => setEditAlertStatus(e.target.value as StockAlert['status'])}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                >
                  <option value="waiting">قيد الانتظار</option>
                  <option value="notified">تم التنبيه</option>
                  <option value="cancelled">ملغى</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingAlert(null)}
                className="min-h-[40px] px-4 rounded-xl bg-[#19191F] border border-white/10 text-xs text-[#B5B0A6]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingAlert}
                className="min-h-[40px] px-5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#E5C76B] disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingAlert ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manager-Only Delete Stock Alert Confirmation */}
      <ConfirmDeleteModal
        open={Boolean(isManager && deletingAlert)}
        title="حذف طلب التنبيه"
        description={`هل تريدين حذف طلب التنبيه للرقم (${deletingAlert?.contactPhone || ''}) على منتج «${deletingAlert?.productName || ''}» نهائياً؟`}
        loading={deletingAlertBusy}
        onCancel={() => setDeletingAlert(null)}
        onConfirm={handleConfirmDeleteAlert}
      />
    </div>
  );
};

