import { $, component$, useSignal } from '@builder.io/qwik';
import { CopyButton, StatusBanner } from '../ui/shared';
import {
  inspectJwtUntrusted,
  verifyJwtStrict,
  type JwtInspectResult,
  type JwtVerifyResult,
} from '../../lib/jwt';

export const JwtToolkitTool = component$(() => {
  const mode = useSignal<'inspect' | 'verify'>('inspect');
  const token = useSignal('');

  const inspected = useSignal<JwtInspectResult | null>(null);
  const keyType = useSignal<'secret' | 'pem' | 'jwk'>('pem');
  const keyMaterial = useSignal('');
  const expectedIssuer = useSignal('');
  const expectedAudience = useSignal('');
  const verifyResult = useSignal<JwtVerifyResult | null>(null);
  const errorMsg = useSignal('');

  const parseToken$ = $((raw: string) => {
    verifyResult.value = null;
    if (!raw.trim()) {
      inspected.value = null;
      errorMsg.value = '';
      return;
    }
    try {
      inspected.value = inspectJwtUntrusted(raw);
      errorMsg.value = '';
    } catch (err) {
      inspected.value = null;
      errorMsg.value = err instanceof Error ? err.message : 'Unable to decode JWT.';
    }
  });

  const runVerify$ = $(async () => {
    if (!token.value.trim()) return;
    errorMsg.value = '';
    verifyResult.value = await verifyJwtStrict({
      token: token.value,
      keyType: keyType.value,
      keyMaterial: keyMaterial.value,
      issuer: expectedIssuer.value,
      audience: expectedAudience.value,
    });
  });

  return (
    <div class="tool-stack">
      <div class="tool-notice">
        Inspection decodes header &amp; payload WITHOUT proving authenticity. Switch to
        <strong> Verify Mode</strong> with your local public key or HMAC secret — Goblect never
        fetches remote <code>jku</code>/<code>x5u</code> URLs and rejects <code>alg: none</code>.
      </div>

      <div class="segmented" role="tablist">
        <button
          type="button"
          class={`segmented-btn ${mode.value === 'inspect' ? 'active' : ''}`}
          onClick$={() => {
            mode.value = 'inspect';
          }}
        >
          Inspect (Unverified)
        </button>
        <button
          type="button"
          class={`segmented-btn ${mode.value === 'verify' ? 'active' : ''}`}
          onClick$={() => {
            mode.value = 'verify';
          }}
        >
          Verify Signature &amp; Claims
        </button>
      </div>

      <div>
        <label class="field-label" for="jwt-token-input">
          JWT Token (<code>header.payload.signature</code>)
        </label>
        <textarea
          id="jwt-token-input"
          class="text-area mono"
          placeholder="eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9..."
          value={token.value}
          onInput$={(_, el) => {
            token.value = el.value;
            parseToken$(el.value);
          }}
        />
      </div>

      {errorMsg.value && <StatusBanner kind="error" message={errorMsg.value} />}

      {inspected.value && (
        <div class="tool-stack">
          {inspected.value.isUnsecuredNone && (
            <div class="verdict-banner mismatch">
              UNSECURED TOKEN (alg=&quot;none&quot;): This token has NO cryptographic signature.
            </div>
          )}

          {inspected.value.hasRemoteKeyUrls.length > 0 && (
            <div class="finding-item high">
              <div class="finding-title">Remote Key Header Present (Blocked)</div>
              <div class="finding-detail">
                {inspected.value.hasRemoteKeyUrls.join(' · ')} — Goblect ignores remote key URLs to
                prevent SSRF &amp; key-spoofing.
              </div>
            </div>
          )}

          {mode.value === 'verify' && (
            <div class="advanced-panel">
              <div class="controls-grid">
                <div>
                  <label class="field-label" for="jwt-key-type">
                    Verification Key Type
                  </label>
                  <select
                    id="jwt-key-type"
                    class="select-input"
                    value={keyType.value}
                    onChange$={(_, el) => {
                      keyType.value = el.value as 'secret' | 'pem' | 'jwk';
                    }}
                  >
                    <option value="pem">SPKI Public Key (PEM · RS256/PS256/ES256/EdDSA)</option>
                    <option value="jwk">Public / Symmetric JWK JSON</option>
                    <option value="secret">HMAC Shared Secret (UTF-8 · HS256/384/512)</option>
                  </select>
                </div>
                <div>
                  <label class="field-label" for="jwt-iss">
                    Expected Issuer (iss, optional)
                  </label>
                  <input
                    id="jwt-iss"
                    type="text"
                    class="text-input mono"
                    value={expectedIssuer.value}
                    onInput$={(_, el) => {
                      expectedIssuer.value = el.value;
                    }}
                  />
                </div>
                <div>
                  <label class="field-label" for="jwt-aud">
                    Expected Audience (aud, optional)
                  </label>
                  <input
                    id="jwt-aud"
                    type="text"
                    class="text-input mono"
                    value={expectedAudience.value}
                    onInput$={(_, el) => {
                      expectedAudience.value = el.value;
                    }}
                  />
                </div>
              </div>

              <div>
                <label class="field-label" for="jwt-key-mat">
                  Verification Key Material
                </label>
                <textarea
                  id="jwt-key-mat"
                  class="text-area mono"
                  placeholder={
                    keyType.value === 'pem'
                      ? '-----BEGIN PUBLIC KEY-----...'
                      : keyType.value === 'jwk'
                        ? '{"kty":"OKP","crv":"Ed25519","x":"..."}'
                        : 'Enter HMAC secret...'
                  }
                  value={keyMaterial.value}
                  onInput$={(_, el) => {
                    keyMaterial.value = el.value;
                  }}
                />
              </div>

              <button type="button" class="action-btn" onClick$={runVerify$}>
                Verify Signature Strictly
              </button>

              {verifyResult.value && (
                <div class={`verdict-banner ${verifyResult.value.valid ? 'match' : 'mismatch'}`}>
                  {verifyResult.value.reason}
                </div>
              )}
            </div>
          )}

          <div class="tool-stack">
            <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
              <span class="field-label" style={{ margin: 0 }}>
                Decoded Header (alg: {inspected.value.alg})
              </span>
              <CopyButton value={JSON.stringify(inspected.value.header, null, 2)} compact />
            </div>
            <div class="code-block-box">
              {JSON.stringify(inspected.value.header, null, 2)}
            </div>

            <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
              <span class="field-label" style={{ margin: 0 }}>
                Decoded Payload Claims
              </span>
              <CopyButton value={JSON.stringify(inspected.value.payload, null, 2)} compact />
            </div>
            <div class="code-block-box">
              {JSON.stringify(inspected.value.payload, null, 2)}
            </div>

            {inspected.value.timeClaims.length > 0 && (
              <table class="info-table">
                <thead>
                  <tr>
                    <th>Claim</th>
                    <th>UTC Timestamp</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {inspected.value.timeClaims.map((tc) => (
                    <tr key={tc.claim}>
                      <td>{tc.claim}</td>
                      <td>{tc.iso}</td>
                      <td>{tc.status || 'Issued'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
});
