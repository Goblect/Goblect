import { component$ } from '@builder.io/qwik';
import { Link } from '@builder.io/qwik-city';

export const Footer = component$(() => {
  return (
    <footer class="site-footer" role="contentinfo">
      <div class="footer-inner">
        <div class="footer-brand">
          <img
            src="/assets/logo/Goblet_logo.webp"
            alt="Goblect"
            class="footer-logo"
            width={24}
            height={24}
            loading="lazy"
          />
          <span class="footer-brand-name">Goblect</span>
        </div>

        <p class="footer-tagline">
          100% client-side privacy &amp; cryptography suite. All encryption, hashing,
          password auditing, and metadata stripping happen directly in your browser.
        </p>

        <nav class="footer-links" aria-label="Footer navigation">
          <Link href="/" class="footer-link">
            Privacy Suite
          </Link>
          <Link href="/security/" class="footer-link">
            Security
          </Link>
          <Link href="/privacy-policy/" class="footer-link">
            Privacy Policy
          </Link>
          <Link href="/pact/" class="footer-link">
            The Pact
          </Link>
          <Link href="/about/" class="footer-link">
            About
          </Link>
          <Link href="/support/" class="footer-link">
            Support
          </Link>
        </nav>

        <p class="footer-copy">
          &copy; 2026 Goblect &mdash; Zero-Server Client-Side Architecture &mdash; AES-256-GCM &middot; Web Crypto API
        </p>
      </div>
    </footer>
  );
});
