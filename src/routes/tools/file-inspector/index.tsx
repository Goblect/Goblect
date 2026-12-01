import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { FileInspectorTool } from '../../../components/tools/file-inspector-tool';
import { ToolShell } from '../../../components/ui/shared';
import { getToolById } from '../../../lib/registry';

export const head: DocumentHead = {
  title: 'File Type & Magic-Byte Inspector — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Identify true file formats via magic bytes, flag spoofed extensions or executable headers, and view a safe hex dump.',
    },
  ],
};

export default component$(() => {
  const tool = getToolById('file-inspector')!;
  return (
    <ToolShell tool={tool}>
      <FileInspectorTool />
    </ToolShell>
  );
});
