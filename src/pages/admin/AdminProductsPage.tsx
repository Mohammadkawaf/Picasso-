import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Trash2,
  ImagePlus,
  Search,
  Pencil,
  X,
  Palette,
  Images,
  Grid3X3,
  Ruler,
  Save,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { AdminRole, Product } from '../../types';
import { formatSYP } from '../../utils/currency';
import { SHOE_SIZES } from '../../data/categories';
import { SafeImage } from '../../components/common/SafeImage';
import { compressImageFile } from '../../utils/imageCompression';
import {
  getProductAdditionalCategories,
  getUniqueAdditionalCategoryIds,
} from '../../utils/productCategories';

const COLOR_PRESETS = [
  { name: 'أسود ملكي', hex: '#141416' },
  { name: 'بيج ناعم', hex: '#D8C3A5' },
  { name: 'ذهبي شامبين', hex: '#D4AF37' },
  { name: 'نبيذي', hex: '#6E1E2B' },
  { name: 'أبيض لؤلؤي', hex: '#F3EFE6' },
  { name: 'بني كاكاو', hex: '#5C3A28' },
];

export const AdminProductsPage: React.FC = () => {
  const { role } = useOutletContext<{ role: AdminRole }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    products,
    categories,
    createProductMatrix,
    updateProduct,
    saveProductVariants,
    deleteProduct,
    addProductColor,
    addProductImage,
    updateProductImageMeta,
    deleteProductImage,
    showToast,
  } = useStore();

  const [query, setQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  // 30-Second Matrix Product Builder State
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [additionalCategoryIds, setAdditionalCategoryIds] = useState<string[]>([]);
  const [price, setPrice] = useState('');
  const [oldPrice, setOldPrice] = useState('');
  const [material, setMaterial] = useState('');
  const [description, setDescription] = useState('');
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [previewImages, setPreviewImages] = useState<
    Array<{ url: string; colorIndex: number | null }>
  >([]);

  const [matrixColors, setMatrixColors] = useState<Array<{ name: string; hex: string }>>([
    { name: 'أسود ملكي', hex: '#141416' },
  ]);
  const [customColorName, setCustomColorName] = useState('');
  const [customColorHex, setCustomColorHex] = useState('#D4AF37');
  const [bulkQty, setBulkQty] = useState('5');
  const [matrixQuantities, setMatrixQuantities] = useState<Record<string, number>>({});

  // Edit Product State (Manager + Supervisor)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategoryId, setEditCategoryId] = useState('');
  const [editAdditionalCategoryIds, setEditAdditionalCategoryIds] = useState<string[]>([]);
  const [editPrice, setEditPrice] = useState('');
  const [editOldPrice, setEditOldPrice] = useState('');
  const [editMaterial, setEditMaterial] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editIsBestSeller, setEditIsBestSeller] = useState(false);
  const [editImage, setEditImage] = useState('');

  // Edit Existing Sizes & Stock Matrix State
  const [editSizesList, setEditSizesList] = useState<string[]>([]);
  const [editMatrixQuantities, setEditMatrixQuantities] = useState<Record<string, number>>({});
  const [customEditSize, setCustomEditSize] = useState('');
  const [editBulkQty, setEditBulkQty] = useState('5');
  const [isSavingVariants, setIsSavingVariants] = useState(false);

  // Extra gallery image + new color inside Edit view
  const [extraImageUrl, setExtraImageUrl] = useState('');
  const [extraImageColorId, setExtraImageColorId] = useState('');
  const [extraImagePrimary, setExtraImagePrimary] = useState(false);

  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#D4AF37');
  const [newColorImage, setNewColorImage] = useState('');
  const [newColorInitialStock, setNewColorInitialStock] = useState('5');

  const canManageProducts = role === 'manager' || role === 'supervisor';
  const canEditProduct = canManageProducts;

  const selectedCat = useMemo(
    () => categories.find((c) => c.id === categoryId) || categories[0],
    [categories, categoryId]
  );
  const matrixHasSizes = selectedCat?.group === 'shoes';

  const liveEditingProduct = useMemo(() => {
    if (!editingProduct) return null;
    return products.find((p) => p.id === editingProduct.id) || editingProduct;
  }, [editingProduct, products]);

  const filtered = products.filter(
    (p) =>
      p.name.toLowerCase().includes(query.trim().toLowerCase()) ||
      p.sku.toLowerCase().includes(query.trim().toLowerCase())
  );

  const handleGalleryUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    onLoad: (dataUrl: string) => void
  ) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        showToast('يرجى اختيار ملف صورة صالح من المعرض', 'error');
        continue;
      }
      try {
        const compressed = await compressImageFile(file, { maxDimension: 1280, quality: 0.82 });
        onLoad(compressed.dataUrl);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر ضغط الصورة المختارة', 'error');
      }
    }
    showToast('تم ضغط الصور وتحميل المعاينة بنجاح', 'success');
  };

  const getCellKey = (colorIdx: number, sizeLabel?: string) => `${colorIdx}::${sizeLabel || 'std'}`;

  const getCellStock = (colorIdx: number, sizeLabel?: string) => {
    const key = getCellKey(colorIdx, sizeLabel);
    if (matrixQuantities[key] !== undefined) return matrixQuantities[key];
    return Math.max(0, Number(bulkQty) || 0);
  };

  const handleFillAllMatrix = () => {
    const val = Math.max(0, Math.floor(Number(bulkQty) || 0));
    const next: Record<string, number> = {};
    matrixColors.forEach((_, cIdx) => {
      if (matrixHasSizes) {
        SHOE_SIZES.forEach((sz) => {
          next[getCellKey(cIdx, sz)] = val;
        });
      } else {
        next[getCellKey(cIdx)] = val;
      }
    });
    setMatrixQuantities(next);
    showToast(`تمت تعبئة كافة الخانات بالكمية (${val})`, 'success');
  };

  const handleAddBuilderColor = (preset?: { name: string; hex: string }) => {
    const targetName = preset ? preset.name : customColorName.trim();
    const targetHex = preset ? preset.hex : customColorHex;
    if (!targetName) {
      showToast('يرجى كتابة اسم اللون', 'error');
      return;
    }
    if (matrixColors.some((c) => c.name === targetName)) {
      showToast('هذا اللون مضاف مسبقاً', 'info');
      return;
    }
    setMatrixColors((prev) => [...prev, { name: targetName, hex: targetHex }]);
    if (!preset) {
      setCustomColorName('');
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageProducts) {
      showToast('إضافة المنتجات متاحة للإدارة والمشرفين فقط', 'error');
      return;
    }
    const cat = selectedCat;
    const numericPrice = Number(price);
    const numericOldPrice = oldPrice.trim() ? Number(oldPrice) : undefined;

    if (!name.trim() || !numericPrice || numericPrice <= 0) {
      showToast('يرجى إدخال اسم المنتج وسعر صحيح بالليرة السورية', 'error');
      return;
    }
    if (matrixColors.length === 0) {
      showToast('يرجى إضافة لون واحد على الأقل للمنتج', 'error');
      return;
    }

    const fallbackImage =
      cat.group === 'shoes'
        ? '/src/assets/images/shoes_heels_gold_1795970662737.jpg'
        : '/src/assets/images/bags_handbag_noir_1795970665752.jpg';

    const finalImages =
      previewImages.length > 0 ? previewImages.map((img) => img.url) : [fallbackImage];
    const finalImageColorIndices =
      previewImages.length > 0 ? previewImages.map((img) => img.colorIndex) : [null];

    const matrixEntries: Array<{ colorIndex: number; sizeLabel?: string; stockQuantity: number }> =
      [];
    matrixColors.forEach((_, cIdx) => {
      if (matrixHasSizes) {
        SHOE_SIZES.forEach((sz) => {
          matrixEntries.push({
            colorIndex: cIdx,
            sizeLabel: sz,
            stockQuantity: getCellStock(cIdx, sz),
          });
        });
      } else {
        matrixEntries.push({
          colorIndex: cIdx,
          stockQuantity: getCellStock(cIdx),
        });
      }
    });

    setIsCreating(true);
    try {
      const ok = await createProductMatrix({
        sku: `PIC-${Math.floor(100 + Math.random() * 899)}`,
        categoryId: cat.id,
        additionalCategoryIds: getUniqueAdditionalCategoryIds(cat.id, additionalCategoryIds),
        name: name.trim(),
        description: description.trim() || 'تصميم فاخر من مجموعة بيكاسو الجديدة.',
        price: numericPrice,
        oldPrice: numericOldPrice,
        material: material.trim() || undefined,
        images: finalImages,
        imageColorIndices: finalImageColorIndices,
        colors: matrixColors,
        sizes: matrixHasSizes ? SHOE_SIZES : undefined,
        isBestSeller,
        matrix: matrixEntries,
      });

      if (ok) {
        setName('');
        setPrice('');
        setOldPrice('');
        setMaterial('');
        setDescription('');
        setIsBestSeller(false);
        setPreviewImages([]);
        setMatrixColors([{ name: 'أسود ملكي', hex: '#141416' }]);
        setMatrixQuantities({});
        setBulkQty('5');
        setAdditionalCategoryIds([]);
        setShowAddForm(false);
      }
    } finally {
      setIsCreating(false);
    }
  };

  const getEditVariantKey = (colorId: string, sizeLabel?: string) =>
    `${colorId}::${sizeLabel || 'std'}`;

  const hydrateEditMatrixFromProduct = useCallback((product: Product) => {
    const sizeSet = new Set<string>(product.sizes || []);
    (product.variants || []).forEach((v) => {
      if (v.sizeLabel) sizeSet.add(v.sizeLabel);
    });
    const sortedSizes = Array.from(sizeSet).sort(
      (a, b) => Number(a) - Number(b) || a.localeCompare(b)
    );
    const nextMap: Record<string, number> = {};
    (product.variants || []).forEach((v) => {
      nextMap[getEditVariantKey(v.colorId, v.sizeLabel || undefined)] = v.stockQuantity;
    });
    setEditSizesList(sortedSizes);
    setEditMatrixQuantities(nextMap);
  }, []);

  const startEditProduct = useCallback(
    (product: Product) => {
      setEditingProduct(product);
      setEditName(product.name);
      setEditCategoryId(product.categoryId);
      setEditAdditionalCategoryIds(
        getUniqueAdditionalCategoryIds(product.categoryId, product.additionalCategoryIds)
      );
      setEditPrice(String(product.price));
      setEditOldPrice(product.oldPrice ? String(product.oldPrice) : '');
      setEditMaterial(product.material || '');
      setEditDescription(product.description);
      setEditIsBestSeller(Boolean(product.isBestSeller));
      setEditImage(product.images[0] || '');
      setExtraImageUrl('');
      setExtraImageColorId('');
      setExtraImagePrimary(false);
      setNewColorName('');
      setNewColorHex('#D4AF37');
      setNewColorImage('');
      setNewColorInitialStock('5');
      setCustomEditSize('');
      hydrateEditMatrixFromProduct(product);
    },
    [hydrateEditMatrixFromProduct]
  );

  const closeEditPanel = () => {
    setEditingProduct(null);
    if (searchParams.has('edit')) {
      const next = new URLSearchParams(searchParams);
      next.delete('edit');
      setSearchParams(next, { replace: true });
    }
  };

  useEffect(() => {
    const editId = searchParams.get('edit');
    if (!editId || !canEditProduct) return;
    if (editingProduct?.id === editId) return;
    const target = products.find((p) => p.id === editId);
    if (target) {
      startEditProduct(target);
    }
  }, [searchParams, products, canEditProduct, editingProduct?.id, startEditProduct]);

  // Keep newly added colors' variant quantities synced when liveEditingProduct refreshes
  useEffect(() => {
    if (!liveEditingProduct) return;
    setEditMatrixQuantities((prev) => {
      const next = { ...prev };
      (liveEditingProduct.variants || []).forEach((v) => {
        const key = getEditVariantKey(v.colorId, v.sizeLabel || undefined);
        if (next[key] === undefined) {
          next[key] = v.stockQuantity;
        }
      });
      return next;
    });
  }, [liveEditingProduct]);

  const handleToggleEditSize = (sz: string) => {
    const clean = sz.trim();
    if (!clean) return;
    if (editSizesList.includes(clean)) {
      if (editSizesList.length <= 1) {
        showToast('يجب الإبقاء على نمرة واحدة على الأقل للأحذية', 'info');
        return;
      }
      setEditSizesList((prev) => prev.filter((item) => item !== clean));
    } else {
      setEditSizesList((prev) =>
        [...prev, clean].sort((a, b) => Number(a) - Number(b) || a.localeCompare(b))
      );
    }
  };

  const handleAddCustomEditSize = () => {
    const clean = customEditSize.trim();
    if (!clean) return;
    if (!editSizesList.includes(clean)) {
      setEditSizesList((prev) =>
        [...prev, clean].sort((a, b) => Number(a) - Number(b) || a.localeCompare(b))
      );
    }
    setCustomEditSize('');
  };

  const handleFillEditMatrix = () => {
    if (!liveEditingProduct) return;
    const val = Math.max(0, Math.floor(Number(editBulkQty) || 0));
    const next: Record<string, number> = { ...editMatrixQuantities };
    liveEditingProduct.colors.forEach((col) => {
      if (editSizesList.length > 0) {
        editSizesList.forEach((sz) => {
          const existing = liveEditingProduct.variants?.find(
            (v) => v.colorId === col.id && v.sizeLabel === sz
          );
          const minAllowed = existing?.reservedQuantity || 0;
          next[getEditVariantKey(col.id, sz)] = Math.max(minAllowed, val);
        });
      } else {
        const existing = liveEditingProduct.variants?.find(
          (v) => v.colorId === col.id && !v.sizeLabel
        );
        const minAllowed = existing?.reservedQuantity || 0;
        next[getEditVariantKey(col.id)] = Math.max(minAllowed, val);
      }
    });
    setEditMatrixQuantities(next);
    showToast(`تمت تعبئة خانات المخزون بـ ${val}`, 'success');
  };

  const handleSaveVariantsMatrix = async () => {
    if (!canEditProduct || !liveEditingProduct) return;
    const entries: Array<{ colorId: string; sizeLabel?: string; stockQuantity: number }> = [];
    const existingSizes = new Set<string>(liveEditingProduct.sizes || []);
    (liveEditingProduct.variants || []).forEach((v) => {
      if (v.sizeLabel) existingSizes.add(v.sizeLabel);
    });

    liveEditingProduct.colors.forEach((col) => {
      if (editSizesList.length > 0) {
        editSizesList.forEach((sz) => {
          const key = getEditVariantKey(col.id, sz);
          const qty = Math.max(0, Math.floor(Number(editMatrixQuantities[key] ?? 0)));
          entries.push({ colorId: col.id, sizeLabel: sz, stockQuantity: qty });
        });
        existingSizes.forEach((oldSz) => {
          if (!editSizesList.includes(oldSz)) {
            entries.push({ colorId: col.id, sizeLabel: oldSz, stockQuantity: 0 });
          }
        });
      } else {
        const key = getEditVariantKey(col.id);
        const qty = Math.max(0, Math.floor(Number(editMatrixQuantities[key] ?? 0)));
        entries.push({ colorId: col.id, stockQuantity: qty });
      }
    });

    setIsSavingVariants(true);
    try {
      await saveProductVariants(liveEditingProduct.id, entries);
    } finally {
      setIsSavingVariants(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditProduct || !liveEditingProduct) return;
    const numericPrice = Number(editPrice);
    if (!editName.trim() || !numericPrice || numericPrice <= 0) {
      showToast('يرجى إدخال اسم المنتج وسعر صحيح بالليرة السورية', 'error');
      return;
    }
    const cat =
      categories.find((c) => c.id === editCategoryId) ||
      categories.find((c) => c.id === liveEditingProduct.categoryId);

    const updatedImages = editImage
      ? [editImage, ...liveEditingProduct.images.filter((img) => img !== editImage)]
      : liveEditingProduct.images;

    await updateProduct({
      ...liveEditingProduct,
      name: editName.trim(),
      categoryId: cat?.id || liveEditingProduct.categoryId,
      categorySlug: cat?.slug || liveEditingProduct.categorySlug,
      categoryName: cat?.name || liveEditingProduct.categoryName,
      additionalCategoryIds: (() => {
        const primaryId = cat?.id || liveEditingProduct.categoryId;
        const cleaned = getUniqueAdditionalCategoryIds(primaryId, editAdditionalCategoryIds);
        return cleaned.length > 0 ? cleaned : undefined;
      })(),
      group: cat?.group || liveEditingProduct.group,
      price: numericPrice,
      oldPrice: editOldPrice.trim() ? Number(editOldPrice) : undefined,
      material: editMaterial.trim() || undefined,
      description: editDescription.trim() || liveEditingProduct.description,
      isBestSeller: editIsBestSeller,
      images: updatedImages,
    });
    closeEditPanel();
  };

  const handleAddExtraImage = async () => {
    if (!canEditProduct || !liveEditingProduct) return;
    if (!extraImageUrl) {
      showToast('يرجى اختيار صورة لإضافتها إلى المعرض', 'error');
      return;
    }
    await addProductImage({
      productId: liveEditingProduct.id,
      imageUrl: extraImageUrl,
      colorId: extraImageColorId || null,
      isPrimary: extraImagePrimary,
    });
    setExtraImageUrl('');
    setExtraImageColorId('');
    setExtraImagePrimary(false);
  };

  const handleAddColor = async () => {
    if (!canEditProduct || !liveEditingProduct) return;
    if (!newColorName.trim()) {
      showToast('يرجى إدخال اسم اللون الجديد', 'error');
      return;
    }
    const parsedStock = Math.max(0, Number(newColorInitialStock) || 0);
    await addProductColor({
      productId: liveEditingProduct.id,
      colorName: newColorName.trim(),
      colorHex: newColorHex || '#D4AF37',
      imageUrl: newColorImage || undefined,
      initialStock: parsedStock,
    });
    setNewColorName('');
    setNewColorImage('');
    setNewColorInitialStock('5');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">إدارة المنتجات</h1>
          <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
            منشئ المنتجات السريع بالمصفوفة مع تعديل النمر والصور والألوان.
          </p>
        </div>

        {canManageProducts && (
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs sm:text-sm font-bold hover:bg-[#E5C76B] transition-colors self-start"
          >
            <Plus className="w-4 h-4" />
            <span>{showAddForm ? 'إلغاء الإضافة' : 'إضافة منتج سريع بالمصفوفة'}</span>
          </button>
        )}
      </div>

      {/* 30-Second Matrix Product Builder (Manager & Supervisor) */}
      {showAddForm && canManageProducts && (
        <form
          onSubmit={handleCreateProduct}
          className="bg-[#121216] border border-[#D4AF37]/35 rounded-2xl p-5 sm:p-6 space-y-6"
        >
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
            <h2 className="text-base font-bold text-[#D4AF37] flex items-center gap-2">
              <Grid3X3 className="w-4 h-4" />
              <span>إنشاء منتج متكامل مع الألوان والمقاسات</span>
            </h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs text-[#B5B0A6] hover:text-white"
            >
              إغلاق
            </button>
          </div>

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
              <label className="block text-xs text-[#B5B0A6]">التصنيف الأساسي</label>
              <select
                value={categoryId}
                onChange={(e) => {
                  const nextPrimary = e.target.value;
                  setCategoryId(nextPrimary);
                  setAdditionalCategoryIds((prev) => prev.filter((id) => id !== nextPrimary));
                }}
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

            <div className="space-y-1.5">
              <label className="block text-xs text-[#B5B0A6]">السعر قبل الخصم (اختياري)</label>
              <input
                type="number"
                value={oldPrice}
                onChange={(e) => setOldPrice(e.target.value)}
                placeholder="1850000"
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] tabular-nums focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#B5B0A6]">الخامة (اختياري)</label>
              <input
                type="text"
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
                placeholder="جلد طبيعي إيطالي"
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs text-[#B5B0A6]">وصف المنتج</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="تصميم أنيق ومريح للسهرات والمناسبات..."
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#0E0E12] border border-white/[0.06]">
              <div>
                <p className="text-xs font-medium text-[#FAF8F5]">
                  إبراز في قسم «الأكثر مبيعاً» (يدوي)
                </p>
                <p className="text-[11px] text-[#B5B0A6] mt-0.5">
                  تظهر المنتجات المحددة يدوياً في مقدمة القسم بجانب المنتجات الأكثر مبيعاً تلقائياً من الطلبات المؤكدة والمبيعات المباشرة.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isBestSeller}
                onClick={() => setIsBestSeller((prev) => !prev)}
                className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  isBestSeller
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37] font-bold'
                    : 'bg-[#19191F] border-white/10 text-[#B5B0A6] hover:text-[#FAF8F5]'
                }`}
              >
                {isBestSeller ? '✓ الأكثر مبيعاً' : 'تفعيل يدوياً'}
              </button>
            </div>
          </div>

          {/* Additional Categories (Multi-Category Support) */}
          {categories.length > 1 && (
            <div className="space-y-2 p-3.5 rounded-xl bg-[#0E0E12] border border-white/[0.06]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#FAF8F5]">
                  تصنيفات إضافية (اختياري)
                </span>
                <span className="text-[11px] text-[#B5B0A6]">
                  يظهر المنتج في التصنيف الأساسي وكل التصنيفات الإضافية المختارة معاً
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {categories
                  .filter((cat) => cat.id !== (selectedCat?.id || categoryId))
                  .map((cat) => {
                    const checked = additionalCategoryIds.includes(cat.id);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() =>
                          setAdditionalCategoryIds((prev) =>
                            checked ? prev.filter((id) => id !== cat.id) : [...prev, cat.id]
                          )
                        }
                        className={`min-h-[36px] px-3 rounded-lg text-xs border transition-colors ${
                          checked
                            ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#D4AF37] font-bold'
                            : 'bg-[#19191F] border-white/10 text-[#B5B0A6] hover:text-[#FAF8F5] hover:border-white/25'
                        }`}
                      >
                        {checked ? '✓ ' : '+ '}
                        {cat.name}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Multi-Image Upload with WebP compression */}
          <div className="space-y-2.5">
            <label className="block text-xs font-medium text-[#B5B0A6]">
              صور المنتج وربطها بالألوان (الصورة الأولى رئيسية عامة، ويمكن ربط أي صورة بلون محدد)
            </label>
            <div className="flex flex-wrap items-start gap-3">
              <label className="flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-dashed border-[#D4AF37]/45 bg-[#19191F] cursor-pointer hover:border-[#D4AF37] text-xs text-[#FAF8F5]">
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) =>
                    handleGalleryUpload(e, (url) =>
                      setPreviewImages((prev) => [...prev, { url, colorIndex: null }])
                    )
                  }
                  className="sr-only"
                />
                <ImagePlus className="w-4 h-4 text-[#D4AF37]" />
                <span>إضافة صورة أو أكثر</span>
              </label>

              {previewImages.map((imgItem, idx) => (
                <div
                  key={`${idx}-${imgItem.url.slice(0, 14)}`}
                  className="w-32 rounded-xl overflow-hidden border border-white/10 bg-[#19191F] p-1.5 space-y-1.5"
                >
                  <div className="relative w-full h-16 rounded-lg overflow-hidden">
                    <img
                      src={imgItem.url}
                      alt={`معاينة ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    {idx === 0 && (
                      <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-[#D4AF37] text-[#0A0A0C] text-[10px] font-bold">
                        رئيسية
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewImages((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="حذف الصورة"
                      className="absolute top-1 left-1 w-5 h-5 rounded-full bg-black/80 text-white flex items-center justify-center"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  <select
                    aria-label={`ربط الصورة ${idx + 1} بلون`}
                    value={imgItem.colorIndex === null ? '' : String(imgItem.colorIndex)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPreviewImages((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, colorIndex: val === '' ? null : Number(val) }
                            : item
                        )
                      );
                    }}
                    className="w-full h-7 px-1.5 rounded-lg bg-[#121216] border border-white/10 text-[11px] text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                  >
                    <option value="">عام (لكل الألوان)</option>
                    {matrixColors.map((mc, mcIdx) => (
                      <option key={`${mc.name}-${mcIdx}`} value={String(mcIdx)}>
                        لون: {mc.name}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* Multi-Color Builder */}
          <div className="space-y-3 bg-[#19191F]/70 border border-white/[0.06] rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#D4AF37]">الألوان المتوفرة لهذا المنتج:</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => handleAddBuilderColor(preset)}
                    className="min-h-[30px] px-2.5 rounded-lg bg-[#121216] border border-white/10 text-[11px] text-[#FAF8F5] inline-flex items-center gap-1.5 hover:border-[#D4AF37]"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/30"
                      style={{ backgroundColor: preset.hex }}
                    />
                    <span>+ {preset.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {matrixColors.map((c, idx) => (
                <span
                  key={`${c.name}-${idx}`}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#121216] border border-[#D4AF37]/30 text-xs text-[#FAF8F5]"
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-white/30"
                    style={{ backgroundColor: c.hex }}
                  />
                  <span>{c.name}</span>
                  {matrixColors.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setMatrixColors((prev) => prev.filter((_, i) => i !== idx));
                        setPreviewImages((prev) =>
                          prev.map((img) => {
                            if (img.colorIndex === null) return img;
                            if (img.colorIndex === idx) return { ...img, colorIndex: null };
                            if (img.colorIndex > idx) {
                              return { ...img, colorIndex: img.colorIndex - 1 };
                            }
                            return img;
                          })
                        );
                      }}
                      aria-label={`إزالة لون ${c.name}`}
                      className="text-[#9C978E] hover:text-red-400"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="text"
                value={customColorName}
                onChange={(e) => setCustomColorName(e.target.value)}
                placeholder="لون مخصص (مثال: زمردي)"
                className="h-9 px-3 rounded-lg bg-[#121216] border border-white/10 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              />
              <input
                type="color"
                value={customColorHex}
                onChange={(e) => setCustomColorHex(e.target.value)}
                className="w-9 h-9 rounded-lg bg-[#121216] border border-white/10 cursor-pointer p-1"
              />
              <button
                type="button"
                onClick={() => handleAddBuilderColor()}
                className="h-9 px-3 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0A0A0C]"
              >
                + إضافة اللون
              </button>
            </div>
          </div>

          {/* Colors x Sizes Stock Matrix */}
          <div className="space-y-3 bg-[#19191F]/70 border border-white/[0.06] rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-bold text-[#D4AF37]">
                  جدول المخزون حسب اللون والمقاس
                </h3>
                <p className="text-[11px] text-[#9C978E]">
                  {matrixHasSizes
                    ? 'أدخلي الكمية لكل لون ومقاس من 36 إلى 41 (أو عبّئي الكل دفعة واحدة).'
                    : 'أدخلي الكمية المتوفرة لكل لون من هذه الحقيبة.'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  value={bulkQty}
                  onChange={(e) => setBulkQty(e.target.value)}
                  className="w-16 h-9 px-2 rounded-lg bg-[#121216] border border-white/10 text-xs text-center text-[#FAF8F5] tabular-nums"
                />
                <button
                  type="button"
                  onClick={handleFillAllMatrix}
                  className="h-9 px-3 rounded-lg bg-[#121216] border border-[#D4AF37]/40 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0A0A0C]"
                >
                  تعبئة الكل بـ {bulkQty || 0}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[#B5B0A6]">
                    <th className="py-2 px-3 font-semibold">اللون</th>
                    {matrixHasSizes ? (
                      SHOE_SIZES.map((sz) => (
                        <th key={sz} className="py-2 px-2 text-center font-bold tabular-nums">
                          {sz}
                        </th>
                      ))
                    ) : (
                      <th className="py-2 px-3 font-semibold">الكمية المتوفرة</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {matrixColors.map((col, cIdx) => (
                    <tr key={`${col.name}-${cIdx}`}>
                      <td className="py-2.5 px-3 font-semibold text-[#FAF8F5] whitespace-nowrap">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full border border-white/25"
                            style={{ backgroundColor: col.hex }}
                          />
                          <span>{col.name}</span>
                        </span>
                      </td>
                      {matrixHasSizes ? (
                        SHOE_SIZES.map((sz) => {
                          const cellVal = getCellStock(cIdx, sz);
                          return (
                            <td key={sz} className="py-2 px-1.5 text-center">
                              <input
                                type="number"
                                min={0}
                                value={cellVal}
                                onChange={(e) =>
                                  setMatrixQuantities((prev) => ({
                                    ...prev,
                                    [getCellKey(cIdx, sz)]: Math.max(0, Number(e.target.value) || 0),
                                  }))
                                }
                                className="w-14 h-9 px-1.5 rounded-lg bg-[#121216] border border-white/10 text-xs text-center text-[#FAF8F5] tabular-nums focus:outline-none focus:border-[#D4AF37]"
                              />
                            </td>
                          );
                        })
                      ) : (
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            min={0}
                            value={getCellStock(cIdx)}
                            onChange={(e) =>
                              setMatrixQuantities((prev) => ({
                                ...prev,
                                [getCellKey(cIdx)]: Math.max(0, Number(e.target.value) || 0),
                              }))
                            }
                            className="w-24 h-9 px-2.5 rounded-lg bg-[#121216] border border-white/10 text-xs text-center text-[#FAF8F5] tabular-nums focus:outline-none focus:border-[#D4AF37]"
                          />
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[44px] px-5 rounded-xl bg-[#19191F] border border-white/10 text-xs text-[#B5B0A6]"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="min-h-[44px] px-6 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold hover:bg-[#E5C76B] disabled:opacity-60"
            >
              {isCreating ? 'جاري حفظ المنتج...' : 'حفظ ونشر المنتج'}
            </button>
          </div>
        </form>
      )}

      {/* Edit Product Form + Sizes/Variants Matrix + Gallery Images & Colors Management */}
      {liveEditingProduct && canEditProduct && (
        <div className="bg-[#121216] border border-[#D4AF37]/45 rounded-2xl p-5 sm:p-6 space-y-6">
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#D4AF37]">
                تعديل بيانات المنتج: {liveEditingProduct.name}
              </h2>
              <button
                type="button"
                onClick={closeEditPanel}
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
                <label className="block text-xs text-[#B5B0A6]">التصنيف الأساسي</label>
                <select
                  value={editCategoryId}
                  onChange={(e) => {
                    const nextPrimary = e.target.value;
                    setEditCategoryId(nextPrimary);
                    setEditAdditionalCategoryIds((prev) =>
                      prev.filter((id) => id !== nextPrimary)
                    );
                  }}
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

              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#0E0E12] border border-white/[0.06]">
                <div>
                  <p className="text-xs font-medium text-[#FAF8F5]">
                    إبراز في قسم «الأكثر مبيعاً» (يدوي)
                  </p>
                  <p className="text-[11px] text-[#B5B0A6] mt-0.5">
                    يُدمج مع المنتجات الأكثر مبيعاً تلقائياً من المبيعات الفعلية.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={editIsBestSeller}
                  onClick={() => setEditIsBestSeller((prev) => !prev)}
                  className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                    editIsBestSeller
                      ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37] font-bold'
                      : 'bg-[#19191F] border-white/10 text-[#B5B0A6] hover:text-[#FAF8F5]'
                  }`}
                >
                  {editIsBestSeller ? '✓ الأكثر مبيعاً' : 'تفعيل يدوياً'}
                </button>
              </div>
            </div>

            {/* Additional Categories Editor */}
            {categories.length > 1 && (
              <div className="space-y-2 p-3.5 rounded-xl bg-[#0E0E12] border border-white/[0.06]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#FAF8F5]">
                    تصنيفات إضافية (اختياري)
                  </span>
                  <span className="text-[11px] text-[#B5B0A6]">
                    مثال: أحذية سهرة + بوط شتوي معاً
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {categories
                    .filter((cat) => cat.id !== editCategoryId)
                    .map((cat) => {
                      const checked = editAdditionalCategoryIds.includes(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() =>
                            setEditAdditionalCategoryIds((prev) =>
                              checked ? prev.filter((id) => id !== cat.id) : [...prev, cat.id]
                            )
                          }
                          className={`min-h-[36px] px-3 rounded-lg text-xs border transition-colors ${
                            checked
                              ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#D4AF37] font-bold'
                              : 'bg-[#19191F] border-white/10 text-[#B5B0A6] hover:text-[#FAF8F5] hover:border-white/25'
                          }`}
                        >
                          {checked ? '✓ ' : '+ '}
                          {cat.name}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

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
                onClick={closeEditPanel}
                className="min-h-[44px] px-5 rounded-xl bg-[#19191F] border border-white/10 text-xs text-[#B5B0A6]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-6 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold hover:bg-[#E5C76B]"
              >
                حفظ التعديلات الأساسية
              </button>
            </div>
          </form>

          {/* Existing Sizes & Quantities Per Color Matrix Editor */}
          <div className="pt-5 border-t border-white/[0.08] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-[#D4AF37] flex items-center gap-2">
                  <Ruler className="w-4 h-4" />
                  <span>تعديل النمر والكميات المتوفرة لكل لون</span>
                </h3>
                <p className="text-[11px] text-[#9C978E] mt-0.5">
                  عدّلي كمية كل نمرة ولكل لون مباشرة، أو أضيفي نمرة جديدة غير موجودة مسبقاً.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  value={editBulkQty}
                  onChange={(e) => setEditBulkQty(e.target.value)}
                  className="w-16 h-9 px-2 rounded-lg bg-[#19191F] border border-white/10 text-xs text-center text-[#FAF8F5] tabular-nums"
                />
                <button
                  type="button"
                  onClick={handleFillEditMatrix}
                  className="h-9 px-3 rounded-lg bg-[#19191F] border border-[#D4AF37]/40 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0A0A0C]"
                >
                  تعبئة الكل بـ {editBulkQty || 0}
                </button>
              </div>
            </div>

            {(liveEditingProduct.group === 'shoes' || editSizesList.length > 0) && (
              <div className="flex flex-wrap items-center gap-2 bg-[#19191F]/70 border border-white/[0.06] rounded-xl p-3">
                <span className="text-[11px] font-medium text-[#B5B0A6]">النمر المفعّلة:</span>
                {SHOE_SIZES.map((sz) => {
                  const active = editSizesList.includes(sz);
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => handleToggleEditSize(sz)}
                      className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-bold tabular-nums transition-colors ${
                        active
                          ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0A0A0C]'
                          : 'bg-[#121216] border-white/10 text-[#B5B0A6] hover:border-[#D4AF37]/50'
                      }`}
                    >
                      {active ? `✓ ${sz}` : `+ ${sz}`}
                    </button>
                  );
                })}
                <div className="flex items-center gap-1.5 mr-auto">
                  <input
                    type="text"
                    value={customEditSize}
                    onChange={(e) => setCustomEditSize(e.target.value)}
                    placeholder="نمرة أخرى (مثل 42)"
                    className="w-28 h-8 px-2.5 rounded-lg bg-[#121216] border border-white/10 text-xs text-[#FAF8F5] tabular-nums focus:outline-none focus:border-[#D4AF37]"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomEditSize}
                    className="h-8 px-2.5 rounded-lg bg-[#121216] border border-[#D4AF37]/40 text-[11px] font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0A0A0C]"
                  >
                    + إضافة
                  </button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto bg-[#19191F]/70 border border-white/[0.06] rounded-xl p-3">
              <table className="w-full text-right text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[#B5B0A6]">
                    <th className="py-2 px-3 font-semibold">اللون</th>
                    {editSizesList.length > 0 ? (
                      editSizesList.map((sz) => (
                        <th key={sz} className="py-2 px-2 text-center font-bold tabular-nums">
                          نمرة {sz}
                        </th>
                      ))
                    ) : (
                      <th className="py-2 px-3 font-semibold">الكمية المتوفرة</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {liveEditingProduct.colors.map((col) => (
                    <tr key={col.id}>
                      <td className="py-2.5 px-3 font-semibold text-[#FAF8F5] whitespace-nowrap">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full border border-white/25"
                            style={{ backgroundColor: col.hex }}
                          />
                          <span>{col.name}</span>
                        </span>
                      </td>
                      {editSizesList.length > 0 ? (
                        editSizesList.map((sz) => {
                          const key = getEditVariantKey(col.id, sz);
                          const existing = liveEditingProduct.variants?.find(
                            (v) => v.colorId === col.id && v.sizeLabel === sz
                          );
                          const reservedQty = existing?.reservedQuantity || 0;
                          const cellVal = editMatrixQuantities[key] ?? existing?.stockQuantity ?? 0;
                          return (
                            <td key={sz} className="py-2 px-1.5 text-center align-top">
                              <input
                                type="number"
                                min={reservedQty}
                                value={cellVal}
                                onChange={(e) =>
                                  setEditMatrixQuantities((prev) => ({
                                    ...prev,
                                    [key]: Math.max(reservedQty, Number(e.target.value) || 0),
                                  }))
                                }
                                className="w-16 h-9 px-1.5 rounded-lg bg-[#121216] border border-white/10 text-xs text-center text-[#FAF8F5] tabular-nums focus:outline-none focus:border-[#D4AF37]"
                              />
                              {reservedQty > 0 && (
                                <span className="block text-[10px] text-amber-300 mt-0.5 tabular-nums">
                                  محجوز: {reservedQty}
                                </span>
                              )}
                            </td>
                          );
                        })
                      ) : (
                        <td className="py-2 px-3">
                          {(() => {
                            const key = getEditVariantKey(col.id);
                            const existing = liveEditingProduct.variants?.find(
                              (v) => v.colorId === col.id && !v.sizeLabel
                            );
                            const reservedQty = existing?.reservedQuantity || 0;
                            const cellVal =
                              editMatrixQuantities[key] ?? existing?.stockQuantity ?? 0;
                            return (
                              <div className="flex items-center gap-2">
                                <input
                                  type="number"
                                  min={reservedQty}
                                  value={cellVal}
                                  onChange={(e) =>
                                    setEditMatrixQuantities((prev) => ({
                                      ...prev,
                                      [key]: Math.max(reservedQty, Number(e.target.value) || 0),
                                    }))
                                  }
                                  className="w-24 h-9 px-2.5 rounded-lg bg-[#121216] border border-white/10 text-xs text-center text-[#FAF8F5] tabular-nums focus:outline-none focus:border-[#D4AF37]"
                                />
                                {reservedQty > 0 && (
                                  <span className="text-[10px] text-amber-300 tabular-nums">
                                    محجوز: {reservedQty}
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSaveVariantsMatrix}
                disabled={isSavingVariants}
                className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs sm:text-sm font-bold hover:bg-[#E5C76B] disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{isSavingVariants ? 'جاري حفظ النمر...' : 'حفظ تعديلات النمر والكميات'}</span>
              </button>
            </div>
          </div>

          {/* Gallery Images & Colors Management */}
          <div className="pt-5 border-t border-white/[0.08] grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Gallery Images Manager */}
            <div className="space-y-3 bg-[#19191F] border border-white/[0.06] rounded-xl p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-[#D4AF37]">
                <Images className="w-4 h-4" />
                <span>معرض صور المنتج ({liveEditingProduct.images.length})</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {liveEditingProduct.imageRecords && liveEditingProduct.imageRecords.length > 0
                  ? liveEditingProduct.imageRecords.map((rec, idx) => (
                      <div
                        key={rec.id}
                        className="rounded-xl overflow-hidden border border-white/10 bg-[#121216] p-1.5 space-y-1.5"
                      >
                        <div className="relative rounded-lg overflow-hidden">
                          <SafeImage
                            src={rec.url}
                            alt={liveEditingProduct.name}
                            className="w-full h-20 object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateProductImageMeta({
                                imageId: rec.id,
                                productId: liveEditingProduct.id,
                                colorId: rec.colorId ?? null,
                                isPrimary: true,
                              })
                            }
                            className={`absolute bottom-1 right-1 px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors ${
                              rec.isPrimary
                                ? 'bg-[#D4AF37] text-[#0A0A0C]'
                                : 'bg-black/75 text-[#FAF8F5] hover:bg-[#D4AF37] hover:text-[#0A0A0C]'
                            }`}
                          >
                            {rec.isPrimary ? 'رئيسية' : 'تعيين رئيسية'}
                          </button>
                          {liveEditingProduct.imageRecords!.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                deleteProductImage(rec.id, liveEditingProduct.id)
                              }
                              aria-label="حذف الصورة من المعرض"
                              className="absolute top-1 left-1 w-5 h-5 rounded-full bg-red-600/85 text-white flex items-center justify-center"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <select
                          aria-label={`ربط الصورة ${idx + 1} باللون`}
                          value={rec.colorId || ''}
                          onChange={(e) =>
                            updateProductImageMeta({
                              imageId: rec.id,
                              productId: liveEditingProduct.id,
                              colorId: e.target.value || null,
                            })
                          }
                          className="w-full h-8 px-2 rounded-lg bg-[#19191F] border border-white/10 text-[11px] text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                        >
                          <option value="">عام (لكل الألوان)</option>
                          {liveEditingProduct.colors.map((c) => (
                            <option key={c.id} value={c.id}>
                              لون: {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))
                  : liveEditingProduct.images.map((imgUrl, idx) => (
                      <div
                        key={`${idx}-${imgUrl.slice(0, 12)}`}
                        className="relative rounded-lg overflow-hidden border border-white/10 bg-[#121216]"
                      >
                        <SafeImage
                          src={imgUrl}
                          alt={liveEditingProduct.name}
                          className="w-full h-20 object-cover"
                        />
                      </div>
                    ))}
              </div>

              <div className="pt-2 border-t border-white/[0.06] space-y-2.5">
                <p className="text-[11px] text-[#B5B0A6]">إضافة صورة إضافية أو ربطها بلون محدد:</p>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="min-h-[38px] px-3 rounded-lg bg-[#121216] border border-dashed border-[#D4AF37]/40 text-xs text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer hover:border-[#D4AF37]">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleGalleryUpload(e, setExtraImageUrl)}
                      className="sr-only"
                    />
                    <ImagePlus className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>{extraImageUrl ? 'تم اختيار صورة' : 'اختيار صورة'}</span>
                  </label>

                  <select
                    value={extraImageColorId}
                    onChange={(e) => setExtraImageColorId(e.target.value)}
                    className="h-[38px] px-2.5 rounded-lg bg-[#121216] border border-white/10 text-xs text-[#FAF8F5]"
                  >
                    <option value="">لكل الألوان (عام)</option>
                    {liveEditingProduct.colors.map((c) => (
                      <option key={c.id} value={c.id}>
                        لون: {c.name}
                      </option>
                    ))}
                  </select>

                  <label className="inline-flex items-center gap-1.5 text-xs text-[#B5B0A6] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={extraImagePrimary}
                      onChange={(e) => setExtraImagePrimary(e.target.checked)}
                      className="rounded border-white/20"
                    />
                    <span>رئيسية</span>
                  </label>

                  <button
                    type="button"
                    onClick={handleAddExtraImage}
                    className="min-h-[38px] px-3.5 rounded-lg bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold hover:bg-[#E5C76B]"
                  >
                    إضافة للمعرض
                  </button>
                </div>
              </div>
            </div>

            {/* Product Colors Manager */}
            <div className="space-y-3 bg-[#19191F] border border-white/[0.06] rounded-xl p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-[#D4AF37]">
                <Palette className="w-4 h-4" />
                <span>ألوان المنتج ({liveEditingProduct.colors.length})</span>
              </div>

              <div className="flex flex-wrap gap-2">
                {liveEditingProduct.colors.map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#121216] border border-white/10 text-xs text-[#FAF8F5]"
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-white/30"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span>{c.name}</span>
                  </span>
                ))}
              </div>

              <div className="pt-2 border-t border-white/[0.06] space-y-2.5">
                <p className="text-[11px] text-[#B5B0A6]">إضافة لون جديد وتوليد مقاساته تلقائياً:</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={newColorName}
                    onChange={(e) => setNewColorName(e.target.value)}
                    placeholder="اسم اللون (مثال: نبيذي)"
                    className="h-10 px-3 rounded-lg bg-[#121216] border border-white/10 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                  />
                  <div className="flex items-center gap-2 h-10 px-2 rounded-lg bg-[#121216] border border-white/10">
                    <input
                      type="color"
                      value={newColorHex}
                      onChange={(e) => setNewColorHex(e.target.value)}
                      className="w-8 h-7 rounded bg-transparent cursor-pointer"
                    />
                    <span className="text-[11px] text-[#B5B0A6] tabular-nums" dir="ltr">
                      {newColorHex}
                    </span>
                  </div>
                  <input
                    type="number"
                    min={0}
                    value={newColorInitialStock}
                    onChange={(e) => setNewColorInitialStock(e.target.value)}
                    placeholder="المخزون الأولي"
                    title="الكمية الأولية لكل مقاس"
                    className="h-10 px-3 rounded-lg bg-[#121216] border border-white/10 text-xs text-[#FAF8F5] tabular-nums"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="min-h-[38px] px-3 rounded-lg bg-[#121216] border border-dashed border-[#D4AF37]/40 text-xs text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer hover:border-[#D4AF37]">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleGalleryUpload(e, setNewColorImage)}
                      className="sr-only"
                    />
                    <ImagePlus className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>{newColorImage ? 'تم اختيار صورة اللون' : 'صورة مخصصة للون (اختياري)'}</span>
                  </label>

                  <button
                    type="button"
                    onClick={handleAddColor}
                    className="min-h-[38px] px-4 rounded-lg bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold hover:bg-[#E5C76B]"
                  >
                    إضافة اللون
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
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
                          {p.sku} · {p.colors.length} ألوان
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#B5B0A6]">
                    <p className="whitespace-nowrap">{p.categoryName}</p>
                    {(() => {
                      const extras = getProductAdditionalCategories(p, categories);
                      if (extras.length === 0) return null;
                      return (
                        <p className="text-[11px] text-[#D4AF37]/90 mt-0.5">
                          + {extras.map((c) => c.name).join(' · ')}
                        </p>
                      );
                    })()}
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
                    <div className="inline-flex items-center gap-1">
                      {canEditProduct && (
                        <button
                          type="button"
                          onClick={() => startEditProduct(p)}
                          aria-label={`تعديل ${p.name}`}
                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#B5B0A6] hover:text-[#D4AF37] hover:bg-[#D4AF37]/10 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}
                      {canManageProducts && (
                        <button
                          type="button"
                          onClick={() => deleteProduct(p.id)}
                          aria-label={`حذف ${p.name}`}
                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#7C776E] hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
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
