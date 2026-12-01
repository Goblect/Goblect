import { $, component$, noSerialize, type NoSerialize, useSignal } from '@builder.io/qwik';
import { CheckIcon, UploadIcon, XCircleIcon } from '../icons/icons';
import { CopyButton, StatusBanner, WorkerProgress } from '../ui/shared';
import { formatBytes } from '../../lib/format';
import {
  digestsEqualHex,
  parseChecksumInput,
  parseChecksumManifest,
  type HashResult,
} from '../../lib/hash';
import { runCryptoWorkerTask, type WorkerHandle } from '../../lib/worker-client';
import type { WorkerHashAlgo } from '../../workers/crypto.worker';

type VerifierTab = 'expected' | 'compare' | 'diff' | 'manifest';

interface DiffResult {
  exactByteMatch: boolean;
  sizeA: number;
  sizeB: number;
  commonBytesCompared: number;
  totalDiffBytes: number;
  truncated: boolean;
  samples: { offset: number; byteA: number | null; byteB: number | null }[];
  sha256A: string;
  sha256B: string;
}

export const ChecksumVerifierTool = component$(() => {
  const tab = useSignal<VerifierTab>('expected');

  const singleFile = useSignal<NoSerialize<File> | undefined>(undefined);
  const singleName = useSignal('');
  const expectedInput = useSignal('');
  const selectedAlgo = useSignal<WorkerHashAlgo>('SHA-256');
  const computedDigest = useSignal('');
  const expectedVerdict = useSignal<{
    match: boolean;
    message: string;
  } | null>(null);

  const fileA = useSignal<NoSerialize<File> | undefined>(undefined);
  const fileB = useSignal<NoSerialize<File> | undefined>(undefined);
  const nameA = useSignal('');
  const nameB = useSignal('');
  const diffResult = useSignal<DiffResult | null>(null);

  const manifestText = useSignal('');
  const manifestFiles = useSignal<NoSerialize<File[]> | undefined>(undefined);
  const manifestResults = useSignal<
    Array<{
      filename: string;
      algorithm: string;
      expected: string;
      actual: string;
      status: 'match' | 'mismatch' | 'missing';
    }>
  >([]);
  const generatedManifest = useSignal('');

  const workerActive = useSignal(false);
  const workerPercent = useSignal(0);
  const workerLabel = useSignal('Running worker...');
  const workerHandle = useSignal<NoSerialize<WorkerHandle<unknown>> | undefined>(undefined);
  const statusKind = useSignal<'idle' | 'processing' | 'done' | 'error'>('idle');
  const statusText = useSignal('Verify digests, compare files, or audit a checksum manifest.');

  const verifySingle$ = $(async () => {
    const file = singleFile.value;
    if (!file) return;
    const parsed = parseChecksumInput(expectedInput.value);
    if (!parsed.hex) {
      statusKind.value = 'error';
      statusText.value = 'Enter a valid hexadecimal checksum (or sha256sum/BSD line).';
      return;
    }

    const detected =
      parsed.detectedAlgo && parsed.detectedAlgo !== 'CRC32' ? parsed.detectedAlgo : null;
    const algo: WorkerHashAlgo = (detected || selectedAlgo.value) as WorkerHashAlgo;
    selectedAlgo.value = algo;
    workerActive.value = true;
    workerPercent.value = 0;
    workerLabel.value = `Computing ${algo} in Web Worker...`;
    statusKind.value = 'processing';
    statusText.value = `Hashing ${file.name}...`;

    const handle = runCryptoWorkerTask<HashResult[]>(
      {
        type: 'hash-file',
        file,
        algorithms: [algo],
      },
      (pct, stage) => {
        workerPercent.value = pct;
        workerLabel.value = stage;
      }
    );
    workerHandle.value = noSerialize(handle);

    try {
      const res = await handle.promise;
      const actualHex = res[0]?.hex ?? '';
      computedDigest.value = actualHex;
      const match = digestsEqualHex(actualHex, parsed.hex);
      expectedVerdict.value = {
        match,
        message: match
          ? `${algo} MATCH VERIFIED — File integrity confirmed.`
          : `${algo} MISMATCH — File does not match expected checksum.`,
      };
      statusKind.value = 'done';
      statusText.value = 'Verification finished.';
    } catch (err) {
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Verification failed.';
    } finally {
      workerActive.value = false;
      workerHandle.value = undefined;
    }
  });

  const runPairCompare$ = $(async () => {
    const a = fileA.value;
    const b = fileB.value;
    if (!a || !b) return;
    workerActive.value = true;
    workerPercent.value = 0;
    workerLabel.value = 'Comparing binary streams in Web Worker...';
    statusKind.value = 'processing';
    statusText.value = `Comparing ${a.name} vs ${b.name}...`;
    diffResult.value = null;

    const handle = runCryptoWorkerTask<DiffResult>(
      {
        type: 'diff-files',
        fileA: a,
        fileB: b,
        maxDiffSamples: 80,
      },
      (pct, stage) => {
        workerPercent.value = pct;
        workerLabel.value = stage;
      }
    );
    workerHandle.value = noSerialize(handle);

    try {
      const res = await handle.promise;
      diffResult.value = res;
      statusKind.value = 'done';
      statusText.value = res.exactByteMatch
        ? 'Both files are byte-for-byte identical.'
        : `Files differ (${res.totalDiffBytes} differing byte position(s)).`;
    } catch (err) {
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Comparison failed.';
    } finally {
      workerActive.value = false;
      workerHandle.value = undefined;
    }
  });

  const verifyManifest$ = $(async () => {
    const entries = parseChecksumManifest(manifestText.value);
    const files = manifestFiles.value ?? [];
    if (entries.length === 0) {
      statusKind.value = 'error';
      statusText.value =
        'No valid manifest lines found (expected "<hex> *<filename>" or "SHA256 (<file>) = <hex>").';
      return;
    }
    const fileMap = new Map<string, File>();
    for (const f of files) {
      fileMap.set(f.name, f);
    }

    statusKind.value = 'processing';
    statusText.value = `Checking ${entries.length} manifest entries...`;
    const rows: typeof manifestResults.value = [];

    try {
      for (const entry of entries) {
        const cleanTarget = entry.filename.split('/').pop() || entry.filename;
        const matchedFile = fileMap.get(entry.filename) || fileMap.get(cleanTarget);
        const algo: WorkerHashAlgo = (
          entry.detectedAlgo && entry.detectedAlgo !== 'CRC32' ? entry.detectedAlgo : 'SHA-256'
        ) as WorkerHashAlgo;
        if (!matchedFile) {
          rows.push({
            filename: entry.filename,
            algorithm: algo,
            expected: entry.expectedHex,
            actual: '',
            status: 'missing',
          });
          continue;
        }
        const handle = runCryptoWorkerTask<HashResult[]>({
          type: 'hash-file',
          file: matchedFile,
          algorithms: [algo],
        });
        const [digest] = await handle.promise;
        const actual = digest?.hex ?? '';
        rows.push({
          filename: entry.filename,
          algorithm: algo,
          expected: entry.expectedHex,
          actual,
          status: digestsEqualHex(actual, entry.expectedHex) ? 'match' : 'mismatch',
        });
      }
      manifestResults.value = rows;
      statusKind.value = 'done';
      statusText.value = `Manifest verification complete: ${
        rows.filter((r) => r.status === 'match').length
      }/${rows.length} matched.`;
    } catch (err) {
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Manifest verification error.';
    }
  });

  const createManifest$ = $(async () => {
    const files = manifestFiles.value ?? [];
    if (files.length === 0) return;
    statusKind.value = 'processing';
    statusText.value = `Generating SHA-256 manifest for ${files.length} file(s)...`;
    const lines: string[] = [];
    try {
      for (const f of files) {
        const handle = runCryptoWorkerTask<HashResult[]>({
          type: 'hash-file',
          file: f,
          algorithms: ['SHA-256'],
        });
        const [d] = await handle.promise;
        lines.push(`${d.hex} *${f.name}`);
      }
      generatedManifest.value = lines.join('\n');
      statusKind.value = 'done';
      statusText.value = `Generated sha256sum manifest for ${files.length} file(s).`;
    } catch (err) {
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Manifest generation failed.';
    }
  });

  return (
    <div class="tool-stack">
      <div class="segmented" role="tablist">
        {(
          [
            ['expected', 'Verify Expected'],
            ['compare', 'Compare 2 Files'],
            ['diff', 'Worker Binary Diff'],
            ['manifest', 'Manifest Audit'],
          ] as Array<[VerifierTab, string]>
        ).map(([id, lbl]) => (
          <button
            key={id}
            type="button"
            class={`segmented-btn ${tab.value === id ? 'active' : ''}`}
            onClick$={() => {
              tab.value = id;
            }}
          >
            {lbl}
          </button>
        ))}
      </div>

      {tab.value === 'expected' && (
        <div class="tool-stack">
          <div class={`drop-zone ${singleName.value ? 'dz-has-file' : ''}`}>
            <div class="dz-icon">
              <UploadIcon />
            </div>
            <div class="dz-title">{singleName.value || 'Choose file to verify'}</div>
            <div class="dz-sub">
              Supports raw hex or sha256sum/BSD lines (SHA-256, SHA-384, SHA-512, SHA3, BLAKE3, legacy).
            </div>
            <label class="file-select-btn" style={{ marginTop: '10px' }}>
              <UploadIcon />
              <span>Select File</span>
              <input
                type="file"
                class="hidden"
                onChange$={(_, el) => {
                  const f = el.files?.[0];
                  if (f) {
                    singleFile.value = noSerialize(f);
                    singleName.value = f.name;
                    expectedVerdict.value = null;
                  }
                }}
              />
            </label>
          </div>

          <div class="controls-grid">
            <div>
              <label class="field-label" for="verify-algo">
                Algorithm (auto-detected when possible)
              </label>
              <select
                id="verify-algo"
                class="select-input"
                value={selectedAlgo.value}
                onChange$={(_, el) => {
                  selectedAlgo.value = el.value as WorkerHashAlgo;
                }}
              >
                <option value="SHA-256">SHA-256 (64 hex)</option>
                <option value="SHA-384">SHA-384 (96 hex)</option>
                <option value="SHA-512">SHA-512 (128 hex)</option>
                <option value="SHA3-256">SHA3-256 (64 hex)</option>
                <option value="SHA3-512">SHA3-512 (128 hex)</option>
                <option value="BLAKE3">BLAKE3 (64 hex)</option>
                <option value="BLAKE2b">BLAKE2b (128 hex)</option>
                <option value="BLAKE2s">BLAKE2s (64 hex)</option>
                <option value="SHA-1">SHA-1 (legacy 40 hex)</option>
                <option value="MD5">MD5 (legacy 32 hex)</option>
              </select>
            </div>
            <div>
              <label class="field-label" for="expected-digest">
                Expected Checksum (Hex or sha256sum line)
              </label>
              <input
                id="expected-digest"
                type="text"
                class="text-input mono"
                placeholder="Paste expected hash..."
                value={expectedInput.value}
                onInput$={(_, el) => {
                  expectedInput.value = el.value;
                }}
              />
            </div>
          </div>

          <button
            type="button"
            class="action-btn"
            disabled={!singleName.value || !expectedInput.value.trim()}
            onClick$={verifySingle$}
          >
            Verify Integrity
          </button>

          {expectedVerdict.value && (
            <div class={`verdict-banner ${expectedVerdict.value.match ? 'match' : 'mismatch'}`}>
              {expectedVerdict.value.match ? <CheckIcon /> : <XCircleIcon />}
              <span>{expectedVerdict.value.message}</span>
            </div>
          )}

          {computedDigest.value && (
            <div class="hash-row">
              <div class="hash-row-top">
                <span class="hash-algo">Computed {selectedAlgo.value}</span>
                <CopyButton value={computedDigest.value} compact />
              </div>
              <div class="hash-digest">{computedDigest.value}</div>
            </div>
          )}
        </div>
      )}

      {(tab.value === 'compare' || tab.value === 'diff') && (
        <div class="tool-stack">
          <div class="controls-grid">
            <div class={`drop-zone ${nameA.value ? 'dz-has-file' : ''}`}>
              <div class="dz-title">{nameA.value || 'File A'}</div>
              <label class="file-select-btn" style={{ marginTop: '10px' }}>
                <UploadIcon />
                <span>Select File A</span>
                <input
                  type="file"
                  class="hidden"
                  onChange$={(_, el) => {
                    const f = el.files?.[0];
                    if (f) {
                      fileA.value = noSerialize(f);
                      nameA.value = `${f.name} (${formatBytes(f.size)})`;
                      diffResult.value = null;
                    }
                  }}
                />
              </label>
            </div>
            <div class={`drop-zone ${nameB.value ? 'dz-has-file' : ''}`}>
              <div class="dz-title">{nameB.value || 'File B'}</div>
              <label class="file-select-btn" style={{ marginTop: '10px' }}>
                <UploadIcon />
                <span>Select File B</span>
                <input
                  type="file"
                  class="hidden"
                  onChange$={(_, el) => {
                    const f = el.files?.[0];
                    if (f) {
                      fileB.value = noSerialize(f);
                      nameB.value = `${f.name} (${formatBytes(f.size)})`;
                      diffResult.value = null;
                    }
                  }}
                />
              </label>
            </div>
          </div>

          <button
            type="button"
            class="action-btn"
            disabled={!nameA.value || !nameB.value}
            onClick$={runPairCompare$}
          >
            {tab.value === 'diff' ? 'Run Worker Binary Diff' : 'Compare SHA-256 & Bytes'}
          </button>

          {diffResult.value && (
            <div class="tool-stack">
              <div class={`verdict-banner ${diffResult.value.exactByteMatch ? 'match' : 'mismatch'}`}>
                {diffResult.value.exactByteMatch ? <CheckIcon /> : <XCircleIcon />}
                <span>
                  {diffResult.value.exactByteMatch
                    ? 'Exact Byte Match — Files A and B are identical.'
                    : `Mismatch — ${diffResult.value.totalDiffBytes} byte positions differ (size delta: ${
                        diffResult.value.sizeB - diffResult.value.sizeA
                      } bytes).`}
                </span>
              </div>

              <div class="hash-list">
                <div class="hash-row">
                  <div class="hash-row-top">
                    <span class="hash-algo">File A SHA-256</span>
                    <CopyButton value={diffResult.value.sha256A} compact />
                  </div>
                  <div class="hash-digest">{diffResult.value.sha256A}</div>
                </div>
                <div class="hash-row">
                  <div class="hash-row-top">
                    <span class="hash-algo">File B SHA-256</span>
                    <CopyButton value={diffResult.value.sha256B} compact />
                  </div>
                  <div class="hash-digest">{diffResult.value.sha256B}</div>
                </div>
              </div>

              {tab.value === 'diff' && diffResult.value.samples.length > 0 && (
                <table class="info-table">
                  <thead>
                    <tr>
                      <th>Byte Offset</th>
                      <th>File A</th>
                      <th>File B</th>
                    </tr>
                  </thead>
                  <tbody>
                    {diffResult.value.samples.slice(0, 30).map((s) => (
                      <tr key={s.offset}>
                        <td>0x{s.offset.toString(16).padStart(8, '0')}</td>
                        <td>{s.byteA === null ? 'EOF' : `0x${s.byteA.toString(16).padStart(2, '0')}`}</td>
                        <td>{s.byteB === null ? 'EOF' : `0x${s.byteB.toString(16).padStart(2, '0')}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      )}

      {tab.value === 'manifest' && (
        <div class="tool-stack">
          <div class="drop-zone">
            <div class="dz-title">
              {manifestFiles.value && manifestFiles.value.length > 0
                ? `${manifestFiles.value.length} local file(s) loaded for manifest checking/generation`
                : 'Select one or more local files to verify against or generate a manifest'}
            </div>
            <label class="file-select-btn" style={{ marginTop: '10px' }}>
              <UploadIcon />
              <span>Select Files</span>
              <input
                type="file"
                multiple
                class="hidden"
                onChange$={(_, el) => {
                  const arr = el.files ? Array.from(el.files) : [];
                  manifestFiles.value = noSerialize(arr);
                }}
              />
            </label>
          </div>

          <div>
            <label class="field-label" for="manifest-box">
              Checksum Manifest (<code>sha256sum</code> / BSD format)
            </label>
            <textarea
              id="manifest-box"
              class="text-area mono"
              placeholder={'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855 *empty.txt\nSHA256 (release.zip) = ...'}
              value={manifestText.value}
              onInput$={(_, el) => {
                manifestText.value = el.value;
              }}
            />
          </div>

          <div class="tool-btn-row">
            <button type="button" class="action-btn" onClick$={verifyManifest$}>
              Verify Loaded Files Against Manifest
            </button>
            <button type="button" class="secondary-btn" onClick$={createManifest$}>
              Create SHA-256 Manifest from Files
            </button>
          </div>

          {generatedManifest.value && (
            <div class="tool-stack">
              <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
                <span class="field-label" style={{ margin: 0 }}>
                  Generated SHA-256 Manifest
                </span>
                <CopyButton value={generatedManifest.value} label="Copy Manifest" />
              </div>
              <div class="code-block-box">{generatedManifest.value}</div>
            </div>
          )}

          {manifestResults.value.length > 0 && (
            <div class="findings-list">
              {manifestResults.value.map((r) => (
                <div
                  key={`${r.filename}-${r.expected}`}
                  class={`finding-item ${
                    r.status === 'mismatch' ? 'high' : r.status === 'missing' ? 'medium' : ''
                  }`}
                >
                  <div class="finding-title">
                    {r.filename} — {r.status.toUpperCase()} ({r.algorithm})
                  </div>
                  <div class="finding-detail">
                    Expected: {r.expected}
                    {r.actual ? `\nActual:   ${r.actual}` : '\nFile not among selected files.'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <WorkerProgress
        active={workerActive.value}
        percent={workerPercent.value}
        label={workerLabel.value}
        onCancel$={() => workerHandle.value?.cancel()}
      />

      <StatusBanner kind={statusKind.value} message={statusText.value} />
    </div>
  );
});
