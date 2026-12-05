import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Crown,
  Download,
  FileArchive,
  FolderDown,
  Grid3x3,
  ImagePlus,
  Languages,
  Layers,
  Lock,
  Package,
  Palette,
  RefreshCw,
  Scissors,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload
} from 'lucide-react';
import {
  ID_PHOTO_PRESETS,
  PRINT_SHEETS,
  processEcommerceBatch,
  renderIdPhotoCanvas,
  renderPrintSheetCanvas,
  type EcomBatchOptions,
  type IdPhotoPreset,
  type PrintSheetPreset,
  type ProcessedEcomItem
} from './engines/photoEngine';
import { FREE_LIMITS, getLicenseStatus, type LicenseStatus } from './lib/license';
import { triggerBlobDownload } from './lib/download';
import { ProModal } from './components/ProModal';

type Locale = 'zh' | 'en';
type TabId = 'id-photo' | 'ecom-batch';

interface LoadedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  release?: () => void;
}

interface SheetInfo {
  cols: number;
  rows: number;
  count: number;
}

const FREE_PRESET_IDS: readonly string[] = FREE_LIMITS.freePresetIds;

const BG_SWATCHES: { value: string; labelZh: string; labelEn: string }[] = [
  { value: '#ffffff', labelZh: '白色', labelEn: 'White' },
  { value: '#d92d20', labelZh: '红色', labelEn: 'Red' },
  { value: '#2563eb', labelZh: '影棚蓝', labelEn: 'Studio Blue' },
  { value: '#60a5fa', labelZh: '浅蓝', labelEn: 'Light Blue' }
];

