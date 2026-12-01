import { $, component$, useSignal, useVisibleTask$ } from '@builder.io/qwik';
import { RefreshIcon } from '../icons/icons';
import { CopyButton, StatusBanner } from '../ui/shared';
import {
  buildOtpAuthUri,
  decodeBase32Secret,
  generateBase32Secret,
  generateHotp,
  generateTotp,
  parseOtpAuthUri,
  renderOtpQrPng,
  type OtpAlgorithm,
  type OtpMode,
} from '../../lib/otp';

export const OtpAuthenticatorTool = component$(() => {
  const mode = useSignal<OtpMode>('totp');
  const secret = useSignal('');
  const algorithm = useSignal<OtpAlgorithm>('SHA-1');
  const digits = useSignal<6 | 7 | 8>(6);
  const period = useSignal(30);
  const counter = useSignal(0);
  const issuer = useSignal('Goblect');
  const account = useSignal('user@example.com');
  const uriInput = useSignal('');

  const currentCode = useSignal('');
  const remainingSec = useSignal(30);
  const qrDataUrl = useSignal('');
  const builtUri = useSignal('');
  const errorMsg = useSignal('');

  const recompute$ = $(async () => {
    if (!secret.value.trim()) {
      currentCode.value = '';
      builtUri.value = '';
      qrDataUrl.value = '';
      errorMsg.value = '';
      return;
    }
    try {
      const secretBytes = decodeBase32Secret(secret.value);
      if (mode.value === 'totp') {
        const res = await generateTotp(
          secretBytes,
          Date.now(),
          period.value,
          digits.value,
          algorithm.value
        );
        currentCode.value = res.code;
        remainingSec.value = res.remainingSec;
      } else {
        currentCode.value = await generateHotp(
          secretBytes,
          counter.value,
          digits.value,
          algorithm.value
        );
      }

      const uri = buildOtpAuthUri({
        mode: mode.value,
        secretBase32: secret.value,
        algorithm: algorithm.value,
        digits: digits.value,
        period: period.value,
        counter: counter.value,
        issuer: issuer.value,
        account: account.value,
      });
      builtUri.value = uri;
      qrDataUrl.value = await renderOtpQrPng(uri);
      errorMsg.value = '';
    } catch (err) {
      currentCode.value = '';
      errorMsg.value = err instanceof Error ? err.message : 'Invalid OTP configuration.';
    }
  });

  // Live TOTP countdown clock tick
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track, cleanup }) => {
    const s = track(() => secret.value);
    const m = track(() => mode.value);
    track(() => period.value);
    track(() => digits.value);
    track(() => algorithm.value);
    track(() => counter.value);
    if (!s.trim() || m !== 'totp') return;
    recompute$();
    const timer = window.setInterval(() => {
      recompute$();
    }, 1000);
    cleanup(() => window.clearInterval(timer));
  });

  const handleParseUri$ = $(async () => {
    try {
      const parsed = parseOtpAuthUri(uriInput.value);
      mode.value = parsed.mode;
      secret.value = parsed.secretBase32;
      algorithm.value = parsed.algorithm;
      digits.value = parsed.digits;
      period.value = parsed.period;
      counter.value = parsed.counter;
      issuer.value = parsed.issuer ?? '';
      account.value = parsed.account ?? '';
      errorMsg.value = '';
      await recompute$();
    } catch (err) {
      errorMsg.value = err instanceof Error ? err.message : 'Invalid otpauth URI.';
    }
  });

  return (
    <div class="tool-stack">
      <div class="tool-notice">
        Ephemeral OTP workspace: secrets live in memory only and are never saved to storage or
        synced. TOTP accuracy depends on your device clock matching UTC.
      </div>

      <div class="segmented" role="tablist">
        <button
          type="button"
          class={`segmented-btn ${mode.value === 'totp' ? 'active' : ''}`}
          onClick$={() => {
            mode.value = 'totp';
            recompute$();
          }}
        >
          TOTP (Time-Based · RFC 6238)
        </button>
        <button
          type="button"
          class={`segmented-btn ${mode.value === 'hotp' ? 'active' : ''}`}
          onClick$={() => {
            mode.value = 'hotp';
            recompute$();
          }}
        >
          HOTP (Counter · RFC 4226)
        </button>
      </div>

      <div class="tool-stack">
        <label class="field-label" for="otp-uri-import">
          Import Existing <code>otpauth://</code> URI (Optional)
        </label>
        <div class="tool-btn-row">
          <input
            id="otp-uri-import"
            type="text"
            class="text-input mono"
            style={{ flex: '1 1 280px' }}
            placeholder="otpauth://totp/Issuer:user@example.com?secret=JBSWY3DPEHPK3PXP..."
            value={uriInput.value}
            onInput$={(_, el) => {
              uriInput.value = el.value;
            }}
          />
          <button type="button" class="secondary-btn" onClick$={handleParseUri$}>
            Import URI
          </button>
        </div>
      </div>

      <div>
        <div class="tool-btn-row" style={{ justifyContent: 'space-between', marginBottom: '6px' }}>
          <label class="field-label" for="otp-secret" style={{ margin: 0 }}>
            Base32 Secret Key
          </label>
            <button
              type="button"
              class="secondary-btn"
              onClick$={() => {
                secret.value = generateBase32Secret(20);
                recompute$();
              }}
            >
              <RefreshIcon />
              <span>Generate New 160-bit Secret</span>
            </button>
            {secret.value && (
              <button
                type="button"
                class="reset-btn"
                onClick$={() => {
                  secret.value = '';
                  uriInput.value = '';
                  currentCode.value = '';
                  builtUri.value = '';
                  qrDataUrl.value = '';
                  errorMsg.value = '';
                }}
              >
                Wipe Secret
              </button>
            )}
        </div>
        <input
          id="otp-secret"
          type="text"
          class="text-input mono"
          placeholder="e.g. JBSWY3DPEHPK3PXP"
          autocomplete="off"
          value={secret.value}
          onInput$={(_, el) => {
            secret.value = el.value;
            recompute$();
          }}
        />
      </div>

      <div class="controls-grid">
        <div>
          <label class="field-label" for="otp-alg">
            HMAC Hash
          </label>
          <select
            id="otp-alg"
            class="select-input"
            value={algorithm.value}
            onChange$={(_, el) => {
              algorithm.value = el.value as OtpAlgorithm;
              recompute$();
            }}
          >
            <option value="SHA-1">SHA-1 (standard authenticator default)</option>
            <option value="SHA-256">SHA-256</option>
            <option value="SHA-512">SHA-512</option>
          </select>
        </div>
        <div>
          <label class="field-label" for="otp-digits">
            Digits
          </label>
          <select
            id="otp-digits"
            class="select-input"
            value={String(digits.value)}
            onChange$={(_, el) => {
              digits.value = (Number(el.value) === 8 ? 8 : Number(el.value) === 7 ? 7 : 6) as 6 | 7 | 8;
              recompute$();
            }}
          >
            <option value="6">6 digits</option>
            <option value="7">7 digits</option>
            <option value="8">8 digits</option>
          </select>
        </div>

        {mode.value === 'totp' ? (
          <div>
            <label class="field-label" for="otp-period">
              Period (seconds)
            </label>
            <input
              id="otp-period"
              type="number"
              min="5"
              max="300"
              class="text-input mono"
              value={period.value}
              onInput$={(_, el) => {
                period.value = Math.max(5, Math.min(300, Number(el.value) || 30));
                recompute$();
              }}
            />
          </div>
        ) : (
          <div>
            <label class="field-label" for="otp-counter">
              Counter Value (RFC 4226)
            </label>
            <div class="tool-btn-row">
              <input
                id="otp-counter"
                type="number"
                min="0"
                class="text-input mono"
                style={{ flex: 1 }}
                value={counter.value}
                onInput$={(_, el) => {
                  counter.value = Math.max(0, Number(el.value) || 0);
                  recompute$();
                }}
              />
              <button
                type="button"
                class="secondary-btn"
                onClick$={() => {
                  counter.value += 1;
                  recompute$();
                }}
              >
                +1
              </button>
            </div>
          </div>
        )}
      </div>

      <div class="controls-grid">
        <div>
          <label class="field-label" for="otp-issuer">
            Issuer Label
          </label>
          <input
            id="otp-issuer"
            type="text"
            class="text-input"
            value={issuer.value}
            onInput$={(_, el) => {
              issuer.value = el.value;
              recompute$();
            }}
          />
        </div>
        <div>
          <label class="field-label" for="otp-account">
            Account Name
          </label>
          <input
            id="otp-account"
            type="text"
            class="text-input"
            value={account.value}
            onInput$={(_, el) => {
              account.value = el.value;
              recompute$();
            }}
          />
        </div>
      </div>

      {errorMsg.value && <StatusBanner kind="error" message={errorMsg.value} />}

      {currentCode.value && (
        <div class="card" style={{ padding: '18px' }}>
          <div class="tool-btn-row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div class="stat-label">
                {mode.value === 'totp'
                  ? `Current TOTP Code (refreshes in ${remainingSec.value}s)`
                  : `HOTP Code (Counter ${counter.value})`}
              </div>
              <div class="totp-code-display">{currentCode.value}</div>
            </div>
            <CopyButton value={currentCode.value} label="Copy Code" />
          </div>

          {mode.value === 'totp' && (
            <div class="meter-track" style={{ marginTop: '12px' }}>
              <div
                class="meter-fill"
                style={{
                  width: `${Math.max(4, Math.round((remainingSec.value / period.value) * 100))}%`,
                  background: remainingSec.value <= 5 ? '#f59e0b' : 'var(--brand)',
                }}
              />
            </div>
          )}
        </div>
      )}

      {builtUri.value && (
        <div class="tool-stack">
          <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
            <span class="field-label" style={{ margin: 0 }}>
              Generated Provisioning URI &amp; QR
            </span>
            <CopyButton value={builtUri.value} label="Copy otpauth URI" />
          </div>
          <div class="code-block-box">{builtUri.value}</div>
          {qrDataUrl.value && (
            <div class="qr-preview-frame">
              <img src={qrDataUrl.value} alt="OTP provisioning QR code" width={220} height={220} />
            </div>
          )}
        </div>
      )}
    </div>
  );
});
