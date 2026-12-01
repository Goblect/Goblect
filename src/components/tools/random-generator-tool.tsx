import { $, component$, useSignal } from '@builder.io/qwik';
import { RefreshIcon } from '../icons/icons';
import { CopyButton, StatusBanner } from '../ui/shared';
import {
  formatRandomBytes,
  generateBulkUuids,
  generateUuidV4,
  generateUuidV7,
  randomBytesChunked,
  randomIntRange,
  type ByteFormat,
} from '../../lib/random';

type RandomTab = 'bytes' | 'int' | 'uuid';

export const RandomGeneratorTool = component$(() => {
  const tab = useSignal<RandomTab>('bytes');

  const byteCount = useSignal(32);
  const byteFormat = useSignal<ByteFormat>('hex');

  const minInt = useSignal(1);
  const maxInt = useSignal(100);
  const intCount = useSignal(5);

  const uuidVersion = useSignal<4 | 7>(7);
  const uuidCount = useSignal(5);

  const output = useSignal('');
  const errorMsg = useSignal('');

  const runGenerate$ = $(() => {
    try {
      errorMsg.value = '';
      if (tab.value === 'bytes') {
        const b = randomBytesChunked(byteCount.value);
        output.value = formatRandomBytes(b, byteFormat.value);
      } else if (tab.value === 'int') {
        const cnt = Math.max(1, Math.min(200, intCount.value));
        const nums: number[] = [];
        for (let i = 0; i < cnt; i++) {
          nums.push(randomIntRange(minInt.value, maxInt.value));
        }
        output.value = nums.join(', ');
      } else {
        output.value =
          uuidCount.value === 1
            ? uuidVersion.value === 4
              ? generateUuidV4()
              : generateUuidV7()
            : generateBulkUuids(uuidVersion.value, uuidCount.value).join('\n');
      }
    } catch (err) {
      errorMsg.value = err instanceof Error ? err.message : 'Generation error.';
    }
  });

  return (
    <div class="tool-stack">
      <div class="segmented" role="tablist">
        <button
          type="button"
          class={`segmented-btn ${tab.value === 'bytes' ? 'active' : ''}`}
          onClick$={() => {
            tab.value = 'bytes';
          }}
        >
          Random Bytes
        </button>
        <button
          type="button"
          class={`segmented-btn ${tab.value === 'int' ? 'active' : ''}`}
          onClick$={() => {
            tab.value = 'int';
          }}
        >
          Bounded Integer
        </button>
        <button
          type="button"
          class={`segmented-btn ${tab.value === 'uuid' ? 'active' : ''}`}
          onClick$={() => {
            tab.value = 'uuid';
          }}
        >
          UUID v4 / v7
        </button>
      </div>

      {tab.value === 'bytes' && (
        <div class="controls-grid">
          <div>
            <label class="field-label" for="rnd-byte-count">
              Byte Length (1 – 4096)
            </label>
            <input
              id="rnd-byte-count"
              type="number"
              min="1"
              max="4096"
              class="text-input mono"
              value={byteCount.value}
              onInput$={(_, el) => {
                byteCount.value = Math.max(1, Math.min(4096, Number(el.value) || 32));
              }}
            />
          </div>
          <div>
            <label class="field-label" for="rnd-byte-fmt">
              Output Format
            </label>
            <select
              id="rnd-byte-fmt"
              class="select-input"
              value={byteFormat.value}
              onChange$={(_, el) => {
                byteFormat.value = el.value as ByteFormat;
              }}
            >
              <option value="hex">Hexadecimal</option>
              <option value="base64">Base64</option>
              <option value="base64url">Base64URL (unpadded)</option>
              <option value="decimal">Decimal Byte Array</option>
              <option value="binary">Binary Bits</option>
            </select>
          </div>
        </div>
      )}

      {tab.value === 'int' && (
        <div class="controls-grid">
          <div>
            <label class="field-label" for="rnd-min">
              Minimum (inclusive)
            </label>
            <input
              id="rnd-min"
              type="number"
              class="text-input mono"
              value={minInt.value}
              onInput$={(_, el) => {
                minInt.value = parseInt(el.value || '0', 10);
              }}
            />
          </div>
          <div>
            <label class="field-label" for="rnd-max">
              Maximum (inclusive)
            </label>
            <input
              id="rnd-max"
              type="number"
              class="text-input mono"
              value={maxInt.value}
              onInput$={(_, el) => {
                maxInt.value = parseInt(el.value || '100', 10);
              }}
            />
          </div>
          <div>
            <label class="field-label" for="rnd-int-cnt">
              Count (1 – 200)
            </label>
            <input
              id="rnd-int-cnt"
              type="number"
              min="1"
              max="200"
              class="text-input mono"
              value={intCount.value}
              onInput$={(_, el) => {
                intCount.value = Math.max(1, Math.min(200, Number(el.value) || 1));
              }}
            />
          </div>
        </div>
      )}

      {tab.value === 'uuid' && (
        <div class="controls-grid">
          <div>
            <label class="field-label" for="uuid-ver">
              UUID Version
            </label>
            <select
              id="uuid-ver"
              class="select-input"
              value={String(uuidVersion.value)}
              onChange$={(_, el) => {
                uuidVersion.value = Number(el.value) === 4 ? 4 : 7;
              }}
            >
              <option value="7">UUID v7 (RFC 9562 time-ordered + random)</option>
              <option value="4">UUID v4 (RFC 9562 pure random)</option>
            </select>
          </div>
          <div>
            <label class="field-label" for="uuid-cnt">
              Quantity (1 – 500)
            </label>
            <input
              id="uuid-cnt"
              type="number"
              min="1"
              max="500"
              class="text-input mono"
              value={uuidCount.value}
              onInput$={(_, el) => {
                uuidCount.value = Math.max(1, Math.min(500, Number(el.value) || 1));
              }}
            />
          </div>
        </div>
      )}

      <div class="tool-btn-row">
        <button type="button" class="action-btn" onClick$={runGenerate$}>
          <RefreshIcon />
          <span>Generate</span>
        </button>
        {output.value && <CopyButton value={output.value} label="Copy Output" />}
      </div>

      {errorMsg.value && <StatusBanner kind="error" message={errorMsg.value} />}

      {output.value && <div class="code-block-box">{output.value}</div>}
    </div>
  );
});
