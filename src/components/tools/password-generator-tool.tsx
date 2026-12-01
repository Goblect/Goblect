import { $, component$, useSignal, useStore, useVisibleTask$ } from '@builder.io/qwik';
import { CheckIcon, CopyIcon, KeyIcon, RefreshIcon } from '../icons/icons';
import {
  generatePassword,
  type GeneratedPasswordResult,
  type PasswordGeneratorOptions,
} from '../../lib/password';

export const PasswordGeneratorTool = component$(() => {
  const opts = useStore<PasswordGeneratorOptions>({
    mode: 'random',
    length: 20,
    uppercase: true,
    lowercase: true,
    numbers: true,
    symbols: true,
    excludeAmbiguous: false,
    wordCount: 5,
    separator: '-',
    capitalizeWords: true,
    includeNumberInPhrase: true,
  });

  const current = useSignal<GeneratedPasswordResult>({
    password: '',
    entropyBits: 0,
    characterPool: 0,
  });
  const batch = useSignal<GeneratedPasswordResult[]>([]);
  const copiedIndex = useSignal<number | null>(null);

  const regenerate$ = $(() => {
    current.value = generatePassword({ ...opts });
    const list: GeneratedPasswordResult[] = [];
    for (let i = 0; i < 4; i++) {
      list.push(generatePassword({ ...opts }));
    }
    batch.value = list;
    copiedIndex.value = null;
  });

  useVisibleTask$(() => {
    current.value = generatePassword({ ...opts });
    const list: GeneratedPasswordResult[] = [];
    for (let i = 0; i < 4; i++) {
      list.push(generatePassword({ ...opts }));
    }
    batch.value = list;
  });

  const copyText$ = $(async (value: string, idx: number) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      copiedIndex.value = idx;
      setTimeout(() => {
        if (copiedIndex.value === idx) copiedIndex.value = null;
      }, 1800);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  });

  const strengthColor =
    current.value.entropyBits >= 95
      ? 'var(--brand)'
      : current.value.entropyBits >= 65
        ? 'var(--cyan)'
        : 'var(--warn)';

  return (
    <div class="card">
      <div class="tool-card-head">
        <div>
          <h2 class="tool-card-title">Password &amp; Passphrase Generator</h2>
          <p class="tool-card-sub">
            Unbiased cryptographic generation powered by <code>crypto.getRandomValues()</code>.
          </p>
        </div>
        <span class="local-badge">CSPRNG</span>
      </div>

      {/* Mode Switch */}
      <div class="segmented" role="tablist" aria-label="Password mode">
        <button
          type="button"
          role="tab"
          aria-selected={opts.mode === 'random'}
          class={{ 'segmented-btn': true, active: opts.mode === 'random' }}
          onClick$={async () => {
            opts.mode = 'random';
            await regenerate$();
          }}
        >
          Random Characters
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={opts.mode === 'passphrase'}
          class={{ 'segmented-btn': true, active: opts.mode === 'passphrase' }}
          onClick$={async () => {
            opts.mode = 'passphrase';
            await regenerate$();
          }}
        >
          Memorable Passphrase
        </button>
      </div>

      {/* Primary Generated Output */}
      <div class="generated-box">
        <div class="generated-value" aria-live="polite">
          {current.value.password || 'Generating locally...'}
        </div>
        <button
          type="button"
          class="icon-btn"
          title="Regenerate"
          aria-label="Regenerate password"
          onClick$={regenerate$}
        >
          <RefreshIcon />
        </button>
        <button
          type="button"
          class="icon-btn"
          title="Copy password"
          aria-label="Copy generated password"
          onClick$={() => copyText$(current.value.password, -1)}
        >
          {copiedIndex.value === -1 ? <CheckIcon /> : <CopyIcon />}
        </button>
      </div>

      <div class="stats-grid">
        <div class="stat-box">
          <div class="stat-label">Estimated Entropy</div>
          <div class="stat-value" style={{ color: strengthColor }}>
            {current.value.entropyBits} bits
          </div>
        </div>
        <div class="stat-box">
          <div class="stat-label">
            {opts.mode === 'random' ? 'Character Pool' : 'Wordlist Size'}
          </div>
          <div class="stat-value">
            {current.value.characterPool} {opts.mode === 'random' ? 'symbols' : 'words'}
          </div>
        </div>
      </div>

      {/* Mode-Specific Controls */}
      {opts.mode === 'random' ? (
        <>
          <div class="range-row">
            <div class="range-head">
              <label class="field-label" style={{ marginBottom: 0 }} for="pw-len-range">
                Password Length
              </label>
              <span class="range-val">{opts.length} chars</span>
            </div>
            <input
              id="pw-len-range"
              type="range"
              min={8}
              max={64}
              value={opts.length}
              class="range-input"
              onInput$={async (_, el) => {
                opts.length = Number(el.value);
                await regenerate$();
              }}
            />
          </div>

          <div class="controls-grid">
            <label class="toggle-tile">
              <span>Uppercase (A&ndash;Z)</span>
              <input
                type="checkbox"
                checked={opts.uppercase}
                onChange$={async (_, el) => {
                  opts.uppercase = el.checked;
                  await regenerate$();
                }}
              />
            </label>
            <label class="toggle-tile">
              <span>Lowercase (a&ndash;z)</span>
              <input
                type="checkbox"
                checked={opts.lowercase}
                onChange$={async (_, el) => {
                  opts.lowercase = el.checked;
                  await regenerate$();
                }}
              />
            </label>
            <label class="toggle-tile">
              <span>Numbers (0&ndash;9)</span>
              <input
                type="checkbox"
                checked={opts.numbers}
                onChange$={async (_, el) => {
                  opts.numbers = el.checked;
                  await regenerate$();
                }}
              />
            </label>
            <label class="toggle-tile">
              <span>Symbols (!@#$...)</span>
              <input
                type="checkbox"
                checked={opts.symbols}
                onChange$={async (_, el) => {
                  opts.symbols = el.checked;
                  await regenerate$();
                }}
              />
            </label>
          </div>

          <label class="toggle-tile" style={{ marginTop: '12px' }}>
            <span>Exclude ambiguous characters (0, O, 1, l, I, |)</span>
            <input
              type="checkbox"
              checked={opts.excludeAmbiguous}
              onChange$={async (_, el) => {
                opts.excludeAmbiguous = el.checked;
                await regenerate$();
              }}
            />
          </label>
        </>
      ) : (
        <>
          <div class="range-row">
            <div class="range-head">
              <label class="field-label" style={{ marginBottom: 0 }} for="phrase-words-range">
                Word Count
              </label>
              <span class="range-val">{opts.wordCount} words</span>
            </div>
            <input
              id="phrase-words-range"
              type="range"
              min={3}
              max={10}
              value={opts.wordCount}
              class="range-input"
              onInput$={async (_, el) => {
                opts.wordCount = Number(el.value);
                await regenerate$();
              }}
            />
          </div>

          <div class="controls-grid">
            <div>
              <label class="field-label" for="phrase-sep">
                Separator
              </label>
              <select
                id="phrase-sep"
                class="select-input"
                value={opts.separator}
                onChange$={async (_, el) => {
                  opts.separator = el.value;
                  await regenerate$();
                }}
              >
                <option value="-">Hyphen (-)</option>
                <option value="_">Underscore (_)</option>
                <option value=".">Period (.)</option>
                <option value=" ">Space ( )</option>
              </select>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', justifyContent: 'flex-end' }}>
              <label class="toggle-tile">
                <span>Capitalize words</span>
                <input
                  type="checkbox"
                  checked={opts.capitalizeWords}
                  onChange$={async (_, el) => {
                    opts.capitalizeWords = el.checked;
                    await regenerate$();
                  }}
                />
              </label>
              <label class="toggle-tile">
                <span>Include number</span>
                <input
                  type="checkbox"
                  checked={opts.includeNumberInPhrase}
                  onChange$={async (_, el) => {
                    opts.includeNumberInPhrase = el.checked;
                    await regenerate$();
                  }}
                />
              </label>
            </div>
          </div>
        </>
      )}

      <button type="button" class="action-btn" onClick$={regenerate$}>
        <KeyIcon /> Generate Fresh Candidates
      </button>

      {/* Batch Candidates */}
      {batch.value.length > 0 && (
        <div class="hash-list">
          <span class="field-label" style={{ marginBottom: '2px' }}>
            Alternative Candidates
          </span>
          {batch.value.map((item, idx) => (
            <div key={idx} class="hash-row" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span class="hash-digest" style={{ flex: 1 }}>
                {item.password}
              </span>
              <button
                type="button"
                class="icon-btn"
                aria-label={`Copy candidate ${idx + 1}`}
                onClick$={() => copyText$(item.password, idx)}
              >
                {copiedIndex.value === idx ? <CheckIcon /> : <CopyIcon />}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
});
