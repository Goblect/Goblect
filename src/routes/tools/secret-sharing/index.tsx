import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { SecretSharingTool } from '../../../components/tools/secret-sharing-tool';
import { ToolShell } from '../../../components/ui/shared';
import { getToolById } from '../../../lib/registry';

export const head: DocumentHead = {
  title: 'Shamir Secret Splitting — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Split recovery phrases or secrets into N shares requiring K shares to reconstruct using GF(256) Shamir secret sharing.',
    },
  ],
};

export default component$(() => {
  const tool = getToolById('secret-sharing')!;
  return (
    <ToolShell tool={tool}>
      <SecretSharingTool />
    </ToolShell>
  );
});
