import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Pencil, Save, Search, ShieldCheck, Trash2, UserPlus, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatSYP } from '../../utils/currency';
import { AdminRole, CustomerSummary } from '../../types';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';

export const AdminCustomersPage: React.FC = () => {
  const { role } = useOutletContext<{ role: AdminRole }>();
  const {
    user,
    customers,
    staffMembers,
    assignStaffByEmail,
    updateCustomerProfile,
    deleteCustomerProfile,
    showToast,
  } = useStore();
  const [query, setQuery] = useState('');
  const [promotingId, setPromotingId] = useState<string | null>(null);

  // Manager-only Edit / Delete states
  const [editingCustomer, setEditingCustomer] = useState<CustomerSummary | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editPreferredSize, setEditPreferredSize] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [deletingCustomer, setDeletingCustomer] = useState<CustomerSummary | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const isManager = role === 'manager';

  const filtered = customers.filter(
    (c) =>
      c.fullName.toLowerCase().includes(query.trim().toLowerCase()) ||
      c.email.toLowerCase().includes(query.trim().toLowerCase()) ||
      c.city.includes(query.trim()) ||
      c.phone.includes(query.trim())
  );

  const staffByEmail = new Map(
    staffMembers.map((s) => [s.email.toLowerCase(), s])
  );

  const handlePromote = async (cust: CustomerSummary) => {
    if (!isManager || !cust.email || cust.email === '—') return;
    setPromotingId(cust.id);
    try {
      await assignStaffByEmail({
        email: cust.email,
        fullName: cust.fullName,
        phone: cust.phone !== '—' ? cust.phone : undefined,
        role: 'supervisor',
      });
    } finally {
      setPromotingId(null);
    }
  };

  const openEditModal = (cust: CustomerSummary) => {
    if (!isManager) return;
    setEditingCustomer(cust);
    setEditFullName(cust.fullName === '—' ? '' : cust.fullName);
    setEditPhone(cust.phone === '—' ? '' : cust.phone);
    setEditCity(cust.city === '—' ? '' : cust.city);
    setEditAddress(cust.address || '');
    setEditPreferredSize(cust.preferredSize || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomer || !isManager) return;
    if (!editFullName.trim()) {
      showToast('يرجى إدخال اسم العميلة', 'error');
      return;
    }
    setSavingEdit(true);
    try {
      const ok = await updateCustomerProfile({
        userId: editingCustomer.id,
        fullName: editFullName.trim(),
        phone: editPhone.trim(),
        city: editCity.trim(),
        address: editAddress.trim() || undefined,
        preferredSize: editPreferredSize.trim() || undefined,
      });
      if (ok) setEditingCustomer(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingCustomer || !isManager) return;
    setDeletingBusy(true);
    try {
      await deleteCustomerProfile(deletingCustomer.id);
      setDeletingCustomer(null);
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">إدارة العملاء</h1>
        <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
          سجل العميلات المسجلات وإجمالي المشتريات بالليرة السورية، مع إمكانية ترقية أي حساب إلى مشرف من هنا للمدير العام.
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#7C776E] absolute right-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ابحثي بالاسم، البريد، المدينة، أو الهاتف..."
          className="w-full h-11 pr-10 pl-4 rounded-xl bg-[#121216] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
        />
      </div>

      <div className="bg-[#121216] border border-white/[0.08] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-[#16161B] border-b border-white/[0.08] text-xs text-[#B5B0A6]">
              <tr>
                <th className="py-3.5 px-4 font-semibold">العميلة</th>
                <th className="py-3.5 px-4 font-semibold">الهاتف</th>
                <th className="py-3.5 px-4 font-semibold">المحافظة</th>
                <th className="py-3.5 px-4 font-semibold">عدد الطلبات</th>
                <th className="py-3.5 px-4 font-semibold">إجمالي الإنفاق</th>
                {isManager && <th className="py-3.5 px-4 font-semibold">الصلاحية</th>}
                {isManager && <th className="py-3.5 px-4 font-semibold">إجراءات</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filtered.map((cust) => {
                const staffEntry = staffByEmail.get(cust.email.toLowerCase());
                const isSelf = Boolean(user?.id && user.id === cust.id);
                return (
                  <tr key={cust.id}>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#FAF8F5]">{cust.fullName}</p>
                      <p className="text-xs text-[#7C776E]" dir="ltr">
                        {cust.email}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#B5B0A6] tabular-nums" dir="ltr">
                      {cust.phone}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#B5B0A6]">{cust.city}</td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-[#FAF8F5] tabular-nums">
                      {cust.ordersCount}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-bold text-[#D4AF37] tabular-nums">
                      {formatSYP(cust.totalSpent)}
                    </td>
                    {isManager && (
                      <td className="py-3.5 px-4">
                        {staffEntry ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37]">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>
                              {staffEntry.role === 'manager' ? 'مدير عام' : 'مشرف حالي'}
                            </span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={promotingId === cust.id || !cust.email || cust.email === '—'}
                            onClick={() => void handlePromote(cust)}
                            className="min-h-[34px] px-3 rounded-lg bg-[#19191F] border border-[#D4AF37]/30 text-xs font-semibold text-[#D4AF37] inline-flex items-center gap-1.5 hover:bg-[#D4AF37] hover:text-[#0A0A0C] disabled:opacity-50 transition-colors whitespace-nowrap"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>{promotingId === cust.id ? 'جاري الترقية...' : 'ترقية لمشرف'}</span>
                          </button>
                        )}
                      </td>
                    )}
                    {isManager && (
                      <td className="py-3.5 px-4">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(cust)}
                            aria-label={`تعديل العميلة ${cust.fullName}`}
                            className="min-h-[34px] px-2.5 rounded-lg bg-[#19191F] border border-white/15 text-[#D4AF37] text-xs font-semibold inline-flex items-center gap-1 hover:border-[#D4AF37] whitespace-nowrap"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>تعديل</span>
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            title={isSelf ? 'لا يمكن حذف حسابك الحالي' : undefined}
                            onClick={() => setDeletingCustomer(cust)}
                            aria-label={`حذف العميلة ${cust.fullName}`}
                            className="min-h-[34px] px-2.5 rounded-lg bg-[#19191F] border border-red-500/30 text-red-400 text-xs font-semibold inline-flex items-center gap-1 hover:bg-red-500/10 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>حذف</span>
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manager-Only Edit Customer Modal */}
      {isManager && editingCustomer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`تعديل بيانات ${editingCustomer.fullName}`}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveEdit}
            className="max-w-lg w-full rounded-2xl bg-[#121216] border border-[#D4AF37]/35 p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#FAF8F5]">
                تعديل بيانات العميلة — {editingCustomer.fullName}
              </h2>
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                aria-label="إغلاق نافذة التعديل"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#B5B0A6] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[#B5B0A6] mb-1">الاسم الكامل *</label>
                <input
                  type="text"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">رقم الهاتف</label>
                <input
                  type="tel"
                  dir="ltr"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] text-right focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">المحافظة</label>
                <input
                  type="text"
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">المقاس المفضل</label>
                <input
                  type="text"
                  value={editPreferredSize}
                  onChange={(e) => setEditPreferredSize(e.target.value)}
                  placeholder="مثال: 38"
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] tabular-nums focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block text-[#B5B0A6] mb-1">العنوان التفصيلي</label>
              <input
                type="text"
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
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

      {/* Manager-Only Delete Customer Confirmation */}
      <ConfirmDeleteModal
        open={Boolean(isManager && deletingCustomer)}
        title={`حذف ملف العميلة ${deletingCustomer?.fullName || ''}`}
        description="تنبيه: حذف ملف العميلة سيؤدي أيضاً إلى حذف كافة طلباتها وحجوزاتها ومفضلتها المرتبطة بهذا الحساب نهائياً."
        loading={deletingBusy}
        onCancel={() => setDeletingCustomer(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};

