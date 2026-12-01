import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { PasswordAnalyzerTool } from '../../../components/tools/password-analyzer-tool';
import { ToolShell } from '../../../components/ui/shared';
import { getToolById } from '../../../lib/registry';

export const head: DocumentHead = {
  title: 'Password Strength Analyzer — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Analyze password crack resistance, dictionary matches, and entropy purely offline inside your browser.',
    },
  ],
};

export default component$(() => {
  const tool = getToolById('password-analyzer')!;
  return (
    <ToolShell tool={tool}>
      <PasswordAnalyzerTool />
    </ToolShell>
  );
});
