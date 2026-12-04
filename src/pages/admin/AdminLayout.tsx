import React, { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingBag,
  FolderTree,
  Palette,
  ClipboardList,
  CalendarClock,
  Users,
  Shield,
  ArrowRight,
  Menu,
  X,
  FileCheck2,
  Wallet,
  AlertTriangle,
  Lock,
  Loader2,
  ShieldCheck,
  Bell,
  History,
  Store,
} from 'lucide-react';
import { AdminRole } from '../../types';
import { PicassoLogo } from '../../components/common/PicassoLogo';
import { useStore } from '../../context/StoreContext';

const NAV_ITEMS = [
  { to: '/admin', label: 'لوحة الإحصائيات', icon: LayoutDashboard, end: true, managerOnly: false },
  { to: '/admin/pos', label: 'البيع السريع بالمحل', icon: Store, end: false, managerOnly: false },
  { to: '/admin/products', label: 'إدارة المنتجات', icon: ShoppingBag, end: false, managerOnly: false },
  { to: '/admin/categories', label: 'إدارة التصنيفات', icon: FolderTree, end: false, managerOnly: false },
  { to: '/admin/inventory', label: 'الألوان والمقاسات والمخزون', icon: Palette, end: false, managerOnly: false },
  { to: '/admin/orders', label: 'إدارة الطلبات', icon: ClipboardList, end: false, managerOnly: false },
  { to: '/admin/transfers', label: 'مراجعة التحويلات', icon: FileCheck2, end: false, managerOnly: false },
  { to: '/admin/reservations', label: 'إدارة الحجوزات', icon: CalendarClock, end: false, managerOnly: false },
  { to: '/admin/customers', label: 'إدارة العملاء', icon: Users, end: false, managerOnly: false },
  { to: '/admin/payment-settings', label: 'إعدادات المتجر وشام كاش', icon: Wallet, end: false, managerOnly: true },
  { to: '/admin/staff', label: 'إدارة المشرفين', icon: Shield, end: false, managerOnly: true },
  { to: '/admin/audit-logs', label: 'سجل الرقابة', icon: History, end: false, managerOnly: true },
];

