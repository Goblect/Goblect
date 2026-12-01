import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { ShieldIcon } from '../../components/icons/icons';

export default component$(() => {
  return (
    <main class="page-main">
      <div class="page-container">
        <div class="page-hero">
          <div class="page-eyebrow">
            <ShieldIcon /> Security Architecture
          </div>
          <h1 class="page-title">Security Documentation</h1>
          <p class="page-lead">
            Goblect operates on a zero-server, 100% client-side architecture. All encryption,
            key derivation, hashing, password analysis, and metadata scrubbing run exclusively
            within your browser&apos;s sandbox.
          </p>
        </div>

        <section class="content-section">
          <h2>Cryptographic Specifications (.gob v2)</h2>
          <table class="info-table">
            <tbody>
              <tr>
                <th>Symmetric Cipher</th>
                <td>AES-256-GCM (Authenticated Encryption with Associated Data)</td>
              </tr>
              <tr>
                <th>Inner Key Derivation</th>
                <td>PBKDF2-HMAC-SHA256 &mdash; 600,000 iterations (OWASP recommended)</td>
              </tr>
              <tr>
                <th>Outer Envelope KDF</th>
                <td>PBKDF2-HMAC-SHA256 &mdash; 150,000 iterations (metadata hiding)</td>
              </tr>
              <tr>
                <th>Initialization Vector (IV)</th>
                <td>96-bit random per layer via <code>crypto.getRandomValues()</code></td>
              </tr>
              <tr>
                <th>Salts</th>
                <td>128-bit random outer salt + 128-bit random inner salt</td>
              </tr>
              <tr>
                <th>Authentication Tag</th>
                <td>128-bit GCM integrity tag (tamper detection)</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section class="content-section">
          <h2>Double-Layer Client-Side Envelope</h2>
          <p>
            Every <code>.gob</code> v2 file uses two independent AES-256-GCM encryption layers
            derived locally from your Pact Password and separate random 16-byte salts:
          </p>
          <ul>
            <li>
              <strong>Outer Layer:</strong> Encrypts the inner container JSON, concealing the
              original filename, original byte size, encryption timestamp, and inner salts
              from anyone inspecting the <code>.gob</code> file.
            </li>
            <li>
              <strong>Inner Layer:</strong> Encrypts the actual file payload using a
              600,000-round PBKDF2-HMAC-SHA256 key, defending against offline brute-force attacks.
            </li>
          </ul>
        </section>

        <section class="content-section">
          <h2>Local Utility Guarantees</h2>
          <ul>
            <li>
              <strong>Password Generator:</strong> Uses rejection sampling over{' '}
              <code>crypto.getRandomValues()</code> so every character and word has uniform probability.
            </li>
            <li>
              <strong>Password Strength Analyzer:</strong> Evaluates Shannon entropy, search-space
              entropy, keyboard walks, leetspeak tokens, and crack times offline with zero telemetry.
            </li>
            <li>
              <strong>Hash &amp; Checksum Engine:</strong> Computes SHA-256, SHA-384, SHA-512, and
              SHA-1 via native <code>SubtleCrypto.digest</code> alongside RFC 1321 MD5 and IEEE CRC-32.
            </li>
            <li>
              <strong>Metadata Scrubber:</strong> Performs lossless binary segment/chunk removal
              on JPEG, PNG, WebP, SVG, and MP3 files, plus optional Canvas pixel re-encoding.
            </li>
          </ul>
        </section>
      </div>
    </main>
  );
});

export const head: DocumentHead = {
  title: 'Security — Goblect',
  meta: [
    {
      name: 'description',
      content: 'Cryptographic specifications and 100% client-side security model for Goblect.',
    },
  ],
};
