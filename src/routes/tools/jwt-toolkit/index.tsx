import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { JwtToolkitTool } from '../../../components/tools/jwt-toolkit-tool';
import { ToolShell } from '../../../components/ui/shared';
import { getToolById } from '../../../lib/registry';

export const head: DocumentHead = {
  title: 'JWT Inspector & Strict Verifier — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Inspect JWT claims and strictly verify signatures locally against explicit PEM/JWK/HMAC keys with alg:none rejection.',
    },
  ],
};

export default component$(() => {
  const tool = getToolById('jwt-toolkit')!;
  return (
    <ToolShell tool={tool}>
      <JwtToolkitTool />
    </ToolShell>
  );
});
