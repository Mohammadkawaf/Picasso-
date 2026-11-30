import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Lock, Shield, UserPlus } from 'lucide-react';
import { AdminRole } from '../../types';
import { useStore } from '../../context/StoreContext';

export const AdminStaffPage: React.FC = () => {
  const { role } = useOutletContext<{ role: AdminRole }>();
  const { staffMembers: staff, addStaffMember, toggleStaffActive, showToast } = useStore();
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newRole, setNewRole] = useState<AdminRole>('supervisor');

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

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim()) {
      showToast('يرجى إدخال الاسم والبريد الإلكتروني للمشرف', 'error');
      return;
    }
    await addStaffMember({
      fullName: newName.trim(),
      email: newEmail.trim(),
      phone: newPhone.trim() || '—',
      role: newRole,
    });
    setNewName('');
    setNewEmail('');
    setNewPhone('');
  };

  const toggleActive = (id: string) => {
    void toggleStaffActive(id);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">إدارة المشرفين والصلاحيات</h1>
        <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
          التمييز الواضح بين صلاحيات المدير العام (إدارة كاملة) والمشرف (متابعة الطلبات والحجوزات).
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
            إضافة وحذف وتعديل المنتجات والأسعار، إدارة التصنيفات، تعديل المخزون، إدارة الطلبات والحجوزات، وإضافة أو تعطيل المشرفين.
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#121216] border border-white/[0.08] space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#FAF8F5]">
            <Shield className="w-4 h-4 text-[#B5B0A6]" />
            <span>صلاحيات المشرف (Supervisor)</span>
          </div>
          <p className="text-xs text-[#B5B0A6] leading-relaxed">
            استعراض المنتجات والمخزون، تحديث حالات الطلبات والحجوزات، ومتابعة بيانات العملاء دون صلاحية حذف المنتجات أو إدارة المشرفين.
          </p>
        </div>
      </div>

      {/* Add Staff Form */}
      <form
        onSubmit={handleAddStaff}
        className="bg-[#121216] border border-white/[0.08] rounded-2xl p-5 space-y-4"
      >
        <h2 className="text-sm font-bold text-[#D4AF37] flex items-center gap-2">
          <UserPlus className="w-4 h-4" />
          <span>إضافة عضو إداري جديد</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="الاسم الكامل *"
            className="h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
          />
          <input
            type="email"
            dir="ltr"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="email@picasso-store.sy *"
            className="h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] text-right focus:outline-none focus:border-[#D4AF37]"
          />
          <input
            type="tel"
            dir="ltr"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            placeholder="رقم الهاتف"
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
          className="min-h-[44px] px-6 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs sm:text-sm font-bold hover:bg-[#E5C76B]"
        >
          إضافة إلى الطاقم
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
                <th className="py-3.5 px-4 font-semibold">آخر نشاط</th>
                <th className="py-3.5 px-4 font-semibold">الحالة</th>
                <th className="py-3.5 px-4 font-semibold">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {staff.map((m) => (
                <tr key={m.id}>
                  <td className="py-3.5 px-4">
                    <p className="font-medium text-[#FAF8F5]">{m.fullName}</p>
                    <p className="text-xs text-[#7C776E]" dir="ltr">
                      {m.email}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 text-xs font-semibold">
                    <span className={m.role === 'manager' ? 'text-[#D4AF37]' : 'text-[#B5B0A6]'}>
                      {m.role === 'manager' ? 'مدير عام' : 'مشرف'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#B5B0A6]">{m.lastActive}</td>
                  <td className="py-3.5 px-4 text-xs">
                    <span className={m.active ? 'text-emerald-400' : 'text-red-400'}>
                      {m.active ? 'مفعل' : 'موقوف'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => toggleActive(m.id)}
                      className="min-h-[36px] px-3 rounded-lg bg-[#19191F] border border-white/10 text-xs text-[#FAF8F5] hover:border-[#D4AF37]"
                    >
                      {m.active ? 'إيقاف مؤقت' : 'تفعيل'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
