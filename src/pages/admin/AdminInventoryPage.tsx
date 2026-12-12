import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Plus,
  Minus,
  ChevronDown,
  ChevronUp,
  Save,
  Palette,
  History,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  AdminRole,
  InventoryMovement,
  InventoryMovementType,
  ProductColor,
  ProductVariant,
} from '../../types';
import { SHOE_SIZES } from '../../data/categories';
import { formatSYP } from '../../utils/currency';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';

const MOVEMENT_LABELS: Record<InventoryMovementType, { label: string; tone: string }> = {
  online_order_confirmed: { label: 'بيع إلكتروني مؤكد', tone: 'text-emerald-300' },
  in_store_sale: { label: 'بيع مباشر بالمحل (POS)', tone: 'text-sky-300' },
  restock: { label: 'توريد / زيادة مخزون', tone: 'text-[#D4AF37]' },
  adjustment: { label: 'تعديل يدوي', tone: 'text-amber-300' },
  reservation_hold: { label: 'حجز 24 ساعة', tone: 'text-amber-200' },
  reservation_release: { label: 'فك حجز', tone: 'text-[#B5B0A6]' },
  initial_stock: { label: 'رصيد افتتاحي', tone: 'text-[#D4AF37]' },
};

const MOVEMENT_TYPE_OPTIONS: InventoryMovementType[] = [
  'online_order_confirmed',
  'in_store_sale',
  'restock',
  'adjustment',
  'reservation_hold',
  'reservation_release',
  'initial_stock',
];

