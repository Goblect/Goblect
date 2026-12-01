import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { RedactionTool } from '../../../components/tools/redaction-tool';
import { ToolShell } from '../../../components/ui/shared';
import { getToolById } from '../../../lib/registry';

export const head: DocumentHead = {
  title: 'Document & Image Redaction — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Irreversibly redact images and PDFs by rasterizing pages, burning opaque pixels, and rebuilding metadata-free outputs locally.',
    },
  ],
};

export default component$(() => {
  const tool = getToolById('redaction-tool')!;
  return (
    <ToolShell tool={tool}>
      <RedactionTool />
    </ToolShell>
  );
});
