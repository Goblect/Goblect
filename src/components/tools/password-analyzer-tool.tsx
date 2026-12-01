import { $, component$, useSignal } from '@builder.io/qwik';
import { EyeIcon, EyeOffIcon } from '../icons/icons';
import { StatusBanner } from '../ui/shared';
import {
  analyzePassword,
  analyzePasswordSync,
  loadZxcvbnAnalyzer,
  type PasswordAnalysis,
} from '../../lib/password';

const RATING_COLORS: Record<PasswordAnalysis['rating'], string> = {
  Critical: '#ef4444',
  Weak: '#f97316',
  Fair: '#f59e0b',
  Strong: '#22c55e',
  'Vault-Grade': '#4ade80',
};

export const PasswordAnalyzerTool = component$(() => {
  const mode = useSignal<'single' | 'compare'>('single');
  const passwordA = useSignal('');
  const passwordB = useSignal('');
  const showA = useSignal(false);
  const showB = useSignal(false);
  const zxcvbnLoaded = useSignal(false);
  const resultA = useSignal<PasswordAnalysis | null>(null);
  const resultB = useSignal<PasswordAnalysis | null>(null);

  const runAnalysis$ = $(async (a: string, b: string) => {
    resultA.value = a ? analyzePasswordSync(a) : null;
    resultB.value = b ? analyzePasswordSync(b) : null;
    if (!zxcvbnLoaded.value && (a || b)) {
      await loadZxcvbnAnalyzer();
      zxcvbnLoaded.value = true;
      resultA.value = a ? await analyzePassword(a) : null;
      resultB.value = b ? await analyzePassword(b) : null;
    } else if (zxcvbnLoaded.value) {
      resultA.value = a ? await analyzePassword(a) : null;
      resultB.value = b ? await analyzePassword(b) : null;
    }
  });

  const renderPanel = (label: string, res: PasswordAnalysis) => {
    const color = RATING_COLORS[res.rating];
    return (
      <div class="card" style={{ padding: '16px' }}>
        <div class="tool-btn-row" style={{ justifyContent: 'space-between', marginBottom: '10px' }}>
          <strong>{label}</strong>
          <span class="chip ok" style={{ color, borderColor: color }}>
            {res.rating} (zxcvbn {res.zxcvbnScore}/4)
          </span>
        </div>
        <div class="meter-track" style={{ marginBottom: '12px' }}>
          <div
            class="meter-fill"
            style={{
              width: `${Math.max(8, res.score)}%`,
              background: color,
            }}
          />
        </div>
        <div class="stats-grid" style={{ marginBottom: '12px' }}>
          <div class="stat-box">
            <div class="stat-label">Math / Shannon Entropy</div>
            <div class="stat-value">
              {res.mathEntropyBits} / {res.shannonBits} bits
            </div>
          </div>
          <div class="stat-box">
            <div class="stat-label">Length / Pool</div>
            <div class="stat-value">
              {res.length} chars / {res.poolSize}
            </div>
          </div>
          <div class="stat-box">
            <div class="stat-label">Offline Slow KDF (1e4/s)</div>
            <div class="stat-value">{res.crackTimes.offlineSlowKdf}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">Online Throttled</div>
            <div class="stat-value">{res.crackTimes.onlineThrottled}</div>
          </div>
        </div>
        <div class="chip-row" style={{ marginBottom: '10px' }}>
          <span class={`chip ${res.classes.lowercase ? 'ok' : ''}`}>Lowercase</span>
          <span class={`chip ${res.classes.uppercase ? 'ok' : ''}`}>Uppercase</span>
          <span class={`chip ${res.classes.digits ? 'ok' : ''}`}>Digits</span>
          <span class={`chip ${res.classes.symbols ? 'ok' : ''}`}>Symbols</span>
          {res.classes.spacesOrUnicode && <span class="chip ok">Spaces / Unicode</span>}
        </div>
        <div class="findings-list">
          {res.warnings.map((w) => (
            <div key={w} class="finding-item medium">
              <div class="finding-detail">{w}</div>
            </div>
          ))}
          {res.suggestions.map((s) => (
            <div key={s} class="finding-item">
              <div class="finding-detail">{s}</div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div class="tool-stack">
      <div class="segmented">
        <button
          type="button"
          class={`segmented-btn ${mode.value === 'single' ? 'active' : ''}`}
          onClick$={() => {
            mode.value = 'single';
          }}
        >
          Analyze Password
        </button>
        <button
          type="button"
          class={`segmented-btn ${mode.value === 'compare' ? 'active' : ''}`}
          onClick$={() => {
            mode.value = 'compare';
          }}
        >
          Compare Two Passwords
        </button>
      </div>

      <div>
        <label class="field-label" for="analyze-pw-a">
          {mode.value === 'compare' ? 'Password A' : 'Candidate Password'}
        </label>
        <div class="pw-field">
          <input
            id="analyze-pw-a"
            type={showA.value ? 'text' : 'password'}
            class="text-input mono with-toggle"
            placeholder="Type or paste password to inspect locally..."
            autocomplete="off"
            spellcheck={false}
            value={passwordA.value}
            onInput$={(_, el) => {
              passwordA.value = el.value;
              runAnalysis$(el.value, passwordB.value);
            }}
          />
          <button
            type="button"
            class="password-toggle"
            aria-label={showA.value ? 'Hide password' : 'Show password'}
            onClick$={() => {
              showA.value = !showA.value;
            }}
          >
            {showA.value ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        </div>
      </div>

      {mode.value === 'compare' && (
        <div>
          <label class="field-label" for="analyze-pw-b">
            Password B
          </label>
          <div class="pw-field">
            <input
              id="analyze-pw-b"
              type={showB.value ? 'text' : 'password'}
              class="text-input mono with-toggle"
              placeholder="Enter second password to compare..."
              autocomplete="off"
              spellcheck={false}
              value={passwordB.value}
              onInput$={(_, el) => {
                passwordB.value = el.value;
                runAnalysis$(passwordA.value, el.value);
              }}
            />
            <button
              type="button"
              class="password-toggle"
              aria-label={showB.value ? 'Hide password B' : 'Show password B'}
              onClick$={() => {
                showB.value = !showB.value;
              }}
            >
              {showB.value ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>
        </div>
      )}

      <StatusBanner
        kind={resultA.value ? 'done' : 'idle'}
        message={
          zxcvbnLoaded.value
            ? 'Deep zxcvbn dictionary & pattern engine active locally (0 network calls).'
            : 'Analyzes purely in memory — nothing is saved or transmitted.'
        }
      />

      {resultA.value &&
        renderPanel(mode.value === 'compare' ? 'Password A' : 'Strength Report', resultA.value)}
      {mode.value === 'compare' && resultB.value && renderPanel('Password B', resultB.value)}
    </div>
  );
});
