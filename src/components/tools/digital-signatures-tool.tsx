import { $, component$, noSerialize, type NoSerialize, useSignal } from '@builder.io/qwik';
import { EyeIcon, EyeOffIcon, PenIcon, UploadIcon } from '../icons/icons';
import { CopyButton, StatusBanner } from '../ui/shared';
import { GOBLECT_CONFIG } from '../../lib/config';
import { formatBytes } from '../../lib/format';
import {
  generateSigningKeyPair,
  signPayload,
  verifyPayloadSignature,
  type SignatureAlgorithmId,
} from '../../lib/signatures';

export const DigitalSignaturesTool = component$(() => {
  const mode = useSignal<'sign' | 'verify'>('sign');
  const alg = useSignal<SignatureAlgorithmId>('Ed25519');
  const payloadSource = useSignal<'text' | 'file'>('text');

  const textPayload = useSignal('');
  const fileSig = useSignal<NoSerialize<File> | undefined>(undefined);
  const fileName = useSignal('');

  const privKey = useSignal('');
  const pubKey = useSignal('');
  const showPriv = useSignal(false);
  const signatureOut = useSignal('');
  const verifySigInput = useSignal('');
  const verifyVerdict = useSignal<{
    status: 'valid' | 'invalid' | 'error';
    detail: string;
  } | null>(null);

  const statusKind = useSignal<'idle' | 'processing' | 'done' | 'error'>('idle');
  const statusText = useSignal('Generate a signing keypair or paste PEM / JWK keys to sign or verify.');

  const generatePair$ = $(async () => {
    try {
      const kp = await generateSigningKeyPair(alg.value);
      privKey.value = kp.privatePem;
      pubKey.value = kp.publicPem;
      statusKind.value = 'done';
      statusText.value = `Generated fresh ${alg.value} keypair (SPKI Fingerprint: ${kp.fingerprint}).`;
    } catch (err) {
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Key generation failed.';
    }
  });

  const getDataBytes$ = $(async (): Promise<Uint8Array> => {
    if (payloadSource.value === 'text') {
      return new TextEncoder().encode(textPayload.value);
    }
    const f = fileSig.value;
    if (!f) throw new Error('Select a file first.');
    if (f.size > GOBLECT_CONFIG.MAX_SINGLE_FILE_BYTES) {
      throw new Error(`File exceeds ${formatBytes(GOBLECT_CONFIG.MAX_SINGLE_FILE_BYTES)} signing limit.`);
    }
    return new Uint8Array(await f.arrayBuffer());
  });

  const runSign$ = $(async () => {
    try {
      const bytes = await getDataBytes$();
      const b64 = await signPayload(bytes, privKey.value, alg.value);
      signatureOut.value = b64;
      verifySigInput.value = b64;
      statusKind.value = 'done';
      statusText.value = `Signed ${bytes.length} bytes with ${alg.value}.`;
    } catch (err) {
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Signing failed.';
    }
  });

  const runVerify$ = $(async () => {
    try {
      const bytes = await getDataBytes$();
      const res = await verifyPayloadSignature(
        bytes,
        verifySigInput.value,
        pubKey.value,
        alg.value
      );
      verifyVerdict.value = { status: res.status, detail: res.detail };
      statusKind.value = res.status === 'error' ? 'error' : 'done';
      statusText.value = res.detail;
    } catch (err) {
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Verification error.';
    }
  });

  return (
    <div class="tool-stack">
      <div class="segmented" role="tablist">
        <button
          type="button"
          class={`segmented-btn ${mode.value === 'sign' ? 'active' : ''}`}
          onClick$={() => {
            mode.value = 'sign';
          }}
        >
          Sign Payload
        </button>
        <button
          type="button"
          class={`segmented-btn ${mode.value === 'verify' ? 'active' : ''}`}
          onClick$={() => {
            mode.value = 'verify';
          }}
        >
          Verify Signature
        </button>
      </div>

      <div class="controls-grid">
        <div>
          <label class="field-label" for="sig-alg">
            Signature Algorithm
          </label>
          <select
            id="sig-alg"
            class="select-input"
            value={alg.value}
            onChange$={(_, el) => {
              alg.value = el.value as SignatureAlgorithmId;
            }}
          >
            <option value="Ed25519">Ed25519</option>
            <option value="ECDSA-P256">ECDSA P-256 (SHA-256)</option>
            <option value="ECDSA-P384">ECDSA P-384 (SHA-384)</option>
            <option value="RSA-PSS-256">RSA-PSS (SHA-256)</option>
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-end' }}>
          <button type="button" class="secondary-btn" onClick$={generatePair$}>
            Generate Demo {alg.value} Keypair
          </button>
        </div>
      </div>

      <div class="segmented">
        <button
          type="button"
          class={`segmented-btn ${payloadSource.value === 'text' ? 'active' : ''}`}
          onClick$={() => {
            payloadSource.value = 'text';
          }}
        >
          UTF-8 Text Payload
        </button>
        <button
          type="button"
          class={`segmented-btn ${payloadSource.value === 'file' ? 'active' : ''}`}
          onClick$={() => {
            payloadSource.value = 'file';
          }}
        >
          File Payload
        </button>
      </div>

      {payloadSource.value === 'text' ? (
        <div>
          <label class="field-label" for="sig-text">
            Message / Document Text
          </label>
          <textarea
            id="sig-text"
            class="text-area mono"
            placeholder="Message to sign or verify..."
            value={textPayload.value}
            onInput$={(_, el) => {
              textPayload.value = el.value;
            }}
          />
        </div>
      ) : (
        <div class={`drop-zone ${fileName.value ? 'dz-has-file' : ''}`}>
          <div class="dz-title">{fileName.value || 'Choose file to sign or verify'}</div>
          <label class="file-select-btn" style={{ marginTop: '10px' }}>
            <UploadIcon />
            <span>Select File</span>
            <input
              type="file"
              class="hidden"
              onChange$={(_, el) => {
                const f = el.files?.[0];
                if (f) {
                  fileSig.value = noSerialize(f);
                  fileName.value = `${f.name} (${formatBytes(f.size)})`;
                }
              }}
            />
          </label>
        </div>
      )}

      {mode.value === 'sign' ? (
        <div class="tool-stack">
          <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
            <label class="field-label" for="sig-priv" style={{ margin: 0 }}>
              Signer Private Key (PKCS#8 PEM or JWK)
            </label>
            <button
              type="button"
              class="secondary-btn"
              onClick$={() => {
                showPriv.value = !showPriv.value;
              }}
            >
              {showPriv.value ? <EyeOffIcon /> : <EyeIcon />}
              <span>{showPriv.value ? 'Mask Private Key' : 'Show Private Key'}</span>
            </button>
          </div>
          <textarea
            id="sig-priv"
            class="text-area mono"
            style={!showPriv.value ? '-webkit-text-security: disc;' : undefined}
            placeholder="-----BEGIN PRIVATE KEY-----... or { kty: ... }"
            value={privKey.value}
            onInput$={(_, el) => {
              privKey.value = el.value;
            }}
          />

          <button type="button" class="action-btn" onClick$={runSign$}>
            <PenIcon />
            <span>Sign Locally</span>
          </button>

          {signatureOut.value && (
            <div class="tool-stack">
              <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
                <span class="field-label" style={{ margin: 0 }}>
                  Detached Signature (Base64)
                </span>
                <CopyButton value={signatureOut.value} label="Copy Signature" />
              </div>
              <div class="code-block-box">{signatureOut.value}</div>
              {pubKey.value && (
                <>
                  <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
                    <span class="field-label" style={{ margin: 0 }}>
                      Paired Public Key (Share for Verification)
                    </span>
                    <CopyButton value={pubKey.value} label="Copy Public Key" />
                  </div>
                  <div class="code-block-box">{pubKey.value}</div>
                </>
              )}
            </div>
          )}
        </div>
      ) : (
        <div class="tool-stack">
          <div>
            <label class="field-label" for="sig-pub">
              Signer Public Key (SPKI PEM or JWK)
            </label>
            <textarea
              id="sig-pub"
              class="text-area mono"
              placeholder="-----BEGIN PUBLIC KEY-----... or { kty: ... }"
              value={pubKey.value}
              onInput$={(_, el) => {
                pubKey.value = el.value;
              }}
            />
          </div>
          <div>
            <label class="field-label" for="sig-b64">
              Signature (Base64)
            </label>
            <textarea
              id="sig-b64"
              class="text-area mono"
              placeholder="Paste Base64 signature..."
              value={verifySigInput.value}
              onInput$={(_, el) => {
                verifySigInput.value = el.value;
              }}
            />
          </div>
          <button type="button" class="action-btn" onClick$={runVerify$}>
            Verify Signature
          </button>

          {verifyVerdict.value && (
            <div
              class={`verdict-banner ${
                verifyVerdict.value.status === 'valid' ? 'match' : 'mismatch'
              }`}
            >
              {verifyVerdict.value.detail}
            </div>
          )}
        </div>
      )}

      <StatusBanner kind={statusKind.value} message={statusText.value} />
    </div>
  );
});
