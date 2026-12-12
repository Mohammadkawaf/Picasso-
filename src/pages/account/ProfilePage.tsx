import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Package,
  CalendarClock,
  Heart,
  LogOut,
  UserCheck,
  Pencil,
  ShieldCheck,
  X,
  Bell,
  Check,
  CheckCheck,
  Trash2,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { isSyntheticAuthEmail } from '../../config/storeConfig';
import { getNotificationTargetRoute } from '../../components/common/NotificationCenter';
import { PWAInstallButton } from '../../components/common/PWAInstallButton';

const SHOE_SIZES = ['36', '37', '38', '39', '40', '41'];

export const ProfilePage: React.FC = () => {
  const {
    user,
    canAccessAdmin,
    staffRole,
    orders,
    reservations,
    favorites,
    customerNotifications,
    markCustomerNotificationRead,
    markAllCustomerNotificationsRead,
    deleteCustomerNotification,
    clearReadCustomerNotifications,
    requestBrowserNotifications,
    updateProfile,
    logoutSession,
  } = useStore();
  const navigate = useNavigate();
  const location = useLocation();

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [notifTab, setNotifTab] = useState<'all' | 'unread'>('all');
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [city, setCity] = useState(user?.city || 'حلب');
  const [address, setAddress] = useState(user?.address || '');
  const [preferredSize, setPreferredSize] = useState(user?.preferredSize || '');

  const unreadNotifCount = useMemo(
    () => customerNotifications.filter((n) => !n.isRead).length,
    [customerNotifications]
  );
  const readNotifCount = customerNotifications.length - unreadNotifCount;
  const visibleCustomerNotifications = useMemo(
    () =>
      (notifTab === 'unread'
        ? customerNotifications.filter((n) => !n.isRead)
        : customerNotifications
      ).slice(0, 50),
    [customerNotifications, notifTab]
  );

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setPhone(user.phone || '');
      setCity(user.city || 'حلب');
      setAddress(user.address || '');
      setPreferredSize(user.preferredSize || '');
    }
  }, [user]);

  useEffect(() => {
    if (location.hash === '#notifications') {
      const target = document.getElementById('notifications');
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash]);

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <UserCheck className="w-12 h-12 text-[#D4AF37] mx-auto stroke-[1.5]" />
        <h1 className="text-xl font-bold text-[#FAF8F5]">حسابي الشخصي</h1>
        <p className="text-sm text-[#B5B0A6]">
          سجّلي الدخول برقم هاتفكِ أو أنشئي حساباً جديداً لإدارة ملفكِ ومتابعة طلباتكِ وحجوزاتكِ.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Link
            to="/login"
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold inline-flex items-center justify-center"
          >
            تسجيل الدخول
          </Link>
          <Link
            to="/register"
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#19191F] border border-white/10 text-sm font-medium text-[#FAF8F5] inline-flex items-center justify-center"
          >
            إنشاء حساب جديد
          </Link>
        </div>
      </div>
    );
  }

  const hasVisibleEmail = Boolean(user.email && !isSyntheticAuthEmail(user.email));

  const handleCancelEdit = () => {
    setFullName(user.fullName || '');
    setPhone(user.phone || '');
    setCity(user.city || 'حلب');
    setAddress(user.address || '');
    setPreferredSize(user.preferredSize || '');
    setIsEditing(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await updateProfile({
        fullName: fullName.trim() || user.fullName,
        phone: phone.trim(),
        city,
        address: address.trim(),
        preferredSize: preferredSize.trim(),
      });
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 pb-24 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div>
          <p className="text-xs text-[#D4AF37] mb-1">مرحباً بكِ في حسابكِ</p>
          <h1 className="text-2xl font-bold text-[#FAF8F5]">{user.fullName}</h1>
          <p className="text-xs text-[#B5B0A6] mt-1 tabular-nums" dir="ltr">
            {hasVisibleEmail ? user.email : user.phone || 'حساب PICASSO'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {canAccessAdmin && (
            <Link
              to="/admin"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-xs font-bold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0A0A0C] transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {staffRole === 'manager' ? 'لوحة الإدارة (مدير عام)' : 'لوحة الإدارة (مشرف)'}
              </span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => {
              logoutSession();
              navigate('/');
            }}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#19191F] border border-white/10 text-xs font-medium text-[#B5B0A6] hover:text-red-400 hover:border-red-500/30 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </div>

      {/* Quick Navigation Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link
          to="/account/orders"
          className="p-5 rounded-2xl bg-[#121216] border border-white/[0.08] hover:border-[#D4AF37]/40 transition-colors flex items-center justify-between"
        >
          <div>
            <p className="text-xs text-[#B5B0A6]">طلباتي</p>
            <p className="text-2xl font-bold text-[#FAF8F5] tabular-nums mt-1">{orders.length}</p>
          </div>
          <Package className="w-6 h-6 text-[#D4AF37]" />
        </Link>

        <Link
          to="/account/reservations"
          className="p-5 rounded-2xl bg-[#121216] border border-white/[0.08] hover:border-[#D4AF37]/40 transition-colors flex items-center justify-between"
        >
          <div>
            <p className="text-xs text-[#B5B0A6]">حجوزاتي</p>
            <p className="text-2xl font-bold text-[#FAF8F5] tabular-nums mt-1">
              {reservations.length}
            </p>
          </div>
          <CalendarClock className="w-6 h-6 text-[#D4AF37]" />
        </Link>

        <Link
          to="/favorites"
          className="p-5 rounded-2xl bg-[#121216] border border-white/[0.08] hover:border-[#D4AF37]/40 transition-colors flex items-center justify-between"
        >
          <div>
            <p className="text-xs text-[#B5B0A6]">المفضلة</p>
            <p className="text-2xl font-bold text-[#FAF8F5] tabular-nums mt-1">
              {favorites.length}
            </p>
          </div>
          <Heart className="w-6 h-6 text-[#D4AF37]" />
        </Link>
      </div>

      {/* Permanent App Install Card for Customers */}
      <PWAInstallButton variant="card" />

      {/* Profile Summary (Read-Only by default) / Edit Mode Toggle */}
      {!isEditing ? (
        <div className="bg-[#121216] border border-white/[0.08] rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
            <h2 className="text-base font-bold text-[#D4AF37]">البيانات الشخصية وتفضيلات القياس</h2>
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-xl bg-[#19191F] border border-[#D4AF37]/30 text-xs font-bold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0A0A0C] transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>تعديل البيانات</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            <div className="p-3.5 rounded-xl bg-[#19191F]/60 border border-white/[0.06]">
              <p className="text-xs text-[#7C776E] mb-1">الاسم الكامل</p>
              <p className="font-medium text-[#FAF8F5]">{user.fullName || 'غير محدد'}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#19191F]/60 border border-white/[0.06]">
              <p className="text-xs text-[#7C776E] mb-1">رقم الهاتف</p>
              <p className="font-medium text-[#FAF8F5] tabular-nums" dir="ltr">
                {user.phone || 'غير محدد'}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#19191F]/60 border border-white/[0.06]">
              <p className="text-xs text-[#7C776E] mb-1">مقاس الحذاء المفضل</p>
              <p className="font-medium text-[#D4AF37] tabular-nums">
                {user.preferredSize ? `مقاس ${user.preferredSize}` : 'غير محدد'}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#19191F]/60 border border-white/[0.06]">
              <p className="text-xs text-[#7C776E] mb-1">المحافظة / العنوان</p>
              <p className="font-medium text-[#FAF8F5] truncate">
                {user.city || 'حلب'}{user.address ? ` · ${user.address}` : ''}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSave}
          className="bg-[#121216] border border-[#D4AF37]/30 rounded-2xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
            <h2 className="text-base font-bold text-[#D4AF37]">تعديل البيانات الشخصية وتفضيلات القياس</h2>
            <button
              type="button"
              onClick={handleCancelEdit}
              className="inline-flex items-center gap-1.5 text-xs text-[#B5B0A6] hover:text-white"
            >
              <X className="w-4 h-4" />
              <span>إلغاء</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#B5B0A6]">الاسم الكامل</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#B5B0A6]">رقم الهاتف</label>
              <input
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09XX XXX XXX"
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] text-right focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#B5B0A6]">المحافظة</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              >
                <option value="حلب">حلب</option>
                <option value="دمشق">دمشق</option>
                <option value="ريف دمشق">ريف دمشق</option>
                <option value="حمص">حمص</option>
                <option value="اللاذقية">اللاذقية</option>
                <option value="طرطوس">طرطوس</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#B5B0A6]">العنوان (اختياري)</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="الحي والشارع"
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#B5B0A6]">مقاس الحذاء المفضل</span>
              {preferredSize && (
                <button
                  type="button"
                  onClick={() => setPreferredSize('')}
                  className="text-[#D4AF37] hover:underline"
                >
                  مسح التحديد
                </button>
              )}
            </div>
            <div className="grid grid-cols-6 gap-2 max-w-md">
              {SHOE_SIZES.map((sz) => {
                const active = preferredSize === sz;
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setPreferredSize(active ? '' : sz)}
                    className={`min-h-[40px] rounded-xl border text-xs font-bold tabular-nums transition-colors ${
                      active
                        ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0A0A0C]'
                        : 'bg-[#19191F] border-white/10 text-[#FAF8F5] hover:border-[#D4AF37]/40'
                    }`}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={isSaving}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold hover:bg-[#E5C76B] disabled:opacity-60 transition-colors"
            >
              {isSaving ? 'جاري الحفظ...' : 'حفظ التغييرات'}
            </button>
            <button
              type="button"
              onClick={handleCancelEdit}
              disabled={isSaving}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#19191F] border border-white/10 text-sm font-medium text-[#B5B0A6] hover:text-white transition-colors"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      {/* Customer In-App Notifications */}
      <section
        id="notifications"
        className="bg-[#121216] border border-white/[0.08] rounded-2xl p-6 space-y-4 scroll-mt-20"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-3">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#D4AF37]" />
            <h2 className="text-base font-bold text-[#FAF8F5]">سجل إشعارات الطلبات والحجوزات</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void requestBrowserNotifications()}
              className="text-[11px] font-semibold text-[#D4AF37] hover:underline"
            >
              تفعيل تنبيهات الجهاز
            </button>
            {unreadNotifCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllCustomerNotificationsRead()}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D4AF37] hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>تعليم الكل كمقروء</span>
              </button>
            )}
            {readNotifCount > 0 && (
              <button
                type="button"
                onClick={() => void clearReadCustomerNotifications()}
                className="inline-flex items-center gap-1 text-[11px] text-[#9C978E] hover:text-red-300"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>حذف المقروءة ({readNotifCount})</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0D0D10] border border-white/[0.06]">
            <button
              type="button"
              onClick={() => setNotifTab('all')}
              className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                notifTab === 'all'
                  ? 'bg-[#D4AF37] text-[#0A0A0C]'
                  : 'text-[#B5B0A6] hover:text-white'
              }`}
            >
              الكل ({customerNotifications.length})
            </button>
            <button
              type="button"
              onClick={() => setNotifTab('unread')}
              className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                notifTab === 'unread'
                  ? 'bg-[#D4AF37] text-[#0A0A0C]'
                  : 'text-[#B5B0A6] hover:text-white'
              }`}
            >
              غير المقروء ({unreadNotifCount})
            </button>
          </div>
          <span className="text-[11px] text-[#7C776E]">
            الإشعارات المقروءة تبقى محفوظة في السجل حتى تقومي بحذفها
          </span>
        </div>

        {visibleCustomerNotifications.length === 0 ? (
          <p className="text-xs text-[#7C776E] py-6 text-center">
            {notifTab === 'unread'
              ? 'لا توجد إشعارات غير مقروءة حالياً — جميع الإشعارات السابقة محفوظة في تبويب الكل.'
              : 'ستظهر هنا تحديثات تأكيد الدفع وحالة طلباتكِ وحجوزاتكِ أولاً بأول.'}
          </p>
        ) : (
          <div className="space-y-2.5">
            {visibleCustomerNotifications.map((notif) => (
              <div
                key={notif.id}
                className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  notif.isRead
                    ? 'bg-[#19191F]/40 border-white/[0.05]'
                    : 'bg-[#D4AF37]/10 border-[#D4AF37]/30'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-bold text-[#FAF8F5]">{notif.title}</p>
                    <span className="text-[10px] text-[#7C776E] tabular-nums" dir="ltr">
                      {notif.createdAt}
                    </span>
                  </div>
                  <p className="text-xs text-[#B5B0A6]">{notif.body}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!notif.isRead && (
                    <button
                      type="button"
                      onClick={() => void markCustomerNotificationRead(notif.id)}
                      className="min-h-[34px] px-3 rounded-lg bg-[#19191F] border border-white/10 text-[11px] text-[#D4AF37] inline-flex items-center gap-1 hover:border-[#D4AF37]"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>تمت القراءة</span>
                    </button>
                  )}
                  <Link
                    to={getNotificationTargetRoute(notif, 'customer')}
                    onClick={() => {
                      if (!notif.isRead) void markCustomerNotificationRead(notif.id);
                    }}
                    className="min-h-[34px] px-3 rounded-lg bg-[#D4AF37]/15 text-[11px] font-semibold text-[#D4AF37] inline-flex items-center"
                  >
                    عرض التفاصيل
                  </Link>
                  <button
                    type="button"
                    onClick={() => void deleteCustomerNotification(notif.id)}
                    aria-label="حذف الإشعار"
                    className="min-h-[34px] min-w-[34px] rounded-lg bg-[#19191F] border border-white/10 text-[#9C978E] hover:text-red-400 hover:border-red-500/30 flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
