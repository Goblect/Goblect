import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';

export const head: DocumentHead = {
  title: 'Security Architecture — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'How Goblect runs all 21 cryptography, privacy, hashing, key, certificate, and redaction tools inside your browser with zero backend servers.',
    },
  ],
};

export default component$(() => {
  return (
    <main class="page-main">
      <div class="page-container">
        <div class="page-hero">
          <div class="page-eyebrow">100% Client-Side Execution</div>
          <h1 class="page-title">Security Architecture</h1>
          <p class="page-lead">
            Every operation across Goblect&apos;s 21 utilities executes locally in browser memory
            using the Web Cryptography API, Web Workers, and bundled offline WebAssembly modules.
            Zero user files, keys, or passphrases ever leave your device.
          </p>
        </div>

        <div class="content-section">
          <h2>File &amp; Archive Encryption (.gob v2 &amp; gobtext1:)</h2>
          <ul>
            <li>
              <strong>Two-Tier Envelope:</strong> Inner payload encrypted with AES-256-GCM using a
              unique 16-byte CSPRNG salt and 600,000 PBKDF2-HMAC-SHA256 iterations; outer envelope
              uses a separate 16-byte salt and 150,000 PBKDF2 iterations so even original filenames
              stay hidden until decrypted.
            </li>
            <li>
              <strong>AAD Header Binding (v2):</strong> Outer and inner AES-GCM ciphertexts bind
              domain-separated header metadata into Additional Authenticated Data (AAD), preventing
              version/parameter rollback tampering.
            </li>
            <li>
              <strong>Archive Safety Guards:</strong> Multi-file ZIP archives reject path traversal
              (<code>../</code>, drive letters, null bytes), enforce a 100 MiB uncompressed cap,
              cap entry count at 250, and block compression ratios over 100&times;.
            </li>
            <li>
              <strong>Legacy Compatibility:</strong> Old `.gob` v1 and legacy Gob-Goblet files
              decrypt seamlessly, with an optional user-supplied Advanced Legacy Pepper field.
            </li>
          </ul>
        </div>

        <div class="content-section">
          <h2>Cryptographic Primitives &amp; Workers</h2>
          <table class="info-table">
            <thead>
              <tr>
                <th>Domain</th>
                <th>Implementation</th>
                <th>Execution Context</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>AES-GCM, HMAC, ECDSA, ECDH, Ed25519, X25519, RSA-OAEP/PSS, HKDF</td>
                <td>Native Web Cryptography API (`SubtleCrypto`)</td>
                <td>Browser / Worker</td>
              </tr>
              <tr>
                <td>SHA-3, BLAKE3, BLAKE2b/s, SHA-2, SHA-1, MD5</td>
                <td>`@noble/hashes` incremental chunked streaming</td>
                <td>Dedicated Web Worker</td>
              </tr>
              <tr>
                <td>Argon2id, scrypt, bcrypt</td>
                <td>`hash-wasm` bundled WebAssembly</td>
                <td>Dedicated Web Worker</td>
              </tr>
              <tr>
                <td>JWT Verify &amp; Compact JWE</td>
                <td>`jose` (strict algorithm allowlist, `alg:none` blocked)</td>
                <td>Main Thread (RAM only)</td>
              </tr>
              <tr>
                <td>Shamir Secret Splitting</td>
                <td>`shamir-secret-sharing` over GF(256)</td>
                <td>Main Thread (RAM only)</td>
              </tr>
              <tr>
                <td>PDF Rasterization &amp; Rebuilding</td>
                <td>Bundled offline `pdfjs-dist` worker + `pdf-lib`</td>
                <td>Dedicated Local Worker</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="content-section">
          <h2>Explicit Security Boundaries</h2>
          <ul>
            <li>
              <strong>Static CSP &amp; Zero External Calls:</strong> Production deployments include{' '}
              <code>_headers</code> locking scripts to self + bundled WASM and restricting{' '}
              <code>connect-src</code> to <code>&apos;self&apos;</code> so no data can be
              exfiltrated to external APIs, fonts, or CDNs.
            </li>
            <li>
              <strong>bcrypt 72-Byte Safety:</strong> Goblect rejects passphrases longer than 72
              UTF-8 bytes in bcrypt rather than silently truncating them.
            </li>
            <li>
              <strong>Offline Verification Scope:</strong> URL Inspector decodes RFC 3492 Punycode
              IDNs, flags loopback/private hosts, and resolves nested redirects offline without
              fetching links or DNS; X.509 Inspector parses ASN.1 structures and verifies
              pasted Leaf &rarr; CA PEM chain signatures offline without live OCSP/CRL revocation
              queries; Metadata Scrubber rebuilds clean PDF documents removing Info, XMP,
              incremental revisions (<code>%%EOF</code>), catalog actions, and page annotations
              (while Document Redaction rasterizes pages when erasing rendered text).
            </li>
            <li>
              <strong>Ephemeral Memory Hygiene:</strong> Secrets live only in browser RAM (zero
              storage in cookies, <code>localStorage</code>, <code>sessionStorage</code>, or{' '}
              <code>IndexedDB</code>). Sensitive utilities provide explicit Wipe actions to clear
              reactive fields and revoke temporary object URLs immediately alongside mutable
              `Uint8Array` zeroization.
            </li>
          </ul>
        </div>
      </div>
    </main>
  );
});
