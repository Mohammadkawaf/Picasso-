import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  X,
  ImagePlus,
  RotateCcw,
  Check,
  Scissors,
  SlidersHorizontal,
  SplitSquareHorizontal,
  Eye,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import {
  DEFAULT_STUDIO_ADJUSTMENTS,
  LIGHTING_PRESETS,
  STUDIO_BACKDROPS,
  StudioAdjustments,
  removeImageBackgroundFree,
  renderStudioPreview,
} from '../../utils/imageStudio';

interface PhotoStudioModalProps {
  isOpen: boolean;
  initialImageUrl?: string;
  onClose: () => void;
  onApply: (finalDataUrl: string) => void;
}

type PreviewTab = 'split' | 'after' | 'before';

export const PhotoStudioModal: React.FC<PhotoStudioModalProps> = ({
  isOpen,
  initialImageUrl,
  onClose,
  onApply,
}) => {
  const [sourceUrl, setSourceUrl] = useState<string>(initialImageUrl || '');
  const [cutoutUrl, setCutoutUrl] = useState<string | null>(null);
  const [adjustments, setAdjustments] = useState<StudioAdjustments>(DEFAULT_STUDIO_ADJUSTMENTS);

  const [renderedUrl, setRenderedUrl] = useState<string>('');
  const [estimatedKb, setEstimatedKb] = useState<number>(0);

  const [isRemovingBg, setIsRemovingBg] = useState(false);
  const [bgProgress, setBgProgress] = useState(0);
  const [bgStageText, setBgStageText] = useState('');
  const [bgError, setBgError] = useState('');

  const [previewTab, setPreviewTab] = useState<PreviewTab>('split');
  const [splitPercent, setSplitPercent] = useState(55);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);

  // Reset modal state whenever opened or initialImageUrl changes
  useEffect(() => {
    if (!isOpen) return;
    setSourceUrl(initialImageUrl || '');
    setCutoutUrl(null);
    setRenderedUrl(initialImageUrl || '');
    setEstimatedKb(0);
    setBgError('');
    setBgProgress(0);
    setBgStageText('');
    setPreviewTab('split');
    setSplitPercent(55);
    setAdjustments({
      ...DEFAULT_STUDIO_ADJUSTMENTS,
      backdrop: 'original',
    });
  }, [isOpen, initialImageUrl]);

  // Live Canvas preview re-render whenever adjustments, sourceUrl, or cutoutUrl change
  useEffect(() => {
    if (!isOpen || !sourceUrl) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await renderStudioPreview({
          sourceUrl,
          cutoutUrl,
          adjustments,
        });
        if (!cancelled) {
          setRenderedUrl(res.dataUrl);
          setEstimatedKb(res.estimatedKb);
        }
      } catch {
        if (!cancelled) {
          setRenderedUrl(sourceUrl);
        }
      }
    }, 35);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, sourceUrl, cutoutUrl, adjustments]);

  if (!isOpen) return null;

  const handleSelectLocalFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSourceUrl(reader.result);
        setCutoutUrl(null);
        setBgError('');
        setAdjustments((prev) => ({ ...prev, backdrop: 'original' }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveBackground = async () => {
    if (!sourceUrl || isRemovingBg) return;
    setIsRemovingBg(true);
    setBgError('');
    setBgProgress(5);
    setBgStageText('جاري تحضير نموذج العزل المجاني...');
    try {
      const transparentCutout = await removeImageBackgroundFree(sourceUrl, (pct, label) => {
        setBgProgress(pct);
        setBgStageText(label);
      });
      setCutoutUrl(transparentCutout);
      setAdjustments((prev) => ({
        ...prev,
        backdrop: prev.backdrop === 'original' ? 'obsidian' : prev.backdrop,
      }));
      setPreviewTab('split');
    } catch (err) {
      setBgError(
        err instanceof Error && err.message
          ? `تعذر عزل الخلفية تلقائياً (${err.message}). يمكنك الاستمرار بتحسين الإضاءة والتباين.`
          : 'تعذر تحميل نموذج عزل الخلفية في هذه اللحظة — يمكنك تحسين الإضاءة والتباين مباشرة.'
      );
    } finally {
      setIsRemovingBg(false);
    }
  };

  const handleSelectBackdrop = (id: StudioAdjustments['backdrop']) => {
    if (id !== 'original' && !cutoutUrl) {
      setAdjustments((prev) => ({ ...prev, backdrop: id }));
      void handleRemoveBackground();
      return;
    }
    setAdjustments((prev) => ({ ...prev, backdrop: id }));
  };

  const updateSplitFromClientX = (clientX: number) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const pct = Math.min(96, Math.max(4, ((clientX - rect.left) / Math.max(1, rect.width)) * 100));
    setSplitPercent(Math.round(pct));
  };

  const handleApplyFinal = () => {
    if (!renderedUrl) return;
    onApply(renderedUrl);
    onClose();
  };

  const activeOutputUrl = renderedUrl || sourceUrl;
  const isUsingStudioBackdrop = Boolean(cutoutUrl && adjustments.backdrop !== 'original');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="استوديو بيكاسو المجاني لتحسين الصور"
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
    >
      <div className="w-full max-w-5xl rounded-2xl bg-[#121216] border border-[#D4AF37]/40 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-white/[0.08] bg-[#16161B]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37] shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-[#FAF8F5] truncate">
                استوديو بيكاسو لتحسين الصور (مجاني 100%)
              </h2>
              <p className="text-[11px] text-[#9C978E] truncate">
                عزل الخلفية، تركيب خلفية استوديو فاخرة، وتحسين الإضاءة مع معاينة قبل وبعد.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الاستوديو"
            className="min-h-[38px] min-w-[38px] rounded-xl bg-[#19191F] text-[#B5B0A6] hover:text-white flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-4 sm:p-6 max-h-[82vh] overflow-y-auto">
          {/* Right (RTL): Before/After Interactive Preview Stage */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl bg-[#19191F] border border-white/10 p-1">
                <button
                  type="button"
                  onClick={() => setPreviewTab('split')}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                    previewTab === 'split'
                      ? 'bg-[#D4AF37] text-[#0A0A0C]'
                      : 'text-[#B5B0A6] hover:text-white'
                  }`}
                >
                  <SplitSquareHorizontal className="w-3.5 h-3.5" />
                  <span>مقارنة قبل / بعد</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab('after')}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                    previewTab === 'after'
                      ? 'bg-[#D4AF37] text-[#0A0A0C]'
                      : 'text-[#B5B0A6] hover:text-white'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>بعد التحسين</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab('before')}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                    previewTab === 'before'
                      ? 'bg-[#D4AF37] text-[#0A0A0C]'
                      : 'text-[#B5B0A6] hover:text-white'
                  }`}
                >
                  الأصل
                </button>
              </div>

              <label className="min-h-[36px] px-3 rounded-xl bg-[#19191F] border border-dashed border-[#D4AF37]/45 text-xs text-[#FAF8F5] inline-flex items-center gap-1.5 cursor-pointer hover:border-[#D4AF37]">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleSelectLocalFile}
                  className="sr-only"
                />
                <ImagePlus className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>{sourceUrl ? 'تغيير الصورة' : 'اختيار صورة من الجهاز'}</span>
              </label>
            </div>

            {/* 4:3 Preview Stage */}
            <div
              ref={stageRef}
              onPointerDown={(e) => {
                if (previewTab !== 'split' || !sourceUrl) return;
                isDraggingRef.current = true;
                updateSplitFromClientX(e.clientX);
              }}
              onPointerMove={(e) => {
                if (!isDraggingRef.current || previewTab !== 'split') return;
                updateSplitFromClientX(e.clientX);
              }}
              onPointerUp={() => {
                isDraggingRef.current = false;
              }}
              onPointerLeave={() => {
                isDraggingRef.current = false;
              }}
              className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden border border-white/10 bg-[#0A0A0C] select-none touch-none"
              style={
                adjustments.backdrop === 'transparent' && isUsingStudioBackdrop
                  ? {
                      backgroundImage:
                        'repeating-conic-gradient(#232329 0% 25%, #141418 0% 50%)',
                      backgroundSize: '20px 20px',
                    }
                  : undefined
              }
            >
              {!sourceUrl ? (
                <label className="w-full h-full flex flex-col items-center justify-center gap-3 cursor-pointer p-6 text-center">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleSelectLocalFile}
                    className="sr-only"
                  />
                  <div className="w-14 h-14 rounded-2xl bg-[#19191F] border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37]">
                    <ImagePlus className="w-7 h-7" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-[#FAF8F5]">
                      اختاري صورة القطعة للبدء بالتحسين
                    </p>
                    <p className="text-xs text-[#9C978E]">
                      يدعم صور الكاميرا والمعرض — يمكنكِ عزل الخلفية وتحسين الإضاءة مجاناً
                    </p>
                  </div>
                </label>
              ) : (
                <>
                  {previewTab === 'before' && (
                    <img
                      src={sourceUrl}
                      alt="الصورة الأصلية قبل التعديل"
                      className="w-full h-full object-contain bg-[#0A0A0C]"
                    />
                  )}

                  {previewTab === 'after' && (
                    <img
                      src={activeOutputUrl}
                      alt="الصورة المحسّنة"
                      className="w-full h-full object-contain"
                    />
                  )}

                  {previewTab === 'split' && (
                    <>
                      {/* Base Layer: After Image */}
                      <img
                        src={activeOutputUrl}
                        alt="بعد التحسين"
                        className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                      />

                      {/* Clipped Layer: Before Image */}
                      <div
                        className="absolute inset-0 overflow-hidden pointer-events-none"
                        style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
                      >
                        <img
                          src={sourceUrl}
                          alt="قبل التعديل"
                          className="w-full h-full object-contain bg-[#0A0A0C]"
                        />
                      </div>

                      {/* Draggable Divider */}
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-[#D4AF37] shadow-[0_0_12px_rgba(212,175,55,0.8)] cursor-ew-resize"
                        style={{ left: `${splitPercent}%` }}
                      >
                        <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-[#D4AF37] text-[#0A0A0C] shadow-lg flex items-center justify-center border-2 border-[#0A0A0C]">
                          <SplitSquareHorizontal className="w-4 h-4" />
                        </div>
                      </div>

                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/75 border border-white/15 text-[11px] font-semibold text-[#FAF8F5] pointer-events-none">
                        قبل التعديل
                      </span>
                      <span className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-[#D4AF37] text-[11px] font-bold text-[#0A0A0C] pointer-events-none">
                        بعد التحسين
                      </span>
                    </>
                  )}

                  {isRemovingBg && (
                    <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-6 text-center z-10">
                      <Loader2 className="w-8 h-8 text-[#D4AF37] animate-spin" />
                      <p className="text-xs sm:text-sm font-bold text-[#FAF8F5]">{bgStageText}</p>
                      <div className="w-full max-w-xs h-2 rounded-full bg-[#19191F] overflow-hidden border border-white/10">
                        <div
                          className="h-full bg-[#D4AF37] transition-all duration-200"
                          style={{ width: `${bgProgress}%` }}
                        />
                      </div>
                      <span className="text-[11px] text-[#D4AF37] tabular-nums">{bgProgress}%</span>
                    </div>
                  )}
                </>
              )}
            </div>

            {sourceUrl && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9C978E]">
                <span>
                  {previewTab === 'split'
                    ? 'اسحبي المؤشر الذهبي يميناً ويساراً للمقارنة بين الأصل والنتيجة'
                    : previewTab === 'after'
                    ? 'عرض المعاينة النهائية كما ستظهر للعميلة في المتجر'
                    : 'عرض الصورة الأصلية المرفوعة'}
                </span>
                {estimatedKb > 0 && (
                  <span className="text-[#D4AF37] font-semibold tabular-nums" dir="ltr">
                    1200×900 · ~{estimatedKb} KB
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Left (RTL): Studio Tools */}
          <div className="lg:col-span-5 space-y-4">
            {/* Background Removal Section */}
            <div className="bg-[#19191F] border border-white/[0.08] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[#D4AF37] flex items-center gap-1.5">
                  <Scissors className="w-4 h-4" />
                  <span>تنظيف وعزل الخلفية بالذكاء الاصطناعي</span>
                </h3>
                {cutoutUrl && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    تم العزل
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={!sourceUrl || isRemovingBg}
                onClick={handleRemoveBackground}
                className="w-full min-h-[42px] px-4 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#E5C76B] disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {isRemovingBg
                    ? 'جاري عزل الخلفية...'
                    : cutoutUrl
                    ? 'إعادة عزل الخلفية'
                    : 'عزل وإزالة الخلفية مجاناً الآن'}
                </span>
              </button>

              {bgError && (
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{bgError}</span>
                </div>
              )}

              {/* Studio Backdrops */}
              <div className="space-y-2 pt-1">
                <p className="text-[11px] text-[#B5B0A6]">خلفية الاستوديو:</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {STUDIO_BACKDROPS.map((b) => {
                    const active = adjustments.backdrop === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        disabled={!sourceUrl || isRemovingBg}
                        onClick={() => handleSelectBackdrop(b.id)}
                        className={`p-2 rounded-xl border text-right flex items-center gap-2 transition-all disabled:opacity-50 ${
                          active
                            ? 'bg-[#121216] border-[#D4AF37] text-[#FAF8F5]'
                            : 'bg-[#121216]/70 border-white/10 text-[#B5B0A6] hover:border-white/25'
                        }`}
                      >
                        <span
                          className="w-5 h-5 rounded-md border border-white/25 shrink-0"
                          style={{ background: b.swatchStyle }}
                        />
                        <span className="text-[11px] font-medium truncate">{b.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Lighting & Framing Controls */}
            <div className="bg-[#19191F] border border-white/[0.08] rounded-xl p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#D4AF37] flex items-center gap-1.5">
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>تحسين الإضاءة والوضوح</span>
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setAdjustments((prev) => ({
                      ...DEFAULT_STUDIO_ADJUSTMENTS,
                      backdrop: cutoutUrl ? prev.backdrop : 'original',
                    }))
                  }
                  className="text-[11px] text-[#B5B0A6] hover:text-[#D4AF37] inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>إعادة ضبط</span>
                </button>
              </div>

              {/* Quick Lighting Presets */}
              <div className="grid grid-cols-2 gap-1.5">
                {LIGHTING_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={!sourceUrl}
                    onClick={() =>
                      setAdjustments((prev) => ({
                        ...prev,
                        ...preset.values,
                      }))
                    }
                    className="min-h-[34px] px-2.5 rounded-lg bg-[#121216] border border-white/10 text-[11px] text-[#FAF8F5] hover:border-[#D4AF37] disabled:opacity-50 truncate"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Sliders */}
              <div className="space-y-2.5 text-xs">
                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px] text-[#B5B0A6]">
                    <span>الإضاءة</span>
                    <span className="tabular-nums text-[#D4AF37]" dir="ltr">
                      {adjustments.brightness > 0
                        ? `+${adjustments.brightness}%`
                        : `${adjustments.brightness}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-30}
                    max={45}
                    value={adjustments.brightness}
                    onChange={(e) =>
                      setAdjustments((prev) => ({ ...prev, brightness: Number(e.target.value) }))
                    }
                    className="w-full accent-[#D4AF37]"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px] text-[#B5B0A6]">
                    <span>التباين والحدّة</span>
                    <span className="tabular-nums text-[#D4AF37]" dir="ltr">
                      {adjustments.contrast > 0
                        ? `+${adjustments.contrast}%`
                        : `${adjustments.contrast}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-20}
                    max={40}
                    value={adjustments.contrast}
                    onChange={(e) =>
                      setAdjustments((prev) => ({ ...prev, contrast: Number(e.target.value) }))
                    }
                    className="w-full accent-[#D4AF37]"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px] text-[#B5B0A6]">
                    <span>تشبّع الألوان</span>
                    <span className="tabular-nums text-[#D4AF37]" dir="ltr">
                      {adjustments.saturation > 0
                        ? `+${adjustments.saturation}%`
                        : `${adjustments.saturation}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-25}
                    max={35}
                    value={adjustments.saturation}
                    onChange={(e) =>
                      setAdjustments((prev) => ({ ...prev, saturation: Number(e.target.value) }))
                    }
                    className="w-full accent-[#D4AF37]"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px] text-[#B5B0A6]">
                    <span>حجم القطعة داخل الإطار</span>
                    <span className="tabular-nums text-[#D4AF37]" dir="ltr">
                      {Math.round(adjustments.productScale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={72}
                    max={104}
                    value={Math.round(adjustments.productScale * 100)}
                    onChange={(e) =>
                      setAdjustments((prev) => ({
                        ...prev,
                        productScale: Number(e.target.value) / 100,
                      }))
                    }
                    className="w-full accent-[#D4AF37]"
                  />
                </label>

                {isUsingStudioBackdrop && adjustments.backdrop !== 'transparent' && (
                  <label className="flex items-center justify-between pt-1 cursor-pointer">
                    <span className="text-[11px] text-[#FAF8F5]">
                      إضافة ظل استوديو واقعي أسفل القطعة
                    </span>
                    <input
                      type="checkbox"
                      checked={adjustments.studioShadow}
                      onChange={(e) =>
                        setAdjustments((prev) => ({ ...prev, studioShadow: e.target.checked }))
                      }
                      className="rounded border-white/20 accent-[#D4AF37]"
                    />
                  </label>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-t border-white/[0.08] bg-[#16161B]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 rounded-xl bg-[#19191F] border border-white/10 text-xs text-[#B5B0A6] hover:text-white"
          >
            إلغاء
          </button>

          <button
            type="button"
            disabled={!activeOutputUrl || isRemovingBg}
            onClick={handleApplyFinal}
            className="min-h-[44px] px-6 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs sm:text-sm font-bold inline-flex items-center gap-2 hover:bg-[#E5C76B] disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            <span>اعتماد الصورة وإضافتها</span>
          </button>
        </div>
      </div>
    </div>
  );
};
