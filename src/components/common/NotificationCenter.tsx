import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  X,
  Volume2,
  VolumeX,
  ShoppingBag,
  FileCheck2,
  CalendarClock,
  AlertTriangle,
  Sparkles,
  ArrowLeft,
} from 'lucide-react';
import { AppNotification } from '../../types';

interface NotificationCenterProps {
  mode: 'staff' | 'customer';
  notifications: AppNotification[];
  onMarkRead: (id: string) => Promise<void> | void;
  onMarkAllRead: () => Promise<void> | void;
  onDelete?: (id: string) => Promise<void> | void;
  onClearRead?: () => Promise<void> | void;
  onRequestBrowserAlerts?: () => Promise<boolean>;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  archivePath?: string;
}

export function getNotificationTargetRoute(
  notif: AppNotification,
  mode: 'staff' | 'customer'
): string {
  if (mode === 'staff') {
    if (notif.type === 'transfer_proof' || notif.type === 'transfer_submitted') {
      return '/admin/transfers';
    }
    if (notif.type === 'new_reservation' || notif.referenceType === 'reservation') {
      return '/admin/reservations';
    }
    if (
      notif.type === 'stock_alert' ||
      notif.type === 'low_stock' ||
      notif.referenceType === 'product'
    ) {
      return '/admin/inventory';
    }
    return '/admin/orders';
  }

  if (notif.type === 'restock_alert' && notif.referenceId) {
    return `/product/${notif.referenceId}`;
  }
  if (notif.referenceType === 'reservation' || notif.type.startsWith('reservation_')) {
    return '/account/reservations';
  }
  return '/account/orders';
}

export function getNotificationCategoryLabel(type: string): string {
  if (type === 'transfer_proof' || type === 'transfer_submitted') return 'حوالة شام كاش';
  if (type === 'new_reservation' || type.startsWith('reservation')) return 'حجز 24 ساعة';
  if (type === 'stock_alert' || type === 'low_stock' || type === 'restock_alert') return 'المخزون';
  if (type.startsWith('payment_')) return 'تأكيد الدفع';
  return 'طلب شراء';
}

