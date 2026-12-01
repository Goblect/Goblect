import { $, component$, useSignal } from '@builder.io/qwik';
import { CopyButton, StatusBanner } from '../ui/shared';
import {
  buildCleanedUrl,
  inspectUrlOffline,
  type UrlInspectionResult,
} from '../../lib/url-privacy';

export const UrlPrivacyTool = component$(() => {
  const urlInput = useSignal('');
  const result = useSignal<UrlInspectionResult | null>(null);
  const keepIndices = useSignal<number[]>([]);
  const errorMsg = useSignal('');

  const analyze$ = $((raw: string) => {
    if (!raw.trim()) {
      result.value = null;
      keepIndices.value = [];
      errorMsg.value = '';
      return;
    }
    try {
      const inspected = inspectUrlOffline(raw);
      result.value = inspected;
      // Default to keeping only non-tracking query parameters
      keepIndices.value = inspected.queryParams
        .filter((p) => !p.isTracking)
        .map((p) => p.index);
      errorMsg.value = '';
    } catch (err) {
      result.value = null;
      errorMsg.value = err instanceof Error ? err.message : 'Unable to parse URL.';
    }
  });

  const toggleParam$ = $((index: number) => {
    if (keepIndices.value.includes(index)) {
      keepIndices.value = keepIndices.value.filter((i) => i !== index);
    } else {
      keepIndices.value = [...keepIndices.value, index];
    }
  });

  const cleanedUrl = result.value
    ? buildCleanedUrl(result.value, new Set(keepIndices.value))
    : '';

  return (
    <div class="tool-stack">
      <div class="tool-notice">
        Static local inspection only: uses WHATWG URL parsing and the bundled Mozilla Public Suffix
        List (<code>tldts</code>). Goblect never fetches inspected links or performs live DNS
        lookups.
      </div>

      <div>
        <label class="field-label" for="url-priv-input">
          URL to Inspect &amp; Clean
        </label>
        <textarea
          id="url-priv-input"
          class="text-area mono"
          placeholder="https://example.com/path?utm_source=newsletter&fbclid=IwAR...&id=42"
          value={urlInput.value}
          onInput$={(_, el) => {
            urlInput.value = el.value;
            analyze$(el.value);
          }}
        />
      </div>

      {errorMsg.value && <StatusBanner kind="error" message={errorMsg.value} />}

      {result.value && (
        <div class="tool-stack">
          {result.value.warnings.length > 0 && (
            <div class="findings-list">
              {result.value.warnings.map((w) => (
                <div
                  key={w.title}
                  class={`finding-item ${w.level === 'high' ? 'high' : 'medium'}`}
                >
                  <div class="finding-title">{w.title}</div>
                  <div class="finding-detail">{w.detail}</div>
                </div>
              ))}
            </div>
          )}

          <div class="gob-meta-card">
            <div class="gob-meta-row">
              <span class="gob-meta-key">Scheme / Protocol</span>
              <span class="gob-meta-val">{result.value.protocol}</span>
            </div>
            <div class="gob-meta-row">
              <span class="gob-meta-key">Registrable Domain (PSL)</span>
              <span class="gob-meta-val">
                {result.value.pslDomain || (result.value.isIp ? 'IP Address' : 'Unknown')}
              </span>
            </div>
            <div class="gob-meta-row">
              <span class="gob-meta-key">Subdomain(s)</span>
              <span class="gob-meta-val">{result.value.pslSubdomain || '(none)'}</span>
            </div>
            <div class="gob-meta-row">
              <span class="gob-meta-key">Full Hostname (ASCII)</span>
              <span class="gob-meta-val">{result.value.hostname}</span>
            </div>
            {result.value.hasPunycode && (
              <div class="gob-meta-row">
                <span class="gob-meta-key">Decoded Unicode Domain (IDN)</span>
                <span class="gob-meta-val">{result.value.unicodeHostname}</span>
              </div>
            )}
            <div class="gob-meta-row">
              <span class="gob-meta-key">Path</span>
              <span class="gob-meta-val">{result.value.pathname}</span>
            </div>
            {result.value.hash && (
              <div class="gob-meta-row">
                <span class="gob-meta-key">Fragment (#)</span>
                <span class="gob-meta-val">{result.value.hash}</span>
              </div>
            )}
          </div>

          {result.value.queryParams.length > 0 && (
            <div class="tool-stack">
              <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
                <span class="field-label" style={{ margin: 0 }}>
                  Query Parameters ({result.value.queryParams.filter((p) => p.isTracking).length}{' '}
                  tracking detected — toggle to keep or strip)
                </span>
                <button
                  type="button"
                  class="secondary-btn"
                  onClick$={() => {
                    keepIndices.value =
                      result.value?.queryParams
                        .filter((p) => !p.isTracking)
                        .map((p) => p.index) ?? [];
                  }}
                >
                  Strip Trackers Only
                </button>
              </div>
              <div class="findings-list">
                {result.value.queryParams.map((p) => {
                  const kept = keepIndices.value.includes(p.index);
                  return (
                    <label
                      key={p.index}
                      class={`toggle-tile ${p.isTracking ? 'high' : ''}`}
                      style={{ justifyContent: 'space-between' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <input
                          type="checkbox"
                          checked={kept}
                          onChange$={() => toggleParam$(p.index)}
                        />
                        <span>
                          <strong>{p.key}</strong> = <code>{p.value}</code>
                          {p.isTracking && (
                            <span style={{ color: '#fde68a', marginLeft: '8px' }}>
                              [{p.reason}]
                            </span>
                          )}
                        </span>
                      </div>
                      <span class="chip">{kept ? 'Keep' : 'Removed'}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div class="tool-stack">
            <div class="tool-btn-row" style={{ justifyContent: 'space-between' }}>
              <span class="field-label" style={{ margin: 0 }}>
                Cleaned URL Output
              </span>
              <CopyButton value={cleanedUrl} label="Copy Clean URL" />
            </div>
            <div class="code-block-box">{cleanedUrl}</div>
          </div>
        </div>
      )}
    </div>
  );
});
