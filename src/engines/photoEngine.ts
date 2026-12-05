import JSZip from 'jszip';

export interface IdPhotoPreset {
  id: string;
  nameZh: string;
  nameEn: string;
  width: number;
  height: number;
  mmLabel: string;
  pro: boolean;
}

export const ID_PHOTO_PRESETS: IdPhotoPreset[] = [
  { id: '1inch', nameZh: '一寸证件照', nameEn: '1-Inch ID', width: 295, height: 413, mmLabel: '25×35mm', pro: false },
  { id: '2inch', nameZh: '二寸证件照', nameEn: '2-Inch ID', width: 413, height: 579, mmLabel: '35×49mm', pro: false },
  { id: 'small1inch', nameZh: '小一寸 / 驾照', nameEn: 'Small 1-Inch', width: 260, height: 378, mmLabel: '22×32mm', pro: true },
  { id: 'large1inch', nameZh: '大一寸 / 护照', nameEn: 'Large 1-Inch / Passport', width: 390, height: 567, mmLabel: '33×48mm', pro: true },
  { id: 'visa2x2', nameZh: '美签 / 2×2寸', nameEn: 'US Visa 2×2"', width: 600, height: 600, mmLabel: '51×51mm', pro: true },
  { id: 'teacher', nameZh: '教资 / 考公报考', nameEn: 'Exam / Teacher', width: 295, height: 413, mmLabel: '25×35mm', pro: true },
];

export interface PrintSheetPreset {
  id: '6inch' | '5inch';
  nameZh: string;
  nameEn: string;
  width: number;
  height: number;
}

export const PRINT_SHEETS: PrintSheetPreset[] = [
  { id: '6inch', nameZh: '6寸相纸 (152×102mm)', nameEn: '6-Inch Photo Paper (152×102mm)', width: 1800, height: 1200 },
  { id: '5inch', nameZh: '5寸相纸 (127×89mm)', nameEn: '5-Inch Photo Paper (127×89mm)', width: 1500, height: 1050 },
];

export function computeCoverCropRect(srcW: number, srcH: number, targetW: number, targetH: number) {
  if ([srcW, srcH, targetW, targetH].some(dimension => !Number.isFinite(dimension) || dimension <= 0)) {
    throw new RangeError('Source and target dimensions must be finite and positive.');
  }

  const sourceAspect = srcW / srcH;
  const targetAspect = targetW / targetH;
  const sw = sourceAspect > targetAspect ? srcH * targetAspect : srcW;
  const sh = sourceAspect < targetAspect ? srcW / targetAspect : srcH;
  return { sx: (srcW - sw) / 2, sy: (srcH - sh) / 2, sw, sh };
}

export interface Placement {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function computePrintSheetLayout(
  photoW: number, photoH: number, sheetW: number, sheetH: number, marginPx = 40, gapPx = 20,
): { placements: Placement[]; cols: number; rows: number; rotated: boolean; count: number } {
  const placements: Placement[] = [];
  const empty = { placements, cols: 0, rows: 0, rotated: false, count: 0 };
  if ([photoW, photoH, sheetW, sheetH].some(dimension => !Number.isFinite(dimension) || dimension <= 0) ||
      [marginPx, gapPx].some(spacing => !Number.isFinite(spacing) || spacing < 0)) {
    return empty;
  }

  const availableW = sheetW - 2 * marginPx;
  const availableH = sheetH - 2 * marginPx;
  const measure = (w: number, h: number) => {
    const cols = Math.max(0, Math.floor((availableW + gapPx) / (w + gapPx)));
    const rows = Math.max(0, Math.floor((availableH + gapPx) / (h + gapPx)));
    return { w, h, cols, rows, count: cols * rows };
  };
  const upright = measure(photoW, photoH);
  const sideways = measure(photoH, photoW);
  const rotated = sideways.count > upright.count;
  const { w, h, cols, rows, count } = rotated ? sideways : upright;
  if (!count) return empty;

  const left = (sheetW - (cols * w + (cols - 1) * gapPx)) / 2;
  const top = (sheetH - (rows * h + (rows - 1) * gapPx)) / 2;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      placements.push({ x: left + col * (w + gapPx), y: top + row * (h + gapPx), w, h });
    }
  }
  return { placements, cols, rows, rotated, count };
}

function createCanvas(width: number, height: number, bgColor: string) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not create a 2D canvas context.');
  context.fillStyle = bgColor;
  context.fillRect(0, 0, width, height);
  return { canvas, context };
}

