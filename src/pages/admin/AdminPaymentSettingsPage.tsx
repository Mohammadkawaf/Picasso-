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
  LocateFixed,
  ExternalLink,
  Navigation,
  Loader2,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { AdminRole } from '../../types';
import { ShamCashLogo } from '../../components/common/ShamCashLogo';
import {
  EMPTY_SHAMCASH_SETTINGS,
  RESERVATION_DURATION_HOURS,
} from '../../config/storeConfig';
import { compressImageFile } from '../../utils/imageCompression';
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsEmbedUrl,
  hasStoreCoordinates,
  isShortGoogleMapsLink,
  parseGoogleMapsCoordinates,
} from '../../utils/storeMaps';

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
  const [storeLatitudeInput, setStoreLatitudeInput] = useState(
    storeSettings.storeLatitude != null ? String(storeSettings.storeLatitude) : ''
  );
  const [storeLongitudeInput, setStoreLongitudeInput] = useState(
    storeSettings.storeLongitude != null ? String(storeSettings.storeLongitude) : ''
  );
  const [mapsLinkInput, setMapsLinkInput] = useState('');
  const [mapsLinkHint, setMapsLinkHint] = useState<{
    type: 'success' | 'warning';
    text: string;
  } | null>(null);
  const [isDetectingGps, setIsDetectingGps] = useState(false);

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
    setStoreLatitudeInput(
      storeSettings.storeLatitude != null ? String(storeSettings.storeLatitude) : ''
    );
    setStoreLongitudeInput(
      storeSettings.storeLongitude != null ? String(storeSettings.storeLongitude) : ''
    );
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

  const parsedLatValue =
    storeLatitudeInput.trim() !== '' ? Number(storeLatitudeInput.trim()) : null;
  const parsedLngValue =
    storeLongitudeInput.trim() !== '' ? Number(storeLongitudeInput.trim()) : null;
  const previewMapSettings = {
    officialPickupAddress,
    storeLatitude:
      parsedLatValue !== null && Number.isFinite(parsedLatValue) ? parsedLatValue : null,
    storeLongitude:
      parsedLngValue !== null && Number.isFinite(parsedLngValue) ? parsedLngValue : null,
  };
  const hasPreviewPin = hasStoreCoordinates(previewMapSettings);

  const handleMapsLinkPasteOrChange = (raw: string) => {
    setMapsLinkInput(raw);
    const trimmed = raw.trim();
    if (!trimmed) {
      setMapsLinkHint(null);
      return;
    }

    const extracted = parseGoogleMapsCoordinates(trimmed);
    if (extracted) {
      setStoreLatitudeInput(String(extracted.lat));
      setStoreLongitudeInput(String(extracted.lng));
      setMapsLinkHint({
        type: 'success',
        text: 'تم استخراج إحداثيات الموقع بنجاح — راجع المعاينة ثم اضغط «حفظ إعدادات المتجر».',
      });
      return;
    }

    if (isShortGoogleMapsLink(trimmed)) {
      setMapsLinkHint({
        type: 'warning',
        text: 'هذا رابط مختصر؛ يرجى فتحه في المتصفح ونسخ الرابط الكامل من شريط العنوان، أو استخدام زر GPS أثناء وجودك بالمحل.',
      });
      return;
    }

    setMapsLinkHint(null);
  };

  const handleDetectCurrentGps = () => {
    if (!isManager) return;
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      showToast('المتصفح الحالي لا يدعم خدمة تحديد الموقع (GPS).', 'error');
      return;
    }
    setIsDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        setStoreLatitudeInput(String(lat));
        setStoreLongitudeInput(String(lng));
        setMapsLinkHint({
          type: 'success',
          text: 'تم التقاط موقعك الحالي بدقة — راجع الخريطة أدناه ثم اضغط «حفظ إعدادات المتجر».',
        });
        setIsDetectingGps(false);
        showToast('تم التقاط إحداثيات GPS بنجاح', 'success');
      },
      (err) => {
        setIsDetectingGps(false);
        if (err.code === err.PERMISSION_DENIED) {
          showToast('يرجى السماح للمتصفح بالوصول إلى الموقع (GPS) ثم المحاولة مجدداً', 'error');
        } else {
          showToast('تعذر التقاط الإحداثيات تلقائياً — يمكنكِ لصق رابط الموقع من خرائط جوجل', 'error');
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const handleClearMapCoordinates = () => {
    setStoreLatitudeInput('');
    setStoreLongitudeInput('');
    setMapsLinkInput('');
    setMapsLinkHint(null);
  };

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

    const latRaw = storeLatitudeInput.trim();
    const lngRaw = storeLongitudeInput.trim();
    let finalLat: number | null = null;
    let finalLng: number | null = null;

    if (latRaw !== '' || lngRaw !== '') {
      const latNum = Number(latRaw);
      const lngNum = Number(lngRaw);
      if (
        latRaw === '' ||
        lngRaw === '' ||
        !Number.isFinite(latNum) ||
        !Number.isFinite(lngNum) ||
        latNum < -90 ||
        latNum > 90 ||
        lngNum < -180 ||
        lngNum > 180
      ) {
        showToast('يرجى إدخال إحداثيات صحيحة (خط العرض وخط الطول) أو مسح الحقلين', 'error');
        return;
      }
      finalLat = Number(latNum.toFixed(6));
      finalLng = Number(lngNum.toFixed(6));
    }

    await updateStoreSettings({
      storeName: storeName.trim(),
      officialPickupAddress: officialPickupAddress.trim(),
      reservationDurationHours: storeSettings.reservationDurationHours || RESERVATION_DURATION_HOURS,
      contactPhone: contactPhone.trim(),
      contactEmail: contactEmail.trim(),
      whatsappNumber: whatsappNumber.trim(),
      storeLatitude: finalLat,
      storeLongitude: finalLng,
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

        {/* Store Google Maps Pin Picker */}
        <div className="rounded-xl bg-[#19191F]/80 border border-[#D4AF37]/25 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-[#FAF8F5] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#D4AF37]" />
                <span>تحديد موقع المتجر بالضبط على خرائط جوجل</span>
              </h3>
              <p className="text-[11px] text-[#B5B0A6] mt-0.5">
                التقط الموقع بـ GPS وأنت داخل المحل أو ألصق رابط الموقع الكامل من خرائط جوجل لتظهر الخريطة للعميلات.
              </p>
            </div>

            {isManager && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDetectCurrentGps}
                  disabled={isDetectingGps}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/45 text-xs font-bold text-[#D4AF37] inline-flex items-center gap-1.5 hover:bg-[#D4AF37] hover:text-[#0A0A0C] disabled:opacity-60 transition-colors"
                >
                  {isDetectingGps ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <LocateFixed className="w-3.5 h-3.5" />
                  )}
                  <span>{isDetectingGps ? 'جاري تحديد الموقع...' : 'تحديد موقعي الحالي (GPS)'}</span>
                </button>

                {hasPreviewPin && (
                  <button
                    type="button"
                    onClick={handleClearMapCoordinates}
                    className="min-h-[38px] px-3 rounded-xl bg-[#121216] border border-white/10 text-xs text-[#B5B0A6] hover:text-red-300 transition-colors"
                  >
                    مسح الإحداثيات
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="store-maps-link" className="block text-xs font-medium text-[#B5B0A6]">
              لصق رابط الموقع من خرائط جوجل (أو الإحداثيات مباشرة)
            </label>
            <input
              id="store-maps-link"
              type="text"
              dir="ltr"
              disabled={!isManager}
              value={mapsLinkInput}
              onChange={(e) => handleMapsLinkPasteOrChange(e.target.value)}
              placeholder="https://www.google.com/maps/.../@36.2021,37.1343,17z  أو  36.2021, 37.1343"
              className="w-full h-10 px-3 rounded-xl bg-[#121216] border border-white/10 text-xs text-[#FAF8F5] text-right disabled:opacity-60 focus:outline-none focus:border-[#D4AF37]"
            />
            {mapsLinkHint && (
              <p
                className={`text-[11px] leading-relaxed ${
                  mapsLinkHint.type === 'success' ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {mapsLinkHint.text}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="store-lat" className="block text-[11px] text-[#B5B0A6]">
                خط العرض (Latitude)
              </label>
              <input
                id="store-lat"
                type="text"
                dir="ltr"
                inputMode="decimal"
                disabled={!isManager}
                value={storeLatitudeInput}
                onChange={(e) => setStoreLatitudeInput(e.target.value)}
                placeholder="36.202104"
                className="w-full h-10 px-3 rounded-xl bg-[#121216] border border-white/10 text-xs text-[#FAF8F5] text-right tabular-nums disabled:opacity-60 focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="store-lng" className="block text-[11px] text-[#B5B0A6]">
                خط الطول (Longitude)
              </label>
              <input
                id="store-lng"
                type="text"
                dir="ltr"
                inputMode="decimal"
                disabled={!isManager}
                value={storeLongitudeInput}
                onChange={(e) => setStoreLongitudeInput(e.target.value)}
                placeholder="37.134321"
                className="w-full h-10 px-3 rounded-xl bg-[#121216] border border-white/10 text-xs text-[#FAF8F5] text-right tabular-nums disabled:opacity-60 focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          {hasPreviewPin ? (
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-emerald-400 font-semibold inline-flex items-center gap-1">
                  <Navigation className="w-3.5 h-3.5" />
                  <span>معاينة الدبوس الدقيق للمتجر</span>
                </span>
                <a
                  href={buildGoogleMapsDirectionsUrl(previewMapSettings)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#D4AF37] hover:text-[#E5C76B] inline-flex items-center gap-1 font-medium"
                >
                  <span>فتح للمراجعة في خرائط جوجل</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="rounded-xl overflow-hidden border border-white/10 bg-[#121216]">
                <iframe
                  title="معاينة موقع المتجر على خرائط جوجل"
                  src={buildGoogleMapsEmbedUrl(previewMapSettings)}
                  className="w-full h-56 border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-[#7C776E]">
              لم يتم تثبيت إحداثيات GPS بعد — حالياً سيتم عرض الموقع بناءً على العنوان النصي حتى تضيف الإحداثيات الدقيقة.
            </p>
          )}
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
