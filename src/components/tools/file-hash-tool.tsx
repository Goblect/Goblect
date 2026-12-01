import { $, component$, noSerialize, type NoSerialize, useSignal } from '@builder.io/qwik';
import { FileIcon, UploadIcon } from '../icons/icons';
import { CopyButton, StatusBanner, WorkerProgress } from '../ui/shared';
import { base64ToBytes, formatBytes, hexToBytes } from '../../lib/format';
import {
  computeHashes,
  computeHmac,
  HASH_ALGORITHMS,
  verifyHmac,
  type HashAlgorithm,
  type HashResult,
  type HmacAlgorithm,
} from '../../lib/hash';
import { runCryptoWorkerTask, type WorkerHandle } from '../../lib/worker-client';
import type { WorkerHashAlgo } from '../../workers/crypto.worker';

type HashTab = 'digest' | 'hmac';
type InputKind = 'file' | 'text' | 'hex' | 'base64';

const WORKER_ALGOS: WorkerHashAlgo[] = [
  'SHA-256',
  'SHA-384',
  'SHA-512',
  'SHA3-256',
  'SHA3-512',
  'BLAKE3',
  'BLAKE2b',
  'BLAKE2s',
  'SHA-1',
  'MD5',
];

const MODERN_SET = new Set<HashAlgorithm>([
  'SHA-256',
  'SHA-384',
  'SHA-512',
  'SHA3-256',
  'SHA3-512',
  'BLAKE3',
  'BLAKE2b',
  'BLAKE2s',
]);

