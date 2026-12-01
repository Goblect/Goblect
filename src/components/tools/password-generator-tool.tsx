import { $, component$, useSignal } from '@builder.io/qwik';
import { RefreshIcon } from '../icons/icons';
import { CopyButton, StatusBanner } from '../ui/shared';
import {
  generatePassword,
  type GeneratorMode,
} from '../../lib/password';

export const PasswordGeneratorTool = component$(() => {
  const mode = useSignal<GeneratorMode>('random');
  const length = useSignal(20);
  const uppercase = useSignal(true);
  const lowercase = useSignal(true);
  const numbers = useSignal(true);
  const symbols = useSignal(true);
  const excludeAmbiguous = useSignal(true);
  const customCharset = useSignal('ABCDEFGHJKLMNPQRSTUVWXYZ23456789');

  const wordCount = useSignal(5);
  const separator = useSignal('-');
  const capitalizeWords = useSignal(true);
  const includeNumberInPhrase = useSignal(false);

  const pinLength = useSignal(6);
  const backupCount = useSignal(8);
  const backupGroups = useSignal(2);

  const output = useSignal('');
  const entropyBits = useSignal(0);
  const poolSize = useSignal(0);
  const formulaNote = useSignal('');
  const errorMsg = useSignal('');

  const regenerate$ = $(() => {
    try {
      const effectiveLen = mode.value === 'pin' ? pinLength.value : length.value;
      const res = generatePassword({
        mode: mode.value,
        length: effectiveLen,
        uppercase: uppercase.value,
        lowercase: lowercase.value,
        numbers: numbers.value,
        symbols: symbols.value,
        excludeAmbiguous: excludeAmbiguous.value,
        excludedChars: '',
        customCharset: customCharset.value,
        wordCount: wordCount.value,
        separator: separator.value,
        capitalizeWords: capitalizeWords.value,
        includeNumberInPhrase: includeNumberInPhrase.value,
        backupCodeCount: backupCount.value,
        backupCodeGroups: backupGroups.value,
      });
      output.value = res.password;
      entropyBits.value = res.entropyBits;
      poolSize.value = res.characterPool;
      formulaNote.value = res.formulaNote;
      errorMsg.value = '';
    } catch (err) {
      errorMsg.value = err instanceof Error ? err.message : 'Generation failed.';
    }
  });

  return (
    <div class="tool-stack">
      <div class="segmented" role="tablist" aria-label="Generator mode">
        {(
          [
            ['random', 'Random'],
            ['passphrase', 'Passphrase'],
            ['pin', 'PIN'],
            ['backup-codes', 'Backup Codes'],
            ['custom', 'Custom Set'],
          ] as Array<[GeneratorMode, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            class={`segmented-btn ${mode.value === id ? 'active' : ''}`}
            onClick$={() => {
              mode.value = id;
              regenerate$();
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {output.value ? (
        <div class="generated-box">
          <div
            class="generated-value"
            style={{ whiteSpace: mode.value === 'backup-codes' ? 'pre-wrap' : undefined }}
          >
            {output.value}
          </div>
          <CopyButton value={output.value} compact />
        </div>
      ) : (
        <div class="tool-notice">
          Configure options below and click <strong>Generate</strong> to create a high-entropy secret
          using rejection-sampled CSPRNG (<code>crypto.getRandomValues</code>).
        </div>
      )}

      {mode.value === 'random' && (
        <div class="tool-stack">
          <div class="range-row">
            <div class="range-head">
              <span>Password Length</span>
              <span class="range-val">{length.value} characters</span>
            </div>
            <input
              type="range"
              min="8"
              max="128"
              value={length.value}
              class="range-input"
              onInput$={(_, el) => {
                length.value = Number(el.value);
              }}
            />
          </div>
          <div class="controls-grid">
            <label class="toggle-tile">
              <input
                type="checkbox"
                checked={uppercase.value}
                onChange$={(_, el) => {
                  uppercase.value = el.checked;
                }}
              />
              <span>Uppercase (A-Z)</span>
            </label>
            <label class="toggle-tile">
              <input
                type="checkbox"
                checked={lowercase.value}
                onChange$={(_, el) => {
                  lowercase.value = el.checked;
                }}
              />
              <span>Lowercase (a-z)</span>
            </label>
            <label class="toggle-tile">
              <input
                type="checkbox"
                checked={numbers.value}
                onChange$={(_, el) => {
                  numbers.value = el.checked;
                }}
              />
              <span>Digits (0-9)</span>
            </label>
            <label class="toggle-tile">
              <input
                type="checkbox"
                checked={symbols.value}
                onChange$={(_, el) => {
                  symbols.value = el.checked;
                }}
              />
              <span>Symbols (!@#...)</span>
            </label>
            <label class="toggle-tile">
              <input
                type="checkbox"
                checked={excludeAmbiguous.value}
                onChange$={(_, el) => {
                  excludeAmbiguous.value = el.checked;
                }}
              />
              <span>Exclude Ambiguous (Il1O0)</span>
            </label>
          </div>
        </div>
      )}

      {mode.value === 'passphrase' && (
        <div class="tool-stack">
          <div class="range-row">
            <div class="range-head">
              <span>Word Count (512-word list, 9 bits/word)</span>
              <span class="range-val">{wordCount.value} words</span>
            </div>
            <input
              type="range"
              min="3"
              max="12"
              value={wordCount.value}
              class="range-input"
              onInput$={(_, el) => {
                wordCount.value = Number(el.value);
              }}
            />
          </div>
          <div class="controls-grid">
            <div>
              <label class="field-label" for="pw-sep">
                Separator
              </label>
              <input
                id="pw-sep"
                type="text"
                maxLength={3}
                class="text-input mono"
                value={separator.value}
                onInput$={(_, el) => {
                  separator.value = el.value;
                }}
              />
            </div>
            <label class="toggle-tile">
              <input
                type="checkbox"
                checked={capitalizeWords.value}
                onChange$={(_, el) => {
                  capitalizeWords.value = el.checked;
                }}
              />
              <span>Capitalize Words</span>
            </label>
            <label class="toggle-tile">
              <input
                type="checkbox"
                checked={includeNumberInPhrase.value}
                onChange$={(_, el) => {
                  includeNumberInPhrase.value = el.checked;
                }}
              />
              <span>Append Random Digit Pair</span>
            </label>
          </div>
        </div>
      )}

      {mode.value === 'pin' && (
        <div class="range-row">
          <div class="range-head">
            <span>PIN Length</span>
            <span class="range-val">{pinLength.value} digits</span>
          </div>
          <input
            type="range"
            min="4"
            max="16"
            value={pinLength.value}
            class="range-input"
            onInput$={(_, el) => {
              pinLength.value = Number(el.value);
            }}
          />
        </div>
      )}

      {mode.value === 'backup-codes' && (
        <div class="controls-grid">
          <div>
            <label class="field-label" for="backup-count">
              Number of Recovery Codes
            </label>
            <input
              id="backup-count"
              type="number"
              min="4"
              max="20"
              class="text-input mono"
              value={backupCount.value}
              onInput$={(_, el) => {
                backupCount.value = Math.max(4, Math.min(20, Number(el.value) || 8));
              }}
            />
          </div>
          <div>
            <label class="field-label" for="backup-groups">
              4-Char Groups per Code
            </label>
            <input
              id="backup-groups"
              type="number"
              min="2"
              max="4"
              class="text-input mono"
              value={backupGroups.value}
              onInput$={(_, el) => {
                backupGroups.value = Math.max(2, Math.min(4, Number(el.value) || 2));
              }}
            />
          </div>
        </div>
      )}

      {mode.value === 'custom' && (
        <div class="tool-stack">
          <div>
            <label class="field-label" for="custom-charset">
              Custom Character Set (deduplicated automatically)
            </label>
            <input
              id="custom-charset"
              type="text"
              class="text-input mono"
              value={customCharset.value}
              onInput$={(_, el) => {
                customCharset.value = el.value;
              }}
            />
          </div>
          <div class="range-row">
            <div class="range-head">
              <span>Output Length</span>
              <span class="range-val">{length.value} characters</span>
            </div>
            <input
              type="range"
              min="6"
              max="128"
              value={length.value}
              class="range-input"
              onInput$={(_, el) => {
                length.value = Number(el.value);
              }}
            />
          </div>
        </div>
      )}

      <div class="tool-btn-row">
        <button type="button" class="action-btn" onClick$={regenerate$}>
          <RefreshIcon />
          <span>Generate</span>
        </button>
        {output.value && <CopyButton value={output.value} label="Copy Output" />}
      </div>

      {errorMsg.value && <StatusBanner kind="error" message={errorMsg.value} />}

      {output.value && (
        <div class="tool-stack">
          <div class="stats-grid">
            <div class="stat-box">
              <div class="stat-label">Estimated Entropy</div>
              <div class="stat-value">{entropyBits.value} bits</div>
            </div>
            <div class="stat-box">
              <div class="stat-label">Alphabet / Pool Size</div>
              <div class="stat-value">{poolSize.value}</div>
            </div>
          </div>
          <div class="tool-notice">Entropy model: {formulaNote.value}</div>
        </div>
      )}
    </div>
  );
});
