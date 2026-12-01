import { $, component$, noSerialize, type NoSerialize, useSignal } from '@builder.io/qwik';
import {
  CheckIcon,
  DownloadIcon,
  EraserIcon,
  FileIcon,
  FolderIcon,
  UploadIcon,
} from '../icons/icons';
import {
  formatBytes,
  readFileAsUint8Array,
  triggerFileDownload,
} from '../../lib/format';
import {
  inspectFileMetadata,
  type MetadataReport,
  removeFileMetadata,
  type ScrubResult,
} from '../../lib/metadata';

export const MetadataRemoverTool = component$(() => {
  const dragging = useSignal(false);
  const busy = useSignal(false);

  const selectedFile = useSignal<NoSerialize<File> | null>(null);
  const rawBytes = useSignal<NoSerialize<Uint8Array> | null>(null);
  const fileName = useSignal('');
  const fileMime = useSignal('');

  const report = useSignal<MetadataReport | null>(null);
  const preferCanvas = useSignal(false);
  const keepIccProfile = useSignal(false);

  const scrubResult = useSignal<NoSerialize<ScrubResult> | null>(null);
  const cleanedFindingsCount = useSignal(0);
  const cleanedSize = useSignal(0);
  const cleanedName = useSignal('');
  const cleanedMethod = useSignal<'lossless' | 'canvas'>('lossless');
  const removedCount = useSignal(0);
  const errorMsg = useSignal('');

  const inspectSelected$ = $(async (file: File | undefined | null) => {
    if (!file || busy.value) return;
    busy.value = true;
    errorMsg.value = '';
    scrubResult.value = null;

    try {
      const bytes = await readFileAsUint8Array(file);
      selectedFile.value = noSerialize(file);
      rawBytes.value = noSerialize(bytes);
      fileName.value = file.name;
      fileMime.value = file.type;
      report.value = inspectFileMetadata(bytes, file.name, file.type);
    } catch {
      errorMsg.value = 'Could not read this file for metadata inspection.';
    } finally {
      busy.value = false;
    }
  });

  const runScrub$ = $(async () => {
    if (!rawBytes.value || !report.value || busy.value) return;
    busy.value = true;
    errorMsg.value = '';

    try {
      const res = await removeFileMetadata(
        rawBytes.value,
        fileName.value,
        fileMime.value,
        {
          preferCanvas: preferCanvas.value,
          keepIccProfile: keepIccProfile.value,
        },
      );

      scrubResult.value = noSerialize(res);
      cleanedFindingsCount.value = res.remainingCount;
      cleanedSize.value = res.cleanedSize;
      cleanedName.value = res.outputFilename;
      cleanedMethod.value = res.method;
      removedCount.value = res.removedFindings.length;
    } catch (err) {
      errorMsg.value =
        err instanceof Error ? err.message : 'Failed to strip metadata from this file.';
    } finally {
      busy.value = false;
    }
  });

  return (
    <div class="card">
      <div class="tool-card-head">
        <div>
          <h2 class="tool-card-title">Metadata Inspector &amp; Remover</h2>
          <p class="tool-card-sub">
            Strip EXIF, GPS location, camera model, XMP, IPTC, PNG text chunks, SVG tags &amp; MP3 ID3 tags locally.
          </p>
        </div>
        <span class="local-badge">
          <EraserIcon /> Scrubber
        </span>
      </div>

      {/* Drop Zone */}
      <div
        class={{
          'drop-zone': true,
          'dz-over': dragging.value,
          'dz-has-file': Boolean(selectedFile.value),
        }}
        onDragOver$={(e) => {
          e.preventDefault();
          dragging.value = true;
        }}
        onDragLeave$={() => {
          dragging.value = false;
        }}
        onDrop$={async (e) => {
          e.preventDefault();
          dragging.value = false;
          await inspectSelected$(e.dataTransfer?.files?.[0]);
        }}
      >
        <div class="dz-icon">
          <UploadIcon />
        </div>
        <p class="dz-title">Drop an image, SVG, or MP3 to inspect &amp; scrub</p>
        <p class="dz-sub">
          Lossless binary scrubbing for <code>JPEG</code>, <code>PNG</code>, <code>WebP</code>, <code>SVG</code>, <code>MP3</code> &middot; Canvas re-encode for <code>GIF/BMP/AVIF</code>
        </p>

        <div class="dz-or" aria-hidden="true">
          or
        </div>

        <label class="file-select-btn" style={{ cursor: 'pointer' }}>
          <FolderIcon />
          Browse file
          <input
            type="file"
            class="hidden"
            accept="image/*,audio/mpeg,.mp3,.svg,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif,.pdf"
            onChange$={async (e) => {
              const input = e.target as HTMLInputElement;
              await inspectSelected$(input.files?.[0]);
              input.value = '';
            }}
          />
        </label>
      </div>

      {report.value && (
        <>
          <div class="file-info">
            <div class="file-info-icon">
              <FileIcon />
            </div>
            <div class="file-info-body">
              <div class="file-info-name">{fileName.value}</div>
              <div class="file-info-size">
                Format: {report.value.format} &middot; {formatBytes(report.value.originalSize)} &middot;{' '}
                {report.value.findings.length} metadata block(s) detected
              </div>
            </div>
          </div>

          {/* Detected Findings */}
          {report.value.findings.length > 0 ? (
            <div class="findings-list">
              <span class="field-label" style={{ marginBottom: 0 }}>
                Detected Metadata Blocks
              </span>
              {report.value.findings.map((f, idx) => (
                <div key={idx} class={`finding-item ${f.severity}`}>
                  <div class="finding-title">{f.category}</div>
                  <div class="finding-detail">{f.detail}</div>
                </div>
              ))}
            </div>
          ) : (
            <div class="status-bar status-done" style={{ marginTop: '14px' }}>
              <CheckIcon />
              <span>
                No common EXIF/XMP/ID3/text metadata blocks were detected in this {report.value.format} file.
              </span>
            </div>
          )}

          {/* Scrub Options */}
          {(report.value.supportsLossless || report.value.supportsCanvasReencode) && (
            <div class="controls-grid" style={{ marginTop: '14px' }}>
              {report.value.supportsCanvasReencode && (
                <label class="toggle-tile">
                  <span>Deep Canvas pixel re-encode</span>
                  <input
                    type="checkbox"
                    checked={preferCanvas.value || !report.value.supportsLossless}
                    disabled={!report.value.supportsLossless}
                    onChange$={(_, el) => {
                      preferCanvas.value = el.checked;
                    }}
                  />
                </label>
              )}
              {report.value.format === 'JPEG' && !preferCanvas.value && (
                <label class="toggle-tile">
                  <span>Keep ICC color profile</span>
                  <input
                    type="checkbox"
                    checked={keepIccProfile.value}
                    onChange$={(_, el) => {
                      keepIccProfile.value = el.checked;
                    }}
                  />
                </label>
              )}
            </div>
          )}

          {report.value.format === 'PDF' ? (
            <div class="status-bar status-error" style={{ marginTop: '14px' }}>
              PDF metadata blocks were detected above, but full PDF xref stream rewriting is not performed client-side to avoid corrupting signed/compressed PDFs.
            </div>
          ) : report.value.format === 'UNKNOWN' ? (
            <div class="status-bar status-error" style={{ marginTop: '14px' }}>
              Unsupported binary format for browser metadata scrubbing. Try JPEG, PNG, WebP, SVG, GIF, BMP, AVIF, or MP3.
            </div>
          ) : (
            <button
              type="button"
              class="action-btn"
              disabled={busy.value}
              onClick$={runScrub$}
            >
              <EraserIcon /> Scrub Metadata &amp; Prepare Clean File
            </button>
          )}
        </>
      )}

      {errorMsg.value && (
        <div class="status-bar status-error" role="alert">
          {errorMsg.value}
        </div>
      )}

      {scrubResult.value && (
        <div class="download-card" aria-live="polite">
          <div class="download-card-label">
            Metadata Scrubbed ({cleanedMethod.value === 'lossless' ? 'Lossless Binary' : 'Deep Canvas Pixel Re-encode'})
          </div>
          <div class="download-file-row">
            <div class="download-file-icon">
              <CheckIcon />
            </div>
            <div>
              <div class="download-filename">{cleanedName.value}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-2)', marginTop: '2px' }}>
                Removed {removedCount.value} block(s) &middot; Verified {cleanedFindingsCount.value} remaining &middot;{' '}
                {formatBytes(cleanedSize.value)}
              </div>
            </div>
          </div>
          <button
            type="button"
            class="download-btn"
            onClick$={() => {
              if (!scrubResult.value) return;
              triggerFileDownload(
                scrubResult.value.cleanedBytes,
                scrubResult.value.outputFilename,
                scrubResult.value.mimeType,
              );
            }}
          >
            <DownloadIcon /> Download Clean File
          </button>
        </div>
      )}
    </div>
  );
});
