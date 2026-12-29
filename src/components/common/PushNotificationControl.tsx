import React, { useCallback, useEffect, useState } from 'react';
import { Bell, BellOff, BellRing, Smartphone } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  PushStatusState,
  getPushSubscriptionState,
  unsubscribeDeviceFromPush,
} from '../../services/pushNotifications';

interface PushNotificationControlProps {
  audience: 'customer' | 'staff';
  className?: string;
}

export const PushNotificationControl: React.FC<PushNotificationControlProps> = ({
  audience,
  className = '',
}) => {
  const { user, requestBrowserNotifications, showToast } = useStore();
  const [status, setStatus] = useState<PushStatusState>('unsubscribed');
  const [busy, setBusy] = useState(false);

  const refreshStatus = useCallback(async () => {
    const next = await getPushSubscriptionState();
    setStatus(next);
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus, user?.id]);

  const handleEnable = async () => {
    setBusy(true);
    try {
      await requestBrowserNotifications();
      await refreshStatus();
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async () => {
    setBusy(true);
    try {
      const removed = await unsubscribeDeviceFromPush();
      showToast(
        removed
          ? 'تم إيقاف إشعارات الهاتف على هذا الجهاز'
          : 'تعذر إيقاف إشعارات هذا الجهاز حالياً',
        removed ? 'info' : 'error'
      );
      await refreshStatus();
    } finally {
      setBusy(false);
    }
  };

  const descriptionText =
    status === 'subscribed'
      ? audience === 'staff'
        ? 'إشعارات الطلبات الجديدة، الحجوزات، وتحويلات شام كاش مفعّلة على هذا الجهاز.'
        : 'ستصلكِ إشعارات تأكيد الدفع وحالة طلباتكِ وحجوزاتكِ فقط حتى لو كان التطبيق مغلقاً.'
      : status === 'ios_needs_install'
      ? 'على آيفون: اضغطي «مشاركة» ثم «إضافة إلى الشاشة الرئيسية»، وافتحي التطبيق من أيقونته لتفعيل الإشعارات.'
      : status === 'denied'
      ? 'الإشعارات محظورة من إعدادات المتصفح — يمكنكِ السماح بها من إعدادات الموقع.'
      : status === 'unconfigured'
      ? 'التنبيهات الفورية متاحة أثناء فتح التطبيق. لتشغيلها والتطبيق مغلق يتم ربط مفتاح VAPID من الإعدادات.'
      : status === 'unsupported'
      ? 'هذا المتصفح لا يدعم إشعارات الهاتف في الخلفية.'
      : audience === 'staff'
      ? 'فعّلي إشعارات هذا الجهاز لتصلكِ الطلبات الجديدة وتحويلات شام كاش والحجوزات فور وصولها.'
      : 'فعّلي إشعارات الهاتف لتصلكِ تحديثات طلباتكِ وحجوزاتكِ فور تغيّر حالتها حتى عند إغلاق التطبيق.';

  return (
    <div
      className={`rounded-xl bg-[#19191F]/70 border border-white/[0.08] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
    >
      <div className="flex items-start gap-3 min-w-0">
        <div
          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
            status === 'subscribed'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : status === 'ios_needs_install'
              ? 'bg-[#D4AF37]/10 border-[#D4AF37]/30 text-[#D4AF37]'
              : 'bg-[#121216] border-white/10 text-[#D4AF37]'
          }`}
        >
          {status === 'subscribed' ? (
            <BellRing className="w-4 h-4" />
          ) : status === 'ios_needs_install' ? (
            <Smartphone className="w-4 h-4" />
          ) : status === 'denied' ? (
            <BellOff className="w-4 h-4 text-red-400" />
          ) : (
            <Bell className="w-4 h-4" />
          )}
        </div>

        <div className="min-w-0 space-y-0.5">
          <p className="text-xs font-bold text-[#FAF8F5] flex flex-wrap items-center gap-2">
            <span>إشعارات الهاتف على هذا الجهاز</span>
            {status === 'subscribed' && (
              <span className="text-[10px] font-semibold text-emerald-400">· مفعّلة</span>
            )}
            {status === 'denied' && (
              <span className="text-[10px] font-semibold text-red-400">· محظورة</span>
            )}
          </p>
          <p className="text-[11px] text-[#B5B0A6] leading-relaxed">{descriptionText}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
        {status === 'subscribed' ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDisable()}
            className="min-h-[38px] px-3.5 rounded-xl bg-[#121216] border border-white/10 text-xs font-medium text-[#B5B0A6] hover:text-red-300 hover:border-red-500/30 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {busy ? 'جاري الإيقاف...' : 'إيقاف على هذا الجهاز'}
          </button>
        ) : status === 'unsubscribed' || status === 'unconfigured' ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleEnable()}
            className="min-h-[38px] px-4 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold hover:bg-[#E5C76B] disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {busy ? 'جاري التفعيل...' : 'تفعيل الإشعارات'}
          </button>
        ) : null}
      </div>
    </div>
  );
};
