import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { FileHashTool } from '../../../components/tools/file-hash-tool';
import { ToolShell } from '../../../components/ui/shared';
import { getToolById } from '../../../lib/registry';

export const head: DocumentHead = {
  title: 'Hash & HMAC Calculator — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Compute SHA-256, SHA-512, SHA-3, BLAKE3, BLAKE2, and HMAC digests in a background Web Worker.',
    },
  ],
};

export default component$(() => {
  const tool = getToolById('hash-hmac')!;
  return (
    <ToolShell tool={tool}>
      <FileHashTool />
    </ToolShell>
  );
});
