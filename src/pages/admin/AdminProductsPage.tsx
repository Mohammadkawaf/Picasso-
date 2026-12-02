import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, Trash2, ImagePlus, Lock, Search, Pencil, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { AdminRole, Product } from '../../types';
import { formatSYP } from '../../utils/currency';
import { SHOE_SIZES } from '../../data/categories';
import { SafeImage } from '../../components/common/SafeImage';

export const AdminProductsPage: React.FC = () => {
  const { role } = useOutletContext<{ role: AdminRole }>();
  const { products, categories, addProduct, updateProduct, deleteProduct, showToast } = useStore();

  const [query, setQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  // Add Product Form State (including Android WebView gallery upload)
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('10');
  const [description, setDescription] = useState('');
  const [previewImage, setPreviewImage] = useState('');

  // Edit Product State (Manager only)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategoryId, setEditCategoryId] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editOldPrice, setEditOldPrice] = useState('');
  const [editMaterial, setEditMaterial] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editImage, setEditImage] = useState('');

  const isManager = role === 'manager';

  const filtered = products.filter(
    (p) =>
      p.name.toLowerCase().includes(query.trim().toLowerCase()) ||
      p.sku.toLowerCase().includes(query.trim().toLowerCase())
  );

  const handleGalleryUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    onLoad: (dataUrl: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('يرجى اختيار ملف صورة صالح من معرض الصور', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onLoad(reader.result);
        showToast('تم تحميل معاينة الصورة بنجاح', 'success');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isManager) {
      showToast('إضافة المنتجات محصورة بصلاحية المدير العام', 'error');
      return;
    }
    const cat = categories.find((c) => c.id === categoryId) || categories[0];
    const numericPrice = Number(price);
    const numericStock = Number(stock);

    if (!name.trim() || !numericPrice || numericPrice <= 0) {
      showToast('يرجى إدخال اسم المنتج وسعر صحيح بالليرة السورية', 'error');
      return;
    }

    const fallbackImage =
      cat.group === 'shoes'
        ? '/src/assets/images/shoes_heels_gold_1795970662737.jpg'
        : '/src/assets/images/bags_handbag_noir_1795970665752.jpg';

    const newProduct: Product = {
      id: `pic-${Date.now()}`,
      sku: `PIC-${Math.floor(100 + Math.random() * 899)}`,
      name: name.trim(),
      description: description.trim() || 'تصميم فاخر من مجموعة بيكاسو الجديدة.',
      price: numericPrice,
      images: [previewImage || fallbackImage],
      categoryId: cat.id,
      categorySlug: cat.slug,
      categoryName: cat.name,
      group: cat.group,
      colors: [{ id: 'c-black', name: 'أسود ملكي', hex: '#141416' }],
      sizes: cat.group === 'shoes' ? SHOE_SIZES : undefined,
      stock: Number.isNaN(numericStock) ? 10 : numericStock,
      isNew: true,
    };

    await addProduct(newProduct);
    setName('');
    setPrice('');
    setStock('10');
    setDescription('');
    setPreviewImage('');
    setShowAddForm(false);
  };

  const startEditProduct = (product: Product) => {
    setEditingProduct(product);
    setEditName(product.name);
    setEditCategoryId(product.categoryId);
    setEditPrice(String(product.price));
    setEditOldPrice(product.oldPrice ? String(product.oldPrice) : '');
    setEditMaterial(product.material || '');
    setEditDescription(product.description);
    setEditImage(product.images[0] || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isManager || !editingProduct) return;
    const numericPrice = Number(editPrice);
    if (!editName.trim() || !numericPrice || numericPrice <= 0) {
      showToast('يرجى إدخال اسم المنتج وسعر صحيح بالليرة السورية', 'error');
      return;
    }
    const cat =
      categories.find((c) => c.id === editCategoryId) ||
      categories.find((c) => c.id === editingProduct.categoryId);

    const updatedImages = editImage
      ? [editImage, ...editingProduct.images.filter((img) => img !== editImage)]
      : editingProduct.images;

    await updateProduct({
      ...editingProduct,
      name: editName.trim(),
      categoryId: cat?.id || editingProduct.categoryId,
      categorySlug: cat?.slug || editingProduct.categorySlug,
      categoryName: cat?.name || editingProduct.categoryName,
      group: cat?.group || editingProduct.group,
      price: numericPrice,
      oldPrice: editOldPrice.trim() ? Number(editOldPrice) : undefined,
      material: editMaterial.trim() || undefined,
      description: editDescription.trim() || editingProduct.description,
      images: updatedImages,
    });
    setEditingProduct(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">إدارة المنتجات</h1>
          <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
            استعراض وإضافة وتعديل المنتجات مع دعم رفع الصور المتوافق مع معرض صور Android WebView.
          </p>
        </div>

        {isManager ? (
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs sm:text-sm font-bold hover:bg-[#E5C76B] transition-colors self-start"
          >
            <Plus className="w-4 h-4" />
            <span>{showAddForm ? 'إلغاء الإضافة' : 'إضافة منتج جديد'}</span>
          </button>
        ) : (
          <div className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl bg-[#121216] border border-white/10 text-xs text-[#B5B0A6]">
            <Lock className="w-4 h-4 text-[#D4AF37]" />
            <span>إضافة أو تعديل أو حذف المنتجات متاحة للمدير العام فقط</span>
          </div>
        )}
      </div>

      {/* Add Product Form (Manager Only) */}
      {showAddForm && isManager && (
        <form
          onSubmit={handleCreateProduct}
          className="bg-[#121216] border border-[#D4AF37]/30 rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-[#D4AF37]">بيانات المنتج الجديد</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs text-[#B5B0A6]">اسم المنتج *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: حذاء كعب كلاسيكي بلمسة ذهبية"
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#B5B0A6]">التصنيف</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.groupLabel} — {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#B5B0A6]">السعر (SYP) *</label>
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="1500000"
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] tabular-nums focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs text-[#B5B0A6]">وصف المنتج</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="وصف الخامة والتصميم..."
                className="w-full p-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs text-[#B5B0A6]">
                صورة المنتج (متوافق مع معرض Android)
              </label>
              <label className="flex flex-col items-center justify-center gap-2 min-h-[96px] p-3 rounded-xl border border-dashed border-[#D4AF37]/40 bg-[#19191F] cursor-pointer hover:border-[#D4AF37]">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleGalleryUpload(e, setPreviewImage)}
                  className="sr-only"
                />
                {previewImage ? (
                  <img
                    src={previewImage}
                    alt="معاينة الصورة"
                    className="h-20 w-full object-cover rounded-lg"
                  />
                ) : (
                  <>
                    <ImagePlus className="w-6 h-6 text-[#D4AF37]" />
                    <span className="text-xs text-[#B5B0A6]">اختيار صورة من المعرض</span>
                  </>
                )}
              </label>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 pt-2">
            <div className="flex items-center gap-2">
              <label className="text-xs text-[#B5B0A6]">الكمية الأولية:</label>
              <input
                type="number"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-24 h-10 px-3 rounded-lg bg-[#19191F] border border-white/10 text-sm tabular-nums text-[#FAF8F5]"
              />
            </div>

            <button
              type="submit"
              className="min-h-[44px] px-6 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold hover:bg-[#E5C76B]"
            >
              حفظ المنتج
            </button>
          </div>
        </form>
      )}

      {/* Edit Product Form (Manager Only) */}
      {editingProduct && isManager && (
        <form
          onSubmit={handleSaveEdit}
          className="bg-[#121216] border border-[#D4AF37]/45 rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#D4AF37]">
              تعديل بيانات المنتج: {editingProduct.name}
            </h2>
            <button
              type="button"
              onClick={() => setEditingProduct(null)}
              aria-label="إغلاق نموذج التعديل"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#B5B0A6] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs text-[#B5B0A6]">اسم المنتج *</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#B5B0A6]">التصنيف</label>
              <select
                value={editCategoryId}
                onChange={(e) => setEditCategoryId(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.groupLabel} — {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#B5B0A6]">السعر (SYP) *</label>
              <input
                type="number"
                value={editPrice}
                onChange={(e) => setEditPrice(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] tabular-nums focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#B5B0A6]">السعر قبل الخصم (اختياري)</label>
              <input
                type="number"
                value={editOldPrice}
                onChange={(e) => setEditOldPrice(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] tabular-nums focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs text-[#B5B0A6]">الخامة</label>
              <input
                type="text"
                value={editMaterial}
                onChange={(e) => setEditMaterial(e.target.value)}
                placeholder="مثال: جلد طبيعي فاخر"
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs text-[#B5B0A6]">وصف المنتج</label>
              <textarea
                rows={3}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full p-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs text-[#B5B0A6]">تحديث الصورة الرئيسية</label>
              <label className="flex flex-col items-center justify-center gap-2 min-h-[96px] p-3 rounded-xl border border-dashed border-[#D4AF37]/40 bg-[#19191F] cursor-pointer hover:border-[#D4AF37]">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleGalleryUpload(e, setEditImage)}
                  className="sr-only"
                />
                {editImage ? (
                  <img
                    src={editImage}
                    alt="معاينة الصورة المحدّثة"
                    className="h-20 w-full object-cover rounded-lg"
                  />
                ) : (
                  <>
                    <ImagePlus className="w-6 h-6 text-[#D4AF37]" />
                    <span className="text-xs text-[#B5B0A6]">تغيير الصورة من المعرض</span>
                  </>
                )}
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEditingProduct(null)}
              className="min-h-[44px] px-5 rounded-xl bg-[#19191F] border border-white/10 text-xs text-[#B5B0A6]"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-6 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold hover:bg-[#E5C76B]"
            >
              حفظ التعديلات
            </button>
          </div>
        </form>
      )}

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#7C776E] absolute right-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="بحث باسم المنتج أو الرمز..."
          className="w-full h-11 pr-10 pl-4 rounded-xl bg-[#121216] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
        />
      </div>

      {/* Products Table */}
      <div className="bg-[#121216] border border-white/[0.08] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-[#16161B] border-b border-white/[0.08] text-xs text-[#B5B0A6]">
              <tr>
                <th className="py-3.5 px-4 font-semibold">المنتج</th>
                <th className="py-3.5 px-4 font-semibold">التصنيف</th>
                <th className="py-3.5 px-4 font-semibold">السعر (SYP)</th>
                <th className="py-3.5 px-4 font-semibold">المخزون</th>
                <th className="py-3.5 px-4 font-semibold">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-10 rounded-lg overflow-hidden bg-[#19191F] shrink-0">
                        <SafeImage
                          src={p.images[0]}
                          alt={p.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-[#FAF8F5] truncate max-w-[220px]">
                          {p.name}
                        </p>
                        <p className="text-[11px] text-[#7C776E] tabular-nums" dir="ltr">
                          {p.sku}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#B5B0A6] whitespace-nowrap">
                    {p.categoryName}
                  </td>
                  <td className="py-3 px-4 text-xs font-bold text-[#D4AF37] tabular-nums whitespace-nowrap">
                    {formatSYP(p.price)}
                  </td>
                  <td className="py-3 px-4 text-xs tabular-nums whitespace-nowrap">
                    <span className={p.stock <= 5 ? 'text-amber-300 font-bold' : 'text-emerald-400'}>
                      {p.stock} قطعة
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    {isManager ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditProduct(p)}
                          aria-label={`تعديل ${p.name}`}
                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#B5B0A6] hover:text-[#D4AF37] hover:bg-[#D4AF37]/10 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteProduct(p.id)}
                          aria-label={`حذف ${p.name}`}
                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#7C776E] hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-[#7C776E]">للعرض فقط</span>
                    )}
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

