import {
  $,
  component$,
  noSerialize,
  type NoSerialize,
  useSignal,
  useVisibleTask$,
} from '@builder.io/qwik';
import {
  AlertTriangleIcon,
  DownloadIcon,
  EyeIcon,
  EyeOffIcon,
  FileIcon,
  FolderIcon,
  KeyIcon,
  LockIcon,
  ShieldIcon,
  UnlockIcon,
  UploadIcon,
} from '../icons/icons';
import {
  GoblectError,
  type GobOuterEnvelope,
  isCryptoSupported,
  isGobFile,
  parseGobFile,
  protectFileLocally,
  retrieveFileLocally,
} from '../../lib/crypto';
import {
  formatBytes,
  readFileAsUint8Array,
  readFileSliceAsText,
  triggerFileDownload,
} from '../../lib/format';
import { analyzePassword, generatePassword } from '../../lib/password';

type VaultMode = 'protect' | 'retrieve' | null;
type StatusKind = 'idle' | 'processing' | 'done' | 'error';

export const FileVaultTool = component$(() => {
  const cryptoOk = useSignal(true);
  const dragging = useSignal(false);
  const busy = useSignal(false);

  const selectedFile = useSignal<NoSerialize<File> | null>(null);
  const fileName = useSignal('');
  const fileSize = useSignal(0);

  const mode = useSignal<VaultMode>(null);
  const gobEnvelope = useSignal<NoSerialize<GobOuterEnvelope> | null>(null);

  const password = useSignal('');
  const showPassword = useSignal(false);

  const statusKind = useSignal<StatusKind>('idle');
  const statusText = useSignal(
    'Offer any file for protection, or drop a .gob container to retrieve it',
  );

  const retrievedMeta = useSignal<{ originalName: string; timestamp: string | null } | null>(
    null,
  );
  const retrievedBlob = useSignal<NoSerialize<Blob> | null>(null);
  const retrievedName = useSignal('');
  const protectFinished = useSignal(false);

  useVisibleTask$(() => {
    cryptoOk.value = isCryptoSupported();
  });

  const handleFile$ = $(async (file: File | undefined | null) => {
    if (!file || busy.value) return;

    selectedFile.value = noSerialize(file);
    fileName.value = file.name;
    fileSize.value = file.size;
    retrievedMeta.value = null;
    retrievedBlob.value = null;
    retrievedName.value = '';
    protectFinished.value = false;
    gobEnvelope.value = null;

    statusKind.value = 'processing';
    statusText.value = 'Examining your offering locally...';

    let detected: VaultMode = 'protect';
    let parsed: GobOuterEnvelope | null = null;

    try {
      const probe = await readFileSliceAsText(file, 2048);
      if (isGobFile(probe)) {
        detected = 'retrieve';
        try {
          const fullText = await readFileSliceAsText(file);
          parsed = parseGobFile(fullText);
        } catch (err) {
          statusKind.value = 'error';
          statusText.value =
            err instanceof GoblectError
              ? err.message
              : 'This Goblect container appears to be damaged.';
          mode.value = null;
          return;
        }
      }
    } catch {
      detected = 'protect';
    }

    mode.value = detected;
    gobEnvelope.value = parsed ? noSerialize(parsed) : null;
    statusKind.value = 'idle';
    statusText.value =
      detected === 'protect'
        ? 'Enter a Pact Password and seal your file locally'
        : 'Enter the Pact Password used when this .gob container was created';
  });

  const handleReset$ = $(() => {
    if (busy.value) return;
    selectedFile.value = null;
    fileName.value = '';
    fileSize.value = 0;
    mode.value = null;
    gobEnvelope.value = null;
    password.value = '';
    showPassword.value = false;
    retrievedMeta.value = null;
    retrievedBlob.value = null;
    retrievedName.value = '';
    protectFinished.value = false;
    statusKind.value = 'idle';
    statusText.value =
      'Offer any file for protection, or drop a .gob container to retrieve it';
  });

  const handleAction$ = $(async () => {
    if (busy.value || !selectedFile.value || !mode.value) return;
    busy.value = true;

    try {
      if (mode.value === 'protect') {
        statusKind.value = 'processing';
        statusText.value = 'Reading file bytes in memory...';
        const fileBytes = await readFileAsUint8Array(selectedFile.value);

        const { gobBytes, gobFilename } = await protectFileLocally(
          fileBytes,
          fileName.value,
          password.value,
          (stage) => {
            statusText.value = stage;
          },
        );

        triggerFileDownload(gobBytes, gobFilename, 'application/octet-stream');
        protectFinished.value = true;
        password.value = '';
        statusKind.value = 'done';
        statusText.value = `Goblect sealed your file locally. "${gobFilename}" is ready.`;
      } else if (mode.value === 'retrieve' && gobEnvelope.value) {
        statusKind.value = 'processing';
        const res = await retrieveFileLocally(
          gobEnvelope.value,
          password.value,
          (stage) => {
            statusText.value = stage;
          },
          (meta) => {
            retrievedMeta.value = meta;
          },
        );

        retrievedBlob.value = noSerialize(
          new Blob([res.plainBytes as BlobPart], {
            type: 'application/octet-stream',
          }),
        );
        retrievedName.value = res.originalName;
        password.value = '';
        statusKind.value = 'done';
        statusText.value = `Offering retrieved locally. Download "${res.originalName}" below.`;
      }
    } catch (err) {
      statusKind.value = 'error';
      statusText.value =
        err instanceof GoblectError
          ? err.message
          : 'An unexpected cryptographic error occurred.';
    } finally {
      busy.value = false;
    }
  });

  const pwCheck = analyzePassword(password.value);

  if (!cryptoOk.value) {
    return (
      <div class="card">
        <div class="status-bar status-error" role="alert">
          Goblect requires the Web Cryptography API (SubtleCrypto), which is unavailable in this browser context.
        </div>
      </div>
    );
  }

  return (
    <div class="card">
      <div class="tool-card-head">
        <div>
          <h2 class="tool-card-title">File Encryptor &amp; Decryptor</h2>
          <p class="tool-card-sub">
            Double-layer AES-256-GCM encryption &amp; PBKDF2-HMAC-SHA256 entirely in your browser.
          </p>
        </div>
        <span class="local-badge">
          <ShieldIcon /> .gob v2
        </span>
      </div>

      {/* Drop Zone */}
      <div
        class={{
          'drop-zone': true,
          'dz-over': dragging.value,
          'dz-has-file': Boolean(selectedFile.value),
        }}
        role="region"
        aria-label="File drop area"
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
          const files = e.dataTransfer?.files;
          if (!files?.length) return;
          if (files.length > 1) {
            statusKind.value = 'error';
            statusText.value = 'Please offer one file at a time.';
            return;
          }
          await handleFile$(files[0]);
        }}
      >
        <div class="dz-icon">
          <UploadIcon />
        </div>
        <p class="dz-title">Offer your file for protection</p>
        <p class="dz-sub">
          Any file &rarr; <strong>protect</strong> &nbsp;&middot;&nbsp; <code>.gob</code> container &rarr; <strong>retrieve</strong>
        </p>

        <div class="dz-or" aria-hidden="true">
          or
        </div>

        <label class="file-select-btn" style={{ cursor: busy.value ? 'not-allowed' : 'pointer' }}>
          <FolderIcon />
          Browse file
          <input
            type="file"
            class="hidden"
            disabled={busy.value}
            onChange$={async (e) => {
              const input = e.target as HTMLInputElement;
              const file = input.files?.[0];
              await handleFile$(file);
              input.value = '';
            }}
          />
        </label>
      </div>

      {/* File Info */}
      {selectedFile.value && (
        <div class="file-info" role="status" aria-live="polite">
          <div class="file-info-icon">
            <FileIcon />
          </div>
          <div class="file-info-body">
            <div class="file-info-name" title={fileName.value}>
              {fileName.value}
            </div>
            <div class="file-info-size">{formatBytes(fileSize.value)}</div>
          </div>
        </div>
      )}

      {/* Mode Badge */}
      {mode.value && (
        <div class="mode-section">
          <span
            class={{
              'mode-badge': true,
              'mode-protect': mode.value === 'protect',
              'mode-retrieve': mode.value === 'retrieve',
            }}
          >
            {mode.value === 'protect' ? 'Protection Mode (Encrypt)' : 'Retrieval Mode (Decrypt)'}
          </span>

          {mode.value === 'protect' && !protectFinished.value && (
            <button
              type="button"
              class="secondary-btn"
              onClick$={() => {
                const res = generatePassword({
                  mode: 'random',
                  length: 20,
                  uppercase: true,
                  lowercase: true,
                  numbers: true,
                  symbols: true,
                  excludeAmbiguous: true,
                  wordCount: 5,
                  separator: '-',
                  capitalizeWords: true,
                  includeNumberInPhrase: true,
                });
                password.value = res.password;
                showPassword.value = true;
              }}
            >
              <KeyIcon /> Auto-generate strong password
            </button>
          )}
        </div>
      )}

      {/* .gob Meta Card */}
      {retrievedMeta.value && (
        <div class="gob-meta-card">
          <div class="gob-meta-label-row">Goblect Container Metadata</div>
          <div class="gob-meta-row">
            <span class="gob-meta-key">Original file</span>
            <span class="gob-meta-val">{retrievedMeta.value.originalName}</span>
          </div>
          <div class="gob-meta-row">
            <span class="gob-meta-key">Protected on</span>
            <span class="gob-meta-val">
              {retrievedMeta.value.timestamp
                ? new Date(retrievedMeta.value.timestamp).toLocaleString()
                : 'Unknown'}
            </span>
          </div>
        </div>
      )}

      {/* Password Input */}
      {mode.value && !protectFinished.value && !retrievedBlob.value && (
        <>
          <div class="divider" />
          <div>
            <label class="field-label" for="vault-password-input">
              Pact Password
            </label>
            <div class="pw-field">
              <input
                id="vault-password-input"
                type={showPassword.value ? 'text' : 'password'}
                class="text-input mono with-toggle"
                placeholder={
                  mode.value === 'protect'
                    ? 'Enter a strong Pact Password to seal this file'
                    : 'Enter the Pact Password used to protect this file'
                }
                autocomplete="new-password"
                spellcheck={false}
                value={password.value}
                onInput$={(_, el) => {
                  password.value = el.value;
                }}
              />
              <button
                type="button"
                class="password-toggle"
                aria-label={showPassword.value ? 'Hide password' : 'Show password'}
                onClick$={() => {
                  showPassword.value = !showPassword.value;
                }}
              >
                {showPassword.value ? <EyeOffIcon /> : <EyeIcon />}
              </button>
            </div>

            {password.value.length === 0 ? (
              <p class="pw-warn" role="alert">
                <AlertTriangleIcon />
                No password entered yet &mdash; enter a strong password before sealing.
              </p>
            ) : (
              mode.value === 'protect' && (
                <div class="chip-row">
                  <span class={{ chip: true, ok: pwCheck.score >= 65 }}>
                    Strength: {pwCheck.rating} ({pwCheck.entropyBits} bits)
                  </span>
                </div>
              )
            )}
          </div>

          <button
            type="button"
            class="action-btn"
            disabled={busy.value || !selectedFile.value}
            onClick$={handleAction$}
          >
            {mode.value === 'protect' ? <LockIcon /> : <UnlockIcon />}
            {mode.value === 'protect' ? 'Seal & Download .gob' : 'Retrieve Original File'}
          </button>
        </>
      )}

      {/* Download Card (Decrypt Ready) */}
      {retrievedBlob.value && (
        <div class="download-card" aria-live="polite">
          <div class="download-card-label">Offering Retrieved Locally</div>
          <div class="download-file-row">
            <div class="download-file-icon">
              <FileIcon />
            </div>
            <span class="download-filename">{retrievedName.value}</span>
          </div>
          <button
            type="button"
            class="download-btn"
            onClick$={() => {
              if (!retrievedBlob.value || !retrievedName.value) return;
              triggerFileDownload(retrievedBlob.value, retrievedName.value);
            }}
          >
            <DownloadIcon />
            Download {retrievedName.value}
          </button>
        </div>
      )}

      {selectedFile.value && (
        <button
          type="button"
          class="reset-btn"
          disabled={busy.value}
          onClick$={handleReset$}
        >
          Start over with another file
        </button>
      )}

      {/* Status Bar */}
      <div class={`status-bar status-${statusKind.value}`} role="status" aria-live="polite">
        {statusKind.value === 'processing' && <div class="spinner" aria-hidden="true" />}
        <span>{statusText.value}</span>
      </div>
    </div>
  );
});
