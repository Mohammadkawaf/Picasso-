export type StudioBackdropId =
  | 'original'
  | 'obsidian'
  | 'champagne'
  | 'ivory'
  | 'pearl_gray'
  | 'pure_white'
  | 'transparent';

export type StudioLightingPresetId =
  | 'natural'
  | 'warm_luxury'
  | 'crisp_leather'
  | 'bright_boost';

export interface StudioAdjustments {
  backdrop: StudioBackdropId;
  brightness: number; // -30 to +45
  contrast: number; // -20 to +40
  saturation: number; // -25 to +35
  warmth: number; // 0 to 30
  studioShadow: boolean;
  productScale: number; // 0.72 to 1.04
}

export const DEFAULT_STUDIO_ADJUSTMENTS: StudioAdjustments = {
  backdrop: 'obsidian',
  brightness: 8,
  contrast: 10,
  saturation: 8,
  warmth: 6,
  studioShadow: true,
  productScale: 0.88,
};

export const STUDIO_BACKDROPS: Array<{
  id: StudioBackdropId;
  label: string;
  swatchStyle: string;
  requiresCutout: boolean;
}> = [
  {
    id: 'obsidian',
    label: 'أوبسيديان فاخر',
    swatchStyle: 'radial-gradient(circle at 50% 35%, #2a241a 0%, #0a0a0c 85%)',
    requiresCutout: true,
  },
  {
    id: 'champagne',
    label: 'برونز شمبانيا',
    swatchStyle: 'radial-gradient(circle at 50% 30%, #3d3020 0%, #12100e 85%)',
    requiresCutout: true,
  },
  {
    id: 'ivory',
    label: 'رخام عاجي',
    swatchStyle: 'linear-gradient(145deg, #f8f4ec 0%, #e4dacb 100%)',
    requiresCutout: true,
  },
  {
    id: 'pearl_gray',
    label: 'لؤلؤي محايد',
    swatchStyle: 'linear-gradient(145deg, #e2e0dc 0%, #beb9b0 100%)',
    requiresCutout: true,
  },
  {
    id: 'pure_white',
    label: 'أبيض استوديو',
    swatchStyle: 'linear-gradient(145deg, #ffffff 0%, #f1f1f4 100%)',
    requiresCutout: true,
  },
  {
    id: 'transparent',
    label: 'شفاف بدون خلفية',
    swatchStyle:
      'repeating-conic-gradient(#2a2a32 0% 25%, #18181d 0% 50%) 50% / 12px 12px',
    requiresCutout: true,
  },
  {
    id: 'original',
    label: 'إبقاء الخلفية الأصلية',
    swatchStyle: 'linear-gradient(135deg, #19191f 0%, #2a2a32 100%)',
    requiresCutout: false,
  },
];

export const LIGHTING_PRESETS: Array<{
  id: StudioLightingPresetId;
  label: string;
  values: Pick<StudioAdjustments, 'brightness' | 'contrast' | 'saturation' | 'warmth'>;
}> = [
  {
    id: 'warm_luxury',
    label: 'إضاءة استوديو دافئة',
    values: { brightness: 8, contrast: 10, saturation: 8, warmth: 10 },
  },
  {
    id: 'crisp_leather',
    label: 'إبراز تفاصيل الجلد',
    values: { brightness: 4, contrast: 20, saturation: 12, warmth: 4 },
  },
  {
    id: 'bright_boost',
    label: 'تفتيح صور الإضاءة الخافتة',
    values: { brightness: 24, contrast: 8, saturation: 6, warmth: 4 },
  },
  {
    id: 'natural',
    label: 'طبيعي متوازن',
    values: { brightness: 0, contrast: 0, saturation: 0, warmth: 0 },
  },
];

const CANVAS_W = 1200;
const CANVAS_H = 900;

function estimateDataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] || '';
  return Math.floor((base64.length * 3) / 4);
}

export async function sourceToBlob(src: string): Promise<Blob> {
  const res = await fetch(src);
  if (!res.ok) {
    throw new Error('تعذر تحميل الصورة للمعالجة');
  }
  return res.blob();
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذر قراءة الصورة داخل المحرر'));
    img.src = src;
  });
}

async function loadSafeCanvasImage(src: string): Promise<{ img: HTMLImageElement; revoke?: () => void }> {
  if (src.startsWith('data:') || src.startsWith('blob:')) {
    const img = await loadHtmlImage(src);
    return { img };
  }
  const blob = await sourceToBlob(src);
  const objUrl = URL.createObjectURL(blob);
  try {
    const img = await loadHtmlImage(objUrl);
    return { img, revoke: () => URL.revokeObjectURL(objUrl) };
  } catch (err) {
    URL.revokeObjectURL(objUrl);
    throw err;
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('تعذر تحويل الصورة الناتجة'));
      }
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة الناتجة'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Downscales large source photos to <= 1280px before segmentation
 * so client-side AI inference stays fast and memory-safe on mobile devices.
 */
