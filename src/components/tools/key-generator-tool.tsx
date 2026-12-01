import { $, component$, useSignal } from '@builder.io/qwik';
import { EyeIcon, EyeOffIcon, KeyIcon } from '../icons/icons';
import { CopyButton, StatusBanner } from '../ui/shared';
import {
  generateKeyMaterial,
  type GeneratedKeyMaterial,
  type KeyPresetId,
} from '../../lib/keys';

export const KeyGeneratorTool = component$(() => {
  const preset = useSignal<KeyPresetId>('ed25519');
  const material = useSignal<GeneratedKeyMaterial | null>(null);
  const revealPrivate = useSignal(false);
  const busy = useSignal(false);
  const statusKind = useSignal<'idle' | 'processing' | 'done' | 'error'>('idle');
  const statusText = useSignal('Select an algorithm and generate keys cleanly inside your browser.');

  const generate$ = $(async () => {
    busy.value = true;
    revealPrivate.value = false;
    statusKind.value = 'processing';
    statusText.value = 'Generating cryptographically random key material...';
    try {
      const res = await generateKeyMaterial(preset.value);
      material.value = res;
      statusKind.value = 'done';
      statusText.value = `Generated ${res.algorithmLabel} locally (Fingerprint: ${res.fingerprintSha256}).`;
    } catch (err) {
      statusKind.value = 'error';
      statusText.value =
        err instanceof Error
          ? err.message
          : 'Your browser Web Crypto API does not support this key algorithm.';
    } finally {
      busy.value = false;
    }
  });

  return (
    <div class="tool-stack">
      <div class="tool-notice">
        Keys are generated in browser memory via <code>crypto.subtle.generateKey</code> /
        <code>crypto.getRandomValues</code> and cleared when you close the tab. Exported OpenSSH
        / PKCS#8 private keys below are unencrypted — store them in your secrets manager.
      </div>

      <div class="controls-grid">
        <div>
          <label class="field-label" for="key-preset">
            Key Algorithm Preset
          </label>
          <select
            id="key-preset"
            class="select-input"
            value={preset.value}
            onChange$={(_, el) => {
              preset.value = el.value as KeyPresetId;
            }}
          >
            <optgroup label="Modern Signatures & SSH">
              <option value="ed25519">Ed25519 (PEM / JWK / OpenSSH)</option>
              <option value="ecdsa-p256">ECDSA P-256</option>
              <option value="ecdsa-p384">ECDSA P-384</option>
              <option value="rsa-pss-2048">RSA-PSS SHA-256 (2048-bit)</option>
            </optgroup>
            <optgroup label="Asymmetric Encryption & Key Agreement">
              <option value="x25519">X25519 (ECDH)</option>
              <option value="ecdh-p256">ECDH P-256</option>
              <option value="rsa-oaep-2048">RSA-OAEP-256 (2048-bit)</option>
              <option value="rsa-oaep-4096">RSA-OAEP-256 (4096-bit)</option>
            </optgroup>
            <optgroup label="Symmetric Keys">
              <option value="aes-256">AES-256-GCM Key (256-bit)</option>
              <option value="aes-128">AES-128-GCM Key (128-bit)</option>
              <option value="hmac-sha256">HMAC-SHA256 Key (256-bit)</option>
              <option value="hmac-sha512">HMAC-SHA512 Key (512-bit)</option>
              <option value="raw-256">Raw CSPRNG 256-bit Secret</option>
            </optgroup>
          </select>
        </div>
      </div>

      <div class="tool-btn-row">
        <button type="button" class="action-btn" disabled={busy.value} onClick$={generate$}>
          <KeyIcon />
          <span>Generate Key Material</span>
        </button>
        {material.value && (
          <button
            type="button"
            class="reset-btn"
            onClick$={() => {
              material.value = null;
              revealPrivate.value = false;
              statusKind.value = 'idle';
              statusText.value = 'Cleared generated keys from memory.';
            }}
          >
            Wipe Keys
          </button>
        )}
      </div>

      <StatusBanner kind={statusKind.value} message={statusText.value} />

      {material.value && (
        <div class="tool-stack">
          <div class="gob-meta-card">
            <div class="gob-meta-row">
              <span class="gob-meta-key">Algorithm</span>
              <span class="gob-meta-val">{material.value.algorithmLabel}</span>
            </div>
            <div class="gob-meta-row">
              <span class="gob-meta-key">SHA-256 Fingerprint</span>
              <span class="gob-meta-val">{material.value.fingerprintSha256}</span>
            </div>
          </div>

          {material.value.rawHex && (
            <div class="hash-list">
              <div class="hash-row">
                <div class="hash-row-top">
                  <span class="hash-algo">Raw Secret (Hex)</span>
                  <CopyButton value={material.value.rawHex} compact />
                </div>
                <div class="hash-digest">{material.value.rawHex}</div>
              </div>
              <div class="hash-row">
                <div class="hash-row-top">
                  <span class="hash-algo">Raw Secret (Base64)</span>
                  <CopyButton value={material.value.rawBase64 ?? ''} compact />
                </div>
                <div class="hash-digest">{material.value.rawBase64}</div>
              </div>
            </div>
          )}

          {material.value.pemPublic && (
            <div class="tool-stack">
              <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
                <span class="field-label" style={{ margin: 0 }}>
                  Public Key (SPKI PEM)
                </span>
                <CopyButton value={material.value.pemPublic} label="Copy PEM Public" />
              </div>
              <div class="code-block-box">{material.value.pemPublic}</div>
            </div>
          )}

          {material.value.opensshPublic && (
            <div class="tool-stack">
              <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
                <span class="field-label" style={{ margin: 0 }}>
                  OpenSSH Public Key (<code>authorized_keys</code>)
                </span>
                <CopyButton value={material.value.opensshPublic} label="Copy SSH Public" />
              </div>
              <div class="code-block-box">{material.value.opensshPublic}</div>
            </div>
          )}

          <div class="tool-stack">
            <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
              <span class="field-label" style={{ margin: 0 }}>
                {material.value.kind === 'symmetric' ? 'JWK (Symmetric oct)' : 'Public JWK'}
              </span>
              <CopyButton value={material.value.jwkPublicOrSecret} label="Copy JWK" />
            </div>
            <div class="code-block-box">{material.value.jwkPublicOrSecret}</div>
          </div>

          {material.value.pemPrivate && (
            <div class="tool-stack">
              <div class="tool-notice danger">
                Unencrypted Private Key: hidden by default. Reveal or copy only on a trusted device.
              </div>
              <div>
                <button
                  type="button"
                  class="secondary-btn"
                  onClick$={() => {
                    revealPrivate.value = !revealPrivate.value;
                  }}
                >
                  {revealPrivate.value ? <EyeOffIcon /> : <EyeIcon />}
                  <span>
                    {revealPrivate.value ? 'Hide Private Key Material' : 'Reveal Private Key Material'}
                  </span>
                </button>
              </div>

              {revealPrivate.value && (
                <div class="tool-stack">
                  <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
                    <span class="field-label" style={{ margin: 0 }}>
                      Private Key (PKCS#8 PEM)
                    </span>
                    <CopyButton value={material.value.pemPrivate} label="Copy PKCS#8 PEM" />
                  </div>
                  <div class="code-block-box">{material.value.pemPrivate}</div>

                  {material.value.opensshPrivate && (
                    <>
                      <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
                        <span class="field-label" style={{ margin: 0 }}>
                          OpenSSH Private Key (openssh-key-v1)
                        </span>
                        <CopyButton
                          value={material.value.opensshPrivate}
                          label="Copy OpenSSH Private"
                        />
                      </div>
                      <div class="code-block-box">{material.value.opensshPrivate}</div>
                    </>
                  )}

                  {material.value.jwkPrivate && (
                    <>
                      <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
                        <span class="field-label" style={{ margin: 0 }}>
                          Private Key (JWK)
                        </span>
                        <CopyButton value={material.value.jwkPrivate} label="Copy Private JWK" />
                      </div>
                      <div class="code-block-box">{material.value.jwkPrivate}</div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
});
