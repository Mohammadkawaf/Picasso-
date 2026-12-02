import React from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  ShoppingBag,
  ClipboardList,
  CalendarClock,
  TrendingUp,
  AlertTriangle,
  ShieldCheck,
  Bell,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatSYP } from '../../utils/currency';
import { AdminRole } from '../../types';

export const AdminOverviewPage: React.FC = () => {
  const { role } = useOutletContext<{ role: AdminRole }>();
  const { products, orders, reservations, transferProofs, notifications, markNotificationRead } = useStore();

  const totalSales = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const pendingOrdersCount = orders.filter(
    (o) => o.status === 'pending' || o.status === 'payment_review'
  ).length;
  const pendingTransfersCount = transferProofs.filter(
    (p) => p.status === 'pending_review'
  ).length;
  const activeReservationsCount = reservations.filter(
    (r) => r.status === 'active' || r.status === 'confirmed'
  ).length;
  const lowStockProducts = products.filter((p) => p.stock <= 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">لوحة الإحصائيات</h1>
          <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
            نظرة عامة فورية على أداء متجر بيكاسو والطلبات والحجوزات والتحويلات.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#121216] border border-[#D4AF37]/25 text-xs text-[#D4AF37] self-start">
          <ShieldCheck className="w-4 h-4" />
          <span>
            وضع العرض: {role === 'manager' ? 'صلاحيات المدير العام الكاملة' : 'صلاحيات المشرف المحدودة'}
          </span>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-[#121216] border border-white/[0.08]">
          <div className="flex items-center justify-between text-xs text-[#B5B0A6] mb-2">
            <span>إجمالي قيمة الطلبات</span>
            <TrendingUp className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <p className="text-xl font-bold text-[#D4AF37] tabular-nums">
            {formatSYP(totalSales)}
          </p>
          <p className="text-[11px] text-[#7C776E] mt-1 tabular-nums">
            من {orders.length} طلبات مسجلة
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#121216] border border-white/[0.08]">
          <div className="flex items-center justify-between text-xs text-[#B5B0A6] mb-2">
            <span>حوالات بانتظار المراجعة</span>
            <ClipboardList className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <p className="text-2xl font-bold text-[#FAF8F5] tabular-nums">{pendingTransfersCount}</p>
          <div className="flex items-center justify-between mt-1">
            <Link to="/admin/transfers" className="text-[11px] text-[#D4AF37] hover:underline">
              مراجعة التحويلات
            </Link>
            <span className="text-[11px] text-[#7C776E] tabular-nums">
              {pendingOrdersCount} طلبات معلقة
            </span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#121216] border border-white/[0.08]">
          <div className="flex items-center justify-between text-xs text-[#B5B0A6] mb-2">
            <span>الحجوزات المجانية النشطة</span>
            <CalendarClock className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <p className="text-2xl font-bold text-[#FAF8F5] tabular-nums">
            {activeReservationsCount}
          </p>
          <Link
            to="/admin/reservations"
            className="text-[11px] text-[#D4AF37] hover:underline mt-1 inline-block"
          >
            إدارة الحجوزات
          </Link>
        </div>

        <div className="p-5 rounded-2xl bg-[#121216] border border-white/[0.08]">
          <div className="flex items-center justify-between text-xs text-[#B5B0A6] mb-2">
            <span>إجمالي المنتجات</span>
            <ShoppingBag className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <p className="text-2xl font-bold text-[#FAF8F5] tabular-nums">{products.length}</p>
          <Link
            to="/admin/products"
            className="text-[11px] text-[#D4AF37] hover:underline mt-1 inline-block"
          >
            عرض الكتالوج
          </Link>
        </div>
      </div>

      {/* Two Column Split: Low Stock + Recent Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#121216] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#FAF8F5] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>تنبيهات المخزون المنخفض</span>
            </h2>
            <Link to="/admin/inventory" className="text-xs text-[#D4AF37] hover:underline">
              تحديث المخزون
            </Link>
          </div>

          {lowStockProducts.length === 0 ? (
            <p className="text-sm text-[#B5B0A6] py-4">جميع المنتجات متوفرة بكميات كافية.</p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {lowStockProducts.map((p) => (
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
            <h2 className="text-base font-bold text-[#FAF8F5]">أحدث الطلبات الواردة</h2>
            <Link to="/admin/orders" className="text-xs text-[#D4AF37] hover:underline">
              عرض الكل
            </Link>
          </div>

          <div className="divide-y divide-white/[0.06]">
            {orders.slice(0, 4).map((ord) => (
              <div key={ord.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#FAF8F5] truncate">
                    {ord.customerName} — {ord.city}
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
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#FAF8F5] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#D4AF37]" />
              <span>أحدث التنبيهات الإدارية</span>
            </h2>
            <span className="text-xs text-[#D4AF37] tabular-nums">
              {notifications.filter((n) => !n.isRead).length} غير مقروء
            </span>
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
                      onClick={() => markNotificationRead(notif.id)}
                      className="text-[#D4AF37] hover:underline"
                    >
                      تمت القراءة
                    </button>
                  )}
                  <Link
                    to={notif.type === 'transfer_proof' ? '/admin/transfers' : '/admin/orders'}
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
    </div>
  );
};
