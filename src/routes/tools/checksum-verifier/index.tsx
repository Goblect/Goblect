import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { ChecksumVerifierTool } from '../../../components/tools/checksum-verifier-tool';
import { ToolShell } from '../../../components/ui/shared';
import { getToolById } from '../../../lib/registry';

export const head: DocumentHead = {
  title: 'Checksum & Diff Verifier — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Verify expected checksums, compare files byte-for-byte in a Web Worker, and validate sha256sum manifests.',
    },
  ],
};

export default component$(() => {
  const tool = getToolById('checksum-verifier')!;
  return (
    <ToolShell tool={tool}>
      <ChecksumVerifierTool />
    </ToolShell>
  );
});
