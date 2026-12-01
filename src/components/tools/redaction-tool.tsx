import {
  $,
  component$,
  noSerialize,
  type NoSerialize,
  useSignal,
  useVisibleTask$,
} from '@builder.io/qwik';
import { DownloadIcon, EraserIcon, FileIcon, UploadIcon } from '../icons/icons';
import { StatusBanner } from '../ui/shared';
import { formatBytes } from '../../lib/format';
import {
  flattenImageCanvasWithBoxes,
  rebuildFlattenedPdfFromPagePngs,
  renderPdfPagesToPngs,
  type RedactionBox,
  type RenderedPdfPageSnapshot,
} from '../../lib/redaction';

interface PageEntry {
  index: number;
  width: number;
  height: number;
  dataUrl: string;
}

function getNormalizedCoords(
  canvas: HTMLCanvasElement | undefined,
  ev: MouseEvent | PointerEvent
): { x: number; y: number } {
  if (!canvas) return { x: 0, y: 0 };
  const rect = canvas.getBoundingClientRect();
  const x = Math.max(0, Math.min(1, (ev.clientX - rect.left) / Math.max(1, rect.width)));
  const y = Math.max(0, Math.min(1, (ev.clientY - rect.top) / Math.max(1, rect.height)));
  return { x, y };
}