export const FileHashTool = component$(() => {
  const tab = useSignal<HashTab>('digest');
  const inputKind = useSignal<InputKind>('file');

  const fileName = useSignal('');
  const fileSize = useSignal(0);
  const selectedFile = useSignal<NoSerialize<File> | undefined>(undefined);
  const textInput = useSignal('');
  const showLegacy = useSignal(false);

  const workerHandle = useSignal<NoSerialize<WorkerHandle<HashResult[]>> | undefined>(undefined);
  const workerActive = useSignal(false);
  const workerPercent = useSignal(0);
  const workerLabel = useSignal('Hashing...');

  const digests = useSignal<HashResult[]>([]);
  const statusKind = useSignal<'idle' | 'processing' | 'done' | 'error'>('idle');
  const statusText = useSignal('Drop a file or enter text, hex, or Base64 to compute digests.');

  const hmacAlgo = useSignal<HmacAlgorithm>('SHA-256');
  const hmacKeyMode = useSignal<'utf8' | 'hex'>('utf8');
  const hmacKey = useSignal('');
  const hmacMsg = useSignal('');
  const hmacOutput = useSignal<{ hex: string; base64: string } | null>(null);
  const hmacExpected = useSignal('');
  const hmacVerifyMatch = useSignal<boolean | null>(null);

  const computeInline$ = $(async (kind: InputKind, raw: string) => {
    try {
      let bytes: Uint8Array;
      if (kind === 'text') {
        bytes = new TextEncoder().encode(raw);
      } else if (kind === 'hex') {
        bytes = hexToBytes(raw);
      } else {
        bytes = base64ToBytes(raw, true);
      }
      const res = await computeHashes(
        bytes,
        HASH_ALGORITHMS.map((a) => a.id)
      );
      digests.value = res;
      statusKind.value = 'done';
      statusText.value = `Computed ${res.length} digests over ${bytes.length} bytes locally.`;
    } catch (err) {
      digests.value = [];
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Invalid input encoding.';
    }
  });

  const processFile$ = $(async (file: File) => {
    if (workerHandle.value) {
      workerHandle.value.cancel();
    }
    selectedFile.value = noSerialize(file);
    fileName.value = file.name;
    fileSize.value = file.size;
    digests.value = [];
    workerActive.value = true;
    workerPercent.value = 0;
    workerLabel.value = `Hashing ${file.name} in background Web Worker...`;
    statusKind.value = 'processing';
    statusText.value = `Processing ${file.name} (${formatBytes(file.size)})...`;

    const handle = runCryptoWorkerTask<HashResult[]>(
      {
        type: 'hash-file',
        file,
        algorithms: WORKER_ALGOS,
      },
      (pct, stage) => {
        workerPercent.value = pct;
        workerLabel.value = stage;
      }
    );
    workerHandle.value = noSerialize(handle);

    try {
      const results = [...(await handle.promise)];
      if (file.size <= 25 * 1024 * 1024) {
        const crc = await computeHashes(new Uint8Array(await file.arrayBuffer()), ['CRC32']);
        results.push(...crc);
      }
      digests.value = results;
      statusKind.value = 'done';
      statusText.value = `Computed ${results.length} digests locally via Web Worker.`;
    } catch (err) {
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Hashing failed or cancelled.';
    } finally {
      workerActive.value = false;
      workerHandle.value = undefined;
    }
  });

  const cancelWorker$ = $(() => {
    workerHandle.value?.cancel();
    workerActive.value = false;
  });

  const runHmac$ = $(async () => {
    try {
      const keyBytes =
        hmacKeyMode.value === 'hex'
          ? hexToBytes(hmacKey.value)
          : new TextEncoder().encode(hmacKey.value);
      const msgBytes = new TextEncoder().encode(hmacMsg.value);
      if (keyBytes.length === 0) {
        throw new Error('HMAC key cannot be empty.');
      }
      const res = await computeHmac(keyBytes, msgBytes, hmacAlgo.value);
      hmacOutput.value = res;
      if (hmacExpected.value.trim()) {
        const format = /^[0-9a-fA-F\s]+$/.test(hmacExpected.value.trim()) ? 'hex' : 'base64';
        hmacVerifyMatch.value = await verifyHmac(
          keyBytes,
          msgBytes,
          hmacExpected.value,
          format,
          hmacAlgo.value
        );
      } else {
        hmacVerifyMatch.value = null;
      }
      statusKind.value = 'done';
      statusText.value = `HMAC-${hmacAlgo.value} computed via Web Crypto API.`;
    } catch (err) {
      hmacOutput.value = null;
      hmacVerifyMatch.value = null;
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'HMAC error.';
    }
  });

  const modernRows = digests.value.filter((d) => MODERN_SET.has(d.algorithm));
  const legacyRows = digests.value.filter((d) => !MODERN_SET.has(d.algorithm));

  return (
    <div class="tool-stack">
      <div class="segmented">
        <button
          type="button"
          class={`segmented-btn ${tab.value === 'digest' ? 'active' : ''}`}
          onClick$={() => {
            tab.value = 'digest';
          }}
        >
          Hash Digests
        </button>
        <button
          type="button"
          class={`segmented-btn ${tab.value === 'hmac' ? 'active' : ''}`}
          onClick$={() => {
            tab.value = 'hmac';
          }}
        >
          HMAC Sign &amp; Verify
        </button>
      </div>

      {tab.value === 'digest' ? (
        <div class="tool-stack">
          <div class="segmented">
            {(
              [
                ['file', 'File (Worker)'],
                ['text', 'UTF-8 Text'],
                ['hex', 'Hex Bytes'],
                ['base64', 'Base64 Bytes'],
              ] as Array<[InputKind, string]>
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                class={`segmented-btn ${inputKind.value === k ? 'active' : ''}`}
                onClick$={() => {
                  inputKind.value = k;
                  digests.value = [];
                  if (k !== 'file' && textInput.value) {
                    computeInline$(k, textInput.value);
                  }
                }}
              >
                {lbl}
              </button>
            ))}
          </div>

          {inputKind.value === 'file' ? (
            <div class={`drop-zone ${fileName.value ? 'dz-has-file' : ''}`}>
              <div class="dz-icon">
                <UploadIcon />
              </div>
              <div class="dz-title">{fileName.value || 'Choose or drop a file to hash'}</div>
              <div class="dz-sub">
                Hashes in 1 MiB streaming chunks inside a Web Worker without freezing the UI.
              </div>
              <div class="dz-or">select file</div>
              <label class="file-select-btn">
                <UploadIcon />
                <span>Select File</span>
                <input
                  type="file"
                  class="hidden"
                  onChange$={(_, el) => {
                    const f = el.files?.[0];
                    if (f) processFile$(f);
                  }}
                />
              </label>
            </div>
          ) : (
            <div>
              <label class="field-label" for="hash-raw-input">
                {inputKind.value === 'text'
                  ? 'Text Input (UTF-8)'
                  : inputKind.value === 'hex'
                  ? 'Hexadecimal Byte String'
                  : 'Strict Base64 Byte String'}
              </label>
              <textarea
                id="hash-raw-input"
                class="text-area mono"
                placeholder="Paste data to hash..."
                value={textInput.value}
                onInput$={(_, el) => {
                  textInput.value = el.value;
                  computeInline$(inputKind.value, el.value);
                }}
              />
            </div>
          )}

          {inputKind.value === 'file' && fileName.value && (
            <div class="file-info">
              <div class="file-info-icon">
                <FileIcon />
              </div>
              <div class="file-info-body">
                <div class="file-info-name">{fileName.value}</div>
                <div class="file-info-size">{formatBytes(fileSize.value)}</div>
              </div>
            </div>
          )}

          <WorkerProgress
            active={workerActive.value}
            percent={workerPercent.value}
            label={workerLabel.value}
            onCancel$={cancelWorker$}
          />

          <StatusBanner kind={statusKind.value} message={statusText.value} />

          {modernRows.length > 0 && (
            <div class="tool-stack">
              <div class="hash-list">
                {modernRows.map((row) => (
                  <div key={row.algorithm} class="hash-row">
                    <div class="hash-row-top">
                      <span class="hash-algo">
                        {row.algorithm} ({row.bits}-bit)
                      </span>
                      <CopyButton value={row.hex} compact />
                    </div>
                    <div class="hash-digest">{row.hex}</div>
                  </div>
                ))}
              </div>

              {legacyRows.length > 0 && (
                <div>
                  <button
                    type="button"
                    class="advanced-toggle"
                    onClick$={() => {
                      showLegacy.value = !showLegacy.value;
                    }}
                  >
                    {showLegacy.value ? '▾' : '▸'} Legacy Digests (SHA-1, MD5, CRC32 — NOT
                    collision-resistant)
                  </button>
                  {showLegacy.value && (
                    <div class="hash-list" style={{ marginTop: '10px' }}>
                      {legacyRows.map((row) => (
                        <div key={row.algorithm} class="hash-row">
                          <div class="hash-row-top">
                            <span class="hash-algo">
                              {row.algorithm} ({row.bits}-bit legacy)
                            </span>
                            <CopyButton value={row.hex} compact />
                          </div>
                          <div class="hash-digest">{row.hex}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div class="tool-stack">
          <div class="controls-grid">
            <div>
              <label class="field-label" for="hmac-algo">
                HMAC Algorithm
              </label>
              <select
                id="hmac-algo"
                class="select-input"
                value={hmacAlgo.value}
                onChange$={(_, el) => {
                  hmacAlgo.value = el.value as HmacAlgorithm;
                }}
              >
                <option value="SHA-256">HMAC-SHA-256</option>
                <option value="SHA-384">HMAC-SHA-384</option>
                <option value="SHA-512">HMAC-SHA-512</option>
              </select>
            </div>
            <div>
              <label class="field-label" for="hmac-key-mode">
                Key Format
              </label>
              <select
                id="hmac-key-mode"
                class="select-input"
                value={hmacKeyMode.value}
                onChange$={(_, el) => {
                  hmacKeyMode.value = el.value as 'utf8' | 'hex';
                }}
              >
                <option value="utf8">UTF-8 Secret String</option>
                <option value="hex">Hexadecimal Secret Key</option>
              </select>
            </div>
          </div>

          <div>
            <label class="field-label" for="hmac-key">
              Secret HMAC Key
            </label>
            <input
              id="hmac-key"
              type="password"
              class="text-input mono"
              autocomplete="off"
              placeholder={hmacKeyMode.value === 'hex' ? 'deadbeef...' : 'Enter secret key...'}
              value={hmacKey.value}
              onInput$={(_, el) => {
                hmacKey.value = el.value;
              }}
            />
          </div>

          <div>
            <label class="field-label" for="hmac-msg">
              Message Payload
            </label>
            <textarea
              id="hmac-msg"
              class="text-area mono"
              placeholder="Message to authenticate..."
              value={hmacMsg.value}
              onInput$={(_, el) => {
                hmacMsg.value = el.value;
              }}
            />
          </div>

          <div>
            <label class="field-label" for="hmac-expected">
              Optional Expected MAC (Hex or Base64 for Constant-Time Verification)
            </label>
            <input
              id="hmac-expected"
              type="text"
              class="text-input mono"
              placeholder="Leave blank to compute only..."
              value={hmacExpected.value}
              onInput$={(_, el) => {
                hmacExpected.value = el.value;
              }}
            />
          </div>

          <div class="tool-btn-row">
            <button type="button" class="action-btn" onClick$={runHmac$}>
              Compute / Verify HMAC
            </button>
          </div>

          <StatusBanner kind={statusKind.value} message={statusText.value} />

          {hmacVerifyMatch.value !== null && (
            <div class={`verdict-banner ${hmacVerifyMatch.value ? 'match' : 'mismatch'}`}>
              {hmacVerifyMatch.value
                ? 'HMAC VERIFIED — Authentication tag matches using Web Crypto timing-safe verify.'
                : 'HMAC MISMATCH — Key, message, or tag does not match.'}
            </div>
          )}

          {hmacOutput.value && (
            <div class="hash-list">
              <div class="hash-row">
                <div class="hash-row-top">
                  <span class="hash-algo">HMAC-{hmacAlgo.value} (Hex)</span>
                  <CopyButton value={hmacOutput.value.hex} compact />
                </div>
                <div class="hash-digest">{hmacOutput.value.hex}</div>
              </div>
              <div class="hash-row">
                <div class="hash-row-top">
                  <span class="hash-algo">HMAC-{hmacAlgo.value} (Base64)</span>
                  <CopyButton value={hmacOutput.value.base64} compact />
                </div>
                <div class="hash-digest">{hmacOutput.value.base64}</div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
});
