import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Lock, Shield, UserPlus, CheckCircle2, Clock, Pencil, Trash2, Save, X } from 'lucide-react';
import { AdminRole, AdminStaffMember } from '../../types';
import { useStore } from '../../context/StoreContext';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';

export const AdminStaffPage: React.FC = () => {
  const { role } = useOutletContext<{ role: AdminRole }>();
  const {
    user,
    staffMembers: staff,
    assignStaffByEmail,
    updateStaffRole,
    updateStaffMember,
    deleteStaffMember,
    toggleStaffActive,
    showToast,
  } = useStore();
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newRole, setNewRole] = useState<AdminRole>('supervisor');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit / Delete states
  const [editingStaff, setEditingStaff] = useState<AdminStaffMember | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState<AdminRole>('supervisor');
  const [editActive, setEditActive] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);

  const [deletingStaff, setDeletingStaff] = useState<AdminStaffMember | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  if (role !== 'manager') {
    return (
      <div className="max-w-lg mx-auto my-12 p-8 rounded-2xl bg-[#121216] border border-[#D4AF37]/30 text-center space-y-4">
        <Lock className="w-12 h-12 text-[#D4AF37] mx-auto" />
        <h1 className="text-xl font-bold text-[#FAF8F5]">صلاحية مقيدة بالمدير العام</h1>
        <p className="text-sm text-[#B5B0A6] leading-relaxed">
          قسم إدارة المشرفين وتعديل الصلاحيات متاح حصراً لحساب المدير العام (Manager). الحساب الحالي بصلاحية مشرف (Supervisor) ولا يمكنه إدارة الطاقم الإداري.
        </p>
      </div>
    );
  }

  const handleAssignStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) {
      showToast('يرجى إدخال البريد الإلكتروني للعضو أو العميلة المراد ترقيتها', 'error');
      return;
    }
    setIsSubmitting(true);
    try {
      const ok = await assignStaffByEmail({
        email: newEmail.trim(),
        role: newRole,
        fullName: newName.trim() || undefined,
        phone: newPhone.trim() || undefined,
      });
      if (ok) {
        setNewName('');
        setNewEmail('');
        setNewPhone('');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditModal = (member: AdminStaffMember) => {
    setEditingStaff(member);
    setEditFullName(member.fullName);
    setEditPhone(member.phone || '');
    setEditRole(member.role);
    setEditActive(member.active);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    if (!editFullName.trim()) {
      showToast('يرجى إدخال اسم العضو الإداري', 'error');
      return;
    }
    setSavingEdit(true);
    try {
      const ok = await updateStaffMember({
        staffId: editingStaff.id,
        fullName: editFullName.trim(),
        phone: editPhone.trim(),
        role: editRole,
        active: editActive,
      });
      if (ok) setEditingStaff(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingStaff) return;
    setDeletingBusy(true);
    try {
      await deleteStaffMember(deletingStaff.id);
      setDeletingStaff(null);
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">إدارة المشرفين والصلاحيات</h1>
        <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
          ترقية مستخدم مسجّل في التطبيق أو تعيين مشرف جديد بالبريد الإلكتروني مباشرة من داخل لوحة الإدارة بدون أي خطوات خارجية.
        </p>
      </div>

      {/* Permissions Matrix Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 rounded-2xl bg-[#121216] border border-[#D4AF37]/30 space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#D4AF37]">
            <Shield className="w-4 h-4" />
            <span>صلاحيات المدير العام (Manager)</span>
          </div>
          <p className="text-xs text-[#B5B0A6] leading-relaxed">
            إدارة كاملة: إضافة وتعديل وحذف المنتجات والألوان والمقاسات والتصنيفات، إعدادات المتجر وشام كاش، سجل الرقابة، وترقية المشرفين.
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#121216] border border-white/[0.08] space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#FAF8F5]">
            <Shield className="w-4 h-4 text-[#B5B0A6]" />
            <span>صلاحيات المشرف (Supervisor)</span>
          </div>
          <p className="text-xs text-[#B5B0A6] leading-relaxed">
            متابعة الطلبات، مراجعة تحويلات شام كاش، إدارة الحجوزات، والاطلاع على العملاء والمنتجات دون تعديل الأسعار أو الإعدادات الحساسة.
          </p>
        </div>
      </div>

      {/* Assign / Promote Staff Form */}
      <form
        onSubmit={handleAssignStaff}
        className="bg-[#121216] border border-white/[0.08] rounded-2xl p-5 space-y-4"
      >
        <div>
          <h2 className="text-sm font-bold text-[#D4AF37] flex items-center gap-2">
            <UserPlus className="w-4 h-4" />
            <span>ترقية حساب مسجل أو تعيين مشرف بالبريد الإلكتروني</span>
          </h2>
          <p className="text-xs text-[#7C776E] mt-1">
            إذا كان الشخص مسجلاً حساباً في التطبيق سيُربط ويفعّل فوراً، ويمكنكِ أيضاً ترقيته بضغطة زر من قسم «إدارة العملاء».
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="email"
            dir="ltr"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="البريد الإلكتروني للحساب *"
            className="h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] text-right focus:outline-none focus:border-[#D4AF37]"
          />
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="الاسم الكامل (اختياري للمسجلين)"
            className="h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
          />
          <input
            type="tel"
            dir="ltr"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            placeholder="رقم الهاتف (اختياري)"
            className="h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] text-right focus:outline-none focus:border-[#D4AF37]"
          />
          <select
            value={newRole}
            onChange={(e) => setNewRole(e.target.value as AdminRole)}
            className="h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
          >
            <option value="supervisor">مشرف (Supervisor)</option>
            <option value="manager">مدير عام (Manager)</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="min-h-[44px] px-6 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs sm:text-sm font-bold hover:bg-[#E5C76B] disabled:opacity-60"
        >
          {isSubmitting ? 'جاري التعيين...' : 'ترقية / تعيين في الفريق'}
        </button>
      </form>

      {/* Staff List */}
      <div className="bg-[#121216] border border-white/[0.08] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-[#16161B] border-b border-white/[0.08] text-xs text-[#B5B0A6]">
              <tr>
                <th className="py-3.5 px-4 font-semibold">العضو الإداري</th>
                <th className="py-3.5 px-4 font-semibold">الدور الوظيفي</th>
                <th className="py-3.5 px-4 font-semibold">ربط الحساب</th>
                <th className="py-3.5 px-4 font-semibold">الحالة</th>
                <th className="py-3.5 px-4 font-semibold">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {staff.map((m) => {
                const isSelf = Boolean(m.userId && user?.id && m.userId === user.id);
                return (
                  <tr key={m.id}>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#FAF8F5]">{m.fullName}</p>
                      <p className="text-xs text-[#7C776E]" dir="ltr">
                        {m.email}
                      </p>
                      {m.phone && (
                        <p className="text-[11px] text-[#7C776E] tabular-nums" dir="ltr">
                          {m.phone}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={m.role}
                        onChange={(e) => void updateStaffRole(m.id, e.target.value as AdminRole)}
                        aria-label={`تعديل صلاحية ${m.fullName}`}
                        className="h-9 px-2.5 rounded-lg bg-[#19191F] border border-white/10 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                      >
                        <option value="supervisor">مشرف</option>
                        <option value="manager">مدير عام</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      {m.userId ? (
                        <span className="inline-flex items-center gap-1 text-emerald-300">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{m.lastActive}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{m.lastActive}</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <span className={m.active ? 'text-emerald-400' : 'text-red-400'}>
                        {m.active ? 'مفعل' : 'موقوف'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void toggleStaffActive(m.id)}
                          className="min-h-[36px] px-3 rounded-lg bg-[#19191F] border border-white/10 text-xs text-[#FAF8F5] hover:border-[#D4AF37] whitespace-nowrap"
                        >
                          {m.active ? 'إيقاف مؤقت' : 'تفعيل'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(m)}
                          aria-label={`تعديل ${m.fullName}`}
                          className="min-h-[36px] px-2.5 rounded-lg bg-[#19191F] border border-white/15 text-[#D4AF37] text-xs font-semibold inline-flex items-center gap-1 hover:border-[#D4AF37] whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>تعديل</span>
                        </button>
                        <button
                          type="button"
                          disabled={isSelf}
                          title={isSelf ? 'لا يمكن حذف حساب المدير العام الحالي' : undefined}
                          onClick={() => setDeletingStaff(m)}
                          aria-label={`حذف ${m.fullName}`}
                          className="min-h-[36px] px-2.5 rounded-lg bg-[#19191F] border border-red-500/30 text-red-400 text-xs font-semibold inline-flex items-center gap-1 hover:bg-red-500/10 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Staff Modal */}
      {editingStaff && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`تعديل بيانات ${editingStaff.fullName}`}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveEdit}
            className="max-w-lg w-full rounded-2xl bg-[#121216] border border-[#D4AF37]/35 p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#FAF8F5]">
                تعديل بيانات العضو الإداري — {editingStaff.fullName}
              </h2>
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                aria-label="إغلاق نافذة التعديل"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#B5B0A6] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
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
                <label className="block text-[#B5B0A6] mb-1">الدور الوظيفي</label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as AdminRole)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                >
                  <option value="supervisor">مشرف (Supervisor)</option>
                  <option value="manager">مدير عام (Manager)</option>
                </select>
              </div>
              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#19191F] border border-white/[0.08] cursor-pointer text-xs text-[#FAF8F5]">
                <input
                  type="checkbox"
                  checked={editActive}
                  onChange={(e) => setEditActive(e.target.checked)}
                  className="w-4 h-4 accent-[#D4AF37]"
                />
                <span>الحساب الإداري مفعل</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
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

      {/* Delete Staff Confirmation */}
      <ConfirmDeleteModal
        open={Boolean(deletingStaff)}
        title={`حذف العضو الإداري ${deletingStaff?.fullName || ''}`}
        description="سيتم سحب الصلاحيات الإدارية وإزالة العضو من فريق الإدارة نهائياً (يبقى حسابه كعميل عادي فقط)."
        loading={deletingBusy}
        onCancel={() => setDeletingStaff(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};

