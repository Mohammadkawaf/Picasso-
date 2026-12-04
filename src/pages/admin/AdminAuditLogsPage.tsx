import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { History, Lock, Search } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { AdminRole } from '../../types';

const ACTION_LABELS: Record<string, string> = {
  create_product: 'إضافة منتج جديد',
  update_product: 'تعديل بيانات منتج',
  assign_staff: 'ترقية / تعيين عضو إداري',
  update_staff_role: 'تعديل صلاحية عضو إداري',
  update_variant_stock: 'تعديل مخزون مقاس/لون',
  add_product_color: 'إضافة لون لمنتج',
  review_transfer_approve: 'اعتماد إثبات تحويل شام كاش',
  review_transfer_reject: 'رفض إثبات تحويل شام كاش',
  update_order_status: 'تغيير حالة طلب',
  update_reservation_status: 'تغيير حالة حجز',
};

const ENTITY_LABELS: Record<string, string> = {
  product: 'منتج',
  product_variant: 'مخزون متغير',
  staff: 'طاقم الإدارة',
  transfer_proof: 'إثبات تحويل',
  order: 'طلب شراء',
  reservation: 'حجز',
};

export const AdminAuditLogsPage: React.FC = () => {
  const { role } = useOutletContext<{ role: AdminRole }>();
  const { auditLogs } = useStore();
  const [query, setQuery] = useState('');

  if (role !== 'manager') {
    return (
      <div className="max-w-lg mx-auto my-12 p-8 rounded-2xl bg-[#121216] border border-[#D4AF37]/30 text-center space-y-4">
        <Lock className="w-12 h-12 text-[#D4AF37] mx-auto" />
        <h1 className="text-xl font-bold text-[#FAF8F5]">سجل الرقابة للمدير العام فقط</h1>
        <p className="text-sm text-[#B5B0A6] leading-relaxed">
          الاطلاع على سجل العمليات الإدارية والتعديلات الحساسة متاح حصراً لحساب المدير العام.
        </p>
      </div>
    );
  }

  const q = query.trim().toLowerCase();
  const filtered = q
    ? auditLogs.filter(
        (log) =>
          log.action.toLowerCase().includes(q) ||
          (ACTION_LABELS[log.action] || '').toLowerCase().includes(q) ||
          log.entityId.toLowerCase().includes(q) ||
          JSON.stringify(log.newData || {}).toLowerCase().includes(q)
      )
    : auditLogs;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">سجل الرقابة الإدارية</h1>
        <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
          توثيق تلقائي للعمليات الحساسة مثل مراجعة التحويلات وتعديل الطلبات والمخزون وترقية المشرفين.
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#7C776E] absolute right-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ابحثي بالإجراء أو رقم المرجع..."
          className="w-full h-11 pr-10 pl-4 rounded-xl bg-[#121216] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
        />
      </div>

      <div className="bg-[#121216] border border-white/[0.08] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-[#16161B] border-b border-white/[0.08] text-xs text-[#B5B0A6]">
              <tr>
                <th className="py-3.5 px-4 font-semibold">التاريخ والوقت</th>
                <th className="py-3.5 px-4 font-semibold">المنفّذ</th>
                <th className="py-3.5 px-4 font-semibold">الإجراء</th>
                <th className="py-3.5 px-4 font-semibold">العنصر</th>
                <th className="py-3.5 px-4 font-semibold">التفاصيل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-xs text-[#7C776E]">
                    <div className="flex flex-col items-center gap-2">
                      <History className="w-6 h-6 text-[#7C776E]" />
                      <span>لا توجد سجلات رقابة مطابقة حالياً.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="py-3.5 px-4 text-xs text-[#B5B0A6] tabular-nums whitespace-nowrap" dir="ltr">
                      {log.createdAt}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <span
                        className={`px-2 py-0.5 rounded-md font-semibold ${
                          log.actorRole === 'manager'
                            ? 'bg-[#D4AF37]/15 text-[#D4AF37]'
                            : 'bg-white/[0.06] text-[#FAF8F5]'
                        }`}
                      >
                        {log.actorRole === 'manager'
                          ? 'مدير عام'
                          : log.actorRole === 'supervisor'
                          ? 'مشرف'
                          : 'النظام'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-[#FAF8F5]">
                      {ACTION_LABELS[log.action] || log.action}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#B5B0A6]">
                      <span>{ENTITY_LABELS[log.entityType] || log.entityType}</span>
                    </td>
                    <td className="py-3.5 px-4 text-[11px] text-[#7C776E] max-w-xs truncate" dir="ltr">
                      {log.newData ? JSON.stringify(log.newData) : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
