import { $, component$, useSignal } from '@builder.io/qwik';
import { LockIcon, UnlockIcon } from '../icons/icons';
import { CopyButton, StatusBanner } from '../ui/shared';
import {
  decryptHybridJwe,
  encryptHybridJwe,
  generateAsymmetricEncryptionKeyPair,
  type HybridAlg,
} from '../../lib/asymmetric';

export const AsymmetricEncryptionTool = component$(() => {
  const mode = useSignal<'encrypt' | 'decrypt'>('encrypt');
  const alg = useSignal<HybridAlg>('RSA-OAEP-256');

  const publicKey = useSignal('');
  const privateKey = useSignal('');
  const plaintext = useSignal('');
  const jweToken = useSignal('');
  const output = useSignal('');
  const statusKind = useSignal<'idle' | 'processing' | 'done' | 'error'>('idle');
  const statusText = useSignal(
    'Encrypt messages to a recipient public key (JWE A256GCM) or decrypt with your private key.'
  );

  const generatePair$ = $(async () => {
    statusKind.value = 'processing';
    statusText.value = `Generating ${alg.value} keypair...`;
    try {
      const kp = await generateAsymmetricEncryptionKeyPair(alg.value);
      publicKey.value = kp.publicPem;
      privateKey.value = kp.privatePem;
      statusKind.value = 'done';
      statusText.value = `Generated fresh ${alg.value} recipient keypair cleanly in memory.`;
    } catch (err) {
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Key generation failed.';
    }
  });

  const runEncrypt$ = $(async () => {
    try {
      const token = await encryptHybridJwe(
        new TextEncoder().encode(plaintext.value),
        publicKey.value,
        alg.value
      );
      jweToken.value = token;
      output.value = token;
      statusKind.value = 'done';
      statusText.value = `Sealed message into Compact JWE (${alg.value} + A256GCM).`;
    } catch (err) {
      output.value = '';
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'JWE encryption failed.';
    }
  });

  const runDecrypt$ = $(async () => {
    try {
      const res = await decryptHybridJwe(jweToken.value, privateKey.value);
      output.value = new TextDecoder('utf-8', { fatal: false }).decode(res.plaintext);
      statusKind.value = 'done';
      statusText.value = `Decrypted Compact JWE (${res.alg} / ${res.enc}).`;
    } catch (err) {
      output.value = '';
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Decryption failed (wrong key or tampered token).';
    }
  });

  return (
    <div class="tool-stack">
      <div class="segmented" role="tablist">
        <button
          type="button"
          class={`segmented-btn ${mode.value === 'encrypt' ? 'active' : ''}`}
          onClick$={() => {
            mode.value = 'encrypt';
            output.value = '';
          }}
        >
          Public-Key Encrypt (JWE)
        </button>
        <button
          type="button"
          class={`segmented-btn ${mode.value === 'decrypt' ? 'active' : ''}`}
          onClick$={() => {
            mode.value = 'decrypt';
            output.value = '';
          }}
        >
          Private-Key Decrypt
        </button>
      </div>

      <div class="controls-grid">
        <div>
          <label class="field-label" for="jwe-alg">
            Key Management Scheme
          </label>
          <select
            id="jwe-alg"
            class="select-input"
            value={alg.value}
            onChange$={(_, el) => {
              alg.value = el.value as HybridAlg;
            }}
          >
            <option value="RSA-OAEP-256">RSA-OAEP-256 + A256GCM (2048-bit)</option>
            <option value="ECDH-ES+A256KW">ECDH-ES+A256KW + A256GCM (P-256)</option>
          </select>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end' }}>
          <button type="button" class="secondary-btn" onClick$={generatePair$}>
            Generate Demo Keypair
          </button>
        </div>
      </div>

      {mode.value === 'encrypt' ? (
        <div class="tool-stack">
          <div>
            <label class="field-label" for="jwe-pub">
              Recipient Public Key (SPKI PEM or JWK)
            </label>
            <textarea
              id="jwe-pub"
              class="text-area mono"
              placeholder="-----BEGIN PUBLIC KEY-----..."
              value={publicKey.value}
              onInput$={(_, el) => {
                publicKey.value = el.value;
              }}
            />
          </div>
          <div>
            <label class="field-label" for="jwe-plain">
              Secret Message to Seal
            </label>
            <textarea
              id="jwe-plain"
              class="text-area mono"
              placeholder="Message only readable by the holder of the matching private key..."
              value={plaintext.value}
              onInput$={(_, el) => {
                plaintext.value = el.value;
              }}
            />
          </div>
          <button type="button" class="action-btn" onClick$={runEncrypt$}>
            <LockIcon />
            <span>Encrypt to Compact JWE</span>
          </button>
        </div>
      ) : (
        <div class="tool-stack">
          <div>
            <label class="field-label" for="jwe-priv">
              Recipient Private Key (PKCS#8 PEM or JWK)
            </label>
            <textarea
              id="jwe-priv"
              class="text-area mono"
              placeholder="-----BEGIN PRIVATE KEY-----..."
              value={privateKey.value}
              onInput$={(_, el) => {
                privateKey.value = el.value;
              }}
            />
          </div>
          <div>
            <label class="field-label" for="jwe-token">
              Compact JWE Token
            </label>
            <textarea
              id="jwe-token"
              class="text-area mono"
              placeholder="eyJhbGciOiJSU0EtT0FFUC0yNTYi..."
              value={jweToken.value}
              onInput$={(_, el) => {
                jweToken.value = el.value;
              }}
            />
          </div>
          <button type="button" class="action-btn" onClick$={runDecrypt$}>
            <UnlockIcon />
            <span>Decrypt JWE</span>
          </button>
        </div>
      )}

      <StatusBanner kind={statusKind.value} message={statusText.value} />

      {output.value && (
        <div class="tool-stack">
          <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
            <span class="field-label" style={{ margin: 0 }}>
              {mode.value === 'encrypt' ? 'Sealed Compact JWE Output' : 'Decrypted Plaintext'}
            </span>
            <CopyButton value={output.value} label="Copy Output" />
          </div>
          <div class="code-block-box">{output.value}</div>
        </div>
      )}
    </div>
  );
});
