import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { RandomGeneratorTool } from '../../../components/tools/random-generator-tool';
import { ToolShell } from '../../../components/ui/shared';
import { getToolById } from '../../../lib/registry';

export const head: DocumentHead = {
  title: 'Randomness & UUID Generator — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Generate unbiased cryptographically secure random bytes, bounded integers, and RFC 9562 UUID v4/v7 tokens locally.',
    },
  ],
};

export default component$(() => {
  const tool = getToolById('random-generator')!;
  return (
    <ToolShell tool={tool}>
      <RandomGeneratorTool />
    </ToolShell>
  );
});
