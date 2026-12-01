import { $, component$, noSerialize, type NoSerialize, useSignal } from '@builder.io/qwik';
import {
  CheckShieldIcon,
  FileIcon,
  FolderIcon,
  UploadIcon,
  XCircleIcon,
} from '../icons/icons';
import { formatBytes, readFileAsUint8Array } from '../../lib/format';
import {
  computeHash,
  constantTimeEqual,
  HASH_ALGORITHMS,
  type HashAlgorithm,
  parseChecksumInput,
} from '../../lib/hash';

export const ChecksumVerifierTool = component$(() => {
  const verifyMode = useSignal<'hash' | 'compare'>('hash');
  const busy = useSignal(false);

  // Mode 1: File vs Expected Checksum
  const fileA = useSignal<NoSerialize<File> | null>(null);
  const fileAName = useSignal('');
  const fileASize = useSignal(0);
  const draggingA = useSignal(false);

  const expectedRaw = useSignal('');
  const selectedAlgo = useSignal<HashAlgorithm | 'AUTO'>('AUTO');

  // Mode 2: Compare File A vs File B
  const fileB = useSignal<NoSerialize<File> | null>(null);
  const fileBName = useSignal('');
  const fileBSize = useSignal(0);
  const draggingB = useSignal(false);

  const verdict = useSignal<{
    match: boolean;
    algorithm: HashAlgorithm;
    actualHex: string;
    expectedHex: string;
    detail: string;
  } | null>(null);
  const errorMsg = useSignal('');

  const parsedExpected = parseChecksumInput(expectedRaw.value);

  const runVerify$ = $(async () => {
    errorMsg.value = '';
    verdict.value = null;

    if (!fileA.value) {
      errorMsg.value = 'Please select the file to verify first.';
      return;
    }

    busy.value = true;
    try {
      const bytesA = await readFileAsUint8Array(fileA.value);

      if (verifyMode.value === 'hash') {
        const parsed = parseChecksumInput(expectedRaw.value);
        if (!parsed.hex || !/^[0-9a-f]+$/.test(parsed.hex)) {
          errorMsg.value = 'Please paste a valid hexadecimal checksum (e.g. SHA-256, SHA-512, MD5).';
          return;
        }

        const algo: HashAlgorithm | null =
          selectedAlgo.value === 'AUTO' ? parsed.detectedAlgo : selectedAlgo.value;
        if (!algo) {
          errorMsg.value =
            'Could not auto-detect the hash algorithm from that length. Select the algorithm manually.';
          return;
        }

        const actual = await computeHash(bytesA, algo);
        const match = constantTimeEqual(actual.hex.toLowerCase(), parsed.hex.toLowerCase());

        verdict.value = {
          match,
          algorithm: algo,
          actualHex: actual.hex,
          expectedHex: parsed.hex,
          detail: match
            ? `Exact ${algo} match! "${fileAName.value}" is authentic and unmodified.`
            : `${algo} mismatch! "${fileAName.value}" does NOT match the expected checksum.`,
        };
      } else {
        if (!fileB.value) {
          errorMsg.value = 'Please select a second file to compare against.';
          return;
        }
        const bytesB = await readFileAsUint8Array(fileB.value);
        const [hashA, hashB] = await Promise.all([
          computeHash(bytesA, 'SHA-256'),
          computeHash(bytesB, 'SHA-256'),
        ]);
        const match =
          bytesA.length === bytesB.length && constantTimeEqual(hashA.hex, hashB.hex);

        verdict.value = {
          match,
          algorithm: 'SHA-256',
          actualHex: hashA.hex,
          expectedHex: hashB.hex,
          detail: match
            ? `Bit-for-bit identical! Both files share the exact same SHA-256 digest and byte size.`
            : `Files differ! "${fileAName.value}" and "${fileBName.value}" have different contents.`,
        };
      }
    } catch {
      errorMsg.value = 'Failed to compute file checksum locally.';
    } finally {
      busy.value = false;
    }
  });

  return (
    <div class="card">
      <div class="tool-card-head">
        <div>
          <h2 class="tool-card-title">Checksum Verifier</h2>
          <p class="tool-card-sub">
            Verify file integrity against an expected hash or compare two local files bit-for-bit.
          </p>
        </div>
        <span class="local-badge">
          <CheckShieldIcon /> Integrity
        </span>
      </div>

      <div class="segmented" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={verifyMode.value === 'hash'}
          class={{ 'segmented-btn': true, active: verifyMode.value === 'hash' }}
          onClick$={() => {
            verifyMode.value = 'hash';
            verdict.value = null;
            errorMsg.value = '';
          }}
        >
          File vs Expected Hash
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={verifyMode.value === 'compare'}
          class={{ 'segmented-btn': true, active: verifyMode.value === 'compare' }}
          onClick$={() => {
            verifyMode.value = 'compare';
            verdict.value = null;
            errorMsg.value = '';
          }}
        >
          Compare Two Files
        </button>
      </div>

      {/* Primary File Drop */}
      <div style={{ marginTop: '16px' }}>
        <span class="field-label">{verifyMode.value === 'compare' ? 'File A' : 'Target File'}</span>
        <div
          class={{
            'drop-zone': true,
            'dz-over': draggingA.value,
            'dz-has-file': Boolean(fileA.value),
          }}
          style={{ padding: '24px 18px' }}
          onDragOver$={(e) => {
            e.preventDefault();
            draggingA.value = true;
          }}
          onDragLeave$={() => {
            draggingA.value = false;
          }}
          onDrop$={(e) => {
            e.preventDefault();
            draggingA.value = false;
            const f = e.dataTransfer?.files?.[0];
            if (f) {
              fileA.value = noSerialize(f);
              fileAName.value = f.name;
              fileASize.value = f.size;
              verdict.value = null;
            }
          }}
        >
          <div class="dz-icon" style={{ marginBottom: '6px' }}>
            <UploadIcon />
          </div>
          <p class="dz-title">
            {fileA.value ? fileAName.value : 'Drop file here to verify'}
          </p>
          <p class="dz-sub">
            {fileA.value ? formatBytes(fileASize.value) : 'Or browse from your device'}
          </p>
          <label class="file-select-btn" style={{ marginTop: '12px', cursor: 'pointer' }}>
            <FolderIcon />
            {fileA.value ? 'Change file' : 'Browse file'}
            <input
              type="file"
              class="hidden"
              onChange$={(e) => {
                const input = e.target as HTMLInputElement;
                const f = input.files?.[0];
                if (f) {
                  fileA.value = noSerialize(f);
                  fileAName.value = f.name;
                  fileASize.value = f.size;
                  verdict.value = null;
                }
                input.value = '';
              }}
            />
          </label>
        </div>
      </div>

      {verifyMode.value === 'hash' ? (
        <div style={{ marginTop: '16px' }}>
          <label class="field-label" for="expected-hash-input">
            Expected Checksum (raw hex, sha256sum line, or BSD format)
          </label>
          <textarea
            id="expected-hash-input"
            class="text-area mono"
            style={{ minHeight: '76px' }}
            placeholder="Paste expected SHA-256 / SHA-512 / MD5 / SHA-1 / CRC-32 checksum..."
            value={expectedRaw.value}
            onInput$={(_, el) => {
              expectedRaw.value = el.value;
              verdict.value = null;
            }}
          />

          <div class="controls-grid" style={{ marginTop: '12px' }}>
            <div>
              <label class="field-label" for="algo-select">
                Algorithm
              </label>
              <select
                id="algo-select"
                class="select-input"
                value={selectedAlgo.value}
                onChange$={(_, el) => {
                  selectedAlgo.value = el.value as HashAlgorithm | 'AUTO';
                  verdict.value = null;
                }}
              >
                <option value="AUTO">
                  {`Auto-detect (${parsedExpected.detectedAlgo ?? 'by length'})`}
                </option>
                {HASH_ALGORITHMS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {`${a.label} (${a.hexLength} hex chars)`}
                  </option>
                ))}
              </select>
            </div>
            <div class="stat-box" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <div class="stat-label">Parsed Digest Length</div>
              <div class="stat-value">
                {parsedExpected.hex ? `${parsedExpected.hex.length} hex chars` : '—'}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div style={{ marginTop: '16px' }}>
          <span class="field-label">File B (Reference File)</span>
          <div
            class={{
              'drop-zone': true,
              'dz-over': draggingB.value,
              'dz-has-file': Boolean(fileB.value),
            }}
            style={{ padding: '24px 18px' }}
            onDragOver$={(e) => {
              e.preventDefault();
              draggingB.value = true;
            }}
            onDragLeave$={() => {
              draggingB.value = false;
            }}
            onDrop$={(e) => {
              e.preventDefault();
              draggingB.value = false;
              const f = e.dataTransfer?.files?.[0];
              if (f) {
                fileB.value = noSerialize(f);
                fileBName.value = f.name;
                fileBSize.value = f.size;
                verdict.value = null;
              }
            }}
          >
            <div class="dz-icon" style={{ marginBottom: '6px' }}>
              <FileIcon />
            </div>
            <p class="dz-title">
              {fileB.value ? fileBName.value : 'Drop second file here'}
            </p>
            <p class="dz-sub">
              {fileB.value ? formatBytes(fileBSize.value) : 'Will be compared via SHA-256 locally'}
            </p>
            <label class="file-select-btn" style={{ marginTop: '12px', cursor: 'pointer' }}>
              <FolderIcon />
              {fileB.value ? 'Change File B' : 'Browse File B'}
              <input
                type="file"
                class="hidden"
                onChange$={(e) => {
                  const input = e.target as HTMLInputElement;
                  const f = input.files?.[0];
                  if (f) {
                    fileB.value = noSerialize(f);
                    fileBName.value = f.name;
                    fileBSize.value = f.size;
                    verdict.value = null;
                  }
                  input.value = '';
                }}
              />
            </label>
          </div>
        </div>
      )}

      <button
        type="button"
        class="action-btn"
        disabled={busy.value || !fileA.value}
        onClick$={runVerify$}
      >
        <CheckShieldIcon />
        {verifyMode.value === 'hash' ? 'Verify Checksum Locally' : 'Compare Both Files Locally'}
      </button>

      {errorMsg.value && (
        <div class="status-bar status-error" role="alert">
          {errorMsg.value}
        </div>
      )}

      {verdict.value && (
        <div
          class={{
            'verdict-banner': true,
            match: verdict.value.match,
            mismatch: !verdict.value.match,
          }}
          role="status"
          aria-live="polite"
        >
          {verdict.value.match ? <CheckShieldIcon /> : <XCircleIcon />}
          <div style={{ minWidth: 0, flex: 1 }}>
            <strong style={{ display: 'block', marginBottom: '6px' }}>
              {verdict.value.match ? 'VERIFIED MATCH' : 'CHECKSUM MISMATCH'}
            </strong>
            <p style={{ fontSize: '0.86rem', color: 'var(--text)', marginBottom: '10px' }}>
              {verdict.value.detail}
            </p>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-2)' }}>
              <div>
                <strong>{verifyMode.value === 'compare' ? 'File A:' : 'Actual:'}</strong>{' '}
                <span class="hash-digest">{verdict.value.actualHex}</span>
              </div>
              <div style={{ marginTop: '4px' }}>
                <strong>{verifyMode.value === 'compare' ? 'File B:' : 'Expected:'}</strong>{' '}
                <span class="hash-digest">{verdict.value.expectedHex}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
