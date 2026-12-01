import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { PasswordGeneratorTool } from '../../../components/tools/password-generator-tool';
import { ToolShell } from '../../../components/ui/shared';
import { getToolById } from '../../../lib/registry';

export const head: DocumentHead = {
  title: 'Password Generator — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Generate cryptographically random passwords, diceware passphrases, PINs, and backup recovery codes in your browser.',
    },
  ],
};

export default component$(() => {
  const tool = getToolById('password-generator')!;
  return (
    <ToolShell tool={tool}>
      <PasswordGeneratorTool />
    </ToolShell>
  );
});