function drawWatermark(context: CanvasRenderingContext2D, text: string) {
  const { width, height } = context.canvas;
  context.save();
  context.translate(width / 2, height / 2);
  context.rotate(-Math.PI / 4);
  context.globalAlpha = 0.28;
  context.fillStyle = '#222222';
  context.font = `bold ${Math.round(Math.min(width, height) * 0.12)}px sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, 0, 0, Math.min(width, height) * 0.9);
  context.restore();
}

export function renderIdPhotoCanvas(
  source: CanvasImageSource, srcW: number, srcH: number, preset: IdPhotoPreset,
  options?: { bgColor?: string; borderPx?: number; previewWatermark?: string },
): HTMLCanvasElement {
  const { width, height } = preset;
  const { sx, sy, sw, sh } = computeCoverCropRect(srcW, srcH, width, height);
  const { canvas, context } = createCanvas(width, height, options?.bgColor ?? '#FFFFFF');
  context.drawImage(source, sx, sy, sw, sh, 0, 0, width, height);
  const border = Math.min(options?.borderPx ?? 0, width, height);
  if (border > 0) {
    context.strokeStyle = 'rgba(0, 0, 0, 0.22)';
    context.lineWidth = border;
    context.strokeRect(border / 2, border / 2, width - border, height - border);
  }
  if (options?.previewWatermark) drawWatermark(context, options.previewWatermark);
  return canvas;
}

export function renderPrintSheetCanvas(
  source: CanvasImageSource, srcW: number, srcH: number, preset: IdPhotoPreset, sheet: PrintSheetPreset,
  options?: { bgColor?: string; showCutGuides?: boolean; marginPx?: number; gapPx?: number; previewWatermark?: string },
): { canvas: HTMLCanvasElement; layout: ReturnType<typeof computePrintSheetLayout> } {
  const photo = renderIdPhotoCanvas(source, srcW, srcH, preset, { bgColor: options?.bgColor });
  const { canvas, context } = createCanvas(sheet.width, sheet.height, '#FFFFFF');
  const layout = computePrintSheetLayout(preset.width, preset.height, sheet.width, sheet.height, options?.marginPx, options?.gapPx);
  for (const { x, y, w, h } of layout.placements) {
    if (layout.rotated) {
      context.save();
      context.translate(x + w, y);
      context.rotate(Math.PI / 2);
      context.drawImage(photo, 0, 0, h, w);
      context.restore();
    } else {
      context.drawImage(photo, x, y, w, h);
    }
  }

  if (options?.showCutGuides !== false && layout.count > 0) {
    context.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    context.setLineDash([4, 4]);
    for (const { x, y, w, h } of layout.placements) context.strokeRect(x, y, w, h);
    context.setLineDash([]);
  }
  if (options?.previewWatermark) drawWatermark(context, options.previewWatermark);
  return { canvas, layout };
}

export interface EcomBatchOptions {
  size: 800 | 1080;
  paddingPct: number;
  bgColor: string;
  badgeText?: string;
  badgeBg?: string;
  badgeColor?: string;
  format: 'image/jpeg' | 'image/png' | 'image/webp';
  quality: number;
  previewWatermark?: string;
}

export interface ProcessedEcomItem {
  originalName: string;
  outputName: string;
  blob: Blob;
  previewUrl: string;
  width: number;
  height: number;
}

async function loadImage(file: File) {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
  }

  const image = new Image();
  const url = URL.createObjectURL(file);
  const release = () => URL.revokeObjectURL(url);
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error(`Could not decode ${file.name}.`));
      image.src = url;
    });
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, release };
  } catch (error) {
    release();
    throw error;
  }
}

function drawBadge(context: CanvasRenderingContext2D, text: string, options: EcomBatchOptions) {
  const inset = options.size * 0.04;
  const height = options.size * 0.075;
  const horizontalPadding = height * 0.4;
  context.font = `bold ${Math.round(height * 0.48)}px sans-serif`;
  const width = Math.min(context.measureText(text).width + 2 * horizontalPadding, options.size - 2 * inset);
  context.fillStyle = options.badgeBg ?? '#222222';
  context.beginPath();
  context.roundRect(inset, inset, width, height, height / 2);
  context.fill();
  context.fillStyle = options.badgeColor ?? '#FFFFFF';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, inset + width / 2, inset + height / 2, width - 2 * horizontalPadding);
}

export async function processEcommerceBatch(
  files: File[], options: EcomBatchOptions,
): Promise<{ items: ProcessedEcomItem[]; zipBlob: Blob }> {
  const { size, paddingPct, bgColor, badgeText, format, quality, previewWatermark } = options;
  if (!Number.isFinite(paddingPct) || paddingPct < 0 || paddingPct >= 50) {
    throw new RangeError('Padding percentage per side must be at least 0 and less than 50.');
  }
  const zip = new JSZip();
  const names = new Set<string>();
  const items: ProcessedEcomItem[] = [];
  const innerSize = size * (1 - 2 * paddingPct / 100);

  try {
    for (const file of files) {
      const { canvas, context } = createCanvas(size, size, bgColor);
      const { source, width, height, release } = await loadImage(file);
      try {
        if (!(width > 0 && height > 0)) throw new Error(`Invalid image dimensions for ${file.name}.`);
        const scale = innerSize / Math.max(width, height);
        const w = width * scale;
        const h = height * scale;
        context.drawImage(source, (size - w) / 2, (size - h) / 2, w, h);
      } finally {
        release();
      }
      if (badgeText) drawBadge(context, badgeText, options);
      if (previewWatermark) drawWatermark(context, previewWatermark);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(result => {
          if (result) resolve(result);
          else reject(new Error(`Could not encode ${file.name}.`));
        }, format, quality);
      });
      const extension = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
      const stem = file.name.replace(/[\\/]/g, '_').replace(/\.[^.]+$/, '').trim() || 'photo';
      let outputName = `${stem}.${extension}`;
      for (let suffix = 2; names.has(outputName.toLowerCase()); suffix++) {
        outputName = `${stem}-${suffix}.${extension}`;
      }
      names.add(outputName.toLowerCase());
      zip.file(outputName, blob);
      const previewUrl = URL.createObjectURL(blob);
      items.push({ originalName: file.name, outputName, blob, previewUrl, width: size, height: size });
    }
    return { items, zipBlob: await zip.generateAsync({ type: 'blob' }) };
  } catch (error) {
    for (const { previewUrl } of items) URL.revokeObjectURL(previewUrl);
    throw error;
  }
}
