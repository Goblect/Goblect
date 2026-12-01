import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import { CoffeeIcon, GithubIcon } from '../../components/icons/icons';

export default component$(() => {
  return (
    <main class="page-main">
      <div class="page-container">
        <div class="page-hero">
          <h1 class="page-title">Support Goblect</h1>
          <p class="page-lead">
            Goblect is free, open-source, ad-free, and completely client-side.
          </p>
        </div>

        <div class="support-hero-card">
          <h2>Support Continued Development</h2>
          <p>
            If Goblect helps protect your files and workflow, consider buying Sen a coffee to
            support future privacy tools and updates.
          </p>
          <a
            href="https://ko-fi.com/xensenx"
            target="_blank"
            rel="noopener noreferrer"
            class="kofi-btn"
          >
            <CoffeeIcon /> Support on Ko-fi
          </a>
        </div>

        <section class="content-section">
          <h2>Frequently Asked Questions</h2>

          <h3>Does Goblect work completely offline?</h3>
          <p>
            Yes. Every tool &mdash; including <code>.gob</code> v2 encryption and decryption,
            password generation, strength auditing, hashing, checksum verification, and metadata
            scrubbing &mdash; runs 100% locally in your browser with zero server calls.
          </p>

          <h3>What happens if I forget my Pact Password?</h3>
          <p>
            The file cannot be recovered. Because there is no server, no account, and no backdoor,
            Goblect considers an offering without its password permanent.
          </p>

          <h3>What about legacy v1 .gob files?</h3>
          <p>
            Legacy v1 files relied on an external server-side pepper that has been retired in
            favor of Goblect&apos;s pure client-side v2 format (with 600,000 PBKDF2 rounds).
          </p>

          <h3>Report an Issue</h3>
          <p>
            Found a bug or want to suggest a feature? Visit{' '}
            <a href="https://github.com/Goblect/Goblect" target="_blank" rel="noopener noreferrer">
              <span style={{ display: 'inline-flex', width: '15px', height: '15px', verticalAlign: 'text-bottom', marginRight: '4px' }}>
                <GithubIcon />
              </span>
              GitHub
            </a>{' '}
            or email <a href="mailto:xensenx.dev@gmail.com">xensenx.dev@gmail.com</a>.
          </p>
        </section>
      </div>
    </main>
  );
});

export const head: DocumentHead = {
  title: 'Support — Goblect',
  meta: [
    {
      name: 'description',
      content: 'Support Goblect development and read frequently asked questions.',
    },
  ],
};
