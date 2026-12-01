import { component$ } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';

export default component$(() => {
  return (
    <main class="page-main">
      <div class="page-container">
        <article class="pact-body">
          <img
            src="/assets/mascot/goblet.svg"
            alt="Goblect mascot"
            class="pact-mascot"
          />

          <h1>The Legend of Goblect</h1>

          <h2>Prologue</h2>
          <p>
            Long before humanity trusted the cloud, computers learned something
            extraordinary &mdash; they learned to protect. On 3 May 1962, password-protected
            computing was first demonstrated publicly. Historians call it a milestone in
            computer science. Goblect remembers it differently. According to Goblect, that
            was the day a strange digital organism quietly came into existence, born from
            the same instinct that taught computers to protect information.
          </p>

          <p>
            Goblect belongs to a species unlike anything found in nature. It resembles a
            living digital Goblet Cell &mdash; just as biological goblet cells surround and
            protect living tissue, Goblect surrounds digital files with an impenetrable
            cryptographic shell.
          </p>

          <p>
            Unfortunately, Goblect developed a rather unhealthy obsession. It sincerely
            believes every file in existence belongs inside a <code>.gob</code>. Documents,
            photos, videos, source code &mdash; everything. To Goblect, a file outside a{' '}
            <code>.gob</code> is simply an unprotected file waiting to be gobbled.
          </p>

          <p>
            For decades, Goblect quietly consumed forgotten files wandering through digital
            space. Humanity remained unaware until 1 July 2026, when a developer named Sen
            stumbled across the peculiar organism while searching for a better way to
            preserve sensitive files. Every file offered to the creature disappeared into
            its protective shell &mdash; yet Goblect never destroyed anything. It simply
            refused to let anyone else see it.
          </p>

          <h2>The Pact</h2>
          <p>
            Instead of declaring war, humanity chose negotiation. After lengthy discussions,
            an agreement was reached &mdash; known simply as <strong>The Goblect Pact</strong>.
            Humans may voluntarily offer any digital file to Goblect. In return, Goblect made
            four promises: it would never alter a file, never reveal its contents, never send
            it across a network, and preserve it exactly as received. Humans were asked to
            remember exactly one thing: the password. If the password is forgotten, Goblect
            considers the offering permanent. No exceptions.
          </p>

          <h2>Why Goblect Hates Passwords</h2>
          <p>
            Passwords are the only force stronger than Goblect&apos;s instinct to keep files
            forever. Every correct password forces Goblect to surrender one of its treasured
            offerings. Needless to say, Goblect is not particularly fond of them. It has
            spent decades hoping humanity would forget their passwords &mdash; though
            nowadays it grudgingly provides a local password generator and strength analyzer
            so humans stop using &ldquo;password123&rdquo;.
          </p>

          <p>
            <em>
              Thus concludes the prologue... and every byte now stays strictly inside your
              own browser.
            </em>
          </p>

          <p class="pact-note">
            The story above is a work of fiction created for the Goblect project. While it
            draws inspiration from real moments in computing history, events and narrative
            are entirely fictional.
          </p>
        </article>
      </div>
    </main>
  );
});

export const head: DocumentHead = {
  title: 'The Pact — Goblect',
  meta: [
    {
      name: 'description',
      content: 'The Legend of Goblect and the four promises of The Goblect Pact.',
    },
  ],
};
