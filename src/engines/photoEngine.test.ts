import JSZip from 'jszip';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  computeCoverCropRect, computePrintSheetLayout, ID_PHOTO_PRESETS, PRINT_SHEETS,
  processEcommerceBatch, renderIdPhotoCanvas, renderPrintSheetCanvas,
  type EcomBatchOptions,
} from './photoEngine';

const [oneInch, twoInch] = ID_PHOTO_PRESETS;
const [sixInch] = PRINT_SHEETS;

describe('presets', () => {
  it('defines sizes, labels and access for all six ID photo presets', () => {
    expect(ID_PHOTO_PRESETS.map(({ id, width, height, nameZh, nameEn, mmLabel, pro }) =>
      [id, width, height, nameZh, nameEn, mmLabel, pro],
    )).toEqual([
      ['1inch', 295, 413, '一寸证件照', '1-Inch ID', '25×35mm', false],
      ['2inch', 413, 579, '二寸证件照', '2-Inch ID', '35×49mm', false],
      ['small1inch', 260, 378, '小一寸 / 驾照', 'Small 1-Inch', '22×32mm', true],
      ['large1inch', 390, 567, '大一寸 / 护照', 'Large 1-Inch / Passport', '33×48mm', true],
      ['visa2x2', 600, 600, '美签 / 2×2寸', 'US Visa 2×2"', '51×51mm', true],
      ['teacher', 295, 413, '教资 / 考公报考', 'Exam / Teacher', '25×35mm', true],
    ]);
  });

  it('defines both landscape sheet sizes', () => {
    expect(PRINT_SHEETS).toEqual([
      { id: '6inch', width: 1800, height: 1200, nameZh: '6寸相纸 (152×102mm)', nameEn: '6-Inch Photo Paper (152×102mm)' },
      { id: '5inch', width: 1500, height: 1050, nameZh: '5寸相纸 (127×89mm)', nameEn: '5-Inch Photo Paper (127×89mm)' },
    ]);
  });
});

describe('computeCoverCropRect', () => {
  it('centers a horizontal crop on a wide source', () => {
    expect(computeCoverCropRect(800, 400, 200, 200)).toEqual({ sx: 200, sy: 0, sw: 400, sh: 400 });
  });

  it('centers a vertical crop on a tall source', () => {
    expect(computeCoverCropRect(300, 800, 200, 100)).toEqual({ sx: 0, sy: 325, sw: 300, sh: 150 });
  });

  it('keeps the full source when aspect ratios match', () => {
    expect(computeCoverCropRect(590, 826, 295, 413)).toEqual({ sx: 0, sy: 0, sw: 590, sh: 826 });
    expect(computeCoverCropRect(14, 50, 7, 25)).toEqual({ sx: 0, sy: 0, sw: 14, sh: 50 });
  });

  it.each([[0, 1, 1, 1], [1, -1, 1, 1], [1, 1, 0, 1], [1, 1, 1, -1], [NaN, 1, 1, 1], [1, 1, 1, Infinity]])(
    'rejects invalid dimensions (%s, %s, %s, %s)', (srcW, srcH, targetW, targetH) => {
      expect(() => computeCoverCropRect(srcW, srcH, targetW, targetH)).toThrow(/dimensions.*positive/i);
    },
  );
});

describe('computePrintSheetLayout', () => {
  it('fits twelve 1-inch photos onto 6-inch paper by rotating them', () => {
    const layout = computePrintSheetLayout(oneInch.width, oneInch.height, sixInch.width, sixInch.height);
    expect(layout).toMatchObject({ cols: 4, rows: 3, rotated: true, count: 12 });
    expect(layout.placements).toHaveLength(12);
    expect(layout.placements[0]).toEqual({ x: 44, y: 137.5, w: 413, h: 295 });
    expect(layout.placements[11]).toEqual({ x: 1343, y: 767.5, w: 413, h: 295 });
  });

  it('fits four 2-inch photos and prefers upright when both orientations fit four', () => {
    const layout = computePrintSheetLayout(twoInch.width, twoInch.height, sixInch.width, sixInch.height);
    expect(layout).toMatchObject({ cols: 4, rows: 1, rotated: false, count: 4 });
    expect(layout.placements[0]).toEqual({ x: 44, y: 310.5, w: 413, h: 579 });
  });

  it('uses the available area exactly when the margins and gaps leave an exact fit', () => {
    expect(computePrintSheetLayout(30, 40, 75, 50, 5, 5)).toEqual({
      cols: 2, rows: 1, rotated: false, count: 2,
      placements: [{ x: 5, y: 5, w: 30, h: 40 }, { x: 40, y: 5, w: 30, h: 40 }],
    });
  });

  it('returns an empty grid when neither orientation fits or margins consume the sheet', () => {
    for (const margin of [5, 100]) {
      expect(computePrintSheetLayout(50, 63, 72, 60, margin, 0)).toEqual({
        placements: [], cols: 0, rows: 0, rotated: false, count: 0,
      });
    }
  });
});

