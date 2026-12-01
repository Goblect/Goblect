import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { EncodingToolkitTool } from '../../../components/tools/encoding-toolkit-tool';
import { ToolShell } from '../../../components/ui/shared';
import { getToolById } from '../../../lib/registry';

export const head: DocumentHead = {
  title: 'Encoding & Decoding Toolkit — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Convert byte-accurately between Base64, Base64URL, RFC 4648 Base32, Hexadecimal, URL Percent-Encoding, and Binary.',
    },
  ],
};

export default component$(() => {
  const tool = getToolById('encoding-toolkit')!;
  return (
    <ToolShell tool={tool}>
      <EncodingToolkitTool />
    </ToolShell>
  );
});
