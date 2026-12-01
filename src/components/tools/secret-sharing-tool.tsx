import { $, component$, useSignal } from '@builder.io/qwik';
import { CopyButton, StatusBanner } from '../ui/shared';
import {
  recoverSecretFromShares,
  splitSecretIntoShares,
} from '../../lib/secret-sharing';

export const SecretSharingTool = component$(() => {
  const mode = useSignal<'split' | 'recover'>('split');

  const secretText = useSignal('');
  const totalShares = useSignal(5);
  const threshold = useSignal(3);
  const generatedTokens = useSignal<string[]>([]);

  const recoveryInput = useSignal('');
  const recoveredText = useSignal('');
  const statusKind = useSignal<'idle' | 'processing' | 'done' | 'error'>('idle');
  const statusText = useSignal('Split a secret into N recovery shares requiring K to rebuild.');

  const runSplit$ = $(async () => {
    try {
      const bytes = new TextEncoder().encode(secretText.value);
      const shares = await splitSecretIntoShares(bytes, totalShares.value, threshold.value);
      generatedTokens.value = shares.map((s) => s.token);
      statusKind.value = 'done';
      statusText.value = `Split secret into ${shares.length} shares (threshold K = ${threshold.value}).`;
    } catch (err) {
      generatedTokens.value = [];
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Split failed.';
    }
  });

  const runRecover$ = $(async () => {
    try {
      const lines = recoveryInput.value.split('\n');
      const res = await recoverSecretFromShares(lines);
      recoveredText.value = new TextDecoder('utf-8', { fatal: false }).decode(res.recoveredBytes);
      statusKind.value = 'done';
      statusText.value = `Recovered original secret using ${res.usedCount} unique shares.`;
    } catch (err) {
      recoveredText.value = '';
      statusKind.value = 'error';
      statusText.value = err instanceof Error ? err.message : 'Recovery failed.';
    }
  });

  return (
    <div class="tool-stack">
      <div class="tool-notice">
        Uses Shamir&apos;s Secret Sharing over GF(256). Anyone holding fewer than{' '}
        <strong>K</strong> shares learns zero information about the secret. Duplicate, malformed, or
        below-threshold sets are explicitly rejected.
      </div>

      <div class="segmented" role="tablist">
        <button
          type="button"
          class={`segmented-btn ${mode.value === 'split' ? 'active' : ''}`}
          onClick$={() => {
            mode.value = 'split';
          }}
        >
          Split Secret into Shares
        </button>
        <button
          type="button"
          class={`segmented-btn ${mode.value === 'recover' ? 'active' : ''}`}
          onClick$={() => {
            mode.value = 'recover';
          }}
        >
          Reconstruct Secret from Shares
        </button>
      </div>

      {mode.value === 'split' ? (
        <div class="tool-stack">
          <div>
            <label class="field-label" for="sss-secret">
              Secret Phrase, Recovery Seed, or Text (up to 64 KiB)
            </label>
            <textarea
              id="sss-secret"
              class="text-area mono"
              placeholder="Enter secret to split..."
              value={secretText.value}
              onInput$={(_, el) => {
                secretText.value = el.value;
              }}
            />
          </div>

          <div class="controls-grid">
            <div>
              <label class="field-label" for="sss-total">
                Total Shares N (2–20 in UI)
              </label>
              <input
                id="sss-total"
                type="number"
                min="2"
                max="20"
                class="text-input mono"
                value={totalShares.value}
                onInput$={(_, el) => {
                  totalShares.value = Math.max(2, Math.min(20, Number(el.value) || 5));
                  if (threshold.value > totalShares.value) threshold.value = totalShares.value;
                }}
              />
            </div>
            <div>
              <label class="field-label" for="sss-k">
                Required Threshold K (2–{totalShares.value})
              </label>
              <input
                id="sss-k"
                type="number"
                min="2"
                max={totalShares.value}
                class="text-input mono"
                value={threshold.value}
                onInput$={(_, el) => {
                  threshold.value = Math.max(
                    2,
                    Math.min(totalShares.value, Number(el.value) || 3)
                  );
                }}
              />
            </div>
          </div>

          <div class="tool-btn-row">
            <button type="button" class="action-btn" onClick$={runSplit$}>
              Split Into {totalShares.value} Shares (Need {threshold.value})
            </button>
            {(secretText.value || generatedTokens.value.length > 0) && (
              <button
                type="button"
                class="reset-btn"
                onClick$={() => {
                  secretText.value = '';
                  generatedTokens.value = [];
                  recoveryInput.value = '';
                  recoveredText.value = '';
                  statusKind.value = 'idle';
                  statusText.value = 'Cleared secret and share tokens from memory.';
                }}
              >
                Wipe Shares
              </button>
            )}
          </div>

          {generatedTokens.value.length > 0 && (
            <div class="tool-stack">
              <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
                <span class="field-label" style={{ margin: 0 }}>
                  Generated Shares (Store Each in a Separate Location)
                </span>
                <CopyButton value={generatedTokens.value.join('\n')} label="Copy All Shares" />
              </div>
              <div class="hash-list">
                {generatedTokens.value.map((tok, i) => (
                  <div key={tok} class="hash-row">
                    <div class="hash-row-top">
                      <span class="hash-algo">Share #{i + 1}</span>
                      <CopyButton value={tok} compact />
                    </div>
                    <div class="hash-digest">{tok}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div class="tool-stack">
          <div>
            <label class="field-label" for="sss-recover-in">
              Paste K or more <code>gobshare1:...</code> Shares (One per line)
            </label>
            <textarea
              id="sss-recover-in"
              class="text-area mono"
              placeholder={'gobshare1:1:5:3:...\ngobshare1:3:5:3:...\ngobshare1:4:5:3:...'}
              value={recoveryInput.value}
              onInput$={(_, el) => {
                recoveryInput.value = el.value;
              }}
            />
          </div>

          <button type="button" class="action-btn" onClick$={runRecover$}>
            Reconstruct Secret
          </button>

          {recoveredText.value && (
            <div class="tool-stack">
              <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
                <span class="field-label" style={{ margin: 0 }}>
                  Reconstructed Secret
                </span>
                <CopyButton value={recoveredText.value} label="Copy Secret" />
              </div>
              <div class="code-block-box">{recoveredText.value}</div>
            </div>
          )}
        </div>
      )}

      <StatusBanner kind={statusKind.value} message={statusText.value} />
    </div>
  );
});