export const RedactionTool = component$(() => {
  const docKind = useSignal<'none' | 'image' | 'pdf'>('none');
  const fileName = useSignal('');
  const pages = useSignal<PageEntry[]>([]);
  const activePageIdx = useSignal(0);
  const boxesByPage = useSignal<Record<number, RedactionBox[]>>({});
  const fillColor = useSignal('#000000');

  const canvasRef = useSignal<HTMLCanvasElement | undefined>(undefined);
  const loadedImgRef = useSignal<NoSerialize<HTMLImageElement> | undefined>(undefined);
  const isDrawing = useSignal(false);
  const dragStart = useSignal<{ x: number; y: number } | null>(null);
  const dragCurrent = useSignal<{ x: number; y: number } | null>(null);

  const exportUrl = useSignal('');
  const exportName = useSignal('');
  const exportSize = useSignal(0);
  const statusKind = useSignal<'idle' | 'processing' | 'done' | 'error'>('idle');
  const statusText = useSignal(
    'Upload an image (PNG/JPEG/WebP) or PDF to draw irreversible solid redaction boxes.'
  );

  const drawPreview$ = $(() => {
    const canvas = canvasRef.value;
    const img = loadedImgRef.value;
    const page = pages.value[activePageIdx.value];
    if (!canvas || !img || !page) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = page.width;
    canvas.height = page.height;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const boxes = boxesByPage.value[activePageIdx.value] ?? [];
    ctx.fillStyle = fillColor.value;
    for (const box of boxes) {
      ctx.fillRect(
        box.xRatio * canvas.width,
        box.yRatio * canvas.height,
        box.wRatio * canvas.width,
        box.hRatio * canvas.height
      );
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = Math.max(2, canvas.width / 400);
      ctx.strokeRect(
        box.xRatio * canvas.width,
        box.yRatio * canvas.height,
        box.wRatio * canvas.width,
        box.hRatio * canvas.height
      );
    }

    if (isDrawing.value && dragStart.value && dragCurrent.value) {
      const x = Math.min(dragStart.value.x, dragCurrent.value.x) * canvas.width;
      const y = Math.min(dragStart.value.y, dragCurrent.value.y) * canvas.height;
      const w = Math.abs(dragCurrent.value.x - dragStart.value.x) * canvas.width;
      const h = Math.abs(dragCurrent.value.y - dragStart.value.y) * canvas.height;
      ctx.fillStyle = fillColor.value;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = Math.max(2, canvas.width / 400);
      ctx.strokeRect(x, y, w, h);
    }
  });

  // Redraw canvas whenever active page changes or page list updates
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const pageIdx = track(() => activePageIdx.value);
    const list = track(() => pages.value);
    track(() => boxesByPage.value);
    track(() => fillColor.value);
    const page = list[pageIdx];
    if (!page) return;

    const img = new Image();
    img.onload = () => {
      loadedImgRef.value = noSerialize(img);
      drawPreview$();
    };
    img.src = page.dataUrl;
  });

  const handleFileUpload$ = $(async (file: File) => {
    if (exportUrl.value) {
      URL.revokeObjectURL(exportUrl.value);
      exportUrl.value = '';
    }
    boxesByPage.value = {};
    activePageIdx.value = 0;
    fileName.value = file.name;
    statusKind.value = 'processing';
    statusText.value = `Loading ${file.name} locally...`;

    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
        docKind.value = 'pdf';
        const pdfBytes = new Uint8Array(await file.arrayBuffer());
        const snaps: RenderedPdfPageSnapshot[] = await renderPdfPagesToPngs(
          pdfBytes,
          2.0,
          (p, total) => {
            statusText.value = `Rasterizing PDF page ${p} of ${total} offline...`;
          }
        );
        pages.value = snaps.map((s) => ({
          index: s.pageIndex,
          width: s.width,
          height: s.height,
          dataUrl: s.pngDataUrl,
        }));
        statusKind.value = 'done';
        statusText.value = `Rasterized ${snaps.length} PDF page(s). Drag across text or regions to draw permanent redaction blocks.`;
      } else {
        docKind.value = 'image';
        const url = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Unable to read image.'));
          reader.readAsDataURL(file);
        });
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Unsupported image format.'));
          el.src = url;
        });
        pages.value = [
          {
            index: 0,
            width: img.naturalWidth,
            height: img.naturalHeight,
            dataUrl: url,
          },
        ];
        statusKind.value = 'done';
        statusText.value = `Loaded image (${img.naturalWidth}×${img.naturalHeight}). Drag rectangles to permanently black out sensitive regions.`;
      }
    } catch (err) {
      docKind.value = 'none';
      pages.value = [];
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Unable to load file.';
    }
  });

  const undoLastBox$ = $(() => {
    const idx = activePageIdx.value;
    const current = boxesByPage.value[idx] ?? [];
    if (current.length === 0) return;
    boxesByPage.value = {
      ...boxesByPage.value,
      [idx]: current.slice(0, -1),
    };
  });

  const clearPageBoxes$ = $(() => {
    const idx = activePageIdx.value;
    boxesByPage.value = {
      ...boxesByPage.value,
      [idx]: [],
    };
  });

  const runExport$ = $(async () => {
    if (pages.value.length === 0) return;
    if (exportUrl.value) {
      URL.revokeObjectURL(exportUrl.value);
      exportUrl.value = '';
    }
    statusKind.value = 'processing';
    statusText.value = 'Flattening redaction blocks & stripping document metadata...';

    try {
      const dot = fileName.value.lastIndexOf('.');
      const stem = dot > 0 ? fileName.value.slice(0, dot) : fileName.value;

      if (docKind.value === 'image') {
        const pg = pages.value[0];
        const boxes = boxesByPage.value[0] ?? [];
        const pngBytes = await flattenImageCanvasWithBoxes(
          pg.dataUrl,
          boxes,
          fillColor.value,
          'image/png'
        );
        const blob = new Blob([pngBytes as BlobPart], { type: 'image/png' });
        exportUrl.value = URL.createObjectURL(blob);
        exportName.value = `${stem}.redacted.png`;
        exportSize.value = pngBytes.byteLength;
        statusKind.value = 'done';
        statusText.value = `Exported flattened PNG (${boxes.length} redacted region(s), zero EXIF/XMP metadata).`;
      } else {
        const renderedPages: Array<{ pngBytes: Uint8Array; width: number; height: number }> = [];
        for (const pg of pages.value) {
          const boxes = boxesByPage.value[pg.index] ?? [];
          const pngBytes = await flattenImageCanvasWithBoxes(
            pg.dataUrl,
            boxes,
            fillColor.value,
            'image/png'
          );
          renderedPages.push({ pngBytes, width: pg.width, height: pg.height });
        }
        const pdfBytes = await rebuildFlattenedPdfFromPagePngs(renderedPages);
        const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' });
        exportUrl.value = URL.createObjectURL(blob);
        exportName.value = `${stem}.redacted.pdf`;
        exportSize.value = pdfBytes.byteLength;
        statusKind.value = 'done';
        statusText.value = `Rebuilt image-only PDF (${renderedPages.length} pages): zero selectable text, zero hidden layers, zero metadata.`;
      }
    } catch (err) {
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Redaction export failed.';
    }
  });

  const activeBoxesCount = (boxesByPage.value[activePageIdx.value] ?? []).length;
  const totalBoxesCount = Object.values(boxesByPage.value).reduce((s, arr) => s + arr.length, 0);

  return (
    <div class="tool-stack">
      <div class="tool-notice">
        True irreversible redaction: PDF pages are rasterized locally using the bundled offline{' '}
        <code>pdfjs-dist</code> worker, painted over with solid opaque pixels, and rebuilt into a
        fresh image-only PDF via <code>pdf-lib</code> so underlying text cannot be copied or
        recovered.
      </div>

      <div class={`drop-zone ${fileName.value ? 'dz-has-file' : ''}`}>
        <div class="dz-icon">
          <UploadIcon />
        </div>
        <div class="dz-title">{fileName.value || 'Drop a PNG, JPEG, WebP image or PDF document'}</div>
        <label class="file-select-btn" style={{ marginTop: '10px' }}>
          <UploadIcon />
          <span>Choose Image or PDF</span>
          <input
            type="file"
            accept="image/*,.pdf,application/pdf"
            class="hidden"
            onChange$={(_, el) => {
              const f = el.files?.[0];
              if (f) handleFileUpload$(f);
            }}
          />
        </label>
      </div>

      <StatusBanner kind={statusKind.value} message={statusText.value} />

      {pages.value.length > 0 && (
        <div class="tool-stack">
          <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
            <div class="tool-btn-row">
              {pages.value.length > 1 && (
                <>
                  <button
                    type="button"
                    class="secondary-btn"
                    disabled={activePageIdx.value === 0}
                    onClick$={() => {
                      activePageIdx.value = Math.max(0, activePageIdx.value - 1);
                    }}
                  >
                    &larr; Prev Page
                  </button>
                  <span class="chip">
                    Page {activePageIdx.value + 1} / {pages.value.length}
                  </span>
                  <button
                    type="button"
                    class="secondary-btn"
                    disabled={activePageIdx.value >= pages.value.length - 1}
                    onClick$={() => {
                      activePageIdx.value = Math.min(pages.value.length - 1, activePageIdx.value + 1);
                    }}
                  >
                    Next Page &rarr;
                  </button>
                </>
              )}
              <span class="chip ok">{activeBoxesCount} box(es) on page · {totalBoxesCount} total</span>
            </div>

            <div class="tool-btn-row">
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem' }}>
                <span>Fill:</span>
                <input
                  type="color"
                  value={fillColor.value}
                  onInput$={(_, el) => {
                    fillColor.value = el.value;
                  }}
                />
              </label>
              <button
                type="button"
                class="secondary-btn"
                disabled={activeBoxesCount === 0}
                onClick$={undoLastBox$}
              >
                Undo Box
              </button>
              <button
                type="button"
                class="secondary-btn"
                disabled={activeBoxesCount === 0}
                onClick$={clearPageBoxes$}
              >
                Clear Page
              </button>
            </div>
          </div>

          <div class="redaction-stage">
            <canvas
              ref={canvasRef}
              class="redaction-canvas"
              onPointerDown$={(ev) => {
                const pt = getNormalizedCoords(canvasRef.value, ev);
                isDrawing.value = true;
                dragStart.value = pt;
                dragCurrent.value = pt;
              }}
              onPointerMove$={(ev) => {
                if (!isDrawing.value) return;
                dragCurrent.value = getNormalizedCoords(canvasRef.value, ev);
                drawPreview$();
              }}
              onPointerUp$={() => {
                if (!isDrawing.value || !dragStart.value || !dragCurrent.value) {
                  isDrawing.value = false;
                  return;
                }
                const xRatio = Math.min(dragStart.value.x, dragCurrent.value.x);
                const yRatio = Math.min(dragStart.value.y, dragCurrent.value.y);
                const wRatio = Math.abs(dragCurrent.value.x - dragStart.value.x);
                const hRatio = Math.abs(dragCurrent.value.y - dragStart.value.y);
                isDrawing.value = false;
                dragStart.value = null;
                dragCurrent.value = null;

                if (wRatio > 0.004 && hRatio > 0.004) {
                  const idx = activePageIdx.value;
                  const existing = boxesByPage.value[idx] ?? [];
                  boxesByPage.value = {
                    ...boxesByPage.value,
                    [idx]: [
                      ...existing,
                      {
                        id: `${idx}-${Date.now()}-${Math.random()}`,
                        xRatio,
                        yRatio,
                        wRatio,
                        hRatio,
                      },
                    ],
                  };
                } else {
                  drawPreview$();
                }
              }}
            />
          </div>

          <div class="tool-btn-row">
            <button type="button" class="action-btn" onClick$={runExport$}>
              <EraserIcon />
              <span>
                {docKind.value === 'pdf'
                  ? 'Export Flattened Image-Only PDF'
                  : 'Export Flattened Metadata-Free Image'}
              </span>
            </button>
          </div>
        </div>
      )}

      {exportUrl.value && (
        <div class="download-card">
          <div class="download-card-label">Redacted File Ready</div>
          <div class="download-file-row">
            <div class="download-file-icon">
              <FileIcon />
            </div>
            <div class="download-filename">{exportName.value}</div>
            <span class="chip">{formatBytes(exportSize.value)}</span>
            <a href={exportUrl.value} download={exportName.value} class="download-btn">
              <DownloadIcon />
              <span>Save Redacted File</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
});
