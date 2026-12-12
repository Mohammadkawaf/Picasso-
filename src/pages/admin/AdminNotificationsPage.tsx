import React, { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  Bell,
  Check,
  CheckCheck,
  Search,
  Trash2,
  Volume2,
  VolumeX,
  ShoppingBag,
  FileCheck2,
  CalendarClock,
  AlertTriangle,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { AdminRole } from '../../types';
import {
  getNotificationCategoryLabel,
  getNotificationTargetRoute,
} from '../../components/common/NotificationCenter';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';

type NotificationFilter = 'all' | 'unread' | 'orders' | 'transfers' | 'reservations' | 'stock';

export const AdminNotificationsPage: React.FC = () => {
  const { role } = useOutletContext<{ role: AdminRole }>();
  const isManager = role === 'manager';

  const {
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    clearReadNotifications,
    clearAllNotifications,
    notificationSoundEnabled,
    toggleNotificationSound,
    requestBrowserNotifications,
  } = useStore();

  const [filter, setFilter] = useState<NotificationFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );
  const readCount = notifications.length - unreadCount;

  const filteredNotifications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notifications.filter((notif) => {
      if (filter === 'unread' && notif.isRead) return false;
      if (
        filter === 'orders' &&
        notif.type !== 'new_order' &&
        notif.referenceType !== 'order'
      ) {
        return false;
      }
      if (
        filter === 'transfers' &&
        notif.type !== 'transfer_proof' &&
        notif.type !== 'transfer_submitted'
      ) {
        return false;
      }
      if (
        filter === 'reservations' &&
        notif.type !== 'new_reservation' &&
        notif.referenceType !== 'reservation'
      ) {
        return false;
      }
      if (
        filter === 'stock' &&
        notif.type !== 'low_stock' &&
        notif.type !== 'stock_alert' &&
        notif.referenceType !== 'product'
      ) {
        return false;
      }

      if (!q) return true;
      return (
        notif.title.toLowerCase().includes(q) ||
        notif.body.toLowerCase().includes(q)
      );
    });
  }, [notifications, filter, searchQuery]);

  const filterButtons: { id: NotificationFilter; label: string; count?: number }[] = [
    { id: 'all', label: 'الكل', count: notifications.length },
    { id: 'unread', label: 'غير المقروء', count: unreadCount },
    { id: 'transfers', label: 'التحويلات' },
    { id: 'orders', label: 'الطلبات' },
    { id: 'reservations', label: 'الحجوزات' },
    { id: 'stock', label: 'المخزون' },
  ];

  const handleConfirmClearAll = async () => {
    if (!isManager) return;
    setClearingAll(true);
    try {
      await clearAllNotifications();
      setConfirmClearAll(false);
    } finally {
      setClearingAll(false);
    }
  };

  const renderIcon = (type: string) => {
    if (type === 'transfer_proof' || type === 'transfer_submitted') {
      return <FileCheck2 className="w-4 h-4 text-[#D4AF37]" />;
    }
    if (type === 'new_reservation' || type.startsWith('reservation')) {
      return <CalendarClock className="w-4 h-4 text-[#D4AF37]" />;
    }
    if (type === 'low_stock' || type === 'stock_alert') {
      return <AlertTriangle className="w-4 h-4 text-amber-400" />;
    }
    return <ShoppingBag className="w-4 h-4 text-[#D4AF37]" />;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5] flex items-center gap-2.5">
            <Bell className="w-5 h-5 text-[#D4AF37]" />
            <span>سجل الإشعارات والتنبيهات الإدارية</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1 tabular-nums">
            أرشيف دائم لجميع إشعارات الطلبات والتحويلات والحجوزات وتنبيهات المخزون ({notifications.length} إشعار · {unreadCount} غير مقروء).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleNotificationSound}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#121216] border border-white/10 text-xs font-medium text-[#FAF8F5] hover:border-[#D4AF37]/40 inline-flex items-center gap-2 transition-colors"
          >
            {notificationSoundEnabled ? (
              <Volume2 className="w-4 h-4 text-[#D4AF37]" />
            ) : (
              <VolumeX className="w-4 h-4 text-[#9C978E]" />
            )}
            <span>{notificationSoundEnabled ? 'صوت التنبيه مفعل' : 'صوت التنبيه مكتوم'}</span>
          </button>

          <button
            type="button"
            onClick={() => void requestBrowserNotifications()}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#121216] border border-white/10 text-xs font-medium text-[#D4AF37] hover:border-[#D4AF37]/40 transition-colors"
          >
            تفعيل تنبيهات الجهاز
          </button>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllNotificationsRead()}
              className="min-h-[40px] px-4 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold hover:bg-[#E5C76B] inline-flex items-center gap-1.5 transition-colors"
            >
              <CheckCheck className="w-4 h-4" />
              <span>تعليم الكل كمقروء</span>
            </button>
          )}

          {readCount > 0 && (
            <button
              type="button"
              onClick={() => void clearReadNotifications()}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-xs font-medium text-[#B5B0A6] hover:text-red-300 hover:border-red-500/30 inline-flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>حذف المقروءة ({readCount})</span>
            </button>
          )}

          {isManager && notifications.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#19191F] border border-red-500/30 text-xs font-semibold text-red-400 hover:bg-red-500/10 inline-flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>حذف الكل ({notifications.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters & Search Bar */}
      <div className="bg-[#121216] border border-white/[0.08] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {filterButtons.map((btn) => {
            const active = filter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => setFilter(btn.id)}
                className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold tabular-nums transition-colors ${
                  active
                    ? 'bg-[#D4AF37] text-[#0A0A0C]'
                    : 'bg-[#19191F] border border-white/[0.08] text-[#B5B0A6] hover:text-white'
                }`}
              >
                {btn.label}
                {typeof btn.count === 'number' ? ` (${btn.count})` : ''}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-[#7C776E] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث بالعنوان أو التفاصيل..."
            className="w-full h-10 pr-9 pl-3 rounded-xl bg-[#19191F] border border-white/10 text-xs text-[#FAF8F5] placeholder-[#7C776E] focus:outline-none focus:border-[#D4AF37]"
          />
        </div>
      </div>

      {/* Archive List */}
      <div className="bg-[#121216] border border-white/[0.08] rounded-2xl overflow-hidden">
        {filteredNotifications.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-2">
            <Bell className="w-8 h-8 text-[#7C776E] mx-auto" />
            <p className="text-sm font-medium text-[#FAF8F5]">
              لا توجد إشعارات مطابقة للتصفية الحالية
            </p>
            <p className="text-xs text-[#9C978E]">
              الإشعارات المقروءة تبقى محفوظة هنا لمتابعتها أو حذفها وقتما تشاء.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {filteredNotifications.map((notif) => (
              <div
                key={notif.id}
                className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                  notif.isRead ? 'bg-transparent' : 'bg-[#D4AF37]/[0.05]'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#19191F] border border-white/[0.08] flex items-center justify-center shrink-0">
                    {renderIcon(notif.type)}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2
                        className={`text-sm font-bold ${
                          notif.isRead ? 'text-[#C8C3B9]' : 'text-[#FAF8F5]'
                        }`}
                      >
                        {notif.title}
                      </h2>
                      {!notif.isRead && (
                        <span className="text-[10px] font-bold text-[#D4AF37]">
                          · جديد
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#B5B0A6] leading-relaxed">{notif.body}</p>
                    <p className="text-[11px] text-[#7C776E] tabular-nums">
                      <span>{getNotificationCategoryLabel(notif.type)}</span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span dir="ltr">{notif.createdAt}</span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!notif.isRead && (
                    <button
                      type="button"
                      onClick={() => void markNotificationRead(notif.id)}
                      className="min-h-[36px] px-3 rounded-xl bg-[#19191F] border border-white/10 text-xs font-medium text-[#D4AF37] hover:border-[#D4AF37] inline-flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>تمت القراءة</span>
                    </button>
                  )}

                  <Link
                    to={getNotificationTargetRoute(notif, 'staff')}
                    onClick={() => {
                      if (!notif.isRead) void markNotificationRead(notif.id);
                    }}
                    className="min-h-[36px] px-3.5 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-xs font-bold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0A0A0C] inline-flex items-center transition-colors"
                  >
                    فتح القسم المختص
                  </Link>

                  <button
                    type="button"
                    onClick={() => void deleteNotification(notif.id)}
                    aria-label="حذف الإشعار"
                    className="min-h-[36px] min-w-[36px] rounded-xl bg-[#19191F] border border-white/10 text-[#9C978E] hover:text-red-400 hover:border-red-500/30 flex items-center justify-center transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Manager-Only Clear All Notifications Confirmation */}
      <ConfirmDeleteModal
        open={Boolean(isManager && confirmClearAll)}
        title="حذف جميع الإشعارات الإدارية"
        description={`سيتم مسح كافة الإشعارات الإدارية (${notifications.length} إشعاراً) المقروءة وغير المقروءة نهائياً من السجل.`}
        confirmLabel="حذف الكل نهائياً"
        loading={clearingAll}
        onCancel={() => setConfirmClearAll(false)}
        onConfirm={handleConfirmClearAll}
      />
    </div>
  );
};

