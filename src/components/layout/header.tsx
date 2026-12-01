import {
  component$,
  useSignal,
  useStore,
  useVisibleTask$,
} from '@builder.io/qwik';
import { Link, useLocation } from '@builder.io/qwik-city';
import { CoffeeIcon, GithubIcon, MenuIcon } from '../icons/icons';

const NAV_LINKS = [
  { href: '/', label: 'Tools' },
  { href: '/chronicles/', label: 'Goblect Chronicles' },
  { href: '/about/', label: 'About' },
  { href: '/security/', label: 'Security' },
  { href: '/privacy-policy/', label: 'Privacy Policy' },
];

function normalizePath(path: string): string {
  if (!path || path === '/') return '/';
  return path.replace(/\/+$/, '') || '/';
}

function isRouteActive(href: string, pathname: string): boolean {
  const target = normalizePath(href);
  const current = normalizePath(pathname);
  if (target === '/') return current === '/';
  return current === target || current.startsWith(`${target}/`);
}

export const Header = component$(() => {
  const loc = useLocation();
  const mobileOpen = useSignal(false);
  const donateOpen = useSignal(false);
  const navRef = useSignal<HTMLElement>();
  const activePath = useSignal(normalizePath(loc.url.pathname));

  const indicator = useStore({
    left: 0,
    width: 0,
    visible: false,
    animate: false,
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(
    ({ track, cleanup }) => {
      const trackedPathname = track(() => loc.url.pathname);
      const effectivePath = normalizePath(
        typeof window !== 'undefined' && loc.isNavigating === false
          ? window.location.pathname
          : trackedPathname,
      );

      activePath.value = effectivePath;

      const updateIndicator = () => {
        const nav = navRef.value;
        if (!nav) return;

        const links = Array.from(nav.querySelectorAll<HTMLAnchorElement>('.nav-link'));
        const activeEl = links.find((a) =>
          isRouteActive(a.getAttribute('href') ?? '', effectivePath),
        );

        if (activeEl) {
          indicator.left = activeEl.offsetLeft;
          indicator.width = activeEl.offsetWidth;
          indicator.visible = true;
        } else {
          indicator.visible = false;
        }
      };

      updateIndicator();

      const rafId = requestAnimationFrame(() => {
        updateIndicator();
        indicator.animate = true;
      });

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          donateOpen.value = false;
        }
      };

      if (typeof document !== 'undefined' && 'fonts' in document) {
        document.fonts.ready.then(updateIndicator).catch(() => {});
      }

      window.addEventListener('resize', updateIndicator);
      window.addEventListener('keydown', handleKeyDown);
      cleanup(() => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', updateIndicator);
        window.removeEventListener('keydown', handleKeyDown);
      });
    },
    { strategy: 'document-ready' },
  );

  return (
    <>
      <header class="site-nav" role="banner">
        <div class="nav-inner">
          <Link href="/" class="nav-brand" aria-label="Goblect Home">
            <img
              src="/assets/logo/goblect-logo.svg"
              alt="Goblect"
              class="nav-logo-img"
              width={32}
              height={32}
            />
            <span class="nav-brand-name">Goblect</span>
          </Link>

          <nav
            ref={navRef}
            class="nav-links"
            aria-label="Site navigation"
            data-indicator-ready={indicator.visible ? 'true' : undefined}
          >
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                class="nav-link"
                aria-current={
                  isRouteActive(item.href, activePath.value) ? 'page' : undefined
                }
              >
                {item.label}
              </Link>
            ))}
            <span
              class="nav-underline"
              aria-hidden="true"
              style={{
                width: `${indicator.width}px`,
                transform: `translateX(${indicator.left}px)`,
                opacity: indicator.visible ? 1 : 0,
                transition: indicator.animate
                  ? 'transform 0.28s cubic-bezier(0.4, 0, 0.2, 1), width 0.28s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.18s ease'
                  : 'none',
              }}
            />
          </nav>

          <div class="nav-actions">
            <button
              type="button"
              class="nav-btn nav-btn-kofi"
              aria-label="Support Goblect"
              title="Support Goblect"
              onClick$={() => {
                donateOpen.value = true;
              }}
            >
              <span class="nav-btn-icon">
                <CoffeeIcon />
              </span>
              <span class="nav-btn-label">Support</span>
            </button>
            <a
              href="https://github.com/Goblect/Goblect"
              target="_blank"
              rel="noopener noreferrer"
              class="nav-btn nav-btn-ghost"
              aria-label="View source on GitHub"
              title="GitHub"
            >
              <span class="nav-btn-icon">
                <GithubIcon />
              </span>
              <span class="sr-only">GitHub</span>
            </a>
          </div>

          <button
            type="button"
            class="nav-menu-toggle"
            aria-expanded={mobileOpen.value}
            aria-controls="mobile-nav"
            aria-label="Toggle navigation menu"
            onClick$={() => {
              mobileOpen.value = !mobileOpen.value;
            }}
          >
            <MenuIcon />
          </button>
        </div>

        {mobileOpen.value && (
          <nav id="mobile-nav" class="mobile-nav" aria-label="Mobile navigation">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                class="mobile-nav-link"
                aria-current={
                  isRouteActive(item.href, activePath.value) ? 'page' : undefined
                }
                onClick$={() => {
                  mobileOpen.value = false;
                }}
              >
                {item.label}
              </Link>
            ))}
            <button
              type="button"
              class="mobile-nav-link mobile-nav-support"
              onClick$={() => {
                mobileOpen.value = false;
                donateOpen.value = true;
              }}
            >
              Support
            </button>
          </nav>
        )}
      </header>

      {donateOpen.value && (
        <div
          class="modal-backdrop"
          role="presentation"
          onClick$={(e, el) => {
            if (e.target === el) {
              donateOpen.value = false;
            }
          }}
        >
          <div
            class="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="donate-modal-title"
          >
            <button
              type="button"
              class="modal-close"
              aria-label="Close dialog"
              onClick$={() => {
                donateOpen.value = false;
              }}
            >
              &times;
            </button>
            <h2 id="donate-modal-title" class="modal-title">
              Donate
            </h2>
            <p class="modal-text">
              Goblect is 100% free and open source. A small donation helps keep
              development moving.
            </p>
            <p class="modal-text">
              Ko-fi allows guest donations, so no sign-up is needed.
            </p>
            <a
              href="https://ko-fi.com/xensenx"
              target="_blank"
              rel="noopener noreferrer"
              class="kofi-btn modal-cta"
            >
              <CoffeeIcon /> Support on Ko-fi
            </a>
          </div>
        </div>
      )}
    </>
  );
});
