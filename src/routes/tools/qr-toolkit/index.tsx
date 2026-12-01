import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { QrToolkitTool } from '../../../components/tools/qr-toolkit-tool';
import { ToolShell } from '../../../components/ui/shared';
import { getToolById } from '../../../lib/registry';

export const head: DocumentHead = {
  title: 'QR Code Generator & Safe Inspector — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Create QR codes offline for text, Wi-Fi, or vCard, and inspect QR images or camera scans before opening links.',
    },
  ],
};

export default component$(() => {
  const tool = getToolById('qr-toolkit')!;
  return (
    <ToolShell tool={tool}>
      <QrToolkitTool />
    </ToolShell>
  );
});
