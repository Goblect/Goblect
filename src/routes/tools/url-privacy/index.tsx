import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { UrlPrivacyTool } from '../../../components/tools/url-privacy-tool';
import { ToolShell } from '../../../components/ui/shared';
import { getToolById } from '../../../lib/registry';

export const head: DocumentHead = {
  title: 'URL Inspector & Tracker Cleaner — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Inspect URL components, Public Suffix registrable domains, Punycode labels, and strip tracking parameters offline.',
    },
  ],
};

export default component$(() => {
  const tool = getToolById('url-privacy')!;
  return (
    <ToolShell tool={tool}>
      <UrlPrivacyTool />
    </ToolShell>
  );
});
