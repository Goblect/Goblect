import { $, component$, useSignal } from '@builder.io/qwik';
import { Link, type DocumentHead, useLocation } from '@builder.io/qwik-city';
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  CheckIcon,
  ExternalLinkIcon,
  InfoIcon,
  MenuIcon,
} from '../../components/icons/icons';
import {
  CHRONICLES,
  CHRONICLES_RESOURCE_GROUPS,
} from '../../lib/chronicles';

export default component$(() => {
  const loc = useLocation();
  const initialParam = loc.url.searchParams.get('chapter');
  const validInitial =
    initialParam && CHRONICLES.some((c) => c.id === initialParam)
      ? initialParam
      : 'about';

  const selectedId = useSignal<string>(validInitial);
  const sidebarOpen = useSignal<boolean>(true);
  const readerRef = useSignal<HTMLElement>();

  const isAboutView = selectedId.value === 'about';
  const activeIdx = CHRONICLES.findIndex((c) => c.id === selectedId.value);
  const chapter = activeIdx >= 0 ? CHRONICLES[activeIdx] : null;
  const prevChapter = activeIdx > 0 ? CHRONICLES[activeIdx - 1] : null;
  const nextChapter =
    activeIdx >= 0 && activeIdx < CHRONICLES.length - 1
      ? CHRONICLES[activeIdx + 1]
      : null;

  const selectEntry$ = $((id: string) => {
    selectedId.value = id;
    if (typeof window !== 'undefined') {
      if (window.innerWidth <= 900) {
        sidebarOpen.value = false;
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  return (
    <main class="page-main">
      <div
        class={{
          'chronicles-shell': true,
          'sidebar-closed': !sidebarOpen.value,
        }}
      >
        {/* Left Chapter Selection Drawer */}
        <aside
          class={{
            'chronicles-sidebar': true,
            closed: !sidebarOpen.value,
          }}
          aria-label="Goblect Chronicles navigation"
          aria-hidden={!sidebarOpen.value}
        >
          <div class="chronicles-sidebar-head">
            <div class="chronicles-sidebar-row">
              <div>
                <h2 class="chronicles-sidebar-title">Goblect Chronicles</h2>
                <p class="chronicles-sidebar-sub">
                  Everyday cybersecurity stories
                </p>
              </div>
              <button
                type="button"
                class="chronicles-close-btn"
                aria-label="Close chapters menu"
                title="Hide chapters"
                onClick$={() => {
                  sidebarOpen.value = false;
                }}
              >
                &times;
              </button>
            </div>
          </div>

          <div class="chronicles-menu">
            <button
              type="button"
              aria-current={isAboutView ? 'page' : undefined}
              class={{
                'chronicles-menu-item': true,
                'chronicles-about-item': true,
                active: isAboutView,
              }}
              onClick$={() => selectEntry$('about')}
            >
              <span class="chronicles-item-num chronicles-info-icon" aria-hidden="true">
                <InfoIcon />
              </span>
              <span class="chronicles-item-body">
                <span class="chronicles-item-title">About &amp; Resources</span>
                <span class="chronicles-item-topic">Overview &amp; urgent help</span>
              </span>
            </button>

            <div class="chronicles-menu-divider" role="separator">
              Story Chapters
            </div>

            {CHRONICLES.map((item) => {
              const isActive = item.id === selectedId.value;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  class={{
                    'chronicles-menu-item': true,
                    active: isActive,
                  }}
                  onClick$={() => selectEntry$(item.id)}
                >
                  <span class="chronicles-item-num">
                    {item.isPrologue ? '00' : item.id}
                  </span>
                  <span class="chronicles-item-body">
                    <span class="chronicles-item-title">{item.navTitle}</span>
                    <span class="chronicles-item-topic">{item.topic}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Full-Page Reading Surface */}
        <div ref={readerRef} class="chronicles-canvas">
          <div class="chronicles-topbar">
            <button
              type="button"
              class="chronicles-toggle-btn"
              aria-expanded={sidebarOpen.value}
              onClick$={() => {
                sidebarOpen.value = !sidebarOpen.value;
              }}
            >
              <MenuIcon />
              <span>{sidebarOpen.value ? 'Hide Chapters' : 'Chapters'}</span>
            </button>
          </div>

          {isAboutView || !chapter ? (
            <article class="chronicles-content" aria-live="polite">
              <header class="chronicles-reader-head">
                <div class="chronicles-eyebrow">
                  <span>About Goblect Chronicles</span>
                </div>
                <h1 class="chronicles-title">About Goblect Chronicles</h1>
              </header>

              <section class="chronicles-story">
                <p>
                  <strong>Goblect Chronicles</strong> is an educational story series created
                  for everyday readers &mdash; not only programmers or security specialists.
                  It follows Goblect and two ordinary people, Mira and Arun, as they face
                  familiar digital situations: reused passwords, suspicious messages, hidden
                  photo metadata, deceptive websites, hacked accounts, malware, two-factor
                  authentication, file checksums, encryption, payment scams, ransomware,
                  backups, tracking, and calm incident recovery.
                </p>
                <p>
                  Across the Prologue and thirteen connected chapters, short stories
                  introduce real security concepts in plain words, followed by practical
                  explanations, safe local exercises, and official external guides. You can
                  read the chapters in order or open any chapter directly from the left menu.
                </p>
              </section>

              <section class="chronicles-section">
                <div class="chronicles-ai-box">
                  <div class="chronicles-box-label">AI Authorship &amp; Scope</div>
                  <p>
                    <strong>Written by AI:</strong> This series was written by an artificial
                    intelligence system (ChatGPT by OpenAI) at the direction of the Goblect
                    creator, using publicly available cybersecurity research gathered in
                    December 2026. All characters, dialogue, and scenarios are fictional
                    educational examples.
                  </p>
                  <p style={{ marginBottom: 0 }}>
                    Guidance here is general education rather than individualized legal,
                    financial, or professional advice. Goblect is not affiliated with or
                    endorsed by the external organizations linked below.
                  </p>
                </div>
              </section>

              <section class="chronicles-section">
                <div class="chronicles-urgent-panel">
                  <div class="chronicles-urgent-badge">
                    <AlertTriangleIcon />
                    <span>Need Urgent Help?</span>
                  </div>
                  <p class="chronicles-urgent-lead">
                    If money, an account, or personal safety is at risk right now, act
                    immediately using the official resources below rather than reading through
                    every story first.
                  </p>
                  <p class="chronicles-urgent-note">
                    You can also{' '}
                    <button
                      type="button"
                      class="chronicles-inline-link"
                      onClick$={() => selectEntry$('13')}
                    >
                      read Chapter 13 (When Things Go Wrong)
                    </button>{' '}
                    for a step-by-step emergency checklist.
                  </p>
                </div>

                {CHRONICLES_RESOURCE_GROUPS.map((grp) => (
                  <div key={grp.group} class="chronicles-resource-group">
                    <h3>{grp.group}</h3>
                    <ul class="chronicles-resources">
                      {grp.items.map((res) => (
                        <li key={res.url}>
                          <a href={res.url} target="_blank" rel="noopener noreferrer">
                            <span>{res.label}</span>
                            <ExternalLinkIcon />
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </section>

              <footer class="chronicles-pager">
                <span />
                <button
                  type="button"
                  class="chronicles-page-btn next"
                  onClick$={() => selectEntry$('prologue')}
                >
                  <span>
                    <small>Begin Story</small>
                    <strong>Prologue: The Legend of Goblect</strong>
                  </span>
                  <span aria-hidden="true">&rarr;</span>
                </button>
              </footer>
            </article>
          ) : (
            <article class="chronicles-content" aria-live="polite">
              <header class="chronicles-reader-head">
                <div class="chronicles-eyebrow">
                  <span>{chapter.badge}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span>{chapter.topic}</span>
                </div>
                <h1 class="chronicles-title">{chapter.title}</h1>
              </header>

              <section class="chronicles-story">
                {chapter.isPrologue && (
                  <img
                    src="/assets/logo/goblet-origin-logo.png"
                    alt="Original Goblet logo"
                    class="pact-mascot"
                  />
                )}
                {chapter.story.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </section>

              {chapter.highlightQuote && (
                <blockquote class="chronicles-quote">{chapter.highlightQuote}</blockquote>
              )}

              <section class="chronicles-section">
                <h2>{chapter.understandingTitle}</h2>
                {chapter.understanding.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}

                <div class="chronicles-takeaways">
                  <div class="chronicles-box-label">Key Takeaways</div>
                  <ul>
                    {chapter.takeaways.map((item, i) => (
                      <li key={i}>
                        <CheckIcon />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>

              <section class="chronicles-section">
                <h2>{chapter.actionTitle}</h2>
                <ol class="chronicles-steps">
                  {chapter.actionSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </section>

              {chapter.trySafely && (
                <section class="chronicles-section">
                  <div class="chronicles-try-box">
                    <div class="chronicles-box-label">Try It Safely</div>
                    <p>{chapter.trySafely}</p>
                    {chapter.relatedTools && chapter.relatedTools.length > 0 ? (
                      <div class="tool-btn-row" style={{ marginTop: '10px' }}>
                        {chapter.relatedTools.map((tool) => (
                          <Link key={tool.route} href={tool.route} class="chronicles-tool-link">
                            {tool.label} &rarr;
                          </Link>
                        ))}
                      </div>
                    ) : (
                      chapter.relatedTool && (
                        <Link href="/" class="chronicles-tool-link">
                          Open {chapter.relatedTool} in Tools &rarr;
                        </Link>
                      )
                    )}
                  </div>
                </section>
              )}

              {chapter.resources.length > 0 && (
                <section class="chronicles-section">
                  <h2>Helpful External Resources</h2>
                  <ul class="chronicles-resources">
                    {chapter.resources.map((res) => (
                      <li key={res.url}>
                        <a href={res.url} target="_blank" rel="noopener noreferrer">
                          <span>{res.label}</span>
                          <ExternalLinkIcon />
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <footer class="chronicles-pager">
                {prevChapter ? (
                  <button
                    type="button"
                    class="chronicles-page-btn"
                    onClick$={() => selectEntry$(prevChapter.id)}
                  >
                    <ArrowLeftIcon />
                    <span>
                      <small>Previous</small>
                      <strong>{prevChapter.navTitle}</strong>
                    </span>
                  </button>
                ) : (
                  <span />
                )}

                {nextChapter && (
                  <button
                    type="button"
                    class="chronicles-page-btn next"
                    onClick$={() => selectEntry$(nextChapter.id)}
                  >
                    <span>
                      <small>Next</small>
                      <strong>{nextChapter.navTitle}</strong>
                    </span>
                    <span aria-hidden="true">&rarr;</span>
                  </button>
                )}
              </footer>
            </article>
          )}
        </div>
      </div>
    </main>
  );
});

export const head: DocumentHead = {
  title: 'Goblect Chronicles — Everyday Cybersecurity Stories',
  meta: [
    {
      name: 'description',
      content:
        'About Goblect Chronicles, urgent cybersecurity help resources, the Prologue, and 13 plain-language chapters explaining digital safety.',
    },
  ],
};
