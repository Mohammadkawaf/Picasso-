import React, { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { FolderTree, ArrowLeft, Plus, Pencil, Eye, EyeOff, Trash2, X, Check } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { AdminRole, Category } from '../../types';
import { productBelongsToCategory } from '../../utils/productCategories';

export const AdminCategoriesPage: React.FC = () => {
  const { role } = useOutletContext<{ role: AdminRole }>();
  const { allCategories, products, saveCategory, deleteCategory, showToast } = useStore();
  const canManageCategories = role === 'manager' || role === 'supervisor';

  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [group, setGroup] = useState<'shoes' | 'bags'>('shoes');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState(String(allCategories.length + 1));

  // Inline Edit State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editGroup, setEditGroup] = useState<'shoes' | 'bags'>('shoes');
  const [editDescription, setEditDescription] = useState('');
  const [editSortOrder, setEditSortOrder] = useState('1');
  const [editActive, setEditActive] = useState(true);

  const shoes = allCategories.filter((c) => c.group === 'shoes');
  const bags = allCategories.filter((c) => c.group === 'bags');

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageCategories) return;
    if (!name.trim()) {
      showToast('يرجى إدخال اسم التصنيف', 'error');
      return;
    }
    await saveCategory({
      name: name.trim(),
      group,
      description: description.trim() || 'مجموعة مختارة من تصاميم بيكاسو.',
      sortOrder: Math.max(1, Number(sortOrder) || 1),
      isActive: true,
    });
    setName('');
    setDescription('');
    setShowAddForm(false);
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditGroup(cat.group);
    setEditDescription(cat.description);
    setEditSortOrder(String(cat.sortOrder ?? 1));
    setEditActive(cat.isActive !== false);
  };

  const handleSaveEdit = async (cat: Category) => {
    if (!canManageCategories) return;
    if (!editName.trim()) {
      showToast('يرجى إدخال اسم التصنيف', 'error');
      return;
    }
    await saveCategory({
      id: cat.id,
      name: editName.trim(),
      group: editGroup,
      description: editDescription.trim(),
      sortOrder: Math.max(1, Number(editSortOrder) || 1),
      isActive: editActive,
    });
    setEditingId(null);
  };

  const toggleActive = async (cat: Category) => {
    if (!canManageCategories) return;
    await saveCategory({
      id: cat.id,
      name: cat.name,
      group: cat.group,
      description: cat.description,
      sortOrder: cat.sortOrder ?? 1,
      isActive: cat.isActive === false,
    });
  };

  const renderGroup = (title: string, items: Category[]) => (
    <div className="bg-[#121216] border border-white/[0.08] rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
        <div className="flex items-center gap-2">
          <FolderTree className="w-4 h-4 text-[#D4AF37]" />
          <h2 className="text-base font-bold text-[#FAF8F5]">
            {title} ({items.length})
          </h2>
        </div>
      </div>

      <div className="divide-y divide-white/[0.06]">
        {items.map((cat) => {
          const count = products.filter((p) => productBelongsToCategory(p, cat)).length;
          const isEditing = editingId === cat.id;
          const isActive = cat.isActive !== false;

          if (isEditing && canManageCategories) {
            return (
              <div key={cat.id} className="py-4 space-y-3 bg-[#19191F]/60 rounded-xl p-3 my-2">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="اسم التصنيف"
                    className="h-10 px-3 rounded-lg bg-[#121216] border border-white/10 text-xs text-[#FAF8F5]"
                  />
                  <select
                    value={editGroup}
                    onChange={(e) => setEditGroup(e.target.value as 'shoes' | 'bags')}
                    className="h-10 px-3 rounded-lg bg-[#121216] border border-white/10 text-xs text-[#FAF8F5]"
                  >
                    <option value="shoes">الأحذية</option>
                    <option value="bags">الحقائب</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={editSortOrder}
                    onChange={(e) => setEditSortOrder(e.target.value)}
                    placeholder="الترتيب"
                    className="h-10 px-3 rounded-lg bg-[#121216] border border-white/10 text-xs text-[#FAF8F5] tabular-nums"
                  />
                </div>
                <input
                  type="text"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="وصف التصنيف"
                  className="w-full h-10 px-3 rounded-lg bg-[#121216] border border-white/10 text-xs text-[#FAF8F5]"
                />
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs text-[#B5B0A6] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editActive}
                      onChange={(e) => setEditActive(e.target.checked)}
                    />
                    <span>مفعّل وظاهر في المتجر</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="min-h-[34px] px-3 rounded-lg bg-[#121216] border border-white/10 text-xs text-[#B5B0A6] inline-flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>إلغاء</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(cat)}
                      className="min-h-[34px] px-3.5 rounded-lg bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>حفظ</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div key={cat.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-[#FAF8F5]">{cat.name}</p>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                      isActive
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-zinc-500/20 text-zinc-300'
                    }`}
                  >
                    {isActive ? 'مفعل' : 'مخفي'}
                  </span>
                </div>
                <p className="text-xs text-[#B5B0A6] line-clamp-1 mt-0.5">{cat.description}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-medium text-[#D4AF37] tabular-nums">
                  {count} منتجات
                </span>
                {canManageCategories && (
                  <>
                    <button
                      type="button"
                      onClick={() => startEdit(cat)}
                      aria-label={`تعديل ${cat.name}`}
                      className="min-h-[34px] min-w-[34px] rounded-lg bg-[#19191F] border border-white/10 text-[#B5B0A6] hover:text-[#D4AF37] flex items-center justify-center"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleActive(cat)}
                      aria-label={isActive ? `إخفاء ${cat.name}` : `تفعيل ${cat.name}`}
                      title={isActive ? 'إخفاء من المتجر' : 'إظهار في المتجر'}
                      className="min-h-[34px] px-2.5 rounded-lg bg-[#19191F] border border-white/10 text-xs text-[#B5B0A6] hover:text-[#D4AF37] inline-flex items-center gap-1"
                    >
                      {isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{isActive ? 'إخفاء' : 'تفعيل'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteCategory(cat.id)}
                      aria-label={`حذف ${cat.name}`}
                      title="حذف التصنيف"
                      className="min-h-[34px] min-w-[34px] rounded-lg bg-[#19191F] border border-white/10 text-[#7C776E] hover:text-red-400 hover:border-red-500/30 flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
                <Link
                  to={`/category/${cat.slug}`}
                  className="min-h-[34px] px-3 rounded-lg bg-[#19191F] border border-white/10 text-xs text-[#FAF8F5] inline-flex items-center gap-1 hover:border-[#D4AF37]"
                >
                  <span>معاينة</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">إدارة التصنيفات</h1>
          <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
            إضافة وتعديل وترتيب وإظهار أو إخفاء تصنيفات الأحذية والحقائب النسائية في متجر بيكاسو.
          </p>
        </div>

        {canManageCategories && (
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs sm:text-sm font-bold hover:bg-[#E5C76B] transition-colors self-start"
          >
            <Plus className="w-4 h-4" />
            <span>{showAddForm ? 'إلغاء الإضافة' : 'إضافة تصنيف جديد'}</span>
          </button>
        )}
      </div>

      {showAddForm && canManageCategories && (
        <form
          onSubmit={handleCreateCategory}
          className="bg-[#121216] border border-[#D4AF37]/30 rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-sm font-bold text-[#D4AF37]">إضافة تصنيف جديد</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs text-[#B5B0A6]">اسم التصنيف *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: أحذية السهرة الفاخرة"
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs text-[#B5B0A6]">القسم</label>
              <select
                value={group}
                onChange={(e) => setGroup(e.target.value as 'shoes' | 'bags')}
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              >
                <option value="shoes">الأحذية النسائية</option>
                <option value="bags">الحقائب النسائية</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs text-[#B5B0A6]">ترتيب الظهور</label>
              <input
                type="number"
                min={1}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] tabular-nums focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs text-[#B5B0A6]">وصف التصنيف</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="وصف مختصر للتصنيف..."
              className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="min-h-[42px] px-6 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold hover:bg-[#E5C76B]"
            >
              حفظ التصنيف
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {renderGroup('تصنيفات الأحذية', shoes)}
        {renderGroup('تصنيفات الحقائب', bags)}
      </div>
    </div>
  );
};
