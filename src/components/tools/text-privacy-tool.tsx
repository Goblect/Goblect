import { $, component$, useSignal } from '@builder.io/qwik';
import { EyeIcon, EyeOffIcon } from '../icons/icons';
import { CopyButton, StatusBanner } from '../ui/shared';
import {
  detectMixedScriptTokens,
  inspectInvisibleCharacters,
  redactTextPiiAndSecrets,
  sanitizeUnicodeText,
  scanSecretCandidates,
  type InvisibleCharFinding,
  type MixedScriptToken,
  type SecretCandidate,
} from '../../lib/text-privacy';

type TextTab = 'unicode' | 'secrets' | 'redact';

export const TextPrivacyTool = component$(() => {
  const tab = useSignal<TextTab>('unicode');
  const input = useSignal('');

  const invisibleFindings = useSignal<InvisibleCharFinding[]>([]);
  const mixedTokens = useSignal<MixedScriptToken[]>([]);
  const normForm = useSignal<'NFC' | 'NFKC' | 'none'>('NFKC');
  const sanitizedOut = useSignal('');

  const secretMatches = useSignal<SecretCandidate[]>([]);
  const revealSecrets = useSignal(false);

  const redactEmails = useSignal(true);
  const redactPhones = useSignal(true);
  const redactIps = useSignal(true);
  const redactCards = useSignal(true);
  const redactSecrets = useSignal(true);
  const replacementTag = useSignal('[REDACTED]');
  const redactedOut = useSignal('');
  const redactedCount = useSignal(0);

  const runAll$ = $((text: string) => {
    invisibleFindings.value = inspectInvisibleCharacters(text);
    mixedTokens.value = detectMixedScriptTokens(text);
    sanitizedOut.value = sanitizeUnicodeText(text, {
      stripInvisible: true,
      stripBidi: true,
      normalize: normForm.value,
      trimTrailingSpaces: true,
    });
    secretMatches.value = scanSecretCandidates(text);
    const red = redactTextPiiAndSecrets(text, {
      emails: redactEmails.value,
      phones: redactPhones.value,
      ips: redactIps.value,
      creditCards: redactCards.value,
      secretTokens: redactSecrets.value,
      replacement: replacementTag.value,
    });
    redactedOut.value = red.redacted;
    redactedCount.value = red.replacementCount;
  });

  return (
    <div class="tool-stack">
      <div class="segmented" role="tablist">
        <button
          type="button"
          class={`segmented-btn ${tab.value === 'unicode' ? 'active' : ''}`}
          onClick$={() => {
            tab.value = 'unicode';
          }}
        >
          Unicode / Zero-Width / Bidi
        </button>
        <button
          type="button"
          class={`segmented-btn ${tab.value === 'secrets' ? 'active' : ''}`}
          onClick$={() => {
            tab.value = 'secrets';
          }}
        >
          Secret Candidate Scan
        </button>
        <button
          type="button"
          class={`segmented-btn ${tab.value === 'redact' ? 'active' : ''}`}
          onClick$={() => {
            tab.value = 'redact';
          }}
        >
          PII Redactor
        </button>
      </div>

      <div>
        <label class="field-label" for="text-priv-input">
          Paste Text, Logs, Code, or Identifiers (Processed 100% in RAM)
        </label>
        <textarea
          id="text-priv-input"
          class="text-area mono"
          placeholder="Paste text to inspect for hidden characters, mixed-script spoofs, API key patterns, or PII..."
          value={input.value}
          onInput$={(_, el) => {
            input.value = el.value;
            runAll$(el.value);
          }}
        />
      </div>

      {tab.value === 'unicode' && (
        <div class="tool-stack">
          <div class="stats-grid">
            <div class="stat-box">
              <div class="stat-label">Hidden / Bidi Code Points</div>
              <div class="stat-value">{invisibleFindings.value.length}</div>
            </div>
            <div class="stat-box">
              <div class="stat-label">Mixed-Script Homoglyph Tokens</div>
              <div class="stat-value">{mixedTokens.value.length}</div>
            </div>
          </div>

          {invisibleFindings.value.length > 0 && (
            <div class="findings-list">
              {invisibleFindings.value.slice(0, 50).map((f) => (
                <div
                  key={`${f.index}-${f.codePointHex}`}
                  class={`finding-item ${f.isBidi ? 'high' : 'medium'}`}
                >
                  <div class="finding-title">
                    {f.codePointHex} — {f.name} (offset {f.index})
                  </div>
                </div>
              ))}
            </div>
          )}

          {mixedTokens.value.length > 0 && (
            <div class="findings-list">
              {mixedTokens.value.slice(0, 30).map((t) => (
                <div key={`${t.index}-${t.token}`} class="finding-item high">
                  <div class="finding-title">
                    Mixed-Script Token &ldquo;{t.token}&rdquo; ({t.scripts.join(' + ')})
                  </div>
                  <div class="finding-detail">At offset {t.index}</div>
                </div>
              ))}
            </div>
          )}

          <div class="controls-grid">
            <div>
              <label class="field-label" for="norm-form">
                Unicode Normalization Form
              </label>
              <select
                id="norm-form"
                class="select-input"
                value={normForm.value}
                onChange$={(_, el) => {
                  normForm.value = el.value as 'NFC' | 'NFKC' | 'none';
                  runAll$(input.value);
                }}
              >
                <option value="NFKC">NFKC (Compatibility Canonical — exposes lookalikes)</option>
                <option value="NFC">NFC (Canonical Composition)</option>
                <option value="none">No normalization (strip hidden only)</option>
              </select>
            </div>
          </div>

          {input.value && (
            <div class="tool-stack">
              <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
                <span class="field-label" style={{ margin: 0 }}>
                  Sanitized Clean Text Output
                </span>
                <CopyButton value={sanitizedOut.value} label="Copy Sanitized Text" />
              </div>
              <div class="code-block-box">{sanitizedOut.value}</div>
            </div>
          )}
        </div>
      )}

      {tab.value === 'secrets' && (
        <div class="tool-stack">
          <div class="tool-notice">
            Heuristic local regex scan (AWS keys, GitHub/Stripe/Slack tokens, PEM private keys,
            JWTs, Bearer secrets). Heuristic detection highlights common patterns — it cannot
            prove text is free of custom credentials.
          </div>

          <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
            <StatusBanner
              kind={secretMatches.value.length > 0 ? 'warn' : 'idle'}
              message={`${secretMatches.value.length} candidate secret pattern(s) matched.`}
            />
            <button
              type="button"
              class="secondary-btn"
              onClick$={() => {
                revealSecrets.value = !revealSecrets.value;
              }}
            >
              {revealSecrets.value ? <EyeOffIcon /> : <EyeIcon />}
              <span>{revealSecrets.value ? 'Mask Matches' : 'Reveal Matches'}</span>
            </button>
          </div>

          {secretMatches.value.length > 0 && (
            <div class="findings-list">
              {secretMatches.value.map((s) => (
                <div key={s.id} class="finding-item high">
                  <div class="finding-title">
                    {s.kind} (offset {s.index})
                  </div>
                  <div class="finding-detail mono">
                    {revealSecrets.value ? s.rawValue : s.maskedValue}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab.value === 'redact' && (
        <div class="tool-stack">
          <div class="controls-grid">
            <label class="toggle-tile">
              <input
                type="checkbox"
                checked={redactEmails.value}
                onChange$={(_, el) => {
                  redactEmails.value = el.checked;
                  runAll$(input.value);
                }}
              />
              <span>Email Addresses</span>
            </label>
            <label class="toggle-tile">
              <input
                type="checkbox"
                checked={redactPhones.value}
                onChange$={(_, el) => {
                  redactPhones.value = el.checked;
                  runAll$(input.value);
                }}
              />
              <span>Phone Numbers</span>
            </label>
            <label class="toggle-tile">
              <input
                type="checkbox"
                checked={redactIps.value}
                onChange$={(_, el) => {
                  redactIps.value = el.checked;
                  runAll$(input.value);
                }}
              />
              <span>IPv4 Addresses</span>
            </label>
            <label class="toggle-tile">
              <input
                type="checkbox"
                checked={redactCards.value}
                onChange$={(_, el) => {
                  redactCards.value = el.checked;
                  runAll$(input.value);
                }}
              />
              <span>Payment Cards (Luhn)</span>
            </label>
            <label class="toggle-tile">
              <input
                type="checkbox"
                checked={redactSecrets.value}
                onChange$={(_, el) => {
                  redactSecrets.value = el.checked;
                  runAll$(input.value);
                }}
              />
              <span>API Keys / Tokens / JWTs</span>
            </label>
            <div>
              <label class="field-label" for="redact-tag">
                Replacement Marker
              </label>
              <input
                id="redact-tag"
                type="text"
                class="text-input mono"
                value={replacementTag.value}
                onInput$={(_, el) => {
                  replacementTag.value = el.value;
                  runAll$(input.value);
                }}
              />
            </div>
          </div>

          {input.value && (
            <div class="tool-stack">
              <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
                <span class="field-label" style={{ margin: 0 }}>
                  Redacted Output ({redactedCount.value} replacement{redactedCount.value === 1 ? '' : 's'})
                </span>
                <CopyButton value={redactedOut.value} label="Copy Redacted Text" />
              </div>
              <div class="code-block-box">{redactedOut.value}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
});
