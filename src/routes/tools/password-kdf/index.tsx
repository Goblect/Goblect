import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { PasswordKdfTool } from '../../../components/tools/password-kdf-tool';
import { ToolShell } from '../../../components/ui/shared';
import { getToolById } from '../../../lib/registry';

export const head: DocumentHead = {
  title: 'Password Hash & KDF Studio — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Hash and verify passwords with Argon2id, scrypt, bcrypt, PBKDF2, and expand keys via HKDF locally in a Web Worker.',
    },
  ],
};

export default component$(() => {
  const tool = getToolById('password-kdf')!;
  return (
    <ToolShell tool={tool}>
      <PasswordKdfTool />
    </ToolShell>
  );
});