function mockCanvas() {
  const canvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(),
    toBlob: vi.fn((callback: BlobCallback, type: string, _quality: number) => {
      callback(new Blob(['encoded photo'], { type }));
    }),
  };
  const context = {
    canvas,
    fillStyle: '',
    fillRect: vi.fn(), drawImage: vi.fn(), strokeRect: vi.fn(), setLineDash: vi.fn(),
    save: vi.fn(), restore: vi.fn(), translate: vi.fn(), rotate: vi.fn(), fillText: vi.fn(),
    beginPath: vi.fn(), roundRect: vi.fn(), fill: vi.fn(), measureText: vi.fn(() => ({ width: 40 })),
  };
  canvas.getContext.mockReturnValue(context);
  return { canvas, context };
}

function mockFile(name: string): File {
  return Object.assign(new Blob(['source photo'], { type: 'image/png' }), { name, lastModified: 0, webkitRelativePath: '' });
}

describe('canvas rendering and batch processing', () => {
  const source = {} as CanvasImageSource;
  const options: EcomBatchOptions = { size: 800, paddingPct: 10, bgColor: '#EEEEEE', format: 'image/jpeg', quality: 0.85 };
  const canvases: ReturnType<typeof mockCanvas>[] = [];
  const bitmap = { width: 400, height: 200, close: vi.fn() };
  const decode = vi.fn();
  const createObjectURL = vi.fn();
  const revokeObjectURL = vi.fn();

  beforeEach(() => {
    canvases.length = 0;
    bitmap.close.mockClear();
    decode.mockReset().mockResolvedValue(bitmap);
    createObjectURL.mockReset().mockImplementation(() => `blob:mock-${createObjectURL.mock.calls.length}`);
    revokeObjectURL.mockClear();
    vi.stubGlobal('createImageBitmap', decode);
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });
    vi.stubGlobal('document', {
      createElement: vi.fn((tag: string) => {
        expect(tag).toBe('canvas');
        const mock = mockCanvas();
        canvases.push(mock);
        return mock.canvas;
      }),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders the ID photo at the preset dimensions with a white background and a centered crop', () => {
    const result = renderIdPhotoCanvas(source, 600, 420, oneInch);
    const { canvas, context } = canvases[0];
    expect(result).toBe(canvas);
    expect(canvas).toMatchObject({ width: 295, height: 413 });
    expect(context.fillStyle).toBe('#FFFFFF');
    expect(context.fillRect).toHaveBeenCalledWith(0, 0, 295, 413);
    expect(context.drawImage).toHaveBeenCalledWith(source, 150, 0, 300, 420, 0, 0, 295, 413);
    expect(context.fillRect.mock.invocationCallOrder[0]).toBeLessThan(context.drawImage.mock.invocationCallOrder[0]);
    expect(context.strokeRect).not.toHaveBeenCalled();
    expect(context.fillText).not.toHaveBeenCalled();
  });

  it('draws an inset ID photo border and a diagonal translucent watermark', () => {
    renderIdPhotoCanvas(source, 295, 413, oneInch, { bgColor: '#00AAFF', borderPx: 4, previewWatermark: 'PREVIEW' });
    const { context } = canvases[0];
    expect(context.strokeRect).toHaveBeenCalledWith(2, 2, 291, 409);
    expect(context.translate).toHaveBeenCalledWith(147.5, 206.5);
    expect(context.rotate).toHaveBeenCalledWith(-Math.PI / 4);
    expect(context.fillText).toHaveBeenCalledWith('PREVIEW', 0, 0, 265.5);
    expect(context).toHaveProperty('globalAlpha', 0.28);
    expect(context.restore).toHaveBeenCalledOnce();
  });

  it('tiles the rendered photo with rotation, guides and a single sheet watermark', () => {
    const result = renderPrintSheetCanvas(source, 295, 413, oneInch, sixInch, { bgColor: '#0066FF', previewWatermark: 'SHEET' });
    const [photo, sheet] = canvases;
    expect(photo.context.fillStyle).toBe('#0066FF');
    expect(photo.context.fillText).not.toHaveBeenCalled();
    expect(result.canvas).toBe(sheet.canvas);
    expect(sheet.canvas).toMatchObject({ width: 1800, height: 1200 });
    expect(result.layout.count).toBe(12);
    expect(sheet.context.fillRect).toHaveBeenCalledWith(0, 0, 1800, 1200);
    expect(sheet.context.translate).toHaveBeenNthCalledWith(1, 457, 137.5);
    expect(sheet.context.rotate).toHaveBeenNthCalledWith(1, Math.PI / 2);
    expect(sheet.context.drawImage).toHaveBeenCalledTimes(12);
    expect(sheet.context.drawImage).toHaveBeenCalledWith(photo.canvas, 0, 0, 295, 413);
    expect(sheet.context.setLineDash.mock.calls).toEqual([[[4, 4]], [[]]]);
    expect(sheet.context.strokeRect).toHaveBeenCalledTimes(12);
    expect(sheet.context.strokeRect).toHaveBeenCalledWith(44, 137.5, 413, 295);
    expect(sheet.context.fillText).toHaveBeenCalledExactlyOnceWith('SHEET', 0, 0, 1080);
  });

  it('honors custom spacing and skips guides when disabled', () => {
    const { layout } = renderPrintSheetCanvas(source, 413, 579, twoInch, sixInch, {
      showCutGuides: false, marginPx: 0, gapPx: 0,
    });
    const [photo, sheet] = canvases;
    expect(layout).toMatchObject({ cols: 4, rows: 2, rotated: false, count: 8 });
    expect(sheet.context.fillStyle).toBe('#FFFFFF');
    expect(sheet.context.drawImage).toHaveBeenCalledWith(photo.canvas, 74, 21, 413, 579);
    expect(sheet.context.rotate).not.toHaveBeenCalled();
    expect(sheet.context.strokeRect).not.toHaveBeenCalled();
  });

  it('contains the source in the padded square and packs unique, case-insensitive filenames', async () => {
    const files = [mockFile('Product.png'), mockFile('product.jpg'), mockFile('product-2.webp')];
    const result = await processEcommerceBatch(files, {
      ...options, badgeText: 'SALE', badgeBg: '#AA0000', badgeColor: '#FFFF00', previewWatermark: 'DRAFT',
    });
    const { canvas, context } = canvases[0];
    expect(decode.mock.calls).toEqual(files.map(file => [file]));
    expect(bitmap.close).toHaveBeenCalledTimes(3);
    expect(context.fillRect).toHaveBeenCalledWith(0, 0, 800, 800);
    expect(context.drawImage).toHaveBeenCalledWith(bitmap, 80, 240, 640, 320);
    expect(context.roundRect).toHaveBeenCalledWith(32, 32, 88, 60, 30);
    expect(context.fillText.mock.calls).toEqual([['SALE', 76, 62, 40], ['DRAFT', 0, 0, 720]]);
    expect(canvas.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.85);
    const outputNames = ['Product.jpg', 'product-2.jpg', 'product-2-2.jpg'];
    expect(result.items).toEqual(outputNames.map((outputName, index) => ({
      originalName: files[index].name, outputName, blob: expect.any(Blob),
      previewUrl: `blob:mock-${index + 1}`, width: 800, height: 800,
    })));
    expect(result.items[0].blob.type).toBe('image/jpeg');
    expect(revokeObjectURL).not.toHaveBeenCalled();
    const zip = await JSZip.loadAsync(await result.zipBlob.arrayBuffer());
    expect(Object.keys(zip.files)).toEqual(outputNames);
    await expect(zip.file(outputNames[0])?.async('text')).resolves.toBe('encoded photo');
  });

  it('falls back to Image and releases its temporary URL while preserving the preview URL', async () => {
    vi.stubGlobal('createImageBitmap', undefined);
    const image = {
      onload: () => {}, naturalWidth: 200, naturalHeight: 400,
      set src(_url: string) { this.onload(); },
    };
    vi.stubGlobal('Image', class { constructor() { return image; } });
    const { items } = await processEcommerceBatch([mockFile('portrait.jpg')], { ...options, size: 1080, paddingPct: 0, format: 'image/png' });
    expect(canvases[0].context.drawImage).toHaveBeenCalledWith(image, 270, 0, 540, 1080);
    expect(items[0]).toMatchObject({ outputName: 'portrait.png', previewUrl: 'blob:mock-2', width: 1080, height: 1080 });
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:mock-1');
  });

  it('uses the encoded MIME type for the filename when a browser falls back to PNG', async () => {
    decode.mockImplementationOnce(async () => {
      canvases[0].canvas.toBlob.mockImplementationOnce(callback => callback(new Blob(['PNG'], { type: 'image/png' })));
      return bitmap;
    });
    const { items } = await processEcommerceBatch([mockFile('product.jpg')], { ...options, format: 'image/webp' });
    expect(items[0].outputName).toBe('product.png');
  });

  it('revokes earlier previews and closes decoded images when a later encode fails', async () => {
    decode.mockImplementationOnce(async () => bitmap).mockImplementationOnce(async () => {
      canvases[1].canvas.toBlob.mockImplementationOnce(callback => callback(null));
      return bitmap;
    });
    await expect(processEcommerceBatch([mockFile('good.png'), mockFile('bad.png')], options)).rejects.toThrow('Could not encode bad.png.');
    expect(bitmap.close).toHaveBeenCalledTimes(2);
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:mock-1');
  });

  it('revokes all previews when ZIP generation fails', async () => {
    vi.spyOn(JSZip.prototype, 'generateAsync').mockRejectedValueOnce(new Error('ZIP failed'));
    await expect(processEcommerceBatch([mockFile('a.png'), mockFile('b.png')], options)).rejects.toThrow('ZIP failed');
    expect(revokeObjectURL.mock.calls).toEqual([['blob:mock-1'], ['blob:mock-2']]);
  });
});