export const AdminInventoryPage: React.FC = () => {
  const { role } = useOutletContext<{ role: AdminRole }>();
  const isManager = role === 'manager';

  const {
    products,
    inventoryMovements,
    adjustProductStock,
    updateVariantStock,
    deleteProductVariant,
    addProductColor,
    updateProductColor,
    deleteProductColor,
    updateInventoryMovement,
    deleteInventoryMovement,
    showToast,
  } = useStore();
  const canManageInventory = role === 'manager' || role === 'supervisor';

  const [activeTab, setActiveTab] = useState<'variants' | 'ledger'>('variants');
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null);
  const [variantDrafts, setVariantDrafts] = useState<Record<string, string>>({});

  // Quick Add Color per expanded product
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#D4AF37');
  const [newColorStock, setNewColorStock] = useState('5');

  // Manager-only Color Edit / Delete
  const [editingColor, setEditingColor] = useState<{
    productId: string;
    productName: string;
    color: ProductColor;
  } | null>(null);
  const [editColorName, setEditColorName] = useState('');
  const [editColorHex, setEditColorHex] = useState('#D4AF37');
  const [savingColor, setSavingColor] = useState(false);

  const [deletingColor, setDeletingColor] = useState<{
    productId: string;
    productName: string;
    color: ProductColor;
  } | null>(null);

  // Manager-only Variant Delete
  const [deletingVariant, setDeletingVariant] = useState<{
    productName: string;
    variant: ProductVariant;
  } | null>(null);

  // Manager-only Movement Edit / Delete
  const [editingMovement, setEditingMovement] = useState<InventoryMovement | null>(null);
  const [editMovType, setEditMovType] = useState<InventoryMovementType>('adjustment');
  const [editMovDelta, setEditMovDelta] = useState('0');
  const [editMovPrice, setEditMovPrice] = useState('0');
  const [editMovNote, setEditMovNote] = useState('');
  const [savingMovement, setSavingMovement] = useState(false);

  const [deletingMovement, setDeletingMovement] = useState<InventoryMovement | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const adjustStock = (productId: string, delta: number) => {
    if (!canManageInventory) return;
    void adjustProductStock(productId, delta);
  };

  const handleSaveVariant = async (variantId: string, currentStock: number) => {
    if (!canManageInventory) return;
    const draftStr = variantDrafts[variantId];
    const parsed = draftStr !== undefined ? Number(draftStr) : currentStock;
    if (Number.isNaN(parsed) || parsed < 0) {
      showToast('يرجى إدخال كمية مخزون صحيحة (0 أو أكثر)', 'error');
      return;
    }
    await updateVariantStock(variantId, Math.floor(parsed));
  };

  const handleQuickAddColor = async (productId: string) => {
    if (!canManageInventory) return;
    if (!newColorName.trim()) {
      showToast('يرجى إدخال اسم اللون الجديد', 'error');
      return;
    }
    await addProductColor({
      productId,
      colorName: newColorName.trim(),
      colorHex: newColorHex || '#D4AF37',
      initialStock: Math.max(0, Number(newColorStock) || 0),
    });
    setNewColorName('');
    setNewColorStock('5');
  };

  const openEditColorModal = (productId: string, productName: string, color: ProductColor) => {
    if (!isManager) return;
    setEditingColor({ productId, productName, color });
    setEditColorName(color.name);
    setEditColorHex(color.hex || '#D4AF37');
  };

  const handleSaveColorEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingColor || !isManager) return;
    if (!editColorName.trim()) {
      showToast('يرجى إدخال اسم اللون', 'error');
      return;
    }
    setSavingColor(true);
    try {
      const ok = await updateProductColor({
        productId: editingColor.productId,
        colorId: editingColor.color.id,
        name: editColorName.trim(),
        hex: editColorHex || '#D4AF37',
      });
      if (ok) setEditingColor(null);
    } finally {
      setSavingColor(false);
    }
  };

  const handleConfirmDeleteColor = async () => {
    if (!deletingColor || !isManager) return;
    setDeletingBusy(true);
    try {
      await deleteProductColor(deletingColor.productId, deletingColor.color.id);
      setDeletingColor(null);
    } finally {
      setDeletingBusy(false);
    }
  };

  const handleConfirmDeleteVariant = async () => {
    if (!deletingVariant || !isManager) return;
    setDeletingBusy(true);
    try {
      await deleteProductVariant(deletingVariant.variant.id);
      setDeletingVariant(null);
    } finally {
      setDeletingBusy(false);
    }
  };

  const openEditMovementModal = (mov: InventoryMovement) => {
    if (!isManager) return;
    setEditingMovement(mov);
    setEditMovType(mov.movementType);
    setEditMovDelta(String(mov.quantityDelta));
    setEditMovPrice(String(mov.unitPriceSyp || 0));
    setEditMovNote(mov.note || '');
  };

  const handleSaveMovementEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMovement || !isManager) return;
    const delta = Math.round(Number(editMovDelta));
    const price = Math.max(0, Math.round(Number(editMovPrice) || 0));
    if (!Number.isFinite(delta)) {
      showToast('يرجى إدخال قيمة تغير مخزون صحيحة', 'error');
      return;
    }
    setSavingMovement(true);
    try {
      const ok = await updateInventoryMovement({
        movementId: editingMovement.id,
        movementType: editMovType,
        quantityDelta: delta,
        unitPriceSyp: price,
        note: editMovNote.trim(),
      });
      if (ok) setEditingMovement(null);
    } finally {
      setSavingMovement(false);
    }
  };

  const handleConfirmDeleteMovement = async () => {
    if (!deletingMovement || !isManager) return;
    setDeletingBusy(true);
    try {
      await deleteInventoryMovement(deletingMovement.id);
      setDeletingMovement(null);
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">
            إدارة الألوان والمقاسات والمخزون
          </h1>
          <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
            متابعة وتعديل مخزون كل لون ومقاس بشكل تفصيلي مع دفتر حركات المخزون.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#121216] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setActiveTab('variants')}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'variants'
                  ? 'bg-[#D4AF37] text-[#0A0A0C]'
                  : 'text-[#B5B0A6] hover:text-white'
              }`}
            >
              جرد الألوان والمقاسات
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ledger')}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                activeTab === 'ledger'
                  ? 'bg-[#D4AF37] text-[#0A0A0C]'
                  : 'text-[#B5B0A6] hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>دفتر حركات المخزون ({inventoryMovements.length})</span>
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'ledger' ? (
        <div className="bg-[#121216] border border-white/[0.08] rounded-2xl overflow-hidden">
          {inventoryMovements.length === 0 ? (
            <p className="text-xs text-[#7C776E] p-8 text-center">
              لا توجد حركات مخزنية مسجلة حتى الآن.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#16161B] border-b border-white/[0.08] text-[#B5B0A6]">
                  <tr>
                    <th className="py-3.5 px-4 font-semibold">التاريخ</th>
                    <th className="py-3.5 px-4 font-semibold">المنتج والتفاصيل</th>
                    <th className="py-3.5 px-4 font-semibold">نوع الحركة</th>
                    <th className="py-3.5 px-4 font-semibold">التغير</th>
                    <th className="py-3.5 px-4 font-semibold">السعر</th>
                    <th className="py-3.5 px-4 font-semibold">ملاحظة</th>
                    {isManager && <th className="py-3.5 px-4 font-semibold">إجراءات</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {inventoryMovements.map((mov) => {
                    const meta = MOVEMENT_LABELS[mov.movementType] || {
                      label: mov.movementType,
                      tone: 'text-[#FAF8F5]',
                    };
                    return (
                      <tr key={mov.id} className="hover:bg-white/[0.02]">
                        <td className="py-3 px-4 text-[#9C978E] tabular-nums whitespace-nowrap" dir="ltr">
                          {mov.createdAt}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#FAF8F5]">{mov.productNameSnapshot}</p>
                          <p className="text-[11px] text-[#7C776E]">{mov.variantLabelSnapshot}</p>
                        </td>
                        <td className={`py-3 px-4 font-semibold whitespace-nowrap ${meta.tone}`}>
                          {meta.label}
                        </td>
                        <td className="py-3 px-4 font-bold tabular-nums whitespace-nowrap" dir="ltr">
                          <span className={mov.quantityDelta >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                            {mov.quantityDelta >= 0 ? `+${mov.quantityDelta}` : mov.quantityDelta}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-[#D4AF37] tabular-nums whitespace-nowrap">
                          {mov.unitPriceSyp > 0 ? formatSYP(mov.unitPriceSyp) : '—'}
                        </td>
                        <td className="py-3 px-4 text-[#B5B0A6]">{mov.note || '—'}</td>
                        {isManager && (
                          <td className="py-3 px-4">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditMovementModal(mov)}
                                aria-label={`تعديل حركة المخزون ${mov.productNameSnapshot}`}
                                className="min-h-[34px] px-2.5 rounded-lg bg-[#19191F] border border-white/15 text-[#D4AF37] text-xs font-semibold inline-flex items-center gap-1 hover:border-[#D4AF37] whitespace-nowrap"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>تعديل</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingMovement(mov)}
                                aria-label={`حذف حركة المخزون ${mov.productNameSnapshot}`}
                                className="min-h-[34px] px-2.5 rounded-lg bg-[#19191F] border border-red-500/30 text-red-400 text-xs font-semibold inline-flex items-center gap-1 hover:bg-red-500/10 whitespace-nowrap"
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
          )}
        </div>
      ) : (
        <>
          {/* Standard Size Reference */}
          <div className="bg-[#121216] border border-white/[0.08] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-[#D4AF37]">مقاسات الأحذية القياسية المعتمدة</h2>
              <p className="text-xs text-[#B5B0A6] mt-0.5">
                تُطبق المقاسات الرقمية على كافة تصنيفات الأحذية تلقائياً، بينما تُعفى الحقائب إلا عند الحاجة.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {SHOE_SIZES.map((s) => (
                <span
                  key={s}
                  className="w-10 h-10 rounded-lg bg-[#19191F] border border-white/10 text-xs font-bold text-[#FAF8F5] flex items-center justify-center tabular-nums"
                >
                  {s}
                </span>
              ))}
            </div>
          </div>

          {/* Inventory Table */}
          <div className="bg-[#121216] border border-white/[0.08] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead className="bg-[#16161B] border-b border-white/[0.08] text-xs text-[#B5B0A6]">
                  <tr>
                    <th className="py-3.5 px-4 font-semibold">المنتج</th>
                    <th className="py-3.5 px-4 font-semibold">الألوان المتاحة</th>
                    <th className="py-3.5 px-4 font-semibold">المقاسات</th>
                    <th className="py-3.5 px-4 font-semibold">
                      {canManageInventory ? 'تعديل سريع' : 'الكمية المتوفرة'}
                    </th>
                    <th className="py-3.5 px-4 font-semibold">التفاصيل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {products.map((p) => {
                    const isExpanded = expandedProductId === p.id;
                    const variants = p.variants || [];
                    return (
                      <React.Fragment key={p.id}>
                        <tr className="hover:bg-white/[0.02]">
                          <td className="py-3.5 px-4">
                            <p className="font-medium text-[#FAF8F5]">{p.name}</p>
                            <p className="text-xs text-[#7C776E]">{p.categoryName}</p>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex flex-wrap items-center gap-2">
                              {p.colors.map((c) => (
                                <span
                                  key={c.id}
                                  className="inline-flex items-center gap-1.5 text-xs text-[#B5B0A6]"
                                >
                                  <span
                                    className="w-3 h-3 rounded-full border border-white/25"
                                    style={{ backgroundColor: c.hex }}
                                  />
                                  <span>{c.name}</span>
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#B5B0A6] tabular-nums">
                            {p.sizes && p.sizes.length > 0
                              ? p.sizes.join(' · ')
                              : 'مقاس قياسي (بدون أرقام)'}
                          </td>
                          <td className="py-3.5 px-4">
                            {canManageInventory ? (
                              <div className="inline-flex items-center gap-2 bg-[#19191F] border border-white/10 rounded-xl p-1">
                                <button
                                  type="button"
                                  onClick={() => adjustStock(p.id, -1)}
                                  aria-label={`إنقاص مخزون ${p.name}`}
                                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-white/[0.06]"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="min-w-[36px] text-center text-xs font-bold text-[#D4AF37] tabular-nums">
                                  {p.stock}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => adjustStock(p.id, 1)}
                                  aria-label={`زيادة مخزون ${p.name}`}
                                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-white/[0.06]"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs font-bold text-[#D4AF37] tabular-nums">
                                {p.stock} قطعة
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedProductId((prev) => (prev === p.id ? null : p.id))
                              }
                              className="min-h-[36px] px-3 rounded-lg bg-[#19191F] border border-white/10 text-xs text-[#FAF8F5] inline-flex items-center gap-1.5 hover:border-[#D4AF37] whitespace-nowrap"
                            >
                              <span>إدارة المقاسات والألوان</span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5 text-[#D4AF37]" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 text-[#D4AF37]" />
                              )}
                            </button>
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="bg-[#0F0F13]">
                            <td colSpan={5} className="p-4 sm:p-5 space-y-4">
                              {/* Manager-only Colors Management Strip */}
                              {isManager && p.colors.length > 0 && (
                                <div className="space-y-2 pb-3 border-b border-white/[0.06]">
                                  <h3 className="text-xs font-bold text-[#D4AF37]">
                                    الألوان المسجلة للمنتج ({p.colors.length})
                                  </h3>
                                  <div className="flex flex-wrap gap-2">
                                    {p.colors.map((c) => {
                                      const cannotDeleteLast = p.colors.length <= 1;
                                      return (
                                        <div
                                          key={c.id}
                                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#16161B] border border-white/[0.08] text-xs"
                                        >
                                          <span
                                            className="w-3.5 h-3.5 rounded-full border border-white/30 shrink-0"
                                            style={{ backgroundColor: c.hex }}
                                          />
                                          <span className="font-semibold text-[#FAF8F5]">{c.name}</span>
                                          <button
                                            type="button"
                                            onClick={() => openEditColorModal(p.id, p.name, c)}
                                            aria-label={`تعديل اللون ${c.name}`}
                                            className="min-h-[28px] px-2 rounded-lg bg-[#19191F] border border-white/15 text-[#D4AF37] hover:border-[#D4AF37] inline-flex items-center gap-1"
                                          >
                                            <Pencil className="w-3 h-3" />
                                            <span>تعديل</span>
                                          </button>
                                          <button
                                            type="button"
                                            disabled={cannotDeleteLast}
                                            title={
                                              cannotDeleteLast
                                                ? 'يجب بقاء لون واحد على الأقل للمنتج'
                                                : undefined
                                            }
                                            onClick={() =>
                                              setDeletingColor({
                                                productId: p.id,
                                                productName: p.name,
                                                color: c,
                                              })
                                            }
                                            aria-label={`حذف اللون ${c.name}`}
                                            className="min-h-[28px] px-2 rounded-lg bg-[#19191F] border border-red-500/30 text-red-400 hover:bg-red-500/10 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                            <span>حذف</span>
                                          </button>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <h3 className="text-xs font-bold text-[#D4AF37]">
                                  تفاصيل المخزون حسب اللون والمقاس ({variants.length} تركيبة)
                                </h3>
                              </div>

                              {variants.length === 0 ? (
                                <p className="text-xs text-[#7C776E]">
                                  لا توجد تركيبات ألوان/مقاسات مفصلة مسجلة لهذا المنتج بعد.
                                </p>
                              ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                  {variants.map((v) => {
                                    const draftVal =
                                      variantDrafts[v.id] !== undefined
                                        ? variantDrafts[v.id]
                                        : String(v.stockQuantity);
                                    return (
                                      <div
                                        key={v.id}
                                        className="p-3 rounded-xl bg-[#16161B] border border-white/[0.08] flex items-center justify-between gap-3"
                                      >
                                        <div className="min-w-0 space-y-0.5">
                                          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FAF8F5]">
                                            <span
                                              className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                                              style={{ backgroundColor: v.colorHex || '#141416' }}
                                            />
                                            <span className="truncate">{v.colorName}</span>
                                            {v.sizeLabel && (
                                              <span className="px-1.5 py-0.5 rounded bg-[#19191F] text-[11px] text-[#D4AF37] tabular-nums">
                                                مقاس {v.sizeLabel}
                                              </span>
                                            )}
                                          </div>
                                          <p className="text-[11px] text-[#7C776E] tabular-nums">
                                            محجوز: {v.reservedQuantity} · متاح للبيع:{' '}
                                            <span className="text-emerald-400 font-semibold">
                                              {v.availableQuantity}
                                            </span>
                                          </p>
                                        </div>

                                        {canManageInventory ? (
                                          <div className="flex items-center gap-1.5 shrink-0">
                                            <input
                                              type="number"
                                              min={0}
                                              value={draftVal}
                                              onChange={(e) =>
                                                setVariantDrafts((prev) => ({
                                                  ...prev,
                                                  [v.id]: e.target.value,
                                                }))
                                              }
                                              aria-label={`مخزون ${v.colorName} ${v.sizeLabel || ''}`}
                                              className="w-16 h-9 px-2 rounded-lg bg-[#121216] border border-white/10 text-xs text-[#FAF8F5] text-center tabular-nums focus:outline-none focus:border-[#D4AF37]"
                                            />
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleSaveVariant(v.id, v.stockQuantity)
                                              }
                                              aria-label="حفظ الكمية"
                                              className="h-9 px-2.5 rounded-lg bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold inline-flex items-center gap-1 hover:bg-[#E5C76B]"
                                            >
                                              <Save className="w-3.5 h-3.5" />
                                              <span>حفظ</span>
                                            </button>
                                            {isManager && (
                                              <button
                                                type="button"
                                                disabled={v.reservedQuantity > 0}
                                                title={
                                                  v.reservedQuantity > 0
                                                    ? 'لا يمكن حذف تركيبة عليها حجوزات نشطة'
                                                    : 'حذف هذه التركيبة'
                                                }
                                                onClick={() =>
                                                  setDeletingVariant({
                                                    productName: p.name,
                                                    variant: v,
                                                  })
                                                }
                                                aria-label={`حذف التركيبة ${v.colorName} ${v.sizeLabel || ''}`}
                                                className="h-9 w-9 rounded-lg bg-[#19191F] border border-red-500/30 text-red-400 flex items-center justify-center hover:bg-red-500/10 disabled:opacity-40 disabled:cursor-not-allowed"
                                              >
                                                <Trash2 className="w-3.5 h-3.5" />
                                              </button>
                                            )}
                                          </div>
                                        ) : (
                                          <span className="text-xs font-bold text-[#D4AF37] tabular-nums">
                                            {v.stockQuantity}
                                          </span>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}

                              {/* Quick Add Color inside Inventory */}
                              {canManageInventory && (
                                <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center gap-2.5">
                                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B5B0A6]">
                                    <Palette className="w-3.5 h-3.5 text-[#D4AF37]" />
                                    <span>إضافة لون جديد:</span>
                                  </span>
                                  <input
                                    type="text"
                                    value={newColorName}
                                    onChange={(e) => setNewColorName(e.target.value)}
                                    placeholder="اسم اللون (مثال: بيج)"
                                    className="h-9 px-3 rounded-lg bg-[#16161B] border border-white/10 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                                  />
                                  <input
                                    type="color"
                                    value={newColorHex}
                                    onChange={(e) => setNewColorHex(e.target.value)}
                                    className="w-9 h-9 rounded-lg bg-[#16161B] border border-white/10 cursor-pointer p-1"
                                  />
                                  <input
                                    type="number"
                                    min={0}
                                    value={newColorStock}
                                    onChange={(e) => setNewColorStock(e.target.value)}
                                    placeholder="الكمية"
                                    className="w-20 h-9 px-2.5 rounded-lg bg-[#16161B] border border-white/10 text-xs text-[#FAF8F5] tabular-nums"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleQuickAddColor(p.id)}
                                    className="h-9 px-3.5 rounded-lg bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold hover:bg-[#E5C76B]"
                                  >
                                    إضافة اللون
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Manager-Only Edit Color Modal */}
      {isManager && editingColor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`تعديل اللون ${editingColor.color.name}`}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveColorEdit}
            className="max-w-md w-full rounded-2xl bg-[#121216] border border-[#D4AF37]/35 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#FAF8F5]">
                تعديل لون المنتج — {editingColor.productName}
              </h2>
              <button
                type="button"
                onClick={() => setEditingColor(null)}
                aria-label="إغلاق نافذة التعديل"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#B5B0A6] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#B5B0A6] mb-1">اسم اللون *</label>
                <input
                  type="text"
                  required
                  value={editColorName}
                  onChange={(e) => setEditColorName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">درجة اللون (Hex)</label>
                <div className="flex items-center gap-2.5">
                  <input
                    type="color"
                    value={editColorHex}
                    onChange={(e) => setEditColorHex(e.target.value)}
                    className="w-11 h-10 rounded-xl bg-[#19191F] border border-white/10 cursor-pointer p-1"
                  />
                  <input
                    type="text"
                    dir="ltr"
                    value={editColorHex}
                    onChange={(e) => setEditColorHex(e.target.value)}
                    className="flex-1 h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] tabular-nums focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingColor(null)}
                className="min-h-[40px] px-4 rounded-xl bg-[#19191F] border border-white/10 text-xs text-[#B5B0A6]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingColor}
                className="min-h-[40px] px-5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#E5C76B] disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingColor ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manager-Only Edit Movement Modal */}
      {isManager && editingMovement && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تعديل سجل حركة المخزون"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveMovementEdit}
            className="max-w-lg w-full rounded-2xl bg-[#121216] border border-[#D4AF37]/35 p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#FAF8F5]">
                تعديل حركة المخزون — {editingMovement.productNameSnapshot}
              </h2>
              <button
                type="button"
                onClick={() => setEditingMovement(null)}
                aria-label="إغلاق نافذة التعديل"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#B5B0A6] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-[#B5B0A6] mb-1">نوع الحركة</label>
                <select
                  value={editMovType}
                  onChange={(e) => setEditMovType(e.target.value as InventoryMovementType)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                >
                  {MOVEMENT_TYPE_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {MOVEMENT_LABELS[t]?.label || t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">التغير في الكمية *</label>
                <input
                  type="number"
                  required
                  value={editMovDelta}
                  onChange={(e) => setEditMovDelta(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] tabular-nums focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">سعر الوحدة (ل.س)</label>
                <input
                  type="number"
                  min={0}
                  value={editMovPrice}
                  onChange={(e) => setEditMovPrice(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#D4AF37] font-bold tabular-nums focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[#B5B0A6] mb-1">ملاحظة</label>
                <input
                  type="text"
                  value={editMovNote}
                  onChange={(e) => setEditMovNote(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingMovement(null)}
                className="min-h-[40px] px-4 rounded-xl bg-[#19191F] border border-white/10 text-xs text-[#B5B0A6]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingMovement}
                className="min-h-[40px] px-5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#E5C76B] disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingMovement ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manager-Only Delete Color Confirmation */}
      <ConfirmDeleteModal
        open={Boolean(isManager && deletingColor)}
        title={`حذف اللون «${deletingColor?.color.name || ''}»`}
        description={`سيتم حذف اللون «${deletingColor?.color.name || ''}» وكافة مقاساته المرتبطة من منتج «${deletingColor?.productName || ''}» نهائياً (بشرط عدم وجود حجوزات نشطة عليه).`}
        loading={deletingBusy}
        onCancel={() => setDeletingColor(null)}
        onConfirm={handleConfirmDeleteColor}
      />

      {/* Manager-Only Delete Variant Confirmation */}
      <ConfirmDeleteModal
        open={Boolean(isManager && deletingVariant)}
        title="حذف تركيبة اللون والمقاس"
        description={`هل تريدين حذف التركيبة (${deletingVariant?.variant.colorName || ''}${deletingVariant?.variant.sizeLabel ? ` · مقاس ${deletingVariant.variant.sizeLabel}` : ''}) من منتج «${deletingVariant?.productName || ''}» نهائياً؟`}
        loading={deletingBusy}
        onCancel={() => setDeletingVariant(null)}
        onConfirm={handleConfirmDeleteVariant}
      />

      {/* Manager-Only Delete Movement Confirmation */}
      <ConfirmDeleteModal
        open={Boolean(isManager && deletingMovement)}
        title="حذف سجل من دفتر المخزون"
        description={`هل تريدين حذف سجل الحركة لمنتج «${deletingMovement?.productNameSnapshot || ''}» نهائياً من دفتر حركات المخزون؟`}
        loading={deletingBusy}
        onCancel={() => setDeletingMovement(null)}
        onConfirm={handleConfirmDeleteMovement}
      />
    </div>
  );
};

