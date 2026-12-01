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
            Goblect (formerly Gob Goblet) is a 100% client-side, zero-server privacy and
            security suite built with Qwik and the Web Cryptography API. Everything executes
            directly in your browser — your files and passwords never touch a remote server.
          </p>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', margin: '28px 0 36px' }}>
          <img
            src="/assets/mascot/goblet.svg"
            alt="Goblect mascot"
            width={185}
            height={185}
            style={{ filter: 'drop-shadow(0 10px 28px rgba(74, 222, 128, 0.2))' }}
          />
        </div>

        <section class="content-section">
          <p>
            The Goblect identity draws inspiration from the biological goblet cell — a
            protective cell that surrounds and shields delicate tissue. In the same spirit,
            Goblect wraps your digital offerings inside a double-layer <code>.gob</code>{' '}
            protective shell and equips you with everyday local security utilities.
          </p>
        </section>

        <div class="feature-grid">
          <div class="feature-card">
            <div class="feature-icon">
              <ShieldIcon />
            </div>
            <h3 class="feature-title">Pure Client-Side Execution</h3>
            <p class="feature-body">
              No backend servers, no Cloudflare Workers, no cloud APIs. AES-256-GCM encryption,
              key derivation, hashing, and metadata scrubbing happen strictly inside your device memory.
            </p>
          </div>

          <div class="feature-card">
            <div class="feature-icon">
              <KeyIcon />
            </div>
            <h3 class="feature-title">Complete Privacy Toolkit</h3>
            <p class="feature-body">
              Beyond the <code>.gob</code> File Vault, Goblect includes a CSPRNG Password Generator,
              Offline Strength Analyzer, File Hash Creator, Checksum Verifier, and Metadata Remover.
            </p>
          </div>

          <div class="feature-card">
            <div class="feature-icon">
              <GithubIcon />
            </div>
            <h3 class="feature-title">Open &amp; Auditable</h3>
            <p class="feature-body">
              Built in TypeScript and Qwik with zero third-party cryptography blobs — relying on
              your browser&apos;s native, hardware-accelerated Web Cryptography API.
            </p>
          </div>
        </div>

        <div style={{ textAlign: 'center', marginTop: '44px' }}>
          <Link href="/pact/" class="action-btn" style={{ width: 'auto', display: 'inline-flex' }}>
            Read the full story in The Pact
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
        'Learn about Goblect, the 100% client-side privacy suite for file encryption, password auditing, hashing, checksums, and metadata removal.',
    },
  ],
};
