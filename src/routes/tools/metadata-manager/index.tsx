import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { MetadataRemoverTool } from '../../../components/tools/metadata-remover-tool';
import { ToolShell } from '../../../components/ui/shared';
import { getToolById } from '../../../lib/registry';

export const head: DocumentHead = {
  title: 'Metadata Inspector & Scrubber — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Inspect and selectively strip EXIF, GPS coordinates, XMP, IPTC, TIFF IFDs, ID3 tags, and PDF properties locally.',
    },
  ],
};

export default component$(() => {
  const tool = getToolById('metadata-manager')!;
  return (
    <ToolShell tool={tool}>
      <MetadataRemoverTool />
    </ToolShell>
  );
});