async function prepareCompactInputBlob(src: string): Promise<Blob> {
  const { img, revoke } = await loadSafeCanvasImage(src);
  try {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(w, h, 1));
    const tw = Math.max(1, Math.round(w * scale));
    const th = Math.max(1, Math.round(h * scale));

    const c = document.createElement('canvas');
    c.width = tw;
    c.height = th;
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('المتصفح لا يدعم Canvas');
    ctx.drawImage(img, 0, 0, tw, th);

    return await new Promise<Blob>((resolve, reject) => {
      c.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('تعذر تجهيز الصورة للعزل'))),
        'image/png'
      );
    });
  } finally {
    revoke?.();
  }
}

const STAGE_LABELS: Record<string, string> = {
  'fetch:': 'جاري تحميل نموذج العزل الذكي (لأول مرة فقط)...',
  'compute:inference': 'جاري تحليل الحواف وفصل القطعة بدقة...',
  'compute:mask': 'جاري تنعيم حواف القطعة...',
};

export async function removeImageBackgroundFree(
  src: string,
  onProgress?: (percent: number, label: string) => void
): Promise<string> {
  onProgress?.(5, 'جاري تجهيز الصورة...');
  const inputBlob = await prepareCompactInputBlob(src);

  const { removeBackground } = await import('@imgly/background-removal');

  const resultBlob = await removeBackground(inputBlob, {
    model: 'isnet_quint8',
    output: {
      format: 'image/png',
      quality: 1,
    },
    progress: (key: string, current: number, total: number) => {
      const ratio = total > 0 ? Math.min(1, Math.max(0, current / total)) : 0;
      const pct = Math.max(8, Math.min(96, Math.round(ratio * 100)));
      const matchedStage = Object.entries(STAGE_LABELS).find(([prefix]) =>
        key.startsWith(prefix)
      );
      onProgress?.(pct, matchedStage?.[1] || 'جاري عزل الخلفية بالذكاء الاصطناعي...');
    },
  });

  onProgress?.(100, 'اكتمل عزل الخلفية بنجاح');
  return blobToDataUrl(resultBlob);
}

interface OpaqueBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

function findOpaqueBounds(img: HTMLImageElement): OpaqueBounds {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  const sampleW = Math.min(280, natW);
  const ratio = sampleW / Math.max(1, natW);
  const sampleH = Math.max(1, Math.round(natH * ratio));

  const c = document.createElement('canvas');
  c.width = sampleW;
  c.height = sampleH;
  const ctx = c.getContext('2d');
  if (!ctx) {
    return { x: 0, y: 0, width: natW, height: natH };
  }
  ctx.drawImage(img, 0, 0, sampleW, sampleH);
  const { data } = ctx.getImageData(0, 0, sampleW, sampleH);

  let minX = sampleW;
  let minY = sampleH;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < sampleH; y += 1) {
    for (let x = 0; x < sampleW; x += 1) {
      const alpha = data[(y * sampleW + x) * 4 + 3];
      if (alpha > 18) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { x: 0, y: 0, width: natW, height: natH };
  }

  const pad = 4;
  const sx = Math.max(0, Math.floor((minX - pad) / ratio));
  const sy = Math.max(0, Math.floor((minY - pad) / ratio));
  const ex = Math.min(natW, Math.ceil((maxX + pad + 1) / ratio));
  const ey = Math.min(natH, Math.ceil((maxY + pad + 1) / ratio));

  return {
    x: sx,
    y: sy,
    width: Math.max(1, ex - sx),
    height: Math.max(1, ey - sy),
  };
}

