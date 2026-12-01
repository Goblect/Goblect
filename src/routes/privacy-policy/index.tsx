import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';

export const head: DocumentHead = {
  title: 'Privacy Policy — Goblect',
  meta: [
    {
      name: 'description',
      content:
        'Goblect runs 100% locally in your browser with zero servers, zero accounts, zero analytics, and zero data collection.',
    },
  ],
};

export default component$(() => {
  return (
    <main class="page-main">
      <div class="page-container">
        <div class="page-hero">
          <div class="page-eyebrow">Zero Collection · Zero Telemetry</div>
          <h1 class="page-title">Privacy Policy</h1>
          <p class="page-lead">
            Goblect operates solely as static code inside your browser. We cannot see, intercept,
            log, or recover any files, passwords, keys, URLs, certificates, or text you process.
          </p>
        </div>

        <div class="content-section">
          <h2>What Stays on Your Device</h2>
          <ul>
            <li>
              <strong>Files &amp; Archives:</strong> All encryption, hashing, diffing, metadata
              removal, magic-byte inspection, and PDF/image redaction execute solely on your device.
            </li>
            <li>
              <strong>Passwords, Keys, TOTP Seeds &amp; Shamir Shares:</strong> Kept in volatile
              browser RAM only. Refreshing or closing the tab wipes them; Goblect never writes
              secrets to `localStorage`, `sessionStorage`, cookies, or `IndexedDB`.
            </li>
            <li>
              <strong>Camera Permission (QR Inspector Only):</strong> Camera access is never requested
              unless you click &ldquo;Start Camera Scan&rdquo; in the QR Inspector. Frames are decoded
              locally by `jsQR`, and all camera tracks stop immediately on capture or navigation.
            </li>
            <li>
              <strong>Offline Links &amp; Chronicles:</strong> URL Inspector never fetches URLs you
              paste. Clicking external educational links (such as NIST, EFF, or FTC guides in Goblect
              Chronicles) or the optional Ko-fi support button opens standard third-party pages in a
              new browser tab under `rel=&quot;noopener noreferrer&quot;`.
            </li>
          </ul>
        </div>

        <div class="content-section">
          <h2>Hosting Logs</h2>
          <p>
            Static asset hosting providers (such as Cloudflare Pages) deliver HTML, CSS, JavaScript,
            and offline WASM files when you first load the site and may record standard HTTP access
            metadata (such as IP address or user-agent) at the network layer according to the host&apos;s
            infrastructure policy. Once loaded, every Goblect utility runs offline in your browser.
          </p>
        </div>
      </div>
    </main>
  );
});
