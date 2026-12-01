import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { DigitalSignaturesTool } from '../../../components/tools/digital-signatures-tool';
import { ToolShell } from '../../../components/ui/shared';
import { getToolById } from '../../../lib/registry';

export const head: DocumentHead = {
  title: 'Digital Signatures (Sign & Verify) — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Create and verify detached Ed25519, ECDSA, and RSA-PSS signatures for text or files inside your browser.',
    },
  ],
};

export default component$(() => {
  const tool = getToolById('digital-signatures')!;
  return (
    <ToolShell tool={tool}>
      <DigitalSignaturesTool />
    </ToolShell>
  );
});
