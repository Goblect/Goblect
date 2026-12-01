import { component$, useSignal } from '@builder.io/qwik';
import { AlertTriangleIcon, CheckIcon, EyeIcon, EyeOffIcon } from '../icons/icons';
import { analyzePassword } from '../../lib/password';

export const PasswordAnalyzerTool = component$(() => {
  const input = useSignal('');
  const visible = useSignal(false);

  const analysis = analyzePassword(input.value);

  const meterColor =
    analysis.score >= 85
      ? '#4ade80'
      : analysis.score >= 65
        ? '#38bdf8'
        : analysis.score >= 45
          ? '#fbbf24'
          : '#f87171';

  return (
    <div class="card">
      <div class="tool-card-head">
        <div>
          <h2 class="tool-card-title">Password Strength Analyzer</h2>
          <p class="tool-card-sub">
            100% offline entropy, pattern detection, and crack-time audit. Nothing is ever sent or logged.
          </p>
        </div>
        <span class="local-badge">Offline Audit</span>
      </div>

      <div>
        <label class="field-label" for="analyzer-pw-input">
          Test a Password or Passphrase
        </label>
        <div class="pw-field">
          <input
            id="analyzer-pw-input"
            type={visible.value ? 'text' : 'password'}
            class="text-input mono with-toggle"
            placeholder="Type or paste a password to inspect locally..."
            spellcheck={false}
            autocomplete="off"
            value={input.value}
            onInput$={(_, el) => {
              input.value = el.value;
            }}
          />
          <button
            type="button"
            class="password-toggle"
            aria-label={visible.value ? 'Hide password' : 'Show password'}
            onClick$={() => {
              visible.value = !visible.value;
            }}
          >
            {visible.value ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        </div>
      </div>

      {/* Meter */}
      <div class="meter-track" role="progressbar" aria-valuenow={analysis.score} aria-valuemin={0} aria-valuemax={100}>
        <div
          class="meter-fill"
          style={{
            width: `${analysis.score}%`,
            background: meterColor,
          }}
        />
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.88rem' }}>
        <span>
          Verdict:{' '}
          <strong style={{ color: meterColor }}>
            {input.value.length === 0 ? 'Waiting for input' : analysis.rating}
          </strong>
        </span>
        <span style={{ color: 'var(--text-2)' }}>Score: {analysis.score} / 100</span>
      </div>

      {/* Character Classes */}
      <div class="chip-row">
        <span class={{ chip: true, ok: analysis.classes.lowercase }}>Lowercase (a&ndash;z)</span>
        <span class={{ chip: true, ok: analysis.classes.uppercase }}>Uppercase (A&ndash;Z)</span>
        <span class={{ chip: true, ok: analysis.classes.digits }}>Digits (0&ndash;9)</span>
        <span class={{ chip: true, ok: analysis.classes.symbols }}>Symbols</span>
        <span class={{ chip: true, ok: analysis.length >= 12 }}>12+ chars</span>
      </div>

      {/* Metrics & Crack Time Estimates */}
      <div class="stats-grid">
        <div class="stat-box">
          <div class="stat-label">Effective / Shannon Entropy</div>
          <div class="stat-value">
            {analysis.entropyBits} bits{' '}
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 500 }}>
              (Shannon: {analysis.shannonBits})
            </span>
          </div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Length / Unique Chars</div>
          <div class="stat-value">
            {analysis.length} chars / {analysis.uniqueChars} unique
          </div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Offline Fast Hash (GPU Rig)</div>
          <div class="stat-value">{input.value ? analysis.crackTimes.offlineFastGpu : '—'}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Offline Slow KDF (PBKDF2/Argon2)</div>
          <div class="stat-value">{input.value ? analysis.crackTimes.offlineSlowKdf : '—'}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Online Unthrottled (10/sec)</div>
          <div class="stat-value">{input.value ? analysis.crackTimes.onlineUnthrottled : '—'}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Online Throttled (100/hr)</div>
          <div class="stat-value">{input.value ? analysis.crackTimes.onlineThrottled : '—'}</div>
        </div>
      </div>

      {/* Warnings */}
      {analysis.warnings.length > 0 && (
        <div class="findings-list">
          <span class="field-label" style={{ marginBottom: 0 }}>
            Detected Weaknesses
          </span>
          {analysis.warnings.map((w, i) => (
            <div key={i} class="finding-item high" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <span style={{ color: 'var(--danger)', display: 'flex', width: '16px', flexShrink: 0 }}>
                <AlertTriangleIcon />
              </span>
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* Suggestions */}
      {analysis.suggestions.length > 0 && (
        <div class="findings-list">
          <span class="field-label" style={{ marginBottom: 0 }}>
            Recommendations
          </span>
          {analysis.suggestions.map((s, i) => (
            <div key={i} class="finding-item" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <span style={{ color: 'var(--brand)', display: 'flex', width: '16px', flexShrink: 0 }}>
                <CheckIcon />
              </span>
              <span>{s}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
});
