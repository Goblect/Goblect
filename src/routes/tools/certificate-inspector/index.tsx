import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { CertificateInspectorTool } from '../../../components/tools/certificate-inspector-tool';
import { ToolShell } from '../../../components/ui/shared';
import { getToolById } from '../../../lib/registry';

export const head: DocumentHead = {
  title: 'X.509 Certificate & Key Converter — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Inspect PEM or DER X.509 certificates (SANs, thumbprints, validity, key usages) and convert PEM/DER/JWK keys.',
    },
  ],
};

export default component$(() => {
  const tool = getToolById('certificate-inspector')!;
  return (
    <ToolShell tool={tool}>
      <CertificateInspectorTool />
    </ToolShell>
  );
});