export const AdminLayout: React.FC = () => {
  const {
    isShamCashReady,
    isSupabaseEnabled,
    isAuthLoading,
    canAccessAdmin,
    staffRole,
    user,
    notifications,
    markNotificationRead,
    requestBrowserNotifications,
  } = useStore();
  const [demoRole, setDemoRole] = useState<AdminRole>('manager');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  if (isSupabaseEnabled && isAuthLoading) {
    return (
      <div className="min-h-dvh bg-[#08080A] text-[#FAF8F5] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <Loader2 className="w-8 h-8 text-[#D4AF37] animate-spin mx-auto" />
          <p className="text-sm text-[#B5B0A6]">جاري التحقق من صلاحيات الدخول...</p>
        </div>
      </div>
    );
  }

  if (isSupabaseEnabled && !canAccessAdmin) {
    return (
      <div className="min-h-dvh bg-[#08080A] text-[#FAF8F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-[#121216] border border-[#D4AF37]/30 p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7 text-[#D4AF37]" />
          </div>
          <h1 className="text-xl font-bold text-[#FAF8F5]">الدخول مقتصر على الإدارة</h1>
          <p className="text-sm text-[#B5B0A6] leading-relaxed">
            {user
              ? 'هذا الحساب لا يملك صلاحيات إدارية للوصول إلى لوحة تحكم PICASSO.'
              : 'يرجى تسجيل الدخول بحساب مدير أو مشرف معتمد للوصول إلى لوحة التحكم.'}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            {!user && (
              <Link
                to="/login"
                className="min-h-[44px] px-6 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold inline-flex items-center justify-center hover:bg-[#E5C76B] transition-colors"
              >
                تسجيل الدخول
              </Link>
            )}
            <Link
              to="/"
              className="min-h-[44px] px-6 rounded-xl bg-[#19191F] border border-white/10 text-sm font-medium text-[#FAF8F5] inline-flex items-center justify-center hover:border-[#D4AF37] transition-colors"
            >
              العودة إلى المتجر
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const role: AdminRole = isSupabaseEnabled && staffRole ? staffRole : demoRole;
  const setRole = (next: AdminRole) => {
    if (isSupabaseEnabled && staffRole) return;
    setDemoRole(next);
  };

  const visibleNavItems = NAV_ITEMS.filter((item) => !item.managerOnly || role === 'manager');

  return (
    <div className="min-h-dvh bg-[#08080A] text-[#FAF8F5] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-68 lg:shrink-0 flex-col bg-[#0E0E12] border-l border-white/[0.08]">
        <div className="px-6 py-5 border-b border-white/[0.08] flex items-center justify-between">
          <PicassoLogo size="sm" />
          <span className="text-[11px] font-medium text-[#D4AF37]">الإدارة</span>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto" aria-label="قائمة لوحة التحكم">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center justify-between gap-3 px-3.5 min-h-[44px] rounded-xl text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-[#D4AF37] text-[#0A0A0C] font-bold'
                      : 'text-[#B5B0A6] hover:text-[#FAF8F5] hover:bg-white/[0.05]'
                  }`
                }
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/[0.08]">
          <Link
            to="/"
            className="flex items-center justify-center gap-2 w-full min-h-[44px] rounded-xl bg-[#19191F] border border-white/10 text-xs font-medium text-[#FAF8F5] hover:border-[#D4AF37] transition-colors"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة إلى واجهة المتجر</span>
          </Link>
        </div>
      </aside>

      {/* Mobile Admin Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full bg-[#0E0E12] border-l border-[#D4AF37]/20 flex flex-col z-10">
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <PicassoLogo showArabic size="sm" />
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="إغلاق قائمة الإدارة"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#B5B0A6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileNavOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3.5 min-h-[44px] rounded-xl text-xs font-medium ${
                        isActive
                          ? 'bg-[#D4AF37] text-[#0A0A0C] font-bold'
                          : 'text-[#B5B0A6] hover:bg-white/[0.05]'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <div className="p-4 border-t border-white/[0.08]">
              <Link
                to="/"
                className="flex items-center justify-center gap-2 w-full min-h-[44px] rounded-xl bg-[#19191F] border border-white/10 text-xs font-medium text-[#FAF8F5]"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة إلى المتجر</span>
              </Link>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Admin Header */}
        <header className="sticky top-0 z-30 h-14 sm:h-16 bg-[#0E0E12]/95 backdrop-blur-md border-b border-white/[0.08] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="فتح قائمة الإدارة"
              className="lg:hidden min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-[#FAF8F5]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-bold text-[#FAF8F5] truncate">
              بوابة إدارة PICASSO
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Staff Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="إشعارات الطلبات والتحويلات"
                className="relative min-h-[38px] min-w-[38px] rounded-xl bg-[#16161B] border border-white/10 flex items-center justify-center text-[#FAF8F5] hover:border-[#D4AF37]/50 transition-colors"
              >
                <Bell className="w-4 h-4 text-[#D4AF37]" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D4AF37] text-[#0A0A0C] text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute left-0 mt-2 w-80 max-w-[90vw] rounded-2xl bg-[#121216] border border-[#D4AF37]/30 shadow-2xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#FAF8F5]">
                      إشعارات الإدارة ({unreadCount} غير مقروء)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void requestBrowserNotifications()}
                        className="text-[11px] font-medium text-[#D4AF37] hover:underline"
                      >
                        تفعيل تنبيهات الجهاز
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs text-[#7C776E] hover:text-white"
                      >
                        إغلاق
                      </button>
                    </div>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-white/[0.06]">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-[#B5B0A6] text-center">
                        لا توجد إشعارات جديدة حالياً.
                      </p>
                    ) : (
                      notifications.slice(0, 10).map((notif) => (
                        <div
                          key={notif.id}
                          className={`p-3.5 text-xs space-y-1 ${
                            notif.isRead ? 'opacity-65' : 'bg-[#D4AF37]/[0.05]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#FAF8F5]">{notif.title}</span>
                            {!notif.isRead && (
                              <button
                                type="button"
                                onClick={() => markNotificationRead(notif.id)}
                                className="text-[10px] text-[#D4AF37] hover:underline shrink-0"
                              >
                                تعليم كمقروء
                              </button>
                            )}
                          </div>
                          <p className="text-[#B5B0A6] leading-relaxed">{notif.body}</p>
                          <div className="flex items-center justify-between pt-1 text-[10px] text-[#7C776E]">
                            <span dir="ltr" className="tabular-nums">
                              {notif.createdAt}
                            </span>
                            <Link
                              to={
                                notif.type === 'transfer_proof'
                                  ? '/admin/transfers'
                                  : '/admin/orders'
                              }
                              onClick={() => {
                                if (!notif.isRead) markNotificationRead(notif.id);
                                setNotifOpen(false);
                              }}
                              className="text-[#D4AF37] hover:underline"
                            >
                              مراجعة الآن
                            </Link>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {isSupabaseEnabled && staffRole ? (
              <div className="inline-flex items-center gap-2 px-3.5 min-h-[38px] rounded-xl bg-[#16161B] border border-[#D4AF37]/30 text-xs shrink-0">
                <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
                <span className="font-bold text-[#D4AF37]">
                  {role === 'manager' ? 'مدير عام — صلاحيات كاملة' : 'مشرف — صلاحيات محدودة'}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <span className="hidden sm:inline text-xs text-[#B5B0A6]">الصلاحية الحالية:</span>
                <div className="inline-flex p-1 rounded-xl bg-[#16161B] border border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setRole('manager')}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      role === 'manager'
                        ? 'bg-[#D4AF37] text-[#0A0A0C] font-bold'
                        : 'text-[#B5B0A6] hover:text-white'
                    }`}
                  >
                    مدير عام
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('supervisor')}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      role === 'supervisor'
                        ? 'bg-[#D4AF37] text-[#0A0A0C] font-bold'
                        : 'text-[#B5B0A6] hover:text-white'
                    }`}
                  >
                    مشرف
                  </button>
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {!isShamCashReady && (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-200">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  لم يتم إعداد معلومات حساب شام كاش بعد — لن تظهر بيانات التحويل للعملاء حتى يتم حفظها.
                </span>
              </div>
              {role === 'manager' && (
                <Link
                  to="/admin/payment-settings"
                  className="font-bold text-[#D4AF37] hover:underline whitespace-nowrap"
                >
                  إعداد الحساب الآن
                </Link>
              )}
            </div>
          )}
          <Outlet context={{ role }} />
        </main>
      </div>
    </div>
  );
};
