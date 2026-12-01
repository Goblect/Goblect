import { $, component$, noSerialize, type NoSerialize, useSignal } from '@builder.io/qwik';
import { DownloadIcon, EyeOffIcon, FileIcon, UploadIcon } from '../icons/icons';
import { StatusBanner } from '../ui/shared';
import { formatBytes } from '../../lib/format';
import {
  cleanFileMetadata,
  inspectFileMetadata,
  type MetadataAnalysisResult,
  type MetadataCategory,
  type MetadataCleanResult,
} from '../../lib/metadata';

export const MetadataRemoverTool = component$(() => {
  const fileSig = useSignal<NoSerialize<File> | undefined>(undefined);
  const fileBytes = useSignal<NoSerialize<Uint8Array> | undefined>(undefined);
  const fileName = useSignal('');
  const analysis = useSignal<MetadataAnalysisResult | null>(null);
  const selectedCats = useSignal<MetadataCategory[]>([]);
  const cleanResult = useSignal<MetadataCleanResult | null>(null);
  const downloadUrl = useSignal('');
  const statusKind = useSignal<'idle' | 'processing' | 'done' | 'error'>('idle');
  const statusText = useSignal(
    'Select a JPEG, PNG, WebP, TIFF, SVG, MP3, or PDF file to inspect metadata.'
  );

  const loadFile$ = $(async (file: File) => {
    if (downloadUrl.value) {
      URL.revokeObjectURL(downloadUrl.value);
      downloadUrl.value = '';
    }
    cleanResult.value = null;
    statusKind.value = 'processing';
    statusText.value = `Inspecting ${file.name}...`;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const res = await inspectFileMetadata(bytes, file.name);
      fileSig.value = noSerialize(file);
      fileBytes.value = noSerialize(bytes);
      fileName.value = file.name;
      analysis.value = res;
      selectedCats.value = [...res.categoriesPresent];
      statusKind.value = 'done';
      statusText.value = `Detected ${res.format}: ${res.findings.length} metadata item(s) across ${res.categoriesPresent.length} categories.`;
    } catch (err) {
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Inspection failed.';
    }
  });

  const toggleCategory$ = $((cat: MetadataCategory) => {
    if (selectedCats.value.includes(cat)) {
      selectedCats.value = selectedCats.value.filter((c) => c !== cat);
    } else {
      selectedCats.value = [...selectedCats.value, cat];
    }
  });

  const runClean$ = $(async () => {
    const bytes = fileBytes.value;
    if (!bytes || !fileName.value) return;
    if (downloadUrl.value) {
      URL.revokeObjectURL(downloadUrl.value);
      downloadUrl.value = '';
    }
    statusKind.value = 'processing';
    statusText.value = 'Removing selected metadata categories...';
    try {
      const res = await cleanFileMetadata(bytes, fileName.value, selectedCats.value);
      cleanResult.value = res;
      const blob = new Blob([res.cleanedBytes as BlobPart], { type: res.cleanedMimeType });
      downloadUrl.value = URL.createObjectURL(blob);
      statusKind.value = 'done';
      statusText.value = `Removed ${res.removedFindings.length} finding(s) (${
        res.originalBytes - res.finalBytes
      } bytes stripped).`;
    } catch (err) {
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Metadata removal failed.';
    }
  });

  return (
    <div class="tool-stack">
      <div class={`drop-zone ${fileName.value ? 'dz-has-file' : ''}`}>
        <div class="dz-icon">
          <UploadIcon />
        </div>
        <div class="dz-title">
          {fileName.value || 'Drop a JPEG, PNG, WebP, TIFF, SVG, MP3, or PDF'}
        </div>
        <div class="dz-sub">
          Inspects EXIF, GPS coordinates, XMP, IPTC, ICC profiles, audio ID3 tags, and PDF Document
          Info locally.
        </div>
        <label class="file-select-btn" style={{ marginTop: '10px' }}>
          <UploadIcon />
          <span>Select File</span>
          <input
            type="file"
            class="hidden"
            onChange$={(_, el) => {
              const f = el.files?.[0];
              if (f) loadFile$(f);
            }}
          />
        </label>
      </div>

      <StatusBanner kind={statusKind.value} message={statusText.value} />

      {analysis.value && (
        <div class="tool-stack">
          <div class="stats-grid">
            <div class="stat-box">
              <div class="stat-label">Detected Format</div>
              <div class="stat-value">{analysis.value.format}</div>
            </div>
            <div class="stat-box">
              <div class="stat-label">Findings Count</div>
              <div class="stat-value">{analysis.value.findings.length}</div>
            </div>
            <div class="stat-box">
              <div class="stat-label">Original Size</div>
              <div class="stat-value">{formatBytes(analysis.value.fileSize)}</div>
            </div>
          </div>

          {analysis.value.warnings.map((w) => (
            <div key={w} class="tool-notice warn">
              {w}
            </div>
          ))}

          {analysis.value.categoriesPresent.length > 0 && (
            <div class="tool-stack">
              <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
                <span class="field-label" style={{ margin: 0 }}>
                  Select Metadata Categories to Remove
                </span>
                <button
                  type="button"
                  class="secondary-btn"
                  onClick$={() => {
                    selectedCats.value = [...(analysis.value?.categoriesPresent ?? [])];
                  }}
                >
                  Select All
                </button>
              </div>
              <div class="controls-grid">
                {analysis.value.categoriesPresent.map((cat) => (
                  <label key={cat} class="toggle-tile">
                    <input
                      type="checkbox"
                      checked={selectedCats.value.includes(cat)}
                      onChange$={() => toggleCategory$(cat)}
                    />
                    <span>{cat}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {analysis.value.findings.length > 0 && (
            <div class="findings-list">
              {analysis.value.findings.map((f) => (
                <div
                  key={f.id}
                  class={`finding-item ${f.category === 'GPS' ? 'high' : 'medium'}`}
                >
                  <div class="finding-title">
                    [{f.category}] {f.name}
                  </div>
                  <div class="finding-detail">{f.detail}</div>
                </div>
              ))}
            </div>
          )}

          {analysis.value.supportedForCleaning && (
            <button
              type="button"
              class="action-btn"
              disabled={selectedCats.value.length === 0}
              onClick$={runClean$}
            >
              <EyeOffIcon />
              <span>Scrub Selected Metadata</span>
            </button>
          )}
        </div>
      )}

      {cleanResult.value && downloadUrl.value && (
        <div class="tool-stack">
          <div class="download-card">
            <div class="download-card-label">Before vs After Summary</div>
            <div class="stats-grid" style={{ marginBottom: '12px' }}>
              <div class="stat-box">
                <div class="stat-label">Original Bytes</div>
                <div class="stat-value">{cleanResult.value.originalBytes.toLocaleString()}</div>
              </div>
              <div class="stat-box">
                <div class="stat-label">Cleaned Bytes</div>
                <div class="stat-value">{cleanResult.value.finalBytes.toLocaleString()}</div>
              </div>
              <div class="stat-box">
                <div class="stat-label">Removed Findings</div>
                <div class="stat-value">{cleanResult.value.removedFindings.length}</div>
              </div>
              <div class="stat-box">
                <div class="stat-label">Remaining Findings</div>
                <div class="stat-value">{cleanResult.value.remainingFindings.length}</div>
              </div>
            </div>
            <div class="download-file-row">
              <div class="download-file-icon">
                <FileIcon />
              </div>
              <div class="download-filename">{cleanResult.value.cleanedFileName}</div>
              <a
                href={downloadUrl.value}
                download={cleanResult.value.cleanedFileName}
                class="download-btn"
              >
                <DownloadIcon />
                <span>Download Cleaned File</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
