import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { TextPrivacyTool } from '../../../components/tools/text-privacy-tool';
import { ToolShell } from '../../../components/ui/shared';
import { getToolById } from '../../../lib/registry';

export const head: DocumentHead = {
  title: 'Text Privacy, Unicode & PII Redactor — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Detect invisible zero-width & bidi characters, mixed-script homoglyphs, secret key candidates, and redact PII locally.',
    },
  ],
};

export default component$(() => {
  const tool = getToolById('text-privacy')!;
  return (
    <ToolShell tool={tool}>
      <TextPrivacyTool />
    </ToolShell>
  );
});
