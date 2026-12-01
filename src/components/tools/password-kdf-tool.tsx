import { $, component$, noSerialize, type NoSerialize, useSignal } from '@builder.io/qwik';
import { CopyButton, SecretInput, StatusBanner, WorkerProgress } from '../ui/shared';
import { base64ToBytes, bytesToBase64, bytesToHex, hexToBytes } from '../../lib/format';
import { deriveHkdfBits } from '../../lib/keys';
import { runCryptoWorkerTask, type WorkerHandle } from '../../lib/worker-client';

type KdfTab = 'create' | 'verify' | 'hkdf';
type KdfAlg = 'argon2id' | 'scrypt' | 'bcrypt' | 'pbkdf2';

export const PasswordKdfTool = component$(() => {
  const tab = useSignal<KdfTab>('create');

  const kdfAlg = useSignal<KdfAlg>('argon2id');
  const password = useSignal('');
  const saltHex = useSignal('');
  const memoryKiB = useSignal(19456);
  const iterations = useSignal(2);
  const parallelism = useSignal(1);
  const scryptN = useSignal(32768);
  const bcryptCost = useSignal(10);
  const pbkdf2Iters = useSignal(600000);
  const output = useSignal<{ encoded: string; hex?: string; base64?: string } | null>(null);

  // Verify tab
  const verifyAlg = useSignal<'argon2id' | 'bcrypt'>('argon2id');
  const verifyHash = useSignal('');
  const verifyPassword = useSignal('');
  const verifyVerdict = useSignal<boolean | null>(null);

  // HKDF tab
  const hkdfHash = useSignal<'SHA-256' | 'SHA-384' | 'SHA-512'>('SHA-256');
  const hkdfIkmMode = useSignal<'utf8' | 'hex'>('utf8');
  const hkdfIkm = useSignal('');
  const hkdfSalt = useSignal('');
  const hkdfInfo = useSignal('goblect-context');
  const hkdfLen = useSignal(32);
  const hkdfOut = useSignal<{ hex: string; base64: string } | null>(null);

  const workerHandle = useSignal<NoSerialize<WorkerHandle<unknown>> | undefined>(undefined);
  const workerActive = useSignal(false);
  const workerPercent = useSignal(0);
  const workerLabel = useSignal('');
  const statusKind = useSignal<'idle' | 'processing' | 'done' | 'error'>('idle');
  const statusText = useSignal('Choose a password KDF or HKDF key derivation mode.');

  const runHash$ = $(async () => {
    if (!password.value) return;
    workerHandle.value?.cancel();
    output.value = null;
    workerActive.value = true;
    workerPercent.value = 10;
    workerLabel.value = `Running ${kdfAlg.value} in Web Worker...`;
    statusKind.value = 'processing';
    statusText.value = `Deriving ${kdfAlg.value}...`;

    let saltBytes: Uint8Array;
    try {
      if (saltHex.value.trim()) {
        saltBytes = hexToBytes(saltHex.value);
      } else {
        saltBytes = new Uint8Array(16);
        crypto.getRandomValues(saltBytes);
        saltHex.value = bytesToHex(saltBytes);
      }
    } catch {
      workerActive.value = false;
      statusKind.value = 'error';
      statusText.value = 'Invalid hexadecimal salt.';
      return;
    }

    const handle = runCryptoWorkerTask<{ encoded: string; hex?: string; base64?: string }>(
      {
        type: 'kdf-hash',
        algorithm: kdfAlg.value,
        password: password.value,
        saltBytes,
        params: {
          memoryKiB: memoryKiB.value,
          iterations: kdfAlg.value === 'pbkdf2' ? pbkdf2Iters.value : iterations.value,
          parallelism: parallelism.value,
          hashLength: 32,
          scryptN: scryptN.value,
          scryptR: 8,
          scryptP: 1,
          bcryptCost: bcryptCost.value,
        },
      },
      (pct, st) => {
        workerPercent.value = pct;
        workerLabel.value = st;
      }
    );
    workerHandle.value = noSerialize(handle);

    try {
      const res = await handle.promise;
      output.value = res;
      statusKind.value = 'done';
      statusText.value = `${kdfAlg.value} completed cleanly in Web Worker.`;
    } catch (err) {
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'KDF execution failed.';
    } finally {
      workerActive.value = false;
      workerHandle.value = undefined;
    }
  });

  const runVerify$ = $(async () => {
    if (!verifyHash.value.trim() || !verifyPassword.value) return;
    const isBcrypt = verifyHash.value.trim().startsWith('$2');
    const alg: 'argon2id' | 'bcrypt' = isBcrypt ? 'bcrypt' : 'argon2id';
    verifyAlg.value = alg;
    workerActive.value = true;
    workerPercent.value = 15;
    workerLabel.value = `Verifying ${alg} in Web Worker...`;
    statusKind.value = 'processing';
    statusText.value = `Checking password against ${alg} hash...`;
    verifyVerdict.value = null;

    const handle = runCryptoWorkerTask<{ valid: boolean }>({
      type: 'kdf-verify',
      algorithm: alg,
      password: verifyPassword.value,
      encodedHash: verifyHash.value.trim(),
    });
    workerHandle.value = noSerialize(handle);
    try {
      const res = await handle.promise;
      verifyVerdict.value = res.valid;
      statusKind.value = 'done';
      statusText.value = res.valid ? 'Password verified against hash.' : 'Password did NOT match.';
    } catch (err) {
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Verification failed.';
    } finally {
      workerActive.value = false;
      workerHandle.value = undefined;
    }
  });

  const runHkdf$ = $(async () => {
    try {
      const ikmBytes =
        hkdfIkmMode.value === 'hex'
          ? hexToBytes(hkdfIkm.value)
          : new TextEncoder().encode(hkdfIkm.value);
      if (ikmBytes.length === 0) throw new Error('Input key material (IKM) cannot be empty.');
      const saltBytes = hkdfSalt.value.trim()
        ? /^[0-9a-fA-F]+$/.test(hkdfSalt.value.trim()) && hkdfSalt.value.trim().length % 2 === 0
          ? hexToBytes(hkdfSalt.value)
          : base64ToBytes(hkdfSalt.value, false)
        : new Uint8Array(0);
      const infoBytes = new TextEncoder().encode(hkdfInfo.value);
      const res = await deriveHkdfBits({
        ikmBytes,
        saltBytes,
        infoBytes,
        hash: hkdfHash.value,
        lengthBytes: hkdfLen.value,
      });
      hkdfOut.value = res;
      statusKind.value = 'done';
      statusText.value = `Derived ${hkdfLen.value} bytes via HKDF-${hkdfHash.value}.`;
    } catch (err) {
      hkdfOut.value = null;
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'HKDF derivation failed.';
    }
  });

  return (
    <div class="tool-stack">
      <div class="segmented" role="tablist">
        <button
          type="button"
          class={`segmented-btn ${tab.value === 'create' ? 'active' : ''}`}
          onClick$={() => {
            tab.value = 'create';
          }}
        >
          Password KDF Hash
        </button>
        <button
          type="button"
          class={`segmented-btn ${tab.value === 'verify' ? 'active' : ''}`}
          onClick$={() => {
            tab.value = 'verify';
          }}
        >
          Verify Argon2id / bcrypt
        </button>
        <button
          type="button"
          class={`segmented-btn ${tab.value === 'hkdf' ? 'active' : ''}`}
          onClick$={() => {
            tab.value = 'hkdf';
          }}
        >
          HKDF (Key Expansion)
        </button>
      </div>

      {tab.value === 'create' && (
        <div class="tool-stack">
          <div class="controls-grid">
            <div>
              <label class="field-label" for="kdf-alg">
                Password Hashing / Stretching Function
              </label>
              <select
                id="kdf-alg"
                class="select-input"
                value={kdfAlg.value}
                onChange$={(_, el) => {
                  kdfAlg.value = el.value as KdfAlg;
                }}
              >
                <option value="argon2id">Argon2id (WASM · recommended)</option>
                <option value="scrypt">scrypt (WASM)</option>
                <option value="bcrypt">bcrypt (WASM · max 72 UTF-8 bytes)</option>
                <option value="pbkdf2">PBKDF2-HMAC-SHA256 (Web Crypto)</option>
              </select>
            </div>
            <div>
              <label class="field-label" for="kdf-salt">
                Salt (Hex — leave blank to auto-generate 16 random bytes)
              </label>
              <input
                id="kdf-salt"
                type="text"
                class="text-input mono"
                placeholder="Auto-generated CSPRNG hex..."
                value={saltHex.value}
                onInput$={(_, el) => {
                  saltHex.value = el.value;
                }}
              />
            </div>
          </div>

          <SecretInput
            id="kdf-pw"
            label="Password / Secret"
            value={password.value}
            placeholder="Enter password..."
            onValueChange$={(v) => {
              password.value = v;
            }}
          />

          {kdfAlg.value === 'argon2id' && (
            <div class="controls-grid">
              <div>
                <label class="field-label" for="arg-mem">
                  Memory (KiB, capped at 262144 KiB)
                </label>
                <input
                  id="arg-mem"
                  type="number"
                  min="1024"
                  max="262144"
                  class="text-input mono"
                  value={memoryKiB.value}
                  onInput$={(_, el) => {
                    memoryKiB.value = Number(el.value) || 19456;
                  }}
                />
              </div>
              <div>
                <label class="field-label" for="arg-iter">
                  Iterations (t)
                </label>
                <input
                  id="arg-iter"
                  type="number"
                  min="1"
                  max="20"
                  class="text-input mono"
                  value={iterations.value}
                  onInput$={(_, el) => {
                    iterations.value = Number(el.value) || 2;
                  }}
                />
              </div>
              <div>
                <label class="field-label" for="arg-par">
                  Parallelism (p)
                </label>
                <input
                  id="arg-par"
                  type="number"
                  min="1"
                  max="4"
                  class="text-input mono"
                  value={parallelism.value}
                  onInput$={(_, el) => {
                    parallelism.value = Number(el.value) || 1;
                  }}
                />
              </div>
            </div>
          )}

          {kdfAlg.value === 'scrypt' && (
            <div>
              <label class="field-label" for="scrypt-n">
                Cost Factor N (power of 2)
              </label>
              <select
                id="scrypt-n"
                class="select-input"
                value={String(scryptN.value)}
                onChange$={(_, el) => {
                  scryptN.value = Number(el.value);
                }}
              >
                <option value="16384">16384 (N=2^14)</option>
                <option value="32768">32768 (N=2^15 · OWASP interactive)</option>
                <option value="65536">65536 (N=2^16)</option>
                <option value="131072">131072 (N=2^17 · slower)</option>
              </select>
            </div>
          )}

          {kdfAlg.value === 'bcrypt' && (
            <div>
              <label class="field-label" for="bcrypt-cost">
                bcrypt Cost Factor (4–14; rejects passwords &gt; 72 UTF-8 bytes explicitly)
              </label>
              <input
                id="bcrypt-cost"
                type="number"
                min="4"
                max="14"
                class="text-input mono"
                value={bcryptCost.value}
                onInput$={(_, el) => {
                  bcryptCost.value = Number(el.value) || 10;
                }}
              />
            </div>
          )}

          {kdfAlg.value === 'pbkdf2' && (
            <div>
              <label class="field-label" for="pbkdf2-iter">
                PBKDF2 Iterations (10,000 – 2,000,000)
              </label>
              <input
                id="pbkdf2-iter"
                type="number"
                min="10000"
                max="2000000"
                class="text-input mono"
                value={pbkdf2Iters.value}
                onInput$={(_, el) => {
                  pbkdf2Iters.value = Number(el.value) || 600000;
                }}
              />
            </div>
          )}

          <button
            type="button"
            class="action-btn"
            disabled={!password.value || workerActive.value}
            onClick$={runHash$}
          >
            Derive Hash in Web Worker
          </button>

          {output.value && (
            <div class="hash-list">
              <div class="hash-row">
                <div class="hash-row-top">
                  <span class="hash-algo">PHC / Encoded Hash</span>
                  <CopyButton value={output.value.encoded} compact />
                </div>
                <div class="hash-digest">{output.value.encoded}</div>
              </div>
              {output.value.hex && (
                <div class="hash-row">
                  <div class="hash-row-top">
                    <span class="hash-algo">Derived Raw Key (Hex)</span>
                    <CopyButton value={output.value.hex} compact />
                  </div>
                  <div class="hash-digest">{output.value.hex}</div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {tab.value === 'verify' && (
        <div class="tool-stack">
          <div>
            <label class="field-label" for="verify-kdf-hash">
              Encoded Hash String (<code>$argon2id$...</code> or <code>$2a$/$2b$...</code>)
            </label>
            <textarea
              id="verify-kdf-hash"
              class="text-area mono"
              placeholder="$argon2id$v=19$m=19456,t=2,p=1$..."
              value={verifyHash.value}
              onInput$={(_, el) => {
                verifyHash.value = el.value;
              }}
            />
          </div>
          <SecretInput
            id="verify-kdf-pw"
            label="Candidate Password"
            value={verifyPassword.value}
            onValueChange$={(v) => {
              verifyPassword.value = v;
            }}
          />
          <button
            type="button"
            class="action-btn"
            disabled={!verifyHash.value.trim() || !verifyPassword.value || workerActive.value}
            onClick$={runVerify$}
          >
            Verify Password Match
          </button>
          {verifyVerdict.value !== null && (
            <div class={`verdict-banner ${verifyVerdict.value ? 'match' : 'mismatch'}`}>
              {verifyVerdict.value
                ? `VERIFIED (${verifyAlg.value}) — Candidate password matches.`
                : `MISMATCH (${verifyAlg.value}) — Candidate password is incorrect.`}
            </div>
          )}
        </div>
      )}

      {tab.value === 'hkdf' && (
        <div class="tool-stack">
          <div class="tool-notice">
            HKDF (RFC 5869) is for expanding already-high-entropy key material (IKM) into subkeys
            with domain separation — not for stretching user passwords.
          </div>
          <div class="controls-grid">
            <div>
              <label class="field-label" for="hkdf-hash">
                Hash Algorithm
              </label>
              <select
                id="hkdf-hash"
                class="select-input"
                value={hkdfHash.value}
                onChange$={(_, el) => {
                  hkdfHash.value = el.value as 'SHA-256' | 'SHA-384' | 'SHA-512';
                }}
              >
                <option value="SHA-256">HKDF-SHA-256</option>
                <option value="SHA-384">HKDF-SHA-384</option>
                <option value="SHA-512">HKDF-SHA-512</option>
              </select>
            </div>
            <div>
              <label class="field-label" for="hkdf-ikm-mode">
                IKM Format
              </label>
              <select
                id="hkdf-ikm-mode"
                class="select-input"
                value={hkdfIkmMode.value}
                onChange$={(_, el) => {
                  hkdfIkmMode.value = el.value as 'utf8' | 'hex';
                }}
              >
                <option value="utf8">UTF-8</option>
                <option value="hex">Hexadecimal</option>
              </select>
            </div>
          </div>

          <SecretInput
            id="hkdf-ikm"
            label="Input Keying Material (IKM)"
            value={hkdfIkm.value}
            onValueChange$={(v) => {
              hkdfIkm.value = v;
            }}
          />

          <div class="controls-grid">
            <div>
              <label class="field-label" for="hkdf-salt">
                Optional Salt (Hex)
              </label>
              <input
                id="hkdf-salt"
                type="text"
                class="text-input mono"
                value={hkdfSalt.value}
                onInput$={(_, el) => {
                  hkdfSalt.value = el.value;
                }}
              />
            </div>
            <div>
              <label class="field-label" for="hkdf-info">
                Context / Info String
              </label>
              <input
                id="hkdf-info"
                type="text"
                class="text-input mono"
                value={hkdfInfo.value}
                onInput$={(_, el) => {
                  hkdfInfo.value = el.value;
                }}
              />
            </div>
            <div>
              <label class="field-label" for="hkdf-len">
                Output Bytes (16–128)
              </label>
              <input
                id="hkdf-len"
                type="number"
                min="16"
                max="128"
                class="text-input mono"
                value={hkdfLen.value}
                onInput$={(_, el) => {
                  hkdfLen.value = Math.max(16, Math.min(128, Number(el.value) || 32));
                }}
              />
            </div>
          </div>

          <button type="button" class="action-btn" onClick$={runHkdf$}>
            Derive Subkey via HKDF
          </button>

          {hkdfOut.value && (
            <div class="hash-list">
              <div class="hash-row">
                <div class="hash-row-top">
                  <span class="hash-algo">Derived Subkey (Hex)</span>
                  <CopyButton value={hkdfOut.value.hex} compact />
                </div>
                <div class="hash-digest">{hkdfOut.value.hex}</div>
              </div>
              <div class="hash-row">
                <div class="hash-row-top">
                  <span class="hash-algo">Derived Subkey (Base64)</span>
                  <CopyButton value={hkdfOut.value.base64} compact />
                </div>
                <div class="hash-digest">{bytesToBase64(hexToBytes(hkdfOut.value.hex))}</div>
              </div>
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
