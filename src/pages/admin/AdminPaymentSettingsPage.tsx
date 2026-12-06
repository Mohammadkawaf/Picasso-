import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  AlertTriangle,
  ImagePlus,
  Lock,
  Save,
  Trash2,
  CheckCircle2,
  MapPin,
  Clock,
  Phone,
  Mail,
  MessageCircle,
  Store,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { AdminRole } from '../../types';
import { ShamCashLogo } from '../../components/common/ShamCashLogo';
import {
  EMPTY_SHAMCASH_SETTINGS,
  RESERVATION_DURATION_HOURS,
} from '../../config/storeConfig';
import { compressImageFile } from '../../utils/imageCompression';

export const AdminPaymentSettingsPage: React.FC = () => {
  const { role } = useOutletContext<{ role: AdminRole }>();
  const {
    storeSettings,
    updateStoreSettings,
    shamCashSettings,
    isShamCashReady,
    updateShamCashSettings,
    showToast,
  } = useStore();

  // Store Info State
  const [storeName, setStoreName] = useState(storeSettings.storeName);
  const [officialPickupAddress, setOfficialPickupAddress] = useState(
    storeSettings.officialPickupAddress
  );
  const [contactPhone, setContactPhone] = useState(storeSettings.contactPhone);
  const [contactEmail, setContactEmail] = useState(storeSettings.contactEmail);
  const [whatsappNumber, setWhatsappNumber] = useState(storeSettings.whatsappNumber);

  // ShamCash State
  const [accountHolderName, setAccountHolderName] = useState(
    shamCashSettings.accountHolderName
  );
  const [accountNumber, setAccountNumber] = useState(shamCashSettings.accountNumber);
  const [qrCodeImage, setQrCodeImage] = useState(shamCashSettings.qrCodeImage || '');
  const [welcomeMessage, setWelcomeMessage] = useState(shamCashSettings.welcomeMessage);

  // Sync local form fields when settings hydrate asynchronously from Supabase
  useEffect(() => {
    setStoreName(storeSettings.storeName);
    setOfficialPickupAddress(storeSettings.officialPickupAddress);
    setContactPhone(storeSettings.contactPhone);
    setContactEmail(storeSettings.contactEmail);
    setWhatsappNumber(storeSettings.whatsappNumber);
  }, [storeSettings]);

  useEffect(() => {
    setAccountHolderName(shamCashSettings.accountHolderName);
    setAccountNumber(shamCashSettings.accountNumber);
    setQrCodeImage(shamCashSettings.qrCodeImage || '');
    setWelcomeMessage(shamCashSettings.welcomeMessage);
  }, [shamCashSettings]);

  const isManager = role === 'manager';

  if (!isManager) {
    return (
      <div className="bg-[#121216] border border-white/[0.08] rounded-2xl p-8 text-center space-y-3 max-w-lg mx-auto my-8">
        <Lock className="w-8 h-8 text-[#D4AF37] mx-auto" />
        <h2 className="text-base font-bold text-[#FAF8F5]">
          إعدادات المتجر وشام كاش للمدير العام فقط
        </h2>
        <p className="text-xs text-[#B5B0A6]">
          إعدادات المنصة العامة وبيانات الدفع وعنوان الاستلام محصورة بحساب المدير العام، بينما يمكنك إدارة المنشورات والطلبات والرد ومراجعة العملاء.
        </p>
      </div>
    );
  }

  const handleSaveStoreSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isManager) {
      showToast('تعديل إعدادات المتجر متاح للمدير العام فقط', 'error');
      return;
    }
    if (!storeName.trim() || !officialPickupAddress.trim()) {
      showToast('يرجى إدخال اسم المتجر وعنوان الاستلام الرسمي', 'error');
      return;
    }
    await updateStoreSettings({
      storeName: storeName.trim(),
      officialPickupAddress: officialPickupAddress.trim(),
      reservationDurationHours: storeSettings.reservationDurationHours || RESERVATION_DURATION_HOURS,
      contactPhone: contactPhone.trim(),
      contactEmail: contactEmail.trim(),
      whatsappNumber: whatsappNumber.trim(),
    });
  };

  const handleQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('يرجى اختيار ملف صورة صالح لرمز QR', 'error');
      return;
    }
    try {
      const compressed = await compressImageFile(file, { maxDimension: 800, quality: 0.85 });
      setQrCodeImage(compressed.dataUrl);
      showToast('تم ضغط وتحميل صورة QR Code بنجاح', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر قراءة صورة QR Code', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isManager) {
      showToast('تعديل إعدادات الدفع متاح للمدير العام فقط', 'error');
      return;
    }
    if (!accountHolderName.trim() || !accountNumber.trim()) {
      showToast('يرجى إدخال اسم صاحب الحساب ورقم حساب شام كاش', 'error');
      return;
    }
    await updateShamCashSettings({
      accountHolderName,
      accountNumber,
      qrCodeImage,
      welcomeMessage,
    });
  };

  const handleClear = async () => {
    if (!isManager) return;
    setAccountHolderName('');
    setAccountNumber('');
    setQrCodeImage('');
    setWelcomeMessage('');
    await updateShamCashSettings(EMPTY_SHAMCASH_SETTINGS);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">
            إعدادات المتجر وحساب شام كاش
          </h1>
          <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
            تعديل بيانات المتجر الرسمية وعنوان الاستلام والتواصل وإعداد حساب شام كاش المعتمد.
          </p>
        </div>
        <ShamCashLogo size="sm" />
      </div>

      {/* Store Basic Settings Form */}
      <form
        onSubmit={handleSaveStoreSettings}
        className="bg-[#121216] border border-white/[0.08] rounded-2xl p-6 space-y-5"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-[#D4AF37] flex items-center gap-2">
            <Store className="w-4 h-4" />
            <span>معلومات المتجر والتواصل الرسمية</span>
          </h2>
          <span className="inline-flex items-center gap-1.5 text-xs text-[#B5B0A6]">
            <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>مدة الحجز المجاني: {RESERVATION_DURATION_HOURS} ساعة</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="store-name" className="block text-xs font-medium text-[#B5B0A6]">
              اسم المتجر *
            </label>
            <input
              id="store-name"
              type="text"
              disabled={!isManager}
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] disabled:opacity-60 focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="store-address" className="block text-xs font-medium text-[#B5B0A6]">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>عنوان الاستلام الرسمي *</span>
              </span>
            </label>
            <input
              id="store-address"
              type="text"
              disabled={!isManager}
              value={officialPickupAddress}
              onChange={(e) => setOfficialPickupAddress(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] disabled:opacity-60 focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="store-phone" className="block text-xs font-medium text-[#B5B0A6]">
              <span className="inline-flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>هاتف خدمة العميلات</span>
              </span>
            </label>
            <input
              id="store-phone"
              type="text"
              dir="ltr"
              disabled={!isManager}
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] text-right tabular-nums disabled:opacity-60 focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="store-whatsapp" className="block text-xs font-medium text-[#B5B0A6]">
              <span className="inline-flex items-center gap-1">
                <MessageCircle className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>رقم واتساب المتجر (للتواصل المباشر)</span>
              </span>
            </label>
            <input
              id="store-whatsapp"
              type="text"
              dir="ltr"
              disabled={!isManager}
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="09xxxxxxxx"
              className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] text-right tabular-nums disabled:opacity-60 focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="store-email" className="block text-xs font-medium text-[#B5B0A6]">
              <span className="inline-flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>البريد الإلكتروني الرسمي</span>
              </span>
            </label>
            <input
              id="store-email"
              type="email"
              dir="ltr"
              disabled={!isManager}
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] text-right disabled:opacity-60 focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
        </div>

        {isManager && (
          <div className="flex justify-end">
            <button
              type="submit"
              className="min-h-[42px] px-5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold inline-flex items-center gap-2 hover:bg-[#E5C76B] transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>حفظ إعدادات المتجر</span>
            </button>
          </div>
        )}
      </form>

      {/* Warning if ShamCash not configured */}
      {!isShamCashReady ? (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 flex items-start gap-3 text-xs sm:text-sm text-amber-200"
        >
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">تنبيه للإدارة: لم يتم إعداد معلومات حساب شام كاش بعد</p>
            <p className="text-xs text-amber-200/85">
              لن يتم عرض أي رقم حساب للعميلات في صفحة الدفع حتى يتم إدخال وحفظ اسم صاحب الحساب ورقم الحساب الحقيقي أدناه.
            </p>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-3 text-xs text-emerald-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>حساب شام كاش مفعّل ويظهر للعميلات عند إتمام الطلبات.</span>
          </div>
          {shamCashSettings.updatedAt && (
            <span className="tabular-nums text-[11px]" dir="ltr">
              {shamCashSettings.updatedAt}
            </span>
          )}
        </div>
      )}

      {!isManager && (
        <div className="p-4 rounded-2xl bg-[#121216] border border-[#D4AF37]/30 flex items-center gap-2.5 text-xs text-[#D4AF37]">
          <Lock className="w-4 h-4 shrink-0" />
          <span>تعديل إعدادات المتجر وحساب شام كاش محصور بصلاحية المدير العام (Manager).</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-[#121216] border border-white/[0.08] rounded-2xl p-6 space-y-5"
      >
        <h2 className="text-sm font-bold text-[#D4AF37]">بيانات حساب شام كاش</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="sc-holder" className="block text-xs font-medium text-[#B5B0A6]">
              اسم صاحب الحساب *
            </label>
            <input
              id="sc-holder"
              type="text"
              disabled={!isManager}
              value={accountHolderName}
              onChange={(e) => setAccountHolderName(e.target.value)}
              placeholder="الاسم الكامل لصاحب حساب شام كاش"
              className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] disabled:opacity-60 focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sc-number" className="block text-xs font-medium text-[#B5B0A6]">
              رقم حساب شام كاش *
            </label>
            <input
              id="sc-number"
              type="text"
              dir="ltr"
              disabled={!isManager}
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="أدخلي رقم الحساب المعتمد"
              className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] text-right tabular-nums disabled:opacity-60 focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="sc-welcome" className="block text-xs font-medium text-[#B5B0A6]">
            رسالة الدفع الترحيبية
          </label>
          <textarea
            id="sc-welcome"
            rows={3}
            disabled={!isManager}
            value={welcomeMessage}
            onChange={(e) => setWelcomeMessage(e.target.value)}
            placeholder="مثال: أهلاً بكِ في متجر PICASSO، يرجى تحويل قيمة الطلب عبر شام كاش وإرفاق صورة الإيصال..."
            className="w-full p-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] disabled:opacity-60 focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        {/* Optional QR Code Upload */}
        <div className="space-y-2">
          <span className="block text-xs font-medium text-[#B5B0A6]">
            صورة QR Code للحساب (اختيارية)
          </span>

          {qrCodeImage ? (
            <div className="flex items-center gap-4 p-4 rounded-xl bg-[#19191F] border border-white/10">
              <div className="p-2 bg-white rounded-lg shrink-0">
                <img
                  src={qrCodeImage}
                  alt="معاينة رمز QR"
                  className="w-24 h-24 object-contain"
                />
              </div>
              {isManager && (
                <button
                  type="button"
                  onClick={() => setQrCodeImage('')}
                  className="min-h-[40px] px-4 rounded-xl bg-[#121216] border border-white/10 text-xs text-red-300 inline-flex items-center gap-1.5 hover:border-red-500/30"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>إزالة QR Code</span>
                </button>
              )}
            </div>
          ) : (
            <label
              className={`flex flex-col items-center justify-center gap-2 min-h-[100px] p-4 rounded-xl border border-dashed border-[#D4AF37]/40 bg-[#19191F] ${
                isManager ? 'cursor-pointer hover:border-[#D4AF37]' : 'opacity-60 cursor-not-allowed'
              }`}
            >
              <input
                type="file"
                accept="image/*"
                disabled={!isManager}
                onChange={handleQrUpload}
                className="sr-only"
              />
              <ImagePlus className="w-6 h-6 text-[#D4AF37]" />
              <span className="text-xs text-[#B5B0A6]">رفع صورة QR Code من الجهاز</span>
            </label>
          )}
        </div>

        {isManager && (
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <button
              type="submit"
              className="min-h-[44px] px-6 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold inline-flex items-center gap-2 hover:bg-[#E5C76B] transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>حفظ إعدادات شام كاش</span>
            </button>

            {isShamCashReady && (
              <button
                type="button"
                onClick={handleClear}
                className="min-h-[44px] px-4 rounded-xl bg-[#19191F] border border-white/10 text-xs text-[#B5B0A6] hover:text-red-300"
              >
                مسح البيانات الحالية
              </button>
            )}
          </div>
        )}
      </form>
    </div>
  );
};