function NotificationTypeIcon({ type }: { type: string }) {
  if (type === 'transfer_proof' || type === 'transfer_submitted' || type.startsWith('payment_')) {
    return <FileCheck2 className="w-4 h-4 text-[#D4AF37]" />;
  }
  if (type === 'new_reservation' || type.startsWith('reservation')) {
    return <CalendarClock className="w-4 h-4 text-[#D4AF37]" />;
  }
  if (type === 'low_stock' || type === 'stock_alert') {
    return <AlertTriangle className="w-4 h-4 text-amber-400" />;
  }
  if (type === 'restock_alert') {
    return <Sparkles className="w-4 h-4 text-emerald-400" />;
  }
  return <ShoppingBag className="w-4 h-4 text-[#D4AF37]" />;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  mode,
  notifications,
  onMarkRead,
  onMarkAllRead,
  onDelete,
  onClearRead,
  onRequestBrowserAlerts,
  soundEnabled,
  onToggleSound,
  archivePath,
}) => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'unread' | 'all'>('all');

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );
  const readCount = notifications.length - unreadCount;

  const visibleItems = useMemo(() => {
    const base =
      activeTab === 'unread' ? notifications.filter((n) => !n.isRead) : notifications;
    return base.slice(0, 25);
  }, [notifications, activeTab]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open]);

  const browserPermission =
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'denied';

  const handleOpenDrawer = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next && unreadCount > 0) {
        setActiveTab('unread');
      } else if (next) {
        setActiveTab('all');
      }
      return next;
    });
  };

  const handleOpenItem = (notif: AppNotification) => {
    if (!notif.isRead) {
      void onMarkRead(notif.id);
    }
    setOpen(false);
    navigate(getNotificationTargetRoute(notif, mode));
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpenDrawer}
        aria-label={mode === 'staff' ? 'مركز إشعارات الإدارة' : 'مركز الإشعارات'}
        aria-expanded={open}
        className={`relative flex items-center justify-center rounded-xl transition-colors ${
          mode === 'staff'
            ? 'min-h-[38px] min-w-[38px] bg-[#16161B] border border-white/10 text-[#FAF8F5] hover:border-[#D4AF37]/50'
            : 'h-10 w-8 min-[360px]:w-9 sm:min-h-[44px] sm:min-w-[44px] text-[#FAF8F5] hover:text-[#D4AF37]'
        }`}
      >
        <Bell
          className={
            mode === 'staff'
              ? 'w-4 h-4 text-[#D4AF37]'
              : 'w-[18px] h-[18px] sm:w-5 sm:h-5 stroke-[1.75]'
          }
        />
        {unreadCount > 0 && (
          <span
            className={`absolute min-w-[16px] sm:min-w-[18px] h-[16px] sm:h-[18px] px-1 rounded-full bg-[#D4AF37] text-[#0A0A0C] text-[9px] sm:text-[10px] font-bold flex items-center justify-center tabular-nums ${
              mode === 'staff' ? '-top-1 -left-1' : 'top-1 left-0.5 sm:top-1.5 sm:left-1.5'
            }`}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="مركز الإشعارات">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/65 sm:bg-black/40 backdrop-blur-[2px]"
            onClick={() => setOpen(false)}
          />

          {/* Viewport-safe Responsive Container: Mobile bottom drawer / Desktop bounded left panel */}
          <div className="fixed inset-x-3 bottom-3 top-auto max-h-[82dvh] sm:inset-x-auto sm:bottom-auto sm:left-4 sm:top-16 sm:w-[410px] sm:max-w-[calc(100vw-2rem)] sm:max-h-[78vh] bg-[#121216] border border-[#D4AF37]/35 rounded-2xl shadow-2xl flex flex-col overflow-hidden z-10">
            {/* Header */}
            <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-[#FAF8F5] truncate">
                  {mode === 'staff' ? 'إشعارات الإدارة' : 'إشعاراتي'}
                </h2>
                <p className="text-[11px] text-[#9C978E] tabular-nums">
                  {unreadCount > 0 ? `${unreadCount} غير مقروء` : 'كل الإشعارات مقروءة'} ·{' '}
                  {notifications.length} محفوظ
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {mode === 'staff' && onToggleSound && (
                  <button
                    type="button"
                    onClick={onToggleSound}
                    aria-label={soundEnabled ? 'كتم صوت الإشعارات' : 'تفعيل صوت الإشعارات'}
                    title={soundEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
                    className="min-h-[36px] min-w-[36px] rounded-lg bg-[#19191F] border border-white/10 text-[#B5B0A6] hover:text-[#D4AF37] hover:border-[#D4AF37]/40 flex items-center justify-center"
                  >
                    {soundEnabled ? (
                      <Volume2 className="w-4 h-4 text-[#D4AF37]" />
                    ) : (
                      <VolumeX className="w-4 h-4" />
                    )}
                  </button>
                )}

                {onRequestBrowserAlerts && browserPermission === 'default' && (
                  <button
                    type="button"
                    onClick={() => void onRequestBrowserAlerts()}
                    className="min-h-[34px] px-2.5 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[11px] font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0A0A0C] transition-colors whitespace-nowrap"
                  >
                    تفعيل الجهاز
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="إغلاق مركز الإشعارات"
                  className="min-h-[36px] min-w-[36px] rounded-lg bg-[#19191F] text-[#B5B0A6] hover:text-white flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Tabs & Bulk Controls */}
            <div className="px-4 py-2.5 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2 bg-[#141419] shrink-0">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0D0D10] border border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setActiveTab('unread')}
                  className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold tabular-nums transition-colors whitespace-nowrap ${
                    activeTab === 'unread'
                      ? 'bg-[#D4AF37] text-[#0A0A0C]'
                      : 'text-[#B5B0A6] hover:text-white'
                  }`}
                >
                  غير المقروء ({unreadCount})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('all')}
                  className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold tabular-nums transition-colors whitespace-nowrap ${
                    activeTab === 'all'
                      ? 'bg-[#D4AF37] text-[#0A0A0C]'
                      : 'text-[#B5B0A6] hover:text-white'
                  }`}
                >
                  السجل الكامل ({notifications.length})
                </button>
              </div>

              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void onMarkAllRead()}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D4AF37] hover:underline whitespace-nowrap"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>تعليم الكل كمقروء</span>
                </button>
              )}
            </div>

            {/* Notifications List */}
            <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
              {visibleItems.length === 0 ? (
                <div className="py-12 px-5 text-center space-y-3">
                  <Bell className="w-7 h-7 text-[#7C776E] mx-auto" />
                  <p className="text-xs text-[#B5B0A6]">
                    {activeTab === 'unread'
                      ? 'لا توجد إشعارات غير مقروءة حالياً — كافة الإشعارات المقروءة محفوظة في السجل الكامل.'
                      : 'لا توجد إشعارات في السجل حتى الآن.'}
                  </p>
                  {activeTab === 'unread' && notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('all')}
                      className="min-h-[36px] px-4 rounded-xl bg-[#19191F] border border-[#D4AF37]/35 text-xs font-semibold text-[#D4AF37]"
                    >
                      عرض السجل الكامل ({notifications.length})
                    </button>
                  )}
                </div>
              ) : (
                visibleItems.map((notif) => (
                  <div
                    key={notif.id}
                    className={`p-3.5 transition-colors ${
                      notif.isRead
                        ? 'bg-transparent hover:bg-white/[0.02]'
                        : 'bg-[#D4AF37]/[0.06] hover:bg-[#D4AF37]/[0.09]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-xl bg-[#19191F] border border-white/[0.08] flex items-center justify-center shrink-0 mt-0.5">
                        <NotificationTypeIcon type={notif.type} />
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <button
                          type="button"
                          onClick={() => handleOpenItem(notif)}
                          className="w-full text-right group space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-xs font-bold leading-snug group-hover:text-[#D4AF37] transition-colors ${
                                notif.isRead ? 'text-[#C8C3B9]' : 'text-[#FAF8F5]'
                              }`}
                            >
                              {notif.title}
                            </span>
                            {!notif.isRead && (
                              <span
                                className="w-2 h-2 rounded-full bg-[#D4AF37] shrink-0"
                                aria-label="غير مقروء"
                              />
                            )}
                          </div>
                          <p className="text-[11px] text-[#B5B0A6] leading-relaxed">
                            {notif.body}
                          </p>
                        </button>

                        <div className="flex items-center justify-between gap-2 pt-1 text-[10px] text-[#7C776E]">
                          <div className="flex items-center gap-1.5 min-w-0 truncate">
                            <span>{getNotificationCategoryLabel(notif.type)}</span>
                            <span aria-hidden="true">·</span>
                            <span dir="ltr" className="tabular-nums truncate">
                              {notif.createdAt}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {!notif.isRead && (
                              <button
                                type="button"
                                onClick={() => void onMarkRead(notif.id)}
                                title="تعليم كمقروء دون إغلاق"
                                className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#D4AF37] hover:underline"
                              >
                                <Check className="w-3 h-3" />
                                <span>قُرئ</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpenItem(notif)}
                              className="text-[10px] font-semibold text-[#FAF8F5] hover:text-[#D4AF37]"
                            >
                              فتح
                            </button>
                            {onDelete && (
                              <button
                                type="button"
                                onClick={() => void onDelete(notif.id)}
                                aria-label="حذف الإشعار"
                                className="text-[#7C776E] hover:text-red-400 p-0.5"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer Actions */}
            <div className="px-4 py-2.5 border-t border-white/[0.08] bg-[#141419] flex items-center justify-between gap-2 shrink-0 text-[11px]">
              {readCount > 0 && onClearRead ? (
                <button
                  type="button"
                  onClick={() => void onClearRead()}
                  className="text-[#9C978E] hover:text-red-300 transition-colors"
                >
                  حذف المقروءة ({readCount})
                </button>
              ) : (
                <span className="text-[#7C776E]">الإشعارات المقروءة محفوظة</span>
              )}

              {archivePath && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigate(archivePath);
                  }}
                  className="inline-flex items-center gap-1 font-bold text-[#D4AF37] hover:underline"
                >
                  <span>سجل الإشعارات الكامل</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