const STRINGS = {
  zh: {
    badgeSafe: '100% 本地处理 · 图片不上传',
    proActive: 'Pro 已激活',
    proLocked: '解锁 Pro',
    proActiveHint: '全部尺寸与批量打包已解锁',
    proLockedHint: '免费版：2 种尺寸 · 2 张批量',
    localeLabel: '切换语言',
    tabId: '证件照 & 6寸排版',
    tabIdSub: 'ID Photo & 6-Inch Print Sheet',
    tabEcom: '电商主图批量处理',
    tabEcomSub: 'Ecommerce Main-Image Batch & ZIP',
    idPanelTitle: '证件照设置',
    idPanelTitleEn: 'ID Photo Settings',
    ecomPanelTitle: '批量处理设置',
    ecomPanelTitleEn: 'Batch Settings',
    dropIdTitle: '点击或拖拽上传人像照片',
    dropIdHint: '支持 JPG / PNG / WEBP · 完全离线处理',
    dropEcomTitle: '点击或拖拽上传商品图片',
    dropEcomHint: '支持 .png / .jpg / .jpeg / .webp',
    browse: '选择文件',
    demoPortrait: '载入示例人像',
    demoProducts: 'Load 3 Demo Product Images',
    replace: '重新选择',
    clear: '清空',
    presetLabel: '证件照尺寸',
    presetLabelEn: 'ID Photo Size',
    bgLabel: '背景色',
    bgLabelEn: 'Background Color',
    customColor: '自定义',
    sheetLabel: '相纸尺寸',
    sheetLabelEn: 'Print Sheet',
    borderLabel: '边框宽度 (px)',
    borderLabelEn: 'Border Width (px)',
    cutGuides: '显示裁切辅助线',
    cutGuidesEn: 'Show cut guides',
    proTag: 'PRO',
    singlePreview: '单张证件照',
    singlePreviewEn: 'Single ID Photo',
    sheetPreview: '排版相纸',
    sheetPreviewEn: 'Print Sheet',
    layoutCount: '排版数量',
    layoutCountEn: 'Layout',
    downloadPhoto: '下载证件照 PNG',
    downloadPhotoEn: 'Download ID Photo (PNG)',
    downloadSheet: '下载排版 JPG',
    downloadSheetEn: 'Download Print Sheet (JPG)',
    watermarkNote: 'Pro 尺寸为预览水印，导出需解锁',
    watermarkNoteEn: 'Pro presets are watermarked in preview — export requires unlock',
    proPresetTitle: '当前为 Pro 尺寸，预览带水印且无法导出。',
    proPresetTitleEn: 'This is a Pro size: preview is watermarked and export is locked.',
    ecomSize: '输出尺寸',
    ecomSizeEn: 'Output Size',
    ecomPadding: '留白比例 (%)',
    ecomPaddingEn: 'Padding per side (%)',
    ecomBg: '背景色',
    ecomBgEn: 'Background Color',
    ecomBadge: '角标文字',
    ecomBadgeEn: 'Corner Badge Text',
    ecomBadgeBg: '角标底色',
    ecomBadgeBgEn: 'Badge Background',
    ecomBadgeColor: '角标文字色',
    ecomBadgeColorEn: 'Badge Text Color',
    ecomFormat: '输出格式',
    ecomFormatEn: 'Output Format',
    ecomQuality: '压缩质量',
    ecomQualityEn: 'Quality',
    process: '应用设置并处理',
    processEn: 'Apply Settings & Process',
    processing: '处理中…',
    processingEn: 'Processing…',
    downloadAll: 'Download All (.zip)',
    downloadAllZh: '下载全部 (.zip)',
    freeLimitTitle: '免费版最多处理 2 张，升级 Pro 可批量打包全部图片。',
    freeLimitTitleEn: 'Free tier processes 2 images max — upgrade Pro to batch all.',
    freeLimitNote: '当前仅处理前 2 张。',
    freeLimitNoteEn: 'Only the first 2 images are processed.',
    filesCount: '已选文件',
    filesCountEn: 'Selected Files',
    noFiles: '尚未选择文件',
    noFilesEn: 'No files selected',
    removeFile: '移除',
    removeFileEn: 'Remove',
    itemSize: '尺寸',
    itemSizeEn: 'Size',
    demoReady: '示例图片已载入，可直接预览与导出。',
    demoReadyEn: 'Demo images loaded — preview and export are ready.',
    idPhotoReady: '示例人像已生成，可直接预览排版效果。',
    idPhotoReadyEn: 'Synthetic portrait ready — the print sheet renders instantly.',
    errorTitle: '处理失败',
    errorTitleEn: 'Processing failed',
    downloadItem: 'Download',
    downloadItemZh: '下载'
  },
  en: {
    badgeSafe: '100% local · nothing uploaded',
    proActive: 'Pro Active',
    proLocked: 'Unlock Pro',
    proActiveHint: 'All sizes & unlimited batch unlocked',
    proLockedHint: 'Free: 2 sizes · 2 batch images',
    localeLabel: 'Switch language',
    tabId: 'ID Photo & 6-Inch Sheet',
    tabIdSub: 'ID Photo & 6-Inch Print Sheet',
    tabEcom: 'Ecommerce Batch',
    tabEcomSub: 'Ecommerce Main-Image Batch & ZIP',
    idPanelTitle: '证件照设置',
    idPanelTitleEn: 'ID Photo Settings',
    ecomPanelTitle: '批量处理设置',
    ecomPanelTitleEn: 'Batch Settings',
    dropIdTitle: 'Click or drop a portrait photo',
    dropIdHint: 'JPG / PNG / WEBP · 100% offline',
    dropEcomTitle: 'Click or drop product images',
    dropEcomHint: '.png / .jpg / .jpeg / .webp',
    browse: 'Browse files',
    demoPortrait: 'Load demo portrait',
    demoProducts: 'Load 3 Demo Product Images',
    replace: 'Replace',
    clear: 'Clear',
    presetLabel: '证件照尺寸',
    presetLabelEn: 'ID Photo Size',
    bgLabel: '背景色',
    bgLabelEn: 'Background Color',
    customColor: 'Custom',
    sheetLabel: '相纸尺寸',
    sheetLabelEn: 'Print Sheet',
    borderLabel: '边框宽度 (px)',
    borderLabelEn: 'Border Width (px)',
    cutGuides: '显示裁切辅助线',
    cutGuidesEn: 'Show cut guides',
    proTag: 'PRO',
    singlePreview: '单张证件照',
    singlePreviewEn: 'Single ID Photo',
    sheetPreview: '排版相纸',
    sheetPreviewEn: 'Print Sheet',
    layoutCount: '排版数量',
    layoutCountEn: 'Layout',
    downloadPhoto: '下载证件照 PNG',
    downloadPhotoEn: 'Download ID Photo (PNG)',
    downloadSheet: '下载排版 JPG',
    downloadSheetEn: 'Download Print Sheet (JPG)',
    watermarkNote: 'Pro 尺寸为预览水印，导出需解锁',
    watermarkNoteEn: 'Pro presets are watermarked in preview — export requires unlock',
    proPresetTitle: '当前为 Pro 尺寸，预览带水印且无法导出。',
    proPresetTitleEn: 'This is a Pro size: preview is watermarked and export is locked.',
    ecomSize: '输出尺寸',
    ecomSizeEn: 'Output Size',
    ecomPadding: '留白比例 (%)',
    ecomPaddingEn: 'Padding per side (%)',
    ecomBg: '背景色',
    ecomBgEn: 'Background Color',
    ecomBadge: '角标文字',
    ecomBadgeEn: 'Corner Badge Text',
    ecomBadgeBg: '角标底色',
    ecomBadgeBgEn: 'Badge Background',
    ecomBadgeColor: '角标文字色',
    ecomBadgeColorEn: 'Badge Text Color',
    ecomFormat: '输出格式',
    ecomFormatEn: 'Output Format',
    ecomQuality: '压缩质量',
    ecomQualityEn: 'Quality',
    process: '应用设置并处理',
    processEn: 'Apply Settings & Process',
    processing: '处理中…',
    processingEn: 'Processing…',
    downloadAll: 'Download All (.zip)',
    downloadAllZh: '下载全部 (.zip)',
    freeLimitTitle: '免费版最多处理 2 张，升级 Pro 可批量打包全部图片。',
    freeLimitTitleEn: 'Free tier processes 2 images max — upgrade Pro to batch all.',
    freeLimitNote: '当前仅处理前 2 张。',
    freeLimitNoteEn: 'Only the first 2 images are processed.',
    filesCount: '已选文件',
    filesCountEn: 'Selected Files',
    noFiles: '尚未选择文件',
    noFilesEn: 'No files selected',
    removeFile: '移除',
    removeFileEn: 'Remove',
    itemSize: '尺寸',
    itemSizeEn: 'Size',
    demoReady: '示例图片已载入，可直接预览与导出。',
    demoReadyEn: 'Demo images loaded — preview and export are ready.',
    idPhotoReady: '示例人像已生成，可直接预览排版效果。',
    idPhotoReadyEn: 'Synthetic portrait ready — the print sheet renders instantly.',
    errorTitle: '处理失败',
    errorTitleEn: 'Processing failed',
    downloadItem: 'Download',
    downloadItemZh: '下载'
  }
} as const;

function createDemoPortraitCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1200;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const backdrop = ctx.createLinearGradient(0, 0, 0, 1200);
  backdrop.addColorStop(0, '#DCE7F3');
  backdrop.addColorStop(0.55, '#EDF2F9');
  backdrop.addColorStop(1, '#D7E0EC');
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, 900, 1200);

  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.arc(450, 520, 330, 0, Math.PI * 2);
  ctx.fill();

  // Shoulders / clothing
  ctx.fillStyle = '#334E68';
  ctx.beginPath();
  ctx.moveTo(96, 1200);
  ctx.bezierCurveTo(130, 960, 300, 790, 450, 790);
  ctx.bezierCurveTo(600, 790, 770, 960, 804, 1200);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#486581';
  ctx.beginPath();
  ctx.moveTo(300, 800);
  ctx.bezierCurveTo(330, 1010, 400, 1120, 450, 1200);
  ctx.lineTo(450, 1200);
  ctx.bezierCurveTo(500, 1120, 570, 1010, 600, 800);
  ctx.closePath();
  ctx.fill();

  // Shirt collar
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.moveTo(372, 812);
  ctx.lineTo(450, 962);
  ctx.lineTo(528, 812);
  ctx.closePath();
  ctx.fill();

  // Neck
  ctx.fillStyle = '#E8B48C';
  ctx.beginPath();
  ctx.moveTo(386, 560);
  ctx.lineTo(514, 560);
  ctx.lineTo(524, 800);
  ctx.lineTo(376, 800);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(190,124,86,0.35)';
  ctx.beginPath();
  ctx.ellipse(450, 600, 74, 46, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ears
  ctx.fillStyle = '#EFC39C';
  ctx.beginPath();
  ctx.ellipse(282, 452, 28, 44, 0, 0, Math.PI * 2);
  ctx.ellipse(618, 452, 28, 44, 0, 0, Math.PI * 2);
  ctx.fill();

  // Face
  ctx.fillStyle = '#F5CDA6';
  ctx.beginPath();
  ctx.ellipse(450, 430, 168, 205, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hair
  ctx.fillStyle = '#3A2E2A';
  ctx.beginPath();
  ctx.ellipse(450, 336, 178, 128, 0, Math.PI, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(272, 340);
  ctx.bezierCurveTo(268, 470, 296, 520, 322, 545);
  ctx.bezierCurveTo(300, 430, 306, 372, 320, 330);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(628, 340);
  ctx.bezierCurveTo(632, 470, 604, 520, 578, 545);
  ctx.bezierCurveTo(600, 430, 594, 372, 580, 330);
  ctx.closePath();
  ctx.fill();

  // Eyebrows
  ctx.strokeStyle = '#3A2E2A';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(350, 392);
  ctx.quadraticCurveTo(392, 370, 428, 388);
  ctx.moveTo(472, 388);
  ctx.quadraticCurveTo(508, 370, 550, 392);
  ctx.stroke();

  // Eyes
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(390, 430, 34, 21, 0, 0, Math.PI * 2);
  ctx.ellipse(510, 430, 34, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2B2118';
  ctx.beginPath();
  ctx.ellipse(392, 432, 14, 15, 0, 0, Math.PI * 2);
  ctx.ellipse(508, 432, 14, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Nose
  ctx.strokeStyle = '#D8A57B';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(450, 452);
  ctx.lineTo(438, 512);
  ctx.quadraticCurveTo(450, 524, 464, 512);
  ctx.stroke();

  // Mouth
  ctx.strokeStyle = '#B5654F';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(404, 566);
  ctx.quadraticCurveTo(450, 600, 496, 566);
  ctx.stroke();

  return canvas;
}

function drawDemoProduct(
  canvas: HTMLCanvasElement,
  bg: string,
  accent: string,
  title: string,
  sub: string,
  kind: 'bottle' | 'jar' | 'headphones'
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.ellipse(600, 880, 420, 90, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = accent;
  if (kind === 'bottle') {
    ctx.beginPath();
    ctx.roundRect(470, 380, 260, 460, 36);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    ctx.beginPath();
    ctx.roundRect(506, 400, 60, 400, 28);
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(530, 300, 140, 92, 18);
    ctx.fill();
  } else if (kind === 'jar') {
    ctx.beginPath();
    ctx.roundRect(390, 470, 420, 330, 48);
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(366, 386, 468, 110, 26);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    ctx.beginPath();
    ctx.roundRect(430, 500, 70, 260, 30);
    ctx.fill();
  } else {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 52;
    ctx.beginPath();
    ctx.arc(600, 500, 190, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(320, 470, 120, 260, 52);
    ctx.roundRect(760, 470, 120, 260, 52);
    ctx.fill();
  }

  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'center';
  ctx.font = 'bold 96px sans-serif';
  ctx.fillText(title, 600, 1040);
  ctx.fillStyle = 'rgba(15,23,42,0.62)';
  ctx.font = '52px sans-serif';
  ctx.fillText(sub, 600, 1110);
}

async function canvasToFile(canvas: HTMLCanvasElement, name: string): Promise<File> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(result => {
      if (result) resolve(result);
      else reject(new Error('Could not encode demo image.'));
    }, 'image/png');
  });
  return new File([blob], name, { type: 'image/png' });
}

async function createDemoProductFiles(): Promise<File[]> {
  const specs: {
    name: string;
    bg: string;
    accent: string;
    title: string;
    sub: string;
    kind: 'bottle' | 'jar' | 'headphones';
  }[] = [
    { name: 'demo-serum-bottle.png', bg: '#E0F2FE', accent: '#0284C7', title: 'SERUM', sub: '30ml', kind: 'bottle' },
    { name: 'demo-cream-jar.png', bg: '#FEF3C7', accent: '#EA580C', title: 'CREAM', sub: '50g', kind: 'jar' },
    { name: 'demo-headphones.png', bg: '#EDE9FE', accent: '#7C3AED', title: 'AUDIO', sub: 'ANC', kind: 'headphones' }
  ];

  const files: File[] = [];
  for (const spec of specs) {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 1200;
    drawDemoProduct(canvas, spec.bg, spec.accent, spec.title, spec.sub, spec.kind);
    files.push(await canvasToFile(canvas, spec.name));
  }
  return files;
}

async function loadImageFile(file: File): Promise<LoadedImage> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Could not decode image.'));
      image.src = url;
    });
    return { source: image, width: image.naturalWidth, height: image.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function isImageFile(file: File): boolean {
  return file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name);
}

function revokeItems(items: ProcessedEcomItem[]): void {
  for (const item of items) URL.revokeObjectURL(item.previewUrl);
}

export default function App() {
  const [locale, setLocale] = useState<Locale>('zh');
  const [tab, setTab] = useState<TabId>('id-photo');
  const [proOpen, setProOpen] = useState(false);
  const [licenseStatus, setLicenseStatus] = useState<LicenseStatus>(() => getLicenseStatus());

  const t = STRINGS[locale];
  const isZh = locale === 'zh';
  const licenseActive = licenseStatus.active;

  /* ------------------------------------------------------------------ */
  /* Tab 1 — ID photo & print sheet                                     */
  /* ------------------------------------------------------------------ */

  const [preset, setPreset] = useState<IdPhotoPreset>(ID_PHOTO_PRESETS[0]);
  const [sheet, setSheet] = useState<PrintSheetPreset>(PRINT_SHEETS[0]);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [borderPx, setBorderPx] = useState(0);
  const [showCutGuides, setShowCutGuides] = useState(true);
  const [idSource, setIdSource] = useState<LoadedImage>(() => {
    const canvas = createDemoPortraitCanvas();
    return { source: canvas, width: canvas.width, height: canvas.height };
  });
  const [idDragging, setIdDragging] = useState(false);
  const [sheetInfo, setSheetInfo] = useState<SheetInfo>({ cols: 0, rows: 0, count: 0 });

  const idFileInputRef = useRef<HTMLInputElement>(null);
  const idRunIdRef = useRef(0);
  const photoCanvasRef = useRef<HTMLCanvasElement>(null);
  const sheetCanvasRef = useRef<HTMLCanvasElement>(null);
  const renderRef = useRef<{ photo: HTMLCanvasElement; sheet: HTMLCanvasElement } | null>(null);

  const presetIsPro = preset.pro;
  const presetIsFree = FREE_PRESET_IDS.includes(preset.id);
  const idExportLocked = !licenseActive && presetIsPro && !presetIsFree;
  const previewWatermark = idExportLocked ? 'PhotoPack Demo · Pro Preset' : undefined;

  useEffect(() => {
    const currentSource = idSource;
    return () => {
      currentSource.release?.();
    };
  }, [idSource]);

  useEffect(() => {
    if (tab !== 'id-photo') return;
    const photoCanvas = photoCanvasRef.current;
    const sheetCanvas = sheetCanvasRef.current;
    if (!photoCanvas || !sheetCanvas || !idSource) return;

    const photo = renderIdPhotoCanvas(idSource.source, idSource.width, idSource.height, preset, {
      bgColor,
      borderPx,
      previewWatermark
    });
    const { canvas: sheetRendered, layout } = renderPrintSheetCanvas(
      idSource.source,
      idSource.width,
      idSource.height,
      preset,
      sheet,
      { bgColor, showCutGuides, previewWatermark }
    );

    photoCanvas.width = photo.width;
    photoCanvas.height = photo.height;
    const photoCtx = photoCanvas.getContext('2d');
    if (photoCtx) {
      photoCtx.clearRect(0, 0, photo.width, photo.height);
      photoCtx.drawImage(photo, 0, 0);
    }

    sheetCanvas.width = sheetRendered.width;
    sheetCanvas.height = sheetRendered.height;
    const sheetCtx = sheetCanvas.getContext('2d');
    if (sheetCtx) {
      sheetCtx.clearRect(0, 0, sheetRendered.width, sheetRendered.height);
      sheetCtx.drawImage(sheetRendered, 0, 0);
    }

    renderRef.current = { photo, sheet: sheetRendered };
    setSheetInfo({ cols: layout.cols, rows: layout.rows, count: layout.count });
  }, [tab, idSource, preset, sheet, bgColor, borderPx, showCutGuides, previewWatermark]);

  const handleIdFiles = useCallback(async (fileList: FileList | File[]) => {
    const list = Array.from(fileList);
    const file = list.find(isImageFile);
    if (!file) return;
    const reqId = idRunIdRef.current + 1;
    idRunIdRef.current = reqId;
    try {
      const loaded = await loadImageFile(file);
      if (reqId !== idRunIdRef.current) {
        loaded.release?.();
        return;
      }
      setIdSource(loaded);
    } catch {
      if (reqId !== idRunIdRef.current) return;
      const canvas = createDemoPortraitCanvas();
      setIdSource({ source: canvas, width: canvas.width, height: canvas.height });
    }
  }, []);

  const downloadIdPhoto = useCallback(() => {
    const rendered = renderRef.current?.photo;
    if (!rendered) return;
    rendered.toBlob(blob => {
      if (blob) triggerBlobDownload(blob, 'photopack-id-photo.png', 'image/png');
    }, 'image/png');
  }, []);

  const downloadPrintSheet = useCallback(() => {
    const rendered = renderRef.current?.sheet;
    if (!rendered) return;
    rendered.toBlob(blob => {
      if (blob) triggerBlobDownload(blob, 'photopack-print-sheet.jpg', 'image/jpeg');
    }, 'image/jpeg', 0.95);
  }, []);

  /* ------------------------------------------------------------------ */
  /* Tab 2 — Ecommerce batch                                            */
  /* ------------------------------------------------------------------ */

  const [ecomFiles, setEcomFiles] = useState<File[]>([]);
  const [ecomItems, setEcomItems] = useState<ProcessedEcomItem[]>([]);
  const [zipBlob, setZipBlob] = useState<Blob | null>(null);
  const [ecomSize, setEcomSize] = useState<800 | 1080>(1080);
  const [paddingPct, setPaddingPct] = useState(6);
  const [ecomBg, setEcomBg] = useState('#ffffff');
  const [badgeText, setBadgeText] = useState('');
  const [badgeBg, setBadgeBg] = useState('#111827');
  const [badgeColor, setBadgeColor] = useState('#ffffff');
  const [format, setFormat] = useState<EcomBatchOptions['format']>('image/jpeg');
  const [quality, setQuality] = useState(0.92);
  const [processing, setProcessing] = useState(false);
  const [ecomError, setEcomError] = useState<string | null>(null);
  const [ecomDragging, setEcomDragging] = useState(false);

  const ecomFileInputRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef<ProcessedEcomItem[]>([]);
  const runIdRef = useRef(0);
  const demoReqIdRef = useRef(0);

  const optionsRef = useRef<EcomBatchOptions>({
    size: 1080,
    paddingPct: 6,
    bgColor: '#ffffff',
    badgeText: '',
    badgeBg: '#111827',
    badgeColor: '#ffffff',
    format: 'image/jpeg',
    quality: 0.92
  });
  optionsRef.current = {
    size: ecomSize,
    paddingPct,
    bgColor: ecomBg,
    badgeText: badgeText.trim(),
    badgeBg,
    badgeColor,
    format,
    quality
  };

  const licenseActiveRef = useRef(licenseActive);
  licenseActiveRef.current = licenseActive;

  const ecomFreeLimited = !licenseActive && ecomFiles.length > FREE_LIMITS.ecomFiles;
  const ecomWatermark = ecomFreeLimited ? 'PhotoPack Demo · Free Limit' : undefined;

  const clearResults = useCallback(() => {
    runIdRef.current += 1;
    revokeItems(itemsRef.current);
    itemsRef.current = [];
    setEcomItems([]);
    setZipBlob(null);
    setProcessing(false);
    setEcomError(null);
  }, []);

  const runBatch = useCallback(async (files: File[]) => {
    if (!files.length) {
      clearResults();
      return;
    }
    const runId = runIdRef.current + 1;
    runIdRef.current = runId;

    revokeItems(itemsRef.current);
    itemsRef.current = [];
    setEcomItems([]);
    setZipBlob(null);

    const freeLimited = !licenseActiveRef.current && files.length > FREE_LIMITS.ecomFiles;
    const target = freeLimited ? files.slice(0, FREE_LIMITS.ecomFiles) : files;

    setProcessing(true);
    setEcomError(null);
    try {
      const result = await processEcommerceBatch(target, {
        ...optionsRef.current,
        previewWatermark: freeLimited ? 'PhotoPack Demo · Free Limit' : undefined
      });
      if (runId !== runIdRef.current) {
        revokeItems(result.items);
        return;
      }
      itemsRef.current = result.items;
      setEcomItems(result.items);
      setZipBlob(result.zipBlob);
    } catch (error) {
      if (runId !== runIdRef.current) return;
      revokeItems(itemsRef.current);
      itemsRef.current = [];
      setEcomItems([]);
      setZipBlob(null);
      setEcomError(error instanceof Error ? error.message : String(error));
    } finally {
      if (runId === runIdRef.current) setProcessing(false);
    }
  }, [clearResults]);

  useEffect(() => {
    if (!ecomFiles.length) {
      clearResults();
      return;
    }
    const timer = window.setTimeout(() => {
      void runBatch(ecomFiles);
    }, 90);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ecomFiles, licenseActive, ecomSize, paddingPct, ecomBg, badgeText, badgeBg, badgeColor, format, quality]);

  useEffect(
    () => () => {
      runIdRef.current += 1;
      demoReqIdRef.current += 1;
      idRunIdRef.current += 1;
      revokeItems(itemsRef.current);
      itemsRef.current = [];
    },
    []
  );

  const handleEcomFiles = useCallback((fileList: FileList | File[]) => {
    const accepted = Array.from(fileList).filter(
      file => file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name)
    );
    if (!accepted.length) return;
    demoReqIdRef.current += 1;
    setEcomFiles(accepted);
  }, []);

  const loadDemoProducts = useCallback(async () => {
    const reqId = demoReqIdRef.current + 1;
    demoReqIdRef.current = reqId;
    try {
      const demoFiles = await createDemoProductFiles();
      if (reqId !== demoReqIdRef.current) return;
      setEcomFiles(demoFiles);
    } catch {
      if (reqId !== demoReqIdRef.current) return;
      setEcomError(isZh ? '示例图片生成失败' : 'Could not build demo images');
    }
  }, [isZh]);

  const removeEcomFile = useCallback((index: number) => {
    demoReqIdRef.current += 1;
    setEcomFiles(prev => prev.filter((_, i) => i !== index));
  }, []);

  const downloadItem = useCallback((item: ProcessedEcomItem) => {
    triggerBlobDownload(item.blob, item.outputName);
  }, []);

  const downloadZip = useCallback(() => {
    if (!zipBlob) return;
    triggerBlobDownload(zipBlob, 'photopack-ecom-batch.zip', 'application/zip');
  }, [zipBlob]);

  /* ------------------------------------------------------------------ */
  /* Render                                                              */
  /* ------------------------------------------------------------------ */

  return (
    <div className="studio-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">PP</div>
          <div>
            <div className="brand-title">PhotoPack Studio</div>
            <div className="brand-sub">{isZh ? '证件照与电商主图离线工坊' : 'ID Photo & Ecommerce Main-Image Offline Studio'}</div>
          </div>
        </div>

        <div className="topbar-right">
          <span className="pill-safe">
            <ShieldCheck size={14} />
            <span>{t.badgeSafe}</span>
          </span>

          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setLocale(prev => (prev === 'zh' ? 'en' : 'zh'))}
            title={t.localeLabel}
            aria-label={t.localeLabel}
          >
            <Languages size={15} />
            <span>{isZh ? 'ZH' : 'EN'}</span>
          </button>

          <button
            type="button"
            className={licenseActive ? 'btn btn-sm' : 'btn btn-sm btn-primary'}
            onClick={() => setProOpen(true)}
            title={licenseActive ? t.proActiveHint : t.proLockedHint}
          >
            {licenseActive ? <Crown size={15} /> : <Lock size={15} />}
            <span>{licenseActive ? t.proActive : t.proLocked}</span>
          </button>

          <div className="tab-strip" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'id-photo'}
              className={tab === 'id-photo' ? 'tab-btn active' : 'tab-btn'}
              onClick={() => setTab('id-photo')}
            >
              {isZh ? t.tabId : t.tabIdSub}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'ecom-batch'}
              className={tab === 'ecom-batch' ? 'tab-btn active' : 'tab-btn'}
              onClick={() => setTab('ecom-batch')}
            >
              {isZh ? t.tabEcom : t.tabEcomSub}
            </button>
          </div>
        </div>
      </header>

      <main className="workspace">
        {tab === 'id-photo' ? (
          <>
            <section className="panel stack">
              <div className="field-label">
                <span>{isZh ? t.idPanelTitle : t.idPanelTitleEn}</span>
                <Camera size={15} />
              </div>

              <div>
                <div
                  className={idDragging ? 'dropzone dragging' : 'dropzone'}
                  onClick={() => idFileInputRef.current?.click()}
                  onKeyDown={event => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      idFileInputRef.current?.click();
                    }
                  }}
                  onDragOver={event => {
                    event.preventDefault();
                    setIdDragging(true);
                  }}
                  onDragLeave={() => setIdDragging(false)}
                  onDrop={event => {
                    event.preventDefault();
                    setIdDragging(false);
                    void handleIdFiles(event.dataTransfer.files);
                  }}
                  role="button"
                  tabIndex={0}
                >
                  <Upload size={20} />
                  <div style={{ fontWeight: 700, marginTop: 6 }}>{t.dropIdTitle}</div>
                  <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>{t.dropIdHint}</div>
                </div>
                <input
                  ref={idFileInputRef}
                  type="file"
                  accept="image/*"
                  className="input"
                  style={{ display: 'none', marginTop: 8 }}
                  onChange={event => {
                    if (event.target.files) void handleIdFiles(event.target.files);
                    event.target.value = '';
                  }}
                />
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ marginTop: 8 }}
                  onClick={() => {
                    const canvas = createDemoPortraitCanvas();
                    setIdSource({ source: canvas, width: canvas.width, height: canvas.height });
                  }}
                >
                  <ImagePlus size={14} />
                  <span>{t.demoPortrait}</span>
                </button>
              </div>

              <div>
                <div className="field-label">
                  <span>{isZh ? t.presetLabel : t.presetLabelEn}</span>
                  <span style={{ fontWeight: 600, color: '#64748B' }}>{preset.mmLabel}</span>
                </div>
                <div className="preset-grid">
                  {ID_PHOTO_PRESETS.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      className={preset.id === item.id ? 'preset-btn active' : 'preset-btn'}
                      onClick={() => setPreset(item)}
                    >
                      <span style={{ fontWeight: 700, fontSize: 13 }}>
                        {isZh ? item.nameZh : item.nameEn}
                      </span>
                      <span style={{ fontSize: 11, color: '#64748B' }}>
                        {item.width}×{item.height}px · {item.mmLabel}
                      </span>
                      {item.pro && <span className="pro-tag">{t.proTag}</span>}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="field-label">
                  <span>{isZh ? t.bgLabel : t.bgLabelEn}</span>
                  <span style={{ fontWeight: 600, color: '#64748B' }}>{bgColor}</span>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  {BG_SWATCHES.map(swatch => (
                    <button
                      key={swatch.value}
                      type="button"
                      title={isZh ? swatch.labelZh : swatch.labelEn}
                      onClick={() => setBgColor(swatch.value)}
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 8,
                        cursor: 'pointer',
                        background: swatch.value,
                        border: bgColor.toLowerCase() === swatch.value.toLowerCase()
                          ? '2px solid #0F766E'
                          : '1px solid #CBD5E1'
                      }}
                      aria-label={isZh ? swatch.labelZh : swatch.labelEn}
                    />
                  ))}
                  <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
                    <Palette size={14} />
                    <span>{t.customColor}</span>
                    <input
                      type="color"
                      value={bgColor}
                      onChange={event => setBgColor(event.target.value)}
                      style={{ width: 22, height: 22, padding: 0, border: 'none', background: 'none', cursor: 'pointer' }}
                      aria-label={isZh ? t.bgLabel : t.bgLabelEn}
                    />
                  </label>
                </div>
              </div>

              <div>
                <div className="field-label">
                  <span>{isZh ? t.sheetLabel : t.sheetLabelEn}</span>
                </div>
                <select
                  className="select"
                  value={sheet.id}
                  onChange={event => {
                    const found = PRINT_SHEETS.find(item => item.id === event.target.value);
                    if (found) setSheet(found);
                  }}
                >
                  {PRINT_SHEETS.map(item => (
                    <option key={item.id} value={item.id}>
                      {isZh ? item.nameZh : item.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="field-label">
                  <span>{isZh ? t.borderLabel : t.borderLabelEn}</span>
                  <span style={{ fontWeight: 600, color: '#64748B' }}>{borderPx}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={20}
                  step={1}
                  value={borderPx}
                  onChange={event => setBorderPx(Number(event.target.value))}
                  style={{ width: '100%' }}
                />
              </div>

              <label className="field-label" style={{ justifyContent: 'flex-start', gap: 8 }}>
                <input
                  type="checkbox"
                  checked={showCutGuides}
                  onChange={event => setShowCutGuides(event.target.checked)}
                />
                <span>{isZh ? t.cutGuides : t.cutGuidesEn}</span>
              </label>

              {idExportLocked && (
                <div className="banner banner-warn">
                  <span>
                    <strong>{isZh ? t.proPresetTitle : t.proPresetTitleEn}</strong>
                    <br />
                    {isZh ? t.watermarkNote : t.watermarkNoteEn}
                  </span>
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => setProOpen(true)}>
                    <Unlock size={14} />
                    <span>{t.proLocked}</span>
                  </button>
                </div>
              )}
            </section>

            <section className="panel stack">
              <div className="preview-split">
                <div>
                  <div className="field-label">
                    <span>{isZh ? t.singlePreview : t.singlePreviewEn}</span>
                    <Scissors size={14} />
                  </div>
                  <canvas ref={photoCanvasRef} className="preview-canvas" style={{ background: bgColor }} />
                </div>
                <div>
                  <div className="field-label">
                    <span>{isZh ? t.sheetPreview : t.sheetPreviewEn}</span>
                    <Grid3x3 size={14} />
                  </div>
                  <canvas ref={sheetCanvasRef} className="preview-canvas" />
                </div>
              </div>

              <div className="banner banner-ok">
                <span>
                  {isZh ? t.layoutCount : t.layoutCountEn}: <strong>{sheetInfo.cols} × {sheetInfo.rows} = {sheetInfo.count} 张</strong>
                </span>
                <span style={{ fontSize: 11.5, opacity: 0.8 }}>{isZh ? t.idPhotoReady : t.idPhotoReadyEn}</span>
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={idExportLocked}
                  onClick={downloadIdPhoto}
                  title={idExportLocked ? (isZh ? t.watermarkNote : t.watermarkNoteEn) : undefined}
                >
                  <Download size={15} />
                  <span>{isZh ? t.downloadPhoto : t.downloadPhotoEn}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={idExportLocked}
                  onClick={downloadPrintSheet}
                  title={idExportLocked ? (isZh ? t.watermarkNote : t.watermarkNoteEn) : undefined}
                >
                  <Download size={15} />
                  <span>{isZh ? t.downloadSheet : t.downloadSheetEn}</span>
                </button>
                {idExportLocked && (
                  <button type="button" className="btn" onClick={() => setProOpen(true)}>
                    <Unlock size={15} />
                    <span>{t.proLocked}</span>
                  </button>
                )}
              </div>
            </section>
          </>
        ) : (
          <>
            <section className="panel stack">
              <div className="field-label">
                <span>{isZh ? t.ecomPanelTitle : t.ecomPanelTitleEn}</span>
                <Package size={15} />
              </div>

              <div>
                <div
                  className={ecomDragging ? 'dropzone dragging' : 'dropzone'}
                  onClick={() => ecomFileInputRef.current?.click()}
                  onKeyDown={event => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      ecomFileInputRef.current?.click();
                    }
                  }}
                  onDragOver={event => {
                    event.preventDefault();
                    setEcomDragging(true);
                  }}
                  onDragLeave={() => setEcomDragging(false)}
                  onDrop={event => {
                    event.preventDefault();
                    setEcomDragging(false);
                    handleEcomFiles(event.dataTransfer.files);
                  }}
                  role="button"
                  tabIndex={0}
                >
                  <Upload size={20} />
                  <div style={{ fontWeight: 700, marginTop: 6 }}>{t.dropEcomTitle}</div>
                  <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>{t.dropEcomHint}</div>
                </div>
                <input
                  ref={ecomFileInputRef}
                  type="file"
                  multiple
                  accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                  className="input"
                  style={{ display: 'none', marginTop: 8 }}
                  onChange={event => {
                    if (event.target.files) handleEcomFiles(event.target.files);
                    event.target.value = '';
                  }}
                />
                <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-sm" onClick={() => ecomFileInputRef.current?.click()}>
                    <ImagePlus size={14} />
                    <span>{t.browse}</span>
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => void loadDemoProducts()}>
                    <Layers size={14} />
                    <span>{t.demoProducts}</span>
                  </button>
                  {ecomFiles.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        demoReqIdRef.current += 1;
                        setEcomFiles([]);
                      }}
                    >
                      <Trash2 size={14} />
                      <span>{t.clear}</span>
                    </button>
                  )}
                </div>
              </div>

              <div>
                <div className="field-label">
                  <span>{isZh ? t.ecomSize : t.ecomSizeEn}</span>
                </div>
                <select
                  className="select"
                  value={ecomSize}
                  onChange={event => setEcomSize(event.target.value === '800' ? 800 : 1080)}
                >
                  <option value={1080}>1080 × 1080</option>
                  <option value={800}>800 × 800</option>
                </select>
              </div>

              <div>
                <div className="field-label">
                  <span>{isZh ? t.ecomPadding : t.ecomPaddingEn}</span>
                  <span style={{ fontWeight: 600, color: '#64748B' }}>{paddingPct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={20}
                  step={1}
                  value={paddingPct}
                  onChange={event => setPaddingPct(Number(event.target.value))}
                  style={{ width: '100%' }}
                />
              </div>

              <div>
                <div className="field-label">
                  <span>{isZh ? t.ecomBg : t.ecomBgEn}</span>
                  <span style={{ fontWeight: 600, color: '#64748B' }}>{ecomBg}</span>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  {['#ffffff', '#f1f5f9', '#0f172a', '#fef3c7', '#e0f2fe'].map(value => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setEcomBg(value)}
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 8,
                        cursor: 'pointer',
                        background: value,
                        border:
                          ecomBg.toLowerCase() === value.toLowerCase()
                            ? '2px solid #0F766E'
                            : '1px solid #CBD5E1'
                      }}
                      aria-label={value}
                    />
                  ))}
                  <input
                    type="color"
                    value={ecomBg}
                    onChange={event => setEcomBg(event.target.value)}
                    className="input"
                    style={{ width: 46, height: 32, padding: 2 }}
                    aria-label={isZh ? t.ecomBg : t.ecomBgEn}
                  />
                </div>
              </div>

              <div>
                <div className="field-label">
                  <span>{isZh ? t.ecomBadge : t.ecomBadgeEn}</span>
                </div>
                <input
                  type="text"
                  className="input"
                  value={badgeText}
                  placeholder={isZh ? '限时包邮' : 'Limited Shipping'}
                  onChange={event => setBadgeText(event.target.value)}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <div className="field-label">
                    <span>{isZh ? t.ecomBadgeBg : t.ecomBadgeBgEn}</span>
                  </div>
                  <input
                    type="color"
                    value={badgeBg}
                    onChange={event => setBadgeBg(event.target.value)}
                    className="input"
                    style={{ height: 36, padding: 3 }}
                    aria-label={isZh ? t.ecomBadgeBg : t.ecomBadgeBgEn}
                  />
                </div>
                <div>
                  <div className="field-label">
                    <span>{isZh ? t.ecomBadgeColor : t.ecomBadgeColorEn}</span>
                  </div>
                  <input
                    type="color"
                    value={badgeColor}
                    onChange={event => setBadgeColor(event.target.value)}
                    className="input"
                    style={{ height: 36, padding: 3 }}
                    aria-label={isZh ? t.ecomBadgeColor : t.ecomBadgeColorEn}
                  />
                </div>
              </div>

              <div>
                <div className="field-label">
                  <span>{isZh ? t.ecomFormat : t.ecomFormatEn}</span>
                </div>
                <select
                  className="select"
                  value={format}
                  onChange={event => setFormat(event.target.value as EcomBatchOptions['format'])}
                >
                  <option value="image/jpeg">JPEG</option>
                  <option value="image/png">PNG</option>
                  <option value="image/webp">WEBP</option>
                </select>
              </div>

              <div>
                <div className="field-label">
                  <span>{isZh ? t.ecomQuality : t.ecomQualityEn}</span>
                  <span style={{ fontWeight: 600, color: '#64748B' }}>{quality.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={1}
                  step={0.05}
                  value={quality}
                  onChange={event => setQuality(Number(event.target.value))}
                  style={{ width: '100%' }}
                />
              </div>

              <button
                type="button"
                className="btn btn-primary"
                disabled={!ecomFiles.length || processing}
                onClick={() => void runBatch(ecomFiles)}
              >
                <RefreshCw size={15} />
                <span>{processing ? (isZh ? t.processing : t.processingEn) : (isZh ? t.process : t.processEn)}</span>
              </button>

              {ecomFreeLimited && (
                <div className="banner banner-warn">
                  <span>
                    <strong>{isZh ? t.freeLimitTitle : t.freeLimitTitleEn}</strong>
                    <br />
                    {isZh ? t.freeLimitNote : t.freeLimitNoteEn}
                  </span>
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => setProOpen(true)}>
                    <Unlock size={14} />
                    <span>{t.proLocked}</span>
                  </button>
                </div>
              )}

              {ecomError && (
                <div className="banner banner-err">
                  <span>
                    <strong>{isZh ? t.errorTitle : t.errorTitleEn}</strong>
                    <br />
                    {ecomError}
                  </span>
                </div>
              )}
            </section>

            <section className="panel stack">
              <div className="field-label">
                <span>
                  {isZh ? t.filesCount : t.filesCountEn}: {ecomFiles.length}
                </span>
                <span style={{ fontWeight: 600, color: '#64748B' }}>{ecomWatermark ?? ''}</span>
              </div>

              {ecomFiles.length === 0 ? (
                <div className="banner" style={{ background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                  <span>{isZh ? t.noFiles : t.noFilesEn}</span>
                  <button type="button" className="btn btn-sm" onClick={() => void loadDemoProducts()}>
                    <Layers size={14} />
                    <span>{t.demoProducts}</span>
                  </button>
                </div>
              ) : (
                <div className="thumb-grid">
                  {ecomItems.map((item, idx) => (
                    <div key={`${idx}-${item.outputName}`} className="thumb-card">
                      <img src={item.previewUrl} alt={item.outputName} className="preview-canvas" />
                      <div style={{ fontWeight: 700, fontSize: 12.5, wordBreak: 'break-all' }}>{item.outputName}</div>
                      <div style={{ fontSize: 11.5, color: '#64748B' }}>
                        {isZh ? t.itemSize : t.itemSizeEn}: {item.width}×{item.height}
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="btn btn-sm" onClick={() => downloadItem(item)}>
                          <Download size={13} />
                          <span>{isZh ? t.downloadItemZh : t.downloadItem}</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => removeEcomFile(idx)}
                        >
                          <Trash2 size={13} />
                          <span>{isZh ? t.removeFile : t.removeFileEn}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {ecomFiles.length > 0 && !ecomFreeLimited && (
                <div className="banner banner-ok">
                  <span>{isZh ? t.demoReady : t.demoReadyEn}</span>
                  <span style={{ fontSize: 11.5, opacity: 0.8 }}>
                    {ecomItems.length} / {ecomFiles.length}
                  </span>
                </div>
              )}

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!zipBlob || processing || !!ecomError}
                  onClick={downloadZip}
                  title={ecomFreeLimited ? (isZh ? t.freeLimitNote : t.freeLimitNoteEn) : undefined}
                >
                  <FileArchive size={15} />
                  <span>{isZh ? t.downloadAllZh : t.downloadAll}</span>
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!ecomFiles.length}
                  onClick={() => {
                    demoReqIdRef.current += 1;
                    setEcomFiles([]);
                    clearResults();
                  }}
                >
                  <FolderDown size={15} />
                  <span>{t.clear}</span>
                </button>
              </div>
            </section>
          </>
        )}
      </main>

      <ProModal
        open={proOpen}
        onClose={() => setProOpen(false)}
        locale={locale}
        licenseStatus={licenseStatus}
        onLicenseChange={() => setLicenseStatus(getLicenseStatus())}
      />
    </div>
  );
}
