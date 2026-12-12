import React, { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Pencil, Save, Search, Trash2, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatSYP } from '../../utils/currency';
import { AdminRole, Reservation, ReservationStatus } from '../../types';
import { ReservationCountdown } from '../../components/common/ReservationCountdown';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';

const RES_OPTIONS: { value: ReservationStatus; label: string }[] = [
  { value: 'active', label: 'محجوز مجاناً' },
  { value: 'confirmed', label: 'جاهز للاستلام' },
  { value: 'completed', label: 'مكتمل' },
  { value: 'cancelled', label: 'ملغى' },
  { value: 'expired', label: 'منتهي الصلاحية' },
];

export const AdminReservationsPage: React.FC = () => {
  const { role } = useOutletContext<{ role: AdminRole }>();
  const isManager = role === 'manager';

  const {
    reservations,
    storeSettings,
    updateReservationStatus,
    updateReservationDetails,
    deleteReservation,
    showToast,
  } = useStore();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ReservationStatus>('all');

  // Manager-only Edit / Delete states
  const [editingRes, setEditingRes] = useState<Reservation | null>(null);
  const [editCustomerName, setEditCustomerName] = useState('');
  const [editCustomerPhone, setEditCustomerPhone] = useState('');
  const [editPickupBranch, setEditPickupBranch] = useState('');
  const [editStatus, setEditStatus] = useState<ReservationStatus>('active');
  const [savingEdit, setSavingEdit] = useState(false);

  const [deletingRes, setDeletingRes] = useState<Reservation | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reservations.filter((res) => {
      if (statusFilter !== 'all' && res.status !== statusFilter) return false;
      if (!q) return true;
      return (
        res.reservationNumber.toLowerCase().includes(q) ||
        res.customerName.toLowerCase().includes(q) ||
        res.customerPhone.toLowerCase().includes(q) ||
        res.productName.toLowerCase().includes(q)
      );
    });
  }, [reservations, query, statusFilter]);

  const openEditModal = (res: Reservation) => {
    if (!isManager) return;
    setEditingRes(res);
    setEditCustomerName(res.customerName);
    setEditCustomerPhone(res.customerPhone);
    setEditPickupBranch(res.pickupBranch);
    setEditStatus(res.status);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRes || !isManager) return;
    if (!editCustomerName.trim() || !editCustomerPhone.trim() || !editPickupBranch.trim()) {
      showToast('يرجى تعبئة اسم العميلة ورقم الهاتف وفرع الاستلام', 'error');
      return;
    }
    setSavingEdit(true);
    try {
      const ok = await updateReservationDetails({
        reservationId: editingRes.id,
        customerName: editCustomerName.trim(),
        customerPhone: editCustomerPhone.trim(),
        pickupBranch: editPickupBranch.trim(),
        status: editStatus,
      });
      if (ok) setEditingRes(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingRes || !isManager) return;
    setDeletingBusy(true);
    try {
      await deleteReservation(deletingRes.id);
      setDeletingRes(null);
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">إدارة الحجوزات</h1>
          <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
            متابعة الحجوزات المجانية للعميلات لمدة {storeSettings.reservationDurationHours} ساعة في{' '}
            {storeSettings.officialPickupAddress}.
          </p>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative max-w-sm w-full">
            <Search className="w-4 h-4 text-[#7C776E] absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="بحث برقم الحجز أو اسم العميلة أو الهاتف..."
              className="w-full h-10 pr-10 pl-4 rounded-xl bg-[#121216] border border-white/10 text-xs sm:text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                statusFilter === 'all'
                  ? 'bg-[#D4AF37] text-[#0A0A0C] font-bold'
                  : 'bg-[#121216] border border-white/10 text-[#B5B0A6]'
              }`}
            >
              الكل ({reservations.length})
            </button>
            {RES_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                  statusFilter === opt.value
                    ? 'bg-[#D4AF37] text-[#0A0A0C] font-bold'
                    : 'bg-[#121216] border border-white/10 text-[#B5B0A6]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-[#121216] border border-white/[0.08] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-[#16161B] border-b border-white/[0.08] text-xs text-[#B5B0A6]">
              <tr>
                <th className="py-3.5 px-4 font-semibold">رقم الحجز</th>
                <th className="py-3.5 px-4 font-semibold">المنتج</th>
                <th className="py-3.5 px-4 font-semibold">العميلة ومكان الاستلام</th>
                <th className="py-3.5 px-4 font-semibold">صالح حتى</th>
                <th className="py-3.5 px-4 font-semibold">الحالة</th>
                {isManager && <th className="py-3.5 px-4 font-semibold">إجراءات</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={isManager ? 6 : 5} className="py-8 text-center text-xs text-[#7C776E]">
                    لا توجد حجوزات مطابقة للبحث أو الفلتر المحدد.
                  </td>
                </tr>
              ) : (
                filtered.map((res) => (
                  <tr key={res.id}>
                    <td
                      className="py-3.5 px-4 text-xs font-bold text-[#FAF8F5] tabular-nums whitespace-nowrap"
                      dir="ltr"
                    >
                      {res.reservationNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-sm font-medium text-[#FAF8F5]">{res.productName}</p>
                      <p className="text-xs text-[#D4AF37] tabular-nums">
                        {res.colorName}
                        {res.size ? ` · مقاس ${res.size}` : ''} · {formatSYP(res.unitPrice)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#B5B0A6]">
                      <p className="text-[#FAF8F5] font-medium">{res.customerName}</p>
                      <p className="text-[11px] text-[#7C776E] tabular-nums" dir="ltr">
                        {res.customerPhone}
                      </p>
                      <p>{res.pickupBranch}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#7C776E] tabular-nums whitespace-nowrap space-y-1">
                      <div dir="ltr">{res.holdUntil}</div>
                      {res.status === 'active' && res.expiresAtUtc && (
                        <ReservationCountdown expiresAtUtc={res.expiresAtUtc} compact />
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={res.status}
                        onChange={(e) =>
                          updateReservationStatus(res.id, e.target.value as ReservationStatus)
                        }
                        aria-label={`تغيير حالة الحجز ${res.reservationNumber}`}
                        className="h-9 px-2.5 rounded-lg bg-[#19191F] border border-white/10 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                      >
                        {RES_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    {isManager && (
                      <td className="py-3.5 px-4">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(res)}
                            aria-label={`تعديل الحجز ${res.reservationNumber}`}
                            className="min-h-[36px] px-2.5 rounded-lg bg-[#19191F] border border-white/15 text-[#D4AF37] text-xs font-semibold inline-flex items-center gap-1 hover:border-[#D4AF37] whitespace-nowrap"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>تعديل</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingRes(res)}
                            aria-label={`حذف الحجز ${res.reservationNumber}`}
                            className="min-h-[36px] px-2.5 rounded-lg bg-[#19191F] border border-red-500/30 text-red-400 text-xs font-semibold inline-flex items-center gap-1 hover:bg-red-500/10 whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>حذف</span>
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manager-Only Edit Reservation Modal */}
      {isManager && editingRes && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`تعديل الحجز ${editingRes.reservationNumber}`}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveEdit}
            className="max-w-lg w-full rounded-2xl bg-[#121216] border border-[#D4AF37]/35 p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#FAF8F5]">
                تعديل بيانات الحجز — <span dir="ltr">{editingRes.reservationNumber}</span>
              </h2>
              <button
                type="button"
                onClick={() => setEditingRes(null)}
                aria-label="إغلاق نافذة التعديل"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#B5B0A6] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#B5B0A6] mb-1">اسم العميلة *</label>
                <input
                  type="text"
                  required
                  value={editCustomerName}
                  onChange={(e) => setEditCustomerName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">رقم الهاتف *</label>
                <input
                  type="tel"
                  dir="ltr"
                  required
                  value={editCustomerPhone}
                  onChange={(e) => setEditCustomerPhone(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] text-right focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">فرع / مكان الاستلام *</label>
                <input
                  type="text"
                  required
                  value={editPickupBranch}
                  onChange={(e) => setEditPickupBranch(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">حالة الحجز</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as ReservationStatus)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                >
                  {RES_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingRes(null)}
                className="min-h-[40px] px-4 rounded-xl bg-[#19191F] border border-white/10 text-xs text-[#B5B0A6]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="min-h-[40px] px-5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#E5C76B] disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingEdit ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manager-Only Delete Reservation Confirmation */}
      <ConfirmDeleteModal
        open={Boolean(isManager && deletingRes)}
        title={`حذف الحجز ${deletingRes?.reservationNumber || ''}`}
        description="سيتم حذف الحجز نهائياً، وإذا كان الحجز نشطاً أو جاهزاً للاستلام فستعود الكمية المحجوزة تلقائياً للمخزون المتاح."
        loading={deletingBusy}
        onCancel={() => setDeletingRes(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};

