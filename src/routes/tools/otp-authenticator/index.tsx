import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { OtpAuthenticatorTool } from '../../../components/tools/otp-authenticator-tool';
import { ToolShell } from '../../../components/ui/shared';
import { getToolById } from '../../../lib/registry';

export const head: DocumentHead = {
  title: 'TOTP / HOTP Authenticator Lab — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Test RFC 6238 TOTP and RFC 4226 HOTP 2FA tokens, Base32 keys, and otpauth:// QR provisioning locally in memory.',
    },
  ],
};

export default component$(() => {
  const tool = getToolById('otp-authenticator')!;
  return (
    <ToolShell tool={tool}>
      <OtpAuthenticatorTool />
    </ToolShell>
  );
});
