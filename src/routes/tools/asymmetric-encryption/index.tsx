import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { AsymmetricEncryptionTool } from '../../../components/tools/asymmetric-encryption-tool';
import { ToolShell } from '../../../components/ui/shared';
import { getToolById } from '../../../lib/registry';

export const head: DocumentHead = {
  title: 'Hybrid Public-Key Encryption (JWE) — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Encrypt messages to RSA-OAEP-256 or ECDH-ES public keys using Compact JWE (A256GCM) purely in your browser.',
    },
  ],
};

export default component$(() => {
  const tool = getToolById('asymmetric-encryption')!;
  return (
    <ToolShell tool={tool}>
      <AsymmetricEncryptionTool />
    </ToolShell>
  );
});
