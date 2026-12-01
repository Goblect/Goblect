import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { FileVaultTool } from '../../../components/tools/file-vault-tool';
import { ToolShell } from '../../../components/ui/shared';
import { getToolById } from '../../../lib/registry';

export const head: DocumentHead = {
  title: 'File & Text Encryptor — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Encrypt or decrypt single files, multi-file ZIP archives, or text messages locally in your browser with AES-256-GCM.',
    },
  ],
};

export default component$(() => {
  const tool = getToolById('file-encryptor')!;
  return (
    <ToolShell tool={tool}>
      <FileVaultTool />
    </ToolShell>
  );
});
