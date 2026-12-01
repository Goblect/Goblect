import { $, component$, type QRL, Slot, useSignal } from '@builder.io/qwik';
import { Link } from '@builder.io/qwik-city';
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  CheckIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  InfoIcon,
  XCircleIcon,
} from '../icons/icons';
import type { ToolRegistryEntry } from '../../lib/registry';

export const ToolShell = component$<{ tool: ToolRegistryEntry }>(({ tool }) => {
  return (
    <main class="app-main">
      <div class="suite-container">
        <div class="workspace-header">
          <Link href="/" class="back-hub-btn">
            <ArrowLeftIcon /> Back to Tools
          </Link>

          {tool.chroniclesChapter && (
            <Link
              href={`/chronicles/?chapter=${tool.chroniclesChapter.id}`}
              class="chronicles-pill-link"
            >
              Read {tool.chroniclesChapter.label} &rarr;
            </Link>
          )}
        </div>

        <div class="app-wrap">
          <div class="card">
            <div class="tool-card-head">
              <div>
                <h1 class="tool-card-title">{tool.name}</h1>
                <p class="tool-card-sub">{tool.description}</p>
              </div>
            </div>

            <Slot />
          </div>
        </div>
      </div>
    </main>
  );
});

export const CopyButton = component$<{
  value: string;
  label?: string;
  compact?: boolean;
}>(({ value, label = 'Copy', compact = false }) => {
  const copied = useSignal(false);

  const onCopy$ = $(async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      copied.value = true;
      setTimeout(() => {
        copied.value = false;
      }, 1600);
    } catch {
      // Clipboard blocked
    }
  });

  if (compact) {
    return (
      <button
        type="button"
        class="icon-btn"
        aria-label={copied.value ? 'Copied' : label}
        title={copied.value ? 'Copied' : label}
        disabled={!value}
        onClick$={onCopy$}
      >
        {copied.value ? <CheckIcon /> : <CopyIcon />}
      </button>
    );
  }

  return (
    <button
      type="button"
      class="secondary-btn"
      disabled={!value}
      onClick$={onCopy$}
    >
      {copied.value ? <CheckIcon /> : <CopyIcon />}
      <span>{copied.value ? 'Copied' : label}</span>
    </button>
  );
});

export const SecretInput = component$<{
  id: string;
  label: string;
  value: string;
  placeholder?: string;
  onValueChange$: QRL<(val: string) => void>;
  multiline?: boolean;
}>(({ id, label, value, placeholder, onValueChange$, multiline }) => {
  const visible = useSignal(false);

  return (
    <div>
      <label class="field-label" for={id}>
        {label}
      </label>
      {multiline ? (
        <textarea
          id={id}
          class="text-area mono"
          placeholder={placeholder}
          spellcheck={false}
          value={value}
          onInput$={(_, el) => onValueChange$(el.value)}
        />
      ) : (
        <div class="pw-field">
          <input
            id={id}
            type={visible.value ? 'text' : 'password'}
            class="text-input mono with-toggle"
            placeholder={placeholder}
            autocomplete="off"
            spellcheck={false}
            value={value}
            onInput$={(_, el) => onValueChange$(el.value)}
          />
          <button
            type="button"
            class="password-toggle"
            aria-label={visible.value ? 'Hide value' : 'Show value'}
            onClick$={() => {
              visible.value = !visible.value;
            }}
          >
            {visible.value ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        </div>
      )}
    </div>
  );
});

export const StatusBanner = component$<{
  kind: 'idle' | 'processing' | 'done' | 'error' | 'warn';
  message: string;
}>(({ kind, message }) => {
  const cssKind = kind === 'warn' ? 'error' : kind;
  return (
    <div class={`status-bar status-${cssKind}`} role="status" aria-live="polite">
      {kind === 'processing' && <div class="spinner" aria-hidden="true" />}
      {kind === 'done' && (
        <span class="status-icon">
          <CheckIcon />
        </span>
      )}
      {kind === 'error' && (
        <span class="status-icon">
          <XCircleIcon />
        </span>
      )}
      {kind === 'warn' && (
        <span class="status-icon">
          <AlertTriangleIcon />
        </span>
      )}
      {kind === 'idle' && (
        <span class="status-icon">
          <InfoIcon />
        </span>
      )}
      <span>{message}</span>
    </div>
  );
});

export const WorkerProgress = component$<{
  active: boolean;
  percent: number;
  label: string;
  onCancel$?: QRL<() => void>;
}>(({ active, percent, label, onCancel$ }) => {
  if (!active) return null;
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div class="worker-progress-box" role="status" aria-live="polite">
      <div class="worker-progress-top">
        <span>{label}</span>
        <span>{clamped}%</span>
      </div>
      <div class="meter-track" style={{ margin: '8px 0 10px' }}>
        <div
          class="meter-fill"
          style={{ width: `${clamped}%`, background: 'var(--brand)' }}
        />
      </div>
      {onCancel$ && (
        <button type="button" class="secondary-btn" onClick$={onCancel$}>
          Cancel Operation
        </button>
      )}
    </div>
  );
});
