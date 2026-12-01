import { $, component$, useSignal } from '@builder.io/qwik';
import { RefreshIcon } from '../icons/icons';
import { CopyButton, StatusBanner } from '../ui/shared';
import { convertEncoding, type EncodingFormat } from '../../lib/encoding';

const FORMATS: Array<{ id: EncodingFormat; label: string }> = [
  { id: 'utf8', label: 'UTF-8 Text' },
  { id: 'hex', label: 'Hexadecimal' },
  { id: 'base64', label: 'Base64' },
  { id: 'base64url', label: 'Base64URL' },
  { id: 'base32', label: 'Base32 (RFC 4648)' },
  { id: 'percent', label: 'URL Percent (%XX)' },
  { id: 'binary', label: 'Binary (8-bit bytes)' },
];

export const EncodingToolkitTool = component$(() => {
  const fromFmt = useSignal<EncodingFormat>('utf8');
  const toFmt = useSignal<EncodingFormat>('base64');
  const strict = useSignal(true);
  const input = useSignal('');
  const output = useSignal('');
  const byteLen = useSignal(0);
  const errorMsg = useSignal('');

  const runConvert$ = $((raw: string, f: EncodingFormat, t: EncodingFormat, isStrict: boolean) => {
    if (!raw) {
      output.value = '';
      byteLen.value = 0;
      errorMsg.value = '';
      return;
    }
    try {
      const res = convertEncoding(raw, f, t, isStrict);
      output.value = res.output;
      byteLen.value = res.byteLength;
      errorMsg.value = '';
    } catch (err) {
      output.value = '';
      errorMsg.value = err instanceof Error ? err.message : 'Conversion failed.';
    }
  });

  const swap$ = $(() => {
    const prevOut = output.value;
    const prevFrom = fromFmt.value;
    fromFmt.value = toFmt.value;
    toFmt.value = prevFrom;
    if (prevOut) {
      input.value = prevOut;
      runConvert$(prevOut, fromFmt.value, toFmt.value, strict.value);
    }
  });

  return (
    <div class="tool-stack">
      <div class="controls-grid">
        <div>
          <label class="field-label" for="enc-from">
            Source Format
          </label>
          <select
            id="enc-from"
            class="select-input"
            value={fromFmt.value}
            onChange$={(_, el) => {
              fromFmt.value = el.value as EncodingFormat;
              runConvert$(input.value, fromFmt.value, toFmt.value, strict.value);
            }}
          >
            {FORMATS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label class="field-label" for="enc-to">
            Target Format
          </label>
          <select
            id="enc-to"
            class="select-input"
            value={toFmt.value}
            onChange$={(_, el) => {
              toFmt.value = el.value as EncodingFormat;
              runConvert$(input.value, fromFmt.value, toFmt.value, strict.value);
            }}
          >
            {FORMATS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <label class="toggle-tile" style={{ maxWidth: '360px' }}>
        <input
          type="checkbox"
          checked={strict.value}
          onChange$={(_, el) => {
            strict.value = el.checked;
            runConvert$(input.value, fromFmt.value, toFmt.value, strict.value);
          }}
        />
        <span>Strict RFC Validation (reject malformed padding/whitespace)</span>
      </label>

      <div>
        <label class="field-label" for="enc-input">
          Input
        </label>
        <textarea
          id="enc-input"
          class="text-area mono"
          placeholder="Paste text, hex, Base64, Base32, URL-encoded, or binary bytes..."
          value={input.value}
          onInput$={(_, el) => {
            input.value = el.value;
            runConvert$(el.value, fromFmt.value, toFmt.value, strict.value);
          }}
        />
      </div>

      <div class="tool-btn-row">
        <button type="button" class="secondary-btn" onClick$={swap$}>
          <RefreshIcon />
          <span>Swap Input &amp; Output</span>
        </button>
        {output.value && <CopyButton value={output.value} label="Copy Output" />}
      </div>

      {errorMsg.value && <StatusBanner kind="error" message={errorMsg.value} />}

      {!errorMsg.value && output.value && (
        <div class="tool-stack">
          <div class="tool-notice">
            Converted cleanly via exact byte buffer ({byteLen.value} byte{byteLen.value === 1 ? '' : 's'}, leading zeros preserved).
          </div>
          <div class="code-block-box">{output.value}</div>
        </div>
      )}
    </div>
  );
});
