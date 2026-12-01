import { component$ } from '@builder.io/qwik';
import { Link, type DocumentHead } from '@builder.io/qwik-city';
import { GithubIcon, KeyIcon, ShieldIcon } from '../../components/icons/icons';

export default component$(() => {
  return (
    <main class="page-main">
      <div class="page-container">
        <div class="page-hero">
          <div class="page-eyebrow">
            <ShieldIcon /> About Goblect
          </div>
          <h1 class="page-title">What is Goblect?</h1>
          <p class="page-lead">
            Goblect is a 100% client-side, zero-server privacy toolkit built with Qwik
            and the Web Cryptography API. Everything executes directly in your browser
            &mdash; your files and passwords never touch a remote server.
          </p>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', margin: '28px 0 36px' }}>
          <img
            src="/assets/logo/goblect-logo.svg"
            alt="Goblect logo"
            width={140}
            height={140}
          />
        </div>

        <section class="content-section">
          <p>
            The Goblect identity draws inspiration from the biological goblet cell &mdash; a
            protective cell that surrounds and shields delicate tissue. In the same spirit,
            Goblect wraps your digital offerings inside a double-layer <code>.gob</code>{' '}
            protective shell and equips you with everyday local security tools.
          </p>
        </section>

        <div class="feature-grid">
          <div class="feature-card">
            <div class="feature-icon">
              <ShieldIcon />
            </div>
            <h3 class="feature-title">Pure Client-Side Execution</h3>
            <p class="feature-body">
              No backend servers or cloud APIs. AES-256-GCM encryption, key derivation,
              hashing, and metadata removal happen strictly inside your device memory.
            </p>
          </div>

          <div class="feature-card">
            <div class="feature-icon">
              <KeyIcon />
            </div>
            <h3 class="feature-title">Complete Privacy Toolkit</h3>
            <p class="feature-body">
              Alongside the <code>.gob</code> File Encryptor, Goblect includes a Password
              Generator, Strength Analyzer, File Hash Creator, Checksum Verifier, and
              Metadata Remover.
            </p>
          </div>

          <div class="feature-card">
            <div class="feature-icon">
              <GithubIcon />
            </div>
            <h3 class="feature-title">Open &amp; Auditable</h3>
            <p class="feature-body">
              Built in TypeScript and Qwik with zero third-party cryptography blobs &mdash;
              relying on your browser&apos;s native, hardware-accelerated Web Cryptography API.
            </p>
          </div>
        </div>

        <section class="content-section" style={{ marginTop: '48px' }}>
          <h2>Frequently Asked Questions</h2>

          <h3>Is Goblect free?</h3>
          <p>Yes. Goblect is 100% free and open source.</p>

          <h3>Does Goblect work completely offline?</h3>
          <p>
            Yes. Every tool &mdash; including <code>.gob</code> file encryption and
            decryption, password generation, strength checking, hashing, checksum
            verification, and metadata removal &mdash; runs locally in your browser with
            zero server calls.
          </p>

          <h3>What happens if I forget my Pact Password?</h3>
          <p>
            The file cannot be recovered. Because there is no server, no account, and no
            backdoor, Goblect considers an offering without its password permanent.
          </p>

          <h3>Report an Issue</h3>
          <p>
            Found a bug or want to suggest a feature? Visit{' '}
            <a
              href="https://github.com/Goblect/Goblect"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub
            </a>{' '}
            or email <a href="mailto:xensenx.dev@gmail.com">xensenx.dev@gmail.com</a>.
          </p>
        </section>

        <div style={{ textAlign: 'center', marginTop: '44px' }}>
          <Link href="/chronicles/" class="action-btn" style={{ width: 'auto', display: 'inline-flex' }}>
            Read Goblect Chronicles
          </Link>
        </div>
      </div>
    </main>
  );
});

export const head: DocumentHead = {
  title: 'About — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Learn about Goblect, the 100% client-side privacy tools for file encryption, password auditing, hashing, checksums, and metadata removal.',
    },
  ],
};
