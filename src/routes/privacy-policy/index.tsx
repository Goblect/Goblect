import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { ShieldIcon } from '../../components/icons/icons';

export default component$(() => {
  return (
    <main class="page-main">
      <div class="page-container">
        <div class="page-hero">
          <div class="page-eyebrow">
            <ShieldIcon /> Privacy Policy
          </div>
          <h1 class="page-title">Privacy Policy</h1>
          <p class="page-lead">Effective date: December 2026 &mdash; Zero Collection, Zero Servers</p>
        </div>

        <section class="content-section">
          <h2>What We Collect</h2>
          <p>
            <strong>Nothing.</strong> No files, no passwords, no hashes, no metadata, no analytics,
            no tracking cookies, and no user accounts.
          </p>
        </section>

        <section class="content-section">
          <h2>How Goblect Works</h2>
          <p>
            Unlike earlier server-assisted prototypes, Goblect runs <strong>100% locally</strong>{' '}
            inside your browser. All file encryption, decryption, password generation, password
            auditing, cryptographic hashing, checksum comparison, and metadata scrubbing execute
            strictly on your device using browser-native APIs.
          </p>
          <p>
            No files, passwords, or derived keys are ever transmitted over the network. Once the
            application is loaded, all tools function offline.
          </p>
        </section>

        <section class="content-section">
          <h2>Third-Party Assets</h2>
          <p>
            Visual brand assets (logos, icons, and mascot) are bundled directly with the Goblect
            application in its local <code>/assets/</code> directory rather than loaded from
            external asset CDNs.
          </p>
        </section>

        <section class="content-section">
          <h2>Contact</h2>
          <p>
            Questions regarding privacy or security can be sent to{' '}
            <a href="mailto:xensenx.dev@gmail.com">xensenx.dev@gmail.com</a>.
          </p>
        </section>
      </div>
    </main>
  );
});

export const head: DocumentHead = {
  title: 'Privacy Policy — Goblect',
  meta: [
    {
      name: 'description',
      content: 'Goblect collects nothing. All cryptography and file tools run 100% locally in your browser.',
    },
  ],
};
