import { $, component$, useSignal } from '@builder.io/qwik';
import { FileIcon, UploadIcon } from '../icons/icons';
import { CopyButton, StatusBanner } from '../ui/shared';
import { formatBytes } from '../../lib/format';
import {
  inspectFileMagicAndStructure,
  type FileInspectionReport,
} from '../../lib/file-inspector';

export const FileInspectorTool = component$(() => {
  const report = useSignal<FileInspectionReport | null>(null);
  const statusKind = useSignal<'idle' | 'processing' | 'done' | 'error'>('idle');
  const statusText = useSignal(
    'Drop any file to check true magic bytes, MIME mismatches, executable headers, and structure.'
  );

  const runInspect$ = $(async (file: File) => {
    statusKind.value = 'processing';
    statusText.value = `Inspecting header bytes of ${file.name}...`;
    try {
      const res = await inspectFileMagicAndStructure(file);
      report.value = res;
      statusKind.value = 'done';
      statusText.value = res.mismatchDetected
        ? 'Inspection complete — MIME / extension mismatch flagged!'
        : `Inspection complete (${res.categorySummary}).`;
    } catch (err) {
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'File inspection failed.';
    }
  });

  return (
    <div class="tool-stack">
      <div class={`drop-zone ${report.value ? 'dz-has-file' : ''}`}>
        <div class="dz-icon">
          <UploadIcon />
        </div>
        <div class="dz-title">{report.value?.fileName || 'Select or drop any file to inspect'}</div>
        <div class="dz-sub">
          Reads only bounded 16 KiB header bytes for huge files; detects disguised executables, spoofed
          extensions, and embedded structures locally.
        </div>
        <label class="file-select-btn" style={{ marginTop: '10px' }}>
          <UploadIcon />
          <span>Choose File</span>
          <input
            type="file"
            class="hidden"
            onChange$={(_, el) => {
              const f = el.files?.[0];
              if (f) runInspect$(f);
            }}
          />
        </label>
      </div>

      <StatusBanner kind={statusKind.value} message={statusText.value} />

      {report.value && (
        <div class="tool-stack">
          {report.value.mismatchDetected && report.value.mismatchReason && (
            <div class="verdict-banner mismatch">
              <span>SPOOF / MISMATCH WARNING: {report.value.mismatchReason}</span>
            </div>
          )}

          <div class="gob-meta-card">
            <div class="gob-meta-row">
              <span class="gob-meta-key">Filename</span>
              <span class="gob-meta-val">{report.value.fileName}</span>
            </div>
            <div class="gob-meta-row">
              <span class="gob-meta-key">Size</span>
              <span class="gob-meta-val">{formatBytes(report.value.fileSize)}</span>
            </div>
            <div class="gob-meta-row">
              <span class="gob-meta-key">Declared Extension / OS MIME</span>
              <span class="gob-meta-val">
                .{report.value.reportedExtension} / {report.value.reportedMime}
              </span>
            </div>
            <div class="gob-meta-row">
              <span class="gob-meta-key">True Magic-Byte Identity</span>
              <span class="gob-meta-val">{report.value.categorySummary}</span>
            </div>
          </div>

          {report.value.structuralFlags.length > 0 && (
            <div class="findings-list">
              {report.value.structuralFlags.map((flag) => (
                <div
                  key={flag.title}
                  class={`finding-item ${
                    flag.level === 'high' ? 'high' : flag.level === 'medium' ? 'medium' : ''
                  }`}
                >
                  <div class="finding-title">
                    <FileIcon /> {flag.title}
                  </div>
                  <div class="finding-detail">{flag.detail}</div>
                </div>
              ))}
            </div>
          )}

          {report.value.hexPreviewLines.length > 0 && (
            <div class="tool-stack">
              <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
                <span class="field-label" style={{ margin: 0 }}>
                  Header Hex + ASCII Dump (first 256 bytes)
                </span>
                <CopyButton value={report.value.hexPreviewLines.join('\n')} label="Copy Hex" />
              </div>
              <div class="code-block-box">{report.value.hexPreviewLines.join('\n')}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
});
