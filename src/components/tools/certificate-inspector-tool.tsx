import { $, component$, useSignal } from '@builder.io/qwik';
import { UploadIcon } from '../icons/icons';
import { CopyButton, StatusBanner } from '../ui/shared';
import {
  convertKeyFormat,
  inspectX509Certificate,
  verifyX509ChainOffline,
  type ParsedX509Report,
  type X509ChainReport,
} from '../../lib/certificates';

export const CertificateInspectorTool = component$(() => {
  const tab = useSignal<'cert' | 'chain' | 'convert'>('cert');

  const certInput = useSignal('');
  const certReport = useSignal<ParsedX509Report | null>(null);

  const chainInput = useSignal('');
  const chainReport = useSignal<X509ChainReport | null>(null);

  const keyInput = useSignal('');
  const keyAlg = useSignal<
    'Ed25519' | 'X25519' | 'ECDSA-P256' | 'ECDSA-P384' | 'RSA-OAEP-256' | 'RSA-PSS-256'
  >('Ed25519');
  const converted = useSignal<{
    pem: string;
    derBase64: string;
    derHex: string;
    jwk: string;
    keyType: 'public' | 'private';
  } | null>(null);

  const statusKind = useSignal<'idle' | 'processing' | 'done' | 'error'>('idle');
  const statusText = useSignal(
    'Paste a PEM certificate / chain or upload DER bytes to inspect & verify locally.'
  );

  const runInspectCert$ = $(async (source: string | Uint8Array) => {
    statusKind.value = 'processing';
    statusText.value = 'Parsing X.509 ASN.1 certificate via @peculiar/x509...';
    try {
      const rep = await inspectX509Certificate(source);
      certReport.value = rep;
      statusKind.value = 'done';
      statusText.value = `Parsed X.509 certificate (${rep.validityStatus}).`;
    } catch (err) {
      certReport.value = null;
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Certificate parse failed.';
    }
  });

  const runVerifyChain$ = $(async () => {
    statusKind.value = 'processing';
    statusText.value = 'Verifying certificate chain signatures locally...';
    try {
      const rep = await verifyX509ChainOffline(chainInput.value);
      chainReport.value = rep;
      statusKind.value = 'done';
      statusText.value = `Checked ${rep.certificateCount} certificate(s) in chain.`;
    } catch (err) {
      chainReport.value = null;
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Chain verification failed.';
    }
  });

  const runConvertKey$ = $(async () => {
    try {
      converted.value = await convertKeyFormat(keyInput.value, keyAlg.value);
      statusKind.value = 'done';
      statusText.value = `Converted ${converted.value.keyType} key across PEM, DER, and JWK.`;
    } catch (err) {
      converted.value = null;
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Key conversion failed.';
    }
  });

  return (
    <div class="tool-stack">
      <div class="segmented" role="tablist">
        <button
          type="button"
          class={`segmented-btn ${tab.value === 'cert' ? 'active' : ''}`}
          onClick$={() => {
            tab.value = 'cert';
          }}
        >
          Inspect X.509 Cert
        </button>
        <button
          type="button"
          class={`segmented-btn ${tab.value === 'chain' ? 'active' : ''}`}
          onClick$={() => {
            tab.value = 'chain';
          }}
        >
          Verify PEM Chain
        </button>
        <button
          type="button"
          class={`segmented-btn ${tab.value === 'convert' ? 'active' : ''}`}
          onClick$={() => {
            tab.value = 'convert';
          }}
        >
          PEM / DER / JWK Converter
        </button>
      </div>

      {tab.value === 'cert' && (
        <div class="tool-stack">
          <div class="tool-notice">
            Parses certificate structure and checks validity timestamps locally. Note: Offline
            inspection does NOT query live OCSP/CRL revocation servers or OS trust stores.
          </div>

          <div class="drop-zone">
            <div class="dz-title">Upload .pem, .crt, or .cer binary DER file</div>
            <label class="file-select-btn" style={{ marginTop: '10px' }}>
              <UploadIcon />
              <span>Choose Certificate File</span>
              <input
                type="file"
                accept=".pem,.crt,.cer,.der"
                class="hidden"
                onChange$={(_, el) => {
                  const f = el.files?.[0];
                  if (f) {
                    f.arrayBuffer().then((b) => runInspectCert$(new Uint8Array(b)));
                  }
                }}
              />
            </label>
          </div>

          <div>
            <label class="field-label" for="x509-pem-input">
              Or Paste PEM / Base64 X.509 Certificate
            </label>
            <textarea
              id="x509-pem-input"
              class="text-area mono"
              placeholder="-----BEGIN CERTIFICATE-----..."
              value={certInput.value}
              onInput$={(_, el) => {
                certInput.value = el.value;
              }}
            />
          </div>

          <button
            type="button"
            class="action-btn"
            disabled={!certInput.value.trim()}
            onClick$={() => runInspectCert$(certInput.value)}
          >
            Inspect PEM Certificate
          </button>

          {certReport.value && (
            <div class="tool-stack">
              <div
                class={`verdict-banner ${
                  certReport.value.validityStatus === 'Valid Time Window' ? 'match' : 'mismatch'
                }`}
              >
                Time Window Status: {certReport.value.validityStatus}
              </div>

              <div class="gob-meta-card">
                <div class="gob-meta-row">
                  <span class="gob-meta-key">Subject</span>
                  <span class="gob-meta-val">{certReport.value.subject}</span>
                </div>
                <div class="gob-meta-row">
                  <span class="gob-meta-key">Issuer</span>
                  <span class="gob-meta-val">{certReport.value.issuer}</span>
                </div>
                <div class="gob-meta-row">
                  <span class="gob-meta-key">Serial Number</span>
                  <span class="gob-meta-val">{certReport.value.serialNumber}</span>
                </div>
                <div class="gob-meta-row">
                  <span class="gob-meta-key">Valid From</span>
                  <span class="gob-meta-val">{certReport.value.notBefore}</span>
                </div>
                <div class="gob-meta-row">
                  <span class="gob-meta-key">Valid Until</span>
                  <span class="gob-meta-val">{certReport.value.notAfter}</span>
                </div>
                <div class="gob-meta-row">
                  <span class="gob-meta-key">Signature Algorithm</span>
                  <span class="gob-meta-val">{certReport.value.signatureAlgorithm}</span>
                </div>
                <div class="gob-meta-row">
                  <span class="gob-meta-key">SHA-256 Thumbprint</span>
                  <span class="gob-meta-val">{certReport.value.sha256Fingerprint}</span>
                </div>
                {certReport.value.sanEntries.length > 0 && (
                  <div class="gob-meta-row">
                    <span class="gob-meta-key">Subject Alt Names</span>
                    <span class="gob-meta-val">{certReport.value.sanEntries.join(', ')}</span>
                  </div>
                )}
                {certReport.value.keyUsages.length > 0 && (
                  <div class="gob-meta-row">
                    <span class="gob-meta-key">Key Usage Extensions</span>
                    <span class="gob-meta-val">{certReport.value.keyUsages.join(', ')}</span>
                  </div>
                )}
                {certReport.value.isCa !== null && (
                  <div class="gob-meta-row">
                    <span class="gob-meta-key">Basic Constraints CA</span>
                    <span class="gob-meta-val">{certReport.value.isCa ? 'Yes (CA=true)' : 'No'}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {tab.value === 'chain' && (
        <div class="tool-stack">
          <div class="tool-notice">
            Verifies cryptographic parent-to-child signatures, Subject/Issuer DN links, CA Basic
            Constraints, and validity timestamps across a pasted PEM bundle (Leaf &rarr; Intermediate
            &rarr; Root) completely offline.
          </div>
          <div>
            <label class="field-label" for="x509-chain-input">
              Paste Ordered PEM Certificate Chain
            </label>
            <textarea
              id="x509-chain-input"
              class="text-area mono"
              placeholder={'-----BEGIN CERTIFICATE-----\n(Leaf)\n-----END CERTIFICATE-----\n-----BEGIN CERTIFICATE-----\n(Intermediate/Root)\n-----END CERTIFICATE-----'}
              value={chainInput.value}
              onInput$={(_, el) => {
                chainInput.value = el.value;
              }}
            />
          </div>
          <button
            type="button"
            class="action-btn"
            disabled={!chainInput.value.trim()}
            onClick$={runVerifyChain$}
          >
            Verify Signatures &amp; Chain Links
          </button>

          {chainReport.value && (
            <div class="tool-stack">
              <div
                class={`verdict-banner ${
                  chainReport.value.allSignaturesValid && chainReport.value.allDatesValid
                    ? 'match'
                    : 'mismatch'
                }`}
              >
                {chainReport.value.allSignaturesValid && chainReport.value.allDatesValid
                  ? `CHAIN VERIFIED (${chainReport.value.certificateCount} certificates, all signatures & dates valid).`
                  : 'CHAIN ISSUE DETECTED — inspect link verdicts below.'}
              </div>

              <div class="findings-list">
                {chainReport.value.links.map((link) => (
                  <div
                    key={`${link.index}-${link.subject}`}
                    class={`finding-item ${
                      !link.signatureVerified || link.validityStatus !== 'Valid Time Window'
                        ? 'high'
                        : ''
                    }`}
                  >
                    <div class="finding-title">
                      #{link.index + 1} · {link.subject} ({link.validityStatus})
                    </div>
                    <div class="finding-detail">
                      Issuer: {link.issuer}
                      {'\n'}
                      {link.detail}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab.value === 'convert' && (
        <div class="tool-stack">
          <div>
            <label class="field-label" for="conv-alg">
              Key Algorithm
            </label>
            <select
              id="conv-alg"
              class="select-input"
              value={keyAlg.value}
              onChange$={(_, el) => {
                keyAlg.value = el.value as typeof keyAlg.value;
              }}
            >
              <option value="Ed25519">Ed25519</option>
              <option value="X25519">X25519</option>
              <option value="ECDSA-P256">ECDSA P-256</option>
              <option value="ECDSA-P384">ECDSA P-384</option>
              <option value="RSA-OAEP-256">RSA-OAEP SHA-256</option>
              <option value="RSA-PSS-256">RSA-PSS SHA-256</option>
            </select>
          </div>
          <div>
            <label class="field-label" for="conv-input">
              Paste SPKI/PKCS#8 PEM or JWK JSON
            </label>
            <textarea
              id="conv-input"
              class="text-area mono"
              value={keyInput.value}
              onInput$={(_, el) => {
                keyInput.value = el.value;
              }}
            />
          </div>
          <button type="button" class="action-btn" onClick$={runConvertKey$}>
            Convert Across Formats
          </button>

          {converted.value && (
            <div class="tool-stack">
              <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
                <span class="field-label" style={{ margin: 0 }}>
                  PEM ({converted.value.keyType})
                </span>
                <CopyButton value={converted.value.pem} compact />
              </div>
              <div class="code-block-box">{converted.value.pem}</div>

              <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
                <span class="field-label" style={{ margin: 0 }}>
                  JWK JSON
                </span>
                <CopyButton value={converted.value.jwk} compact />
              </div>
              <div class="code-block-box">{converted.value.jwk}</div>

              <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
                <span class="field-label" style={{ margin: 0 }}>
                  DER Hex
                </span>
                <CopyButton value={converted.value.derHex} compact />
              </div>
              <div class="code-block-box">{converted.value.derHex}</div>
            </div>
          )}
        </div>
      )}

      <StatusBanner kind={statusKind.value} message={statusText.value} />
    </div>
  );
});
