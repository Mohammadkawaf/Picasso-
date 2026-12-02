import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Package,
  CalendarClock,
  Heart,
  LogOut,
  UserCheck,
  Pencil,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export const ProfilePage: React.FC = () => {
  const {
    user,
    canAccessAdmin,
    staffRole,
    orders,
    reservations,
    favorites,
    updateProfile,
    logoutSession,
  } = useStore();
  const navigate = useNavigate();

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [city, setCity] = useState(user?.city || 'حلب');
  const [address, setAddress] = useState(user?.address || '');

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setPhone(user.phone || '');
      setCity(user.city || 'حلب');
      setAddress(user.address || '');
    }
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <UserCheck className="w-12 h-12 text-[#D4AF37] mx-auto stroke-[1.5]" />
        <h1 className="text-xl font-bold text-[#FAF8F5]">حسابي الشخصي</h1>
        <p className="text-sm text-[#B5B0A6]">
          سجّلي الدخول أو أنشئي حساباً جديداً لإدارة ملفكِ الشخصي ومتابعة طلباتكِ وحجوزاتكِ.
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

  const handleCancelEdit = () => {
    setFullName(user.fullName || '');
    setPhone(user.phone || '');
    setCity(user.city || 'حلب');
    setAddress(user.address || '');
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
          <p className="text-xs text-[#B5B0A6] mt-1" dir="ltr">
            {user.email}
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

      {/* Profile Summary (Read-Only by default) / Edit Mode Toggle */}
      {!isEditing ? (
        <div className="bg-[#121216] border border-white/[0.08] rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
            <h2 className="text-base font-bold text-[#D4AF37]">البيانات الشخصية وعنوان التوصيل</h2>
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-xl bg-[#19191F] border border-[#D4AF37]/30 text-xs font-bold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0A0A0C] transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>تعديل البيانات</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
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
              <p className="text-xs text-[#7C776E] mb-1">المحافظة</p>
              <p className="font-medium text-[#FAF8F5]">{user.city || 'غير محدد'}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#19191F]/60 border border-white/[0.06]">
              <p className="text-xs text-[#7C776E] mb-1">العنوان</p>
              <p className="font-medium text-[#FAF8F5]">{user.address || 'غير مضاف بعد'}</p>
            </div>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSave}
          className="bg-[#121216] border border-[#D4AF37]/30 rounded-2xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
            <h2 className="text-base font-bold text-[#D4AF37]">تعديل البيانات الشخصية وعنوان التوصيل</h2>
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
                <option value="دمشق">دمشق</option>
                <option value="ريف دمشق">ريف دمشق</option>
                <option value="حلب">حلب</option>
                <option value="حمص">حمص</option>
                <option value="اللاذقية">اللاذقية</option>
                <option value="طرطوس">طرطوس</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#B5B0A6]">العنوان</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="الحي والشارع"
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              />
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
    </div>
  );
};
