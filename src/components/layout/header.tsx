import { component$, useSignal } from '@builder.io/qwik';
import { Link, useLocation } from '@builder.io/qwik-city';
import { CoffeeIcon, GithubIcon, MenuIcon } from '../icons/icons';

const NAV_LINKS = [
  { href: '/', label: 'Suite' },
  { href: '/pact/', label: 'The Pact' },
  { href: '/about/', label: 'About' },
  { href: '/security/', label: 'Security' },
];

export const Header = component$(() => {
  const loc = useLocation();
  const mobileOpen = useSignal(false);

  const isActive = (href: string) => {
    const path = loc.url.pathname;
    if (href === '/') return path === '/';
    return path.startsWith(href);
  };

  return (
    <header class="site-nav" role="banner">
      <div class="nav-inner">
        <Link href="/" class="nav-brand" aria-label="Goblect Home">
          <img
            src="/assets/logo/Goblet_logo.webp"
            alt="Goblect"
            class="nav-logo-img"
            width={32}
            height={32}
          />
          <span class="nav-brand-name">Goblect</span>
          <span class="nav-brand-pill">Local</span>
        </Link>

        <nav class="nav-links" aria-label="Site navigation">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              class="nav-link"
              aria-current={isActive(item.href) ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div class="nav-actions">
          <Link
            href="/support/"
            class="nav-btn nav-btn-kofi"
            aria-label="Support Goblect"
            title="Support Goblect"
          >
            <span class="nav-btn-icon">
              <CoffeeIcon />
            </span>
            <span class="nav-btn-label">Support</span>
          </Link>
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
          {[...NAV_LINKS, { href: '/support/', label: 'Support' }].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              class="mobile-nav-link"
              aria-current={isActive(item.href) ? 'page' : undefined}
              onClick$={() => {
                mobileOpen.value = false;
              }}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
});
