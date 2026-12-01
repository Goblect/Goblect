import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { KeyGeneratorTool } from '../../../components/tools/key-generator-tool';
import { ToolShell } from '../../../components/ui/shared';
import { getToolById } from '../../../lib/registry';

export const head: DocumentHead = {
  title: 'Cryptographic Key & SSH Generator — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Generate Ed25519, OpenSSH, X25519, ECDSA, ECDH, RSA-OAEP, AES, and HMAC keys locally in JWK, PEM, and raw formats.',
    },
  ],
};

export default component$(() => {
  const tool = getToolById('key-generator')!;
  return (
    <ToolShell tool={tool}>
      <KeyGeneratorTool />
    </ToolShell>
  );
});
