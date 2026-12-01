import { $, component$, noSerialize, type NoSerialize, useSignal } from '@builder.io/qwik';
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  FileIcon,
  FolderIcon,
  HashIcon,
  UploadIcon,
} from '../icons/icons';
import {
  formatBytes,
  readFileAsUint8Array,
  triggerFileDownload,
} from '../../lib/format';
import { computeAllHashes, type HashResult } from '../../lib/hash';

export const FileHashTool = component$(() => {
  const inputMode = useSignal<'file' | 'text'>('file');
  const dragging = useSignal(false);
  const busy = useSignal(false);

  const selectedFile = useSignal<NoSerialize<File> | null>(null);
  const fileName = useSignal('');
  const fileSize = useSignal(0);
  const textInput = useSignal('');

  const uppercaseHex = useSignal(false);
  const showBase64 = useSignal(false);
  const results = useSignal<HashResult[]>([]);
  const elapsedMs = useSignal<number | null>(null);
  const copiedKey = useSignal<string | null>(null);
  const errorMsg = useSignal('');

  const hashFile$ = $(async (file: File | undefined | null) => {
    if (!file || busy.value) return;
    busy.value = true;
    errorMsg.value = '';
    selectedFile.value = noSerialize(file);
    fileName.value = file.name;
    fileSize.value = file.size;

    try {
      const start = performance.now();
      const bytes = await readFileAsUint8Array(file);
      results.value = await computeAllHashes(bytes);
      elapsedMs.value = Math.round(performance.now() - start);
    } catch {
      errorMsg.value = 'Failed to read or hash this file locally.';
    } finally {
      busy.value = false;
    }
  });

  const hashText$ = $(async (value: string) => {
    textInput.value = value;
    errorMsg.value = '';
    if (!value) {
      results.value = [];
      elapsedMs.value = null;
      return;
    }
    const start = performance.now();
    const bytes = new TextEncoder().encode(value);
    results.value = await computeAllHashes(bytes);
    elapsedMs.value = Math.round(performance.now() - start);
  });

  const copyDigest$ = $(async (val: string, key: string) => {
    try {
      await navigator.clipboard.writeText(val);
      copiedKey.value = key;
      setTimeout(() => {
        if (copiedKey.value === key) copiedKey.value = null;
      }, 1600);
    } catch {
      // Ignore clipboard failure
    }
  });

  const downloadSha256Manifest$ = $(() => {
    const sha256 = results.value.find((r) => r.algorithm === 'SHA-256');
    if (!sha256) return;
    const targetName = inputMode.value === 'file' ? fileName.value : 'text-input.txt';
    const content = `${sha256.hex}  ${targetName}\n`;
    triggerFileDownload(
      new TextEncoder().encode(content),
      `${targetName}.sha256`,
      'text/plain',
    );
  });

  return (
    <div class="card">
      <div class="tool-card-head">
        <div>
          <h2 class="tool-card-title">File &amp; Text Hash Creator</h2>
          <p class="tool-card-sub">
            Generate SHA-256, SHA-512, SHA-384, SHA-1, MD5, and CRC-32 digests locally.
          </p>
        </div>
        <span class="local-badge">
          <HashIcon /> Digest
        </span>
      </div>

      {/* Mode Switch */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'space-between', alignItems: 'center' }}>
        <div class="segmented" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={inputMode.value === 'file'}
            class={{ 'segmented-btn': true, active: inputMode.value === 'file' }}
            onClick$={() => {
              inputMode.value = 'file';
              results.value = [];
              elapsedMs.value = null;
            }}
          >
            Hash a File
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={inputMode.value === 'text'}
            class={{ 'segmented-btn': true, active: inputMode.value === 'text' }}
            onClick$={async () => {
              inputMode.value = 'text';
              await hashText$(textInput.value);
            }}
          >
            Hash Text
          </button>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <label class="toggle-tile" style={{ padding: '6px 10px', fontSize: '0.78rem' }}>
            <span>UPPERCASE</span>
            <input
              type="checkbox"
              checked={uppercaseHex.value}
              onChange$={(_, el) => {
                uppercaseHex.value = el.checked;
              }}
            />
          </label>
          <label class="toggle-tile" style={{ padding: '6px 10px', fontSize: '0.78rem' }}>
            <span>Base64</span>
            <input
              type="checkbox"
              checked={showBase64.value}
              onChange$={(_, el) => {
                showBase64.value = el.checked;
              }}
            />
          </label>
        </div>
      </div>

      <div style={{ marginTop: '16px' }}>
        {inputMode.value === 'file' ? (
          <>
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
                await hashFile$(e.dataTransfer?.files?.[0]);
              }}
            >
              <div class="dz-icon">
                <UploadIcon />
              </div>
              <p class="dz-title">Drop any file to compute all digests</p>
              <p class="dz-sub">Processed locally in memory &mdash; zero upload</p>
              <div class="dz-or" aria-hidden="true">
                or
              </div>
              <label class="file-select-btn" style={{ cursor: 'pointer' }}>
                <FolderIcon />
                Browse file
                <input
                  type="file"
                  class="hidden"
                  onChange$={async (e) => {
                    const input = e.target as HTMLInputElement;
                    await hashFile$(input.files?.[0]);
                    input.value = '';
                  }}
                />
              </label>
            </div>

            {selectedFile.value && (
              <div class="file-info">
                <div class="file-info-icon">
                  <FileIcon />
                </div>
                <div class="file-info-body">
                  <div class="file-info-name">{fileName.value}</div>
                  <div class="file-info-size">
                    {formatBytes(fileSize.value)}
                    {elapsedMs.value != null ? ` · Computed in ${elapsedMs.value} ms` : ''}
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <div>
            <label class="field-label" for="hash-text-area">
              UTF-8 Text Input
            </label>
            <textarea
              id="hash-text-area"
              class="text-area mono"
              placeholder="Type or paste text to hash locally..."
              value={textInput.value}
              onInput$={(_, el) => hashText$(el.value)}
            />
          </div>
        )}
      </div>

      {errorMsg.value && (
        <div class="status-bar status-error" role="alert">
          {errorMsg.value}
        </div>
      )}

      {busy.value && (
        <div class="status-bar status-processing">
          <div class="spinner" />
          <span>Computing cryptographic digests locally...</span>
        </div>
      )}

      {results.value.length > 0 && (
        <>
          <div class="hash-list">
            {results.value.map((res) => {
              const rawHex = uppercaseHex.value ? res.hex.toUpperCase() : res.hex;
              const displayed = showBase64.value ? res.base64 : rawHex;
              return (
                <div key={res.algorithm} class="hash-row">
                  <div class="hash-row-top">
                    <span class="hash-algo">
                      {res.algorithm} ({res.bits}-bit)
                    </span>
                    <button
                      type="button"
                      class="icon-btn"
                      style={{ width: '30px', height: '30px' }}
                      aria-label={`Copy ${res.algorithm}`}
                      onClick$={() => copyDigest$(displayed, res.algorithm)}
                    >
                      {copiedKey.value === res.algorithm ? <CheckIcon /> : <CopyIcon />}
                    </button>
                  </div>
                  <div class="hash-digest">{displayed}</div>
                  {res.legacyWarning && (
                    <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '5px' }}>
                      Note: {res.legacyWarning}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <button type="button" class="action-btn" onClick$={downloadSha256Manifest$}>
            <DownloadIcon /> Download .sha256 Checksum File
          </button>
        </>
      )}
    </div>
  );
});
