import { $, component$, noSerialize, type NoSerialize, useSignal } from '@builder.io/qwik';
import {
  DownloadIcon,
  EyeIcon,
  EyeOffIcon,
  FileIcon,
  LockIcon,
  UnlockIcon,
  UploadIcon,
} from '../icons/icons';
import { CopyButton, StatusBanner } from '../ui/shared';
import { GOBLECT_CONFIG } from '../../lib/config';
import { formatBytes } from '../../lib/format';
import {
  decryptTextLocally,
  encryptTextLocally,
  extractZipSafely,
  packageFilesToZip,
  parseGobFile,
  protectFileLocally,
  retrieveFileLocally,
  type GobPayloadKind,
} from '../../lib/crypto';

type VaultTab = 'single' | 'archive' | 'text';

interface UnwrappedMeta {
  originalName: string;
  timestamp: string | null;
  kind: GobPayloadKind;
  version: number;
  isLegacyFormat?: boolean;
}

export const FileVaultTool = component$(() => {
  const activeTab = useSignal<VaultTab>('single');

  const currentFile = useSignal<NoSerialize<File> | undefined>(undefined);
  const currentFileName = useSignal('');
  const currentFileSize = useSignal(0);
  const currentMode = useSignal<'protect' | 'retrieve'>('protect');
  const isDragOver = useSignal(false);
  const fileMeta = useSignal<UnwrappedMeta | null>(null);
  const singleDownload = useSignal<{
    url: string;
    name: string;
    sizeLabel: string;
  } | null>(null);

  const archiveFiles = useSignal<NoSerialize<File[]> | undefined>(undefined);
  const archiveSummary = useSignal<{ count: number; totalBytes: number; names: string[] }>({
    count: 0,
    totalBytes: 0,
    names: [],
  });
  const extractedEntries = useSignal<Array<{ path: string; size: number; url: string }>>([]);

  const password = useSignal('');
  const showPassword = useSignal(false);
  const showLegacyOpts = useSignal(false);
  const legacyPepper = useSignal('');
  const isBusy = useSignal(false);
  const statusKind = useSignal<'idle' | 'processing' | 'done' | 'error'>('idle');
  const statusText = useSignal('Select a file or paste text to begin.');

  const textMode = useSignal<'encrypt' | 'decrypt'>('encrypt');
  const textInput = useSignal('');
  const textOutput = useSignal('');

  const revokeDownloads = $(() => {
    if (singleDownload.value) {
      URL.revokeObjectURL(singleDownload.value.url);
      singleDownload.value = null;
    }
    for (const entry of extractedEntries.value) {
      URL.revokeObjectURL(entry.url);
    }
    extractedEntries.value = [];
  });

  const handleSingleFile = $(async (file: File) => {
    await revokeDownloads();
    if (file.size > GOBLECT_CONFIG.MAX_SINGLE_FILE_BYTES) {
      statusKind.value = 'error';
      statusText.value = `File exceeds safe single-file browser memory limit (${formatBytes(
        GOBLECT_CONFIG.MAX_SINGLE_FILE_BYTES
      )}).`;
      return;
    }
    currentFile.value = noSerialize(file);
    currentFileName.value = file.name;
    currentFileSize.value = file.size;
    fileMeta.value = null;
    const isGob = file.name.toLowerCase().endsWith('.gob');
    currentMode.value = isGob ? 'retrieve' : 'protect';
    statusKind.value = 'idle';
    statusText.value = isGob
      ? 'Encrypted .gob file detected — ready to decrypt.'
      : 'File loaded — ready to encrypt into .gob format.';
  });

  const handleArchiveSelection = $(async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    await revokeDownloads();
    const files = Array.from(list);
    const totalBytes = files.reduce((s, f) => s + f.size, 0);
    if (files.length > GOBLECT_CONFIG.MAX_ARCHIVE_ENTRIES) {
      statusKind.value = 'error';
      statusText.value = `Too many files (${files.length}). Maximum is ${GOBLECT_CONFIG.MAX_ARCHIVE_ENTRIES} entries.`;
      return;
    }
    if (totalBytes > GOBLECT_CONFIG.MAX_ARCHIVE_UNCOMPRESSED_BYTES) {
      statusKind.value = 'error';
      statusText.value = `Combined size (${formatBytes(
        totalBytes
      )}) exceeds the safe archive cap of ${formatBytes(GOBLECT_CONFIG.MAX_ARCHIVE_UNCOMPRESSED_BYTES)}.`;
      return;
    }
    archiveFiles.value = noSerialize(files);
    archiveSummary.value = {
      count: files.length,
      totalBytes,
      names: files.map((f) => f.name),
    };
    statusKind.value = 'idle';
    statusText.value = `${files.length} file(s) staged for encrypted archive packaging.`;
  });

  const runSingleProcess$ = $(async () => {
    const file = currentFile.value;
    if (!file || !password.value || isBusy.value) return;
    await revokeDownloads();
    isBusy.value = true;
    statusKind.value = 'processing';
    statusText.value = 'Running browser cryptography...';

    try {
      if (currentMode.value === 'protect') {
        const buf = new Uint8Array(await file.arrayBuffer());
        const result = await protectFileLocally(buf, file.name, password.value, (msg) => {
          statusText.value = msg;
        });
        const blob = new Blob([result.gobBytes as BlobPart], {
          type: 'application/octet-stream',
        });
        singleDownload.value = {
          url: URL.createObjectURL(blob),
          name: result.gobFilename,
          sizeLabel: formatBytes(result.gobBytes.byteLength),
        };
        statusKind.value = 'done';
        statusText.value = `Encrypted into .gob v${GOBLECT_CONFIG.GOB_VERSION} with AES-256-GCM + AAD.`;
      } else {
        const rawText = await file.text();
        const envelope = parseGobFile(rawText);
        const result = await retrieveFileLocally(
          envelope,
          password.value,
          (msg) => {
            statusText.value = msg;
          },
          (meta) => {
            fileMeta.value = {
              ...meta,
              isLegacyFormat: envelope.isLegacyFormat,
            };
          },
          legacyPepper.value
        );

        if (result.kind === 'archive') {
          const entries = extractZipSafely(result.plainBytes);
          extractedEntries.value = entries.map((entry) => ({
            path: entry.path,
            size: entry.size,
            url: URL.createObjectURL(
              new Blob([entry.bytes as BlobPart], { type: 'application/octet-stream' })
            ),
          }));
          statusKind.value = 'done';
          statusText.value = `Decrypted archive containing ${entries.length} file(s).`;
        } else {
          const outName =
            result.originalName ||
            file.name.replace(/\.gob$/i, '') ||
            'decrypted_file';
          const blob = new Blob([result.plainBytes as BlobPart], {
            type: 'application/octet-stream',
          });
          singleDownload.value = {
            url: URL.createObjectURL(blob),
            name: outName,
            sizeLabel: formatBytes(result.plainBytes.byteLength),
          };
          statusKind.value = 'done';
          statusText.value = 'File decrypted and authentication tag verified.';
        }
      }
    } catch (err) {
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Operation failed.';
    } finally {
      isBusy.value = false;
    }
  });

  const runArchiveEncrypt$ = $(async () => {
    const files = archiveFiles.value;
    if (!files || files.length === 0 || !password.value || isBusy.value) return;
    await revokeDownloads();
    isBusy.value = true;
    statusKind.value = 'processing';
    statusText.value = 'Packaging ZIP archive locally...';

    try {
      const items: { name: string; bytes: Uint8Array }[] = [];
      for (const f of files) {
        items.push({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
      }
      const zipBytes = packageFilesToZip(items);
      const res = await protectFileLocally(
        zipBytes,
        'goblect-archive.zip',
        password.value,
        (msg) => {
          statusText.value = msg;
        },
        'archive'
      );
      const blob = new Blob([res.gobBytes as BlobPart], {
        type: 'application/octet-stream',
      });
      singleDownload.value = {
        url: URL.createObjectURL(blob),
        name: 'goblect-archive.gob',
        sizeLabel: formatBytes(res.gobBytes.byteLength),
      };
      statusKind.value = 'done';
      statusText.value = `Packaged and encrypted ${files.length} file(s) into a single .gob archive.`;
    } catch (err) {
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Archive encryption failed.';
    } finally {
      isBusy.value = false;
    }
  });

  const runTextProcess$ = $(async () => {
    if (!textInput.value || !password.value || isBusy.value) return;
    isBusy.value = true;
    statusKind.value = 'processing';
    statusText.value =
      textMode.value === 'encrypt' ? 'Encrypting text...' : 'Decrypting text...';
    try {
      if (textMode.value === 'encrypt') {
        textOutput.value = await encryptTextLocally(textInput.value, password.value);
        statusKind.value = 'done';
        statusText.value = 'Text encrypted into gobtext1: envelope (AES-256-GCM).';
      } else {
        const res = await decryptTextLocally(textInput.value, password.value);
        textOutput.value = res.plaintext;
        statusKind.value = 'done';
        statusText.value = `Text decrypted and integrity verified (${res.iterations.toLocaleString()} PBKDF2 rounds).`;
      }
    } catch (err) {
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Text operation failed.';
    } finally {
      isBusy.value = false;
    }
  });

  return (
    <div class="tool-stack">
      <div class="segmented" role="tablist" aria-label="Vault mode">
        <button
          type="button"
          class={`segmented-btn ${activeTab.value === 'single' ? 'active' : ''}`}
          onClick$={() => {
            activeTab.value = 'single';
          }}
        >
          Single File (.gob)
        </button>
        <button
          type="button"
          class={`segmented-btn ${activeTab.value === 'archive' ? 'active' : ''}`}
          onClick$={() => {
            activeTab.value = 'archive';
          }}
        >
          Multi-File Archive (.gob)
        </button>
        <button
          type="button"
          class={`segmented-btn ${activeTab.value === 'text' ? 'active' : ''}`}
          onClick$={() => {
            activeTab.value = 'text';
          }}
        >
          Text Encryption
        </button>
      </div>

      <div class="tool-notice">
        Browser memory caps: up to {formatBytes(GOBLECT_CONFIG.MAX_SINGLE_FILE_BYTES)} per single file
        or {formatBytes(GOBLECT_CONFIG.MAX_ARCHIVE_UNCOMPRESSED_BYTES)} ({GOBLECT_CONFIG.MAX_ARCHIVE_ENTRIES}{' '}
        entries max) per encrypted archive with zip-slip &amp; compression-ratio protection.
      </div>

      {activeTab.value === 'single' && (
        <div class="tool-stack">
          <div
            class={`drop-zone ${isDragOver.value ? 'dz-over' : ''} ${
              currentFileName.value ? 'dz-has-file' : ''
            }`}
            onDragOver$={(e) => {
              e.preventDefault();
              isDragOver.value = true;
            }}
            onDragLeave$={() => {
              isDragOver.value = false;
            }}
            onDrop$={(e) => {
              e.preventDefault();
              isDragOver.value = false;
              const f = e.dataTransfer?.files?.[0];
              if (f) handleSingleFile(f);
            }}
          >
            <div class="dz-icon">
              <UploadIcon />
            </div>
            <div class="dz-title">
              {currentFileName.value || 'Drop a file or encrypted .gob container here'}
            </div>
            <div class="dz-sub">
              Uses AES-256-GCM with AAD-bound headers &amp; PBKDF2-SHA-256 (
              {GOBLECT_CONFIG.INNER_KDF_ITERATIONS.toLocaleString()} inner rounds).
            </div>
            <div class="dz-or">or</div>
            <label class="file-select-btn">
              <UploadIcon />
              <span>Choose File</span>
              <input
                type="file"
                class="hidden"
                onChange$={(_, el) => {
                  const f = el.files?.[0];
                  if (f) handleSingleFile(f);
                }}
              />
            </label>
          </div>

          {currentFileName.value && (
            <div class="file-info">
              <div class="file-info-icon">
                <FileIcon />
              </div>
              <div class="file-info-body">
                <div class="file-info-name">{currentFileName.value}</div>
                <div class="file-info-size">{formatBytes(currentFileSize.value)}</div>
              </div>
              <span
                class={`mode-badge ${
                  currentMode.value === 'protect' ? 'mode-protect' : 'mode-retrieve'
                }`}
              >
                {currentMode.value === 'protect' ? 'Encrypt (.gob v2)' : 'Decrypt'}
              </span>
            </div>
          )}

          {fileMeta.value && (
            <div class="gob-meta-card">
              <div class="gob-meta-row">
                <span class="gob-meta-key">Format Version</span>
                <span class="gob-meta-val">
                  {fileMeta.value.isLegacyFormat
                    ? 'Legacy Gob-Goblet v1'
                    : `.gob v${fileMeta.value.version} (${fileMeta.value.kind})`}
                </span>
              </div>
              <div class="gob-meta-row">
                <span class="gob-meta-key">Original Filename</span>
                <span class="gob-meta-val">{fileMeta.value.originalName || 'Unnamed'}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab.value === 'archive' && (
        <div class="tool-stack">
          <div class={`drop-zone ${archiveSummary.value.count > 0 ? 'dz-has-file' : ''}`}>
            <div class="dz-icon">
              <UploadIcon />
            </div>
            <div class="dz-title">
              {archiveSummary.value.count > 0
                ? `${archiveSummary.value.count} file(s) staged (${formatBytes(
                    archiveSummary.value.totalBytes
                  )})`
                : 'Select multiple files to bundle into a single encrypted .gob archive'}
            </div>
            <div class="dz-sub">
              Filenames stay encrypted inside the authenticated inner header.
            </div>
            <div class="dz-or">choose files</div>
            <label class="file-select-btn">
              <UploadIcon />
              <span>Select Multiple Files</span>
              <input
                type="file"
                multiple
                class="hidden"
                onChange$={(_, el) => {
                  handleArchiveSelection(el.files);
                }}
              />
            </label>
          </div>
          {archiveSummary.value.names.length > 0 && (
            <div class="chip-row">
              {archiveSummary.value.names.slice(0, 12).map((n) => (
                <span key={n} class="chip">
                  {n}
                </span>
              ))}
              {archiveSummary.value.names.length > 12 && (
                <span class="chip">+{archiveSummary.value.names.length - 12} more</span>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab.value === 'text' && (
        <div class="tool-stack">
          <div class="segmented">
            <button
              type="button"
              class={`segmented-btn ${textMode.value === 'encrypt' ? 'active' : ''}`}
              onClick$={() => {
                textMode.value = 'encrypt';
              }}
            >
              Encrypt Text
            </button>
            <button
              type="button"
              class={`segmented-btn ${textMode.value === 'decrypt' ? 'active' : ''}`}
              onClick$={() => {
                textMode.value = 'decrypt';
              }}
            >
              Decrypt gobtext1:
            </button>
          </div>
          <div>
            <label class="field-label" for="vault-text-input">
              {textMode.value === 'encrypt' ? 'Plaintext Message' : 'Encrypted Token (gobtext1:...)'}
            </label>
            <textarea
              id="vault-text-input"
              class="text-area mono"
              placeholder={
                textMode.value === 'encrypt'
                  ? 'Type or paste sensitive text...'
                  : 'Paste gobtext1:... payload'
              }
              value={textInput.value}
              onInput$={(_, el) => {
                textInput.value = el.value;
              }}
            />
          </div>
        </div>
      )}

      <div>
        <label class="field-label" for="vault-password">
          Passphrase
        </label>
        <div class="pw-field">
          <input
            id="vault-password"
            type={showPassword.value ? 'text' : 'password'}
            class="text-input mono with-toggle"
            placeholder="Enter strong passphrase..."
            autocomplete="off"
            spellcheck={false}
            value={password.value}
            onInput$={(_, el) => {
              password.value = el.value;
            }}
          />
          <button
            type="button"
            class="password-toggle"
            aria-label={showPassword.value ? 'Hide passphrase' : 'Show passphrase'}
            onClick$={() => {
              showPassword.value = !showPassword.value;
            }}
          >
            {showPassword.value ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        </div>
      </div>

      {activeTab.value === 'single' && currentMode.value === 'retrieve' && (
        <div>
          <button
            type="button"
            class="advanced-toggle"
            onClick$={() => {
              showLegacyOpts.value = !showLegacyOpts.value;
            }}
          >
            {showLegacyOpts.value ? '▾' : '▸'} Advanced / Legacy Decryption Options
          </button>
          {showLegacyOpts.value && (
            <div class="advanced-panel" style={{ marginTop: '8px' }}>
              <label class="field-label" for="legacy-pepper">
                Optional Legacy Secret Pepper (only needed for legacy Gob-Goblet containers configured
                with a server pepper)
              </label>
              <input
                id="legacy-pepper"
                type="password"
                class="text-input mono"
                placeholder="Leave blank for standard .gob / Gob-Goblet files"
                autocomplete="off"
                value={legacyPepper.value}
                onInput$={(_, el) => {
                  legacyPepper.value = el.value;
                }}
              />
            </div>
          )}
        </div>
      )}

      <div class="tool-btn-row">
        {activeTab.value === 'single' && (
          <button
            type="button"
            class="action-btn"
            disabled={!currentFileName.value || !password.value || isBusy.value}
            onClick$={runSingleProcess$}
          >
            {currentMode.value === 'protect' ? <LockIcon /> : <UnlockIcon />}
            <span>{currentMode.value === 'protect' ? 'Encrypt File' : 'Decrypt File'}</span>
          </button>
        )}

        {activeTab.value === 'archive' && (
          <button
            type="button"
            class="action-btn"
            disabled={archiveSummary.value.count === 0 || !password.value || isBusy.value}
            onClick$={runArchiveEncrypt$}
          >
            <LockIcon />
            <span>Encrypt Archive (.gob v2)</span>
          </button>
        )}

        {activeTab.value === 'text' && (
          <button
            type="button"
            class="action-btn"
            disabled={!textInput.value || !password.value || isBusy.value}
            onClick$={runTextProcess$}
          >
            {textMode.value === 'encrypt' ? <LockIcon /> : <UnlockIcon />}
            <span>{textMode.value === 'encrypt' ? 'Encrypt Text' : 'Decrypt Text'}</span>
          </button>
        )}

        <button
          type="button"
          class="reset-btn"
          onClick$={async () => {
            await revokeDownloads();
            currentFile.value = undefined;
            currentFileName.value = '';
            currentFileSize.value = 0;
            fileMeta.value = null;
            archiveFiles.value = undefined;
            archiveSummary.value = { count: 0, totalBytes: 0, names: [] };
            password.value = '';
            legacyPepper.value = '';
            textInput.value = '';
            textOutput.value = '';
            statusKind.value = 'idle';
            statusText.value = 'Cleared files, passphrases, and outputs from memory.';
          }}
        >
          Wipe Workspace
        </button>
      </div>

      <StatusBanner kind={statusKind.value} message={statusText.value} />

      {singleDownload.value && (
        <div class="download-card">
          <div class="download-card-label">Ready for Download</div>
          <div class="download-file-row">
            <div class="download-file-icon">
              <FileIcon />
            </div>
            <div class="download-filename">{singleDownload.value.name}</div>
            <span class="chip">{singleDownload.value.sizeLabel}</span>
            <a
              href={singleDownload.value.url}
              download={singleDownload.value.name}
              class="download-btn"
            >
              <DownloadIcon />
              <span>Save File</span>
            </a>
          </div>
        </div>
      )}

      {extractedEntries.value.length > 0 && (
        <div class="download-card">
          <div class="download-card-label">
            Extracted Archive Entries ({extractedEntries.value.length})
          </div>
          <div class="findings-list" style={{ marginTop: '10px' }}>
            {extractedEntries.value.map((entry) => (
              <div key={entry.path} class="download-file-row">
                <div class="download-filename">{entry.path}</div>
                <span class="chip">{formatBytes(entry.size)}</span>
                <a
                  href={entry.url}
                  download={entry.path.split('/').pop() || 'file'}
                  class="download-btn"
                >
                  <DownloadIcon />
                  <span>Save</span>
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab.value === 'text' && textOutput.value && (
        <div class="tool-stack">
          <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
            <span class="field-label" style={{ margin: 0 }}>
              Result
            </span>
            <CopyButton value={textOutput.value} label="Copy Output" />
          </div>
          <div class="code-block-box">{textOutput.value}</div>
        </div>
      )}
    </div>
  );
});
