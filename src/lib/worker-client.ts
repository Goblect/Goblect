/**
 * Goblect — Web Worker Client Wrapper
 * ─────────────────────────────────────────────────────────────────────────────
 * Provides promise-based worker execution with progress callbacks and explicit
 * cancellation via worker termination.
 */

import type { WorkerRequest } from '../workers/crypto.worker';

export interface WorkerHandle<T> {
  promise: Promise<T>;
  cancel: () => void;
}

export type WorkerPayload = WorkerRequest extends infer U
  ? U extends WorkerRequest
    ? Omit<U, 'id'>
    : never
  : never;

export function runCryptoWorkerTask<T>(
  request: WorkerPayload,
  onProgress?: (percent: number, stage: string) => void,
): WorkerHandle<T> {
  const id = crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random());
  let worker: Worker | null = null;
  let rejectFn: ((err: Error) => void) | null = null;
  let settled = false;

  const promise = new Promise<T>((resolve, reject) => {
    rejectFn = reject;
    if (typeof Worker === 'undefined') {
      reject(new Error('Web Workers are not supported in this browser environment.'));
      return;
    }

    worker = new Worker(new URL('../workers/crypto.worker.ts', import.meta.url), {
      type: 'module',
    });

    worker.onmessage = (ev: MessageEvent<{ id: string; type: string; percent?: number; stage?: string; result?: T; error?: string }>) => {
      const msg = ev.data;
      if (msg.id !== id) return;
      if (msg.type === 'progress') {
        onProgress?.(msg.percent ?? 0, msg.stage ?? '');
      } else if (msg.type === 'result') {
        settled = true;
        worker?.terminate();
        worker = null;
        resolve(msg.result as T);
      } else if (msg.type === 'error') {
        settled = true;
        worker?.terminate();
        worker = null;
        reject(new Error(msg.error || 'Worker task failed.'));
      }
    };

    worker.onerror = (err) => {
      if (!settled) {
        settled = true;
        worker?.terminate();
        worker = null;
        reject(new Error(err.message || 'Worker execution error.'));
      }
    };

    worker.postMessage({ ...request, id });
  });

  const cancel = () => {
    if (!settled) {
      settled = true;
      worker?.terminate();
      worker = null;
      rejectFn?.(new Error('Operation cancelled by user.'));
    }
  };

  return { promise, cancel };
}