function drawStudioBackdrop(ctx: CanvasRenderingContext2D, backdrop: StudioBackdropId) {
  if (backdrop === 'transparent') {
    return;
  }

  if (backdrop === 'obsidian') {
    const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    bg.addColorStop(0, '#141317');
    bg.addColorStop(0.6, '#0d0c10');
    bg.addColorStop(1, '#070709');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    const glow = ctx.createRadialGradient(
      CANVAS_W * 0.5,
      CANVAS_H * 0.44,
      40,
      CANVAS_W * 0.5,
      CANVAS_H * 0.48,
      CANVAS_W * 0.58
    );
    glow.addColorStop(0, 'rgba(212, 175, 55, 0.16)');
    glow.addColorStop(0.55, 'rgba(212, 175, 55, 0.04)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    return;
  }

  if (backdrop === 'champagne') {
    const bg = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
    bg.addColorStop(0, '#2c2317');
    bg.addColorStop(0.55, '#191512');
    bg.addColorStop(1, '#0c0b0b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    const glow = ctx.createRadialGradient(
      CANVAS_W * 0.5,
      CANVAS_H * 0.42,
      30,
      CANVAS_W * 0.5,
      CANVAS_H * 0.46,
      CANVAS_W * 0.55
    );
    glow.addColorStop(0, 'rgba(229, 199, 107, 0.24)');
    glow.addColorStop(0.6, 'rgba(212, 175, 55, 0.06)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    return;
  }

  if (backdrop === 'ivory') {
    const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    bg.addColorStop(0, '#faf6ee');
    bg.addColorStop(0.7, '#efe7d8');
    bg.addColorStop(1, '#e1d4be');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    const glow = ctx.createRadialGradient(
      CANVAS_W * 0.5,
      CANVAS_H * 0.36,
      40,
      CANVAS_W * 0.5,
      CANVAS_H * 0.45,
      CANVAS_W * 0.62
    );
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    return;
  }

  if (backdrop === 'pearl_gray') {
    const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    bg.addColorStop(0, '#e8e6e1');
    bg.addColorStop(0.7, '#d5d1c9');
    bg.addColorStop(1, '#bdb7ad');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    const glow = ctx.createRadialGradient(
      CANVAS_W * 0.5,
      CANVAS_H * 0.38,
      40,
      CANVAS_W * 0.5,
      CANVAS_H * 0.45,
      CANVAS_W * 0.55
    );
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    return;
  }

  // pure_white
  const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  bg.addColorStop(0, '#ffffff');
  bg.addColorStop(0.75, '#f9f9fb');
  bg.addColorStop(1, '#ededf2');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

function buildFilterString(adj: StudioAdjustments): string {
  const b = Math.max(0.5, 1 + adj.brightness / 100);
  const c = Math.max(0.5, 1 + adj.contrast / 100);
  const s = Math.max(0.4, 1 + adj.saturation / 100);
  const sep = Math.max(0, Math.min(0.25, adj.warmth / 140));
  return `brightness(${b.toFixed(2)}) contrast(${c.toFixed(2)}) saturate(${s.toFixed(2)}) sepia(${sep.toFixed(2)})`;
}

export async function renderStudioPreview(options: {
  sourceUrl: string;
  cutoutUrl: string | null;
  adjustments: StudioAdjustments;
}): Promise<{ dataUrl: string; estimatedKb: number }> {
  const { sourceUrl, cutoutUrl, adjustments } = options;
  const shouldCompositeCutout = Boolean(cutoutUrl && adjustments.backdrop !== 'original');
  const activeSrc = shouldCompositeCutout && cutoutUrl ? cutoutUrl : sourceUrl;

  const { img, revoke } = await loadSafeCanvasImage(activeSrc);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('المتصفح لا يدعم معالجة الصور');

    if (shouldCompositeCutout) {
      drawStudioBackdrop(ctx, adjustments.backdrop);
      const bounds = findOpaqueBounds(img);

      const safePadding = 0.84;
      const maxDrawW = CANVAS_W * safePadding * adjustments.productScale;
      const maxDrawH = CANVAS_H * safePadding * adjustments.productScale;
      const fitScale = Math.min(maxDrawW / bounds.width, maxDrawH / bounds.height);

      const drawW = Math.round(bounds.width * fitScale);
      const drawH = Math.round(bounds.height * fitScale);
      const drawX = Math.round((CANVAS_W - drawW) / 2);
      const drawY = Math.round((CANVAS_H - drawH) / 2 - CANVAS_H * 0.015);

      if (adjustments.studioShadow && adjustments.backdrop !== 'transparent') {
        ctx.save();
        const isDarkBg =
          adjustments.backdrop === 'obsidian' || adjustments.backdrop === 'champagne';
        const shadowCenterX = CANVAS_W / 2;
        const shadowCenterY = drawY + drawH - Math.max(8, drawH * 0.03);
        const rx = Math.max(80, drawW * 0.44);
        const ry = Math.max(18, Math.min(46, drawH * 0.075));

        ctx.translate(shadowCenterX, shadowCenterY);
        ctx.scale(1, ry / rx);
        const shadowGrad = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
        shadowGrad.addColorStop(0, isDarkBg ? 'rgba(0, 0, 0, 0.72)' : 'rgba(20, 18, 15, 0.34)');
        shadowGrad.addColorStop(0.55, isDarkBg ? 'rgba(0, 0, 0, 0.35)' : 'rgba(20, 18, 15, 0.12)');
        shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = shadowGrad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.filter = buildFilterString(adjustments);
      ctx.drawImage(
        img,
        bounds.x,
        bounds.y,
        bounds.width,
        bounds.height,
        drawX,
        drawY,
        drawW,
        drawH
      );
      ctx.restore();
    } else {
      // Original background mode: cover/fit cleanly into 4:3 studio frame with lighting enhancements
      const natW = img.naturalWidth || img.width;
      const natH = img.naturalHeight || img.height;
      const scaleCover = Math.max(CANVAS_W / natW, CANVAS_H / natH) * adjustments.productScale;
      const drawW = Math.round(natW * scaleCover);
      const drawH = Math.round(natH * scaleCover);
      const drawX = Math.round((CANVAS_W - drawW) / 2);
      const drawY = Math.round((CANVAS_H - drawH) / 2);

      ctx.fillStyle = '#0A0A0C';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.save();
      ctx.filter = buildFilterString(adjustments);
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      ctx.restore();
    }

    const mime =
      adjustments.backdrop === 'transparent' && shouldCompositeCutout
        ? 'image/png'
        : 'image/webp';
    let dataUrl = canvas.toDataURL(mime, 0.86);
    if (mime === 'image/webp' && !dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    }

    return {
      dataUrl,
      estimatedKb: Math.max(1, Math.round(estimateDataUrlBytes(dataUrl) / 1024)),
    };
  } finally {
    revoke?.();
  }
}
