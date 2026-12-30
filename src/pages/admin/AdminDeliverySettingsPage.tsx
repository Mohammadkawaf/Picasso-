import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Truck, Lock, Save, RotateCcw, CheckCircle2, Ban, Info } from 'lucide-react';
import { AdminRole, DeliveryConfig, DeliveryGovernorateConfig } from '../../types';
import { useStore } from '../../context/StoreContext';
import { DEFAULT_DELIVERY_CONFIG, normalizeDeliveryConfig } from '../../config/storeConfig';
import { formatSYP } from '../../utils/currency';

export const AdminDeliverySettingsPage: React.FC = () => {
  const { role } = useOutletContext<{ role: AdminRole }>();
  const { storeSettings, updateDeliveryConfig, showToast } = useStore();

  const [draft, setDraft] = useState<DeliveryConfig>(() =>
    normalizeDeliveryConfig(storeSettings.deliveryConfig)
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(normalizeDeliveryConfig(storeSettings.deliveryConfig));
  }, [storeSettings.deliveryConfig]);

  if (role !== 'manager') {
    return (
      <div className="max-w-lg mx-auto my-12 rounded-2xl bg-[#121216] border border-[#D4AF37]/30 p-8 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6 text-[#D4AF37]" />
        </div>
        <h1 className="text-lg font-bold text-[#FAF8F5]">صلاحية المدير فقط</h1>
        <p className="text-xs text-[#B5B0A6] leading-relaxed">
          تعديل إعدادات التوصيل والشحن، تفعيل المحافظات، وتحديد الأجور متاح للمدير العام فقط.
        </p>
      </div>
    );
  }

  const enabledCount = draft.governorates.filter((g) => g.enabled).length;

  const updateGovernorate = (
    name: string,
    patch: Partial<DeliveryGovernorateConfig>
  ) => {
    setDraft((prev) => ({
      ...prev,
      governorates: prev.governorates.map((g) =>
        g.name === name ? { ...g, ...patch } : g
      ),
    }));
  };

  const handleFeeChange = (name: string, raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '');
    const numeric = digitsOnly === '' ? 0 : Math.max(0, Math.round(Number(digitsOnly)));
    updateGovernorate(name, { feeSyp: numeric });
  };

  const handleResetDefaults = () => {
    setDraft({
      enabled: DEFAULT_DELIVERY_CONFIG.enabled,
      generalNote: DEFAULT_DELIVERY_CONFIG.generalNote,
      governorates: DEFAULT_DELIVERY_CONFIG.governorates.map((g) => ({ ...g })),
    });
    showToast('تمت استعادة الإعدادات الافتراضية (حلب مجاني فقط) — اضغط حفظ لتطبيقها', 'info');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateDeliveryConfig(draft);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 pb-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5] flex items-center gap-2.5">
            <Truck className="w-6 h-6 text-[#D4AF37]" />
            <span>إعدادات التوصيل والشحن</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
            تحكم كامل بتفعيل التوصيل للمنازل أو إيقافه، وإدارة أجور الشحن والمناطق المتاحة لكل محافظة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="min-h-[42px] px-4 rounded-xl bg-[#121216] border border-white/10 text-xs font-semibold text-[#B5B0A6] inline-flex items-center gap-2 hover:border-[#D4AF37] hover:text-[#FAF8F5] transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>الافتراضي (حلب فقط)</span>
          </button>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[42px] px-5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold inline-flex items-center gap-2 hover:bg-[#E5C76B] disabled:opacity-60 transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ إعدادات التوصيل'}</span>
          </button>
        </div>
      </div>

      {/* Global Master Switch */}
      <section className="rounded-2xl bg-[#121216] border border-white/[0.08] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#FAF8F5]">
              حالة خدمة التوصيل للمنازل
            </h2>
            <p className="text-xs text-[#B5B0A6] leading-relaxed">
              {draft.enabled
                ? `الخدمة مفعّلة حالياً في ${enabledCount} من أصل ${draft.governorates.length} محافظة.`
                : 'الخدمة متوقفة بالكامل حالياً — سيظهر خيار «توصيل للمنزل» للعميلة مقفلاً بعبارة «غير متاح حالياً» مع بقاء خيار «استلام من المتجر» فعالاً.'}
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={draft.enabled}
            onClick={() => setDraft((prev) => ({ ...prev, enabled: !prev.enabled }))}
            className={`min-h-[44px] px-5 rounded-xl text-xs font-bold inline-flex items-center gap-2 border transition-colors shrink-0 ${
              draft.enabled
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                : 'bg-red-500/15 border-red-500/40 text-red-300 hover:bg-red-500/25'
            }`}
          >
            {draft.enabled ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>التوصيل مفعّل — اضغط للإيقاف</span>
              </>
            ) : (
              <>
                <Ban className="w-4 h-4" />
                <span>التوصيل موقوف — اضغط للتفعيل</span>
              </>
            )}
          </button>
        </div>

        <div className="space-y-1.5 pt-3 border-t border-white/[0.06]">
          <label
            htmlFor="delivery-general-note"
            className="block text-xs font-medium text-[#B5B0A6]"
          >
            ملاحظة عامة تظهر للعميلة عند اختيار التوصيل (اختياري)
          </label>
          <textarea
            id="delivery-general-note"
            rows={2}
            value={draft.generalNote}
            onChange={(e) => setDraft((prev) => ({ ...prev, generalNote: e.target.value }))}
            placeholder="مثال: لا يتم تجهيز طلب الشراء أو التوصيل إلا بعد تأكيد عملية الدفع عبر شام كاش."
            className="w-full p-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        <div className="p-3.5 rounded-xl bg-[#19191F] border border-[#D4AF37]/25 flex items-start gap-2.5 text-xs text-[#B5B0A6]">
          <Info className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            أجرة التوصيل تُحسب وتُتحقق تلقائياً من السيرفر عند تسجيل الطلب ولا يمكن تعديلها من طرف العميلة. قيمة <strong className="text-[#FAF8F5]">0</strong> تعني <strong className="text-[#D4AF37]">مجاني</strong>. الحجز المجاني (24 ساعة) يبقى للاستلام من المتجر فقط.
          </p>
        </div>
      </section>

      {/* Governorates Pricing & Availability */}
      <section className="rounded-2xl bg-[#121216] border border-white/[0.08] overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] bg-[#16161B] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#FAF8F5]">
              المحافظات وأجور التوصيل والشحن
            </h2>
            <p className="text-xs text-[#B5B0A6] mt-0.5">
              فعّل أي محافظة وأدخل أجرتها بالليرة السورية — المحافظات غير المفعّلة تظهر للعميلة بعبارة «غير متاح حالياً».
            </p>
          </div>
          <span className="text-xs font-semibold text-[#D4AF37] tabular-nums">
            المفعّلة: {enabledCount} / {draft.governorates.length}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-[#0E0E12] border-b border-white/[0.08] text-xs text-[#B5B0A6]">
              <tr>
                <th className="py-3 px-4 font-semibold">المحافظة</th>
                <th className="py-3 px-4 font-semibold">الحالة</th>
                <th className="py-3 px-4 font-semibold">أجرة التوصيل (ل.س)</th>
                <th className="py-3 px-4 font-semibold">ملاحظة خاصة (اختياري)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {draft.governorates.map((gov) => {
                const effectivelyActive = draft.enabled && gov.enabled;
                return (
                  <tr
                    key={gov.name}
                    className={gov.enabled ? 'bg-white/[0.015]' : 'opacity-75'}
                  >
                    <td className="py-3.5 px-4 font-semibold text-[#FAF8F5] whitespace-nowrap">
                      {gov.name}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={gov.enabled}
                        aria-label={`تفعيل أو إيقاف التوصيل إلى ${gov.name}`}
                        onClick={() => updateGovernorate(gov.name, { enabled: !gov.enabled })}
                        className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold border transition-colors ${
                          gov.enabled
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-[#19191F] border-white/10 text-[#9B958B]'
                        }`}
                      >
                        {gov.enabled ? 'مفعّل' : 'غير متاح حالياً'}
                      </button>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          dir="ltr"
                          value={gov.feeSyp === 0 ? '0' : String(gov.feeSyp)}
                          onChange={(e) => handleFeeChange(gov.name, e.target.value)}
                          aria-label={`أجرة التوصيل لمحافظة ${gov.name}`}
                          className="w-32 h-9 px-3 rounded-lg bg-[#19191F] border border-white/10 text-xs font-bold text-[#D4AF37] tabular-nums text-right focus:outline-none focus:border-[#D4AF37]"
                        />
                        <span className="text-[11px] text-[#B5B0A6]">
                          {gov.feeSyp > 0 ? formatSYP(gov.feeSyp) : 'مجاني'}
                        </span>
                      </div>
                      {!effectivelyActive && gov.enabled && (
                        <span className="block text-[10px] text-amber-300 mt-1">
                          موقوف مؤقتاً لأن المفتاح العام مغلق
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 min-w-[220px]">
                      <input
                        type="text"
                        value={gov.note || ''}
                        onChange={(e) => updateGovernorate(gov.name, { note: e.target.value })}
                        placeholder="مثال: توصيل خلال 24 ساعة"
                        aria-label={`ملاحظة توصيل ${gov.name}`}
                        className="w-full h-9 px-3 rounded-lg bg-[#19191F] border border-white/10 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="min-h-[46px] px-7 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold inline-flex items-center gap-2 hover:bg-[#E5C76B] disabled:opacity-60 transition-colors"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'جاري الحفظ...' : 'حفظ جميع التعديلات'}</span>
        </button>
      </div>
    </form>
  );
};
