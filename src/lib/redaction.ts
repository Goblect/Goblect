/**
 * Goblect — True Visual & PDF Document Redaction Engine
 * ─────────────────────────────────────────────────────────────────────────────
 * Draws irreversible opaque blocks onto a flattened pixel canvas for images,
 * and rasterizes PDF pages via local pdfjs-dist (/pdf.worker.min.mjs) -> burns
 * solid boxes -> rebuilds an image-only PDF via pdf-lib with zero text layer,
 * zero annotations, zero attachments, and cleared Info metadata.
 */

import { PDFDict, PDFDocument, PDFName } from 'pdf-lib';

export interface RedactionBox {
  id: string;
  xRatio: number; // 0..1 relative to image width
  yRatio: number; // 0..1 relative to image height
  wRatio: number; // 0..1
  hRatio: number; // 0..1
}

export interface RenderedPdfPageSnapshot {
  pageIndex: number;
  width: number;
  height: number;
  pngDataUrl: string;
}

export async function renderPdfPagesToPngs(
  pdfBytes: Uint8Array,
  scale = 2.0,
  onProgress?: (page: number, total: number) => void
): Promise<RenderedPdfPageSnapshot[]> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(pdfBytes),
    disableAutoFetch: true,
  });
  const pdf = await loadingTask.promise;
  const total = pdf.numPages;
  const snapshots: RenderedPdfPageSnapshot[] = [];

  try {
    for (let p = 1; p <= total; p++) {
      onProgress?.(p, total);
      const page = await pdf.getPage(p);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable.');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvas,
        canvasContext: ctx,
        viewport,
      }).promise;

      snapshots.push({
        pageIndex: p - 1,
        width: canvas.width,
        height: canvas.height,
        pngDataUrl: canvas.toDataURL('image/png'),
      });
      page.cleanup();
    }
  } finally {
    await loadingTask.destroy();
  }

  return snapshots;
}

export async function flattenImageCanvasWithBoxes(
  sourceDataUrlOrBitmap: string | ImageBitmap,
  boxes: RedactionBox[],
  fillColor = '#000000',
  mimeOut: 'image/png' | 'image/jpeg' = 'image/png'
): Promise<Uint8Array> {
  let canvas: HTMLCanvasElement;

  if (typeof sourceDataUrlOrBitmap === 'string') {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode source image for redaction.'));
      el.src = sourceDataUrlOrBitmap;
    });
    canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    ctx.drawImage(img, 0, 0);
  } else {
    canvas = document.createElement('canvas');
    canvas.width = sourceDataUrlOrBitmap.width;
    canvas.height = sourceDataUrlOrBitmap.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    ctx.drawImage(sourceDataUrlOrBitmap, 0, 0);
  }

  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = fillColor;
  for (const box of boxes) {
    const rx = Math.round(box.xRatio * canvas.width);
    const ry = Math.round(box.yRatio * canvas.height);
    const rw = Math.round(box.wRatio * canvas.width);
    const rh = Math.round(box.hRatio * canvas.height);
    ctx.fillRect(rx, ry, rw, rh);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Canvas export failed.'))),
      mimeOut,
      mimeOut === 'image/jpeg' ? 0.92 : undefined
    );
  });

  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Creates a brand-new image-only PDF from flattened PNG page buffers.
 * Leaves zero searchable text operators, zero annotations, zero attachments,
 * and deletes Info dictionary metadata entries.
 */
export async function rebuildFlattenedPdfFromPagePngs(
  pagePngBuffers: Array<{ pngBytes: Uint8Array; width: number; height: number }>
): Promise<Uint8Array> {
  const outDoc = await PDFDocument.create({ updateMetadata: false });

  for (const pg of pagePngBuffers) {
    const embedded = await outDoc.embedPng(pg.pngBytes);
    // Scale page points cleanly (~72pt proportional to 2x raster or direct 1:1/2)
    const ptW = Math.round(pg.width * 0.5);
    const ptH = Math.round(pg.height * 0.5);
    const page = outDoc.addPage([Math.max(72, ptW), Math.max(72, ptH)]);
    page.node.delete(PDFName.of('Annots'));
    page.drawImage(embedded, {
      x: 0,
      y: 0,
      width: page.getWidth(),
      height: page.getHeight(),
    });
  }

  // Explicitly clear any default pdf-lib producer/creator metadata
  const infoRef = outDoc.context.trailerInfo.Info;
  const infoDict = infoRef ? outDoc.context.lookup(infoRef) : undefined;
  if (infoDict instanceof PDFDict) {
    for (const key of [
      'Title',
      'Author',
      'Subject',
      'Keywords',
      'Creator',
      'Producer',
      'CreationDate',
      'ModDate',
    ]) {
      infoDict.delete(PDFName.of(key));
    }
  }
  outDoc.catalog.delete(PDFName.of('Metadata'));

  const bytes = await outDoc.save({ useObjectStreams: false });
  return new Uint8Array(bytes);
}
