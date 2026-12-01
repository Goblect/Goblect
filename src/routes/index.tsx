import { component$, useSignal } from '@builder.io/qwik';
import { Link, type DocumentHead } from '@builder.io/qwik-city';
import {
  ArrowRightIcon,
  SearchIcon,
  ToolIcon,
} from '../components/icons/icons';
import {
  TOOL_CATEGORIES,
  TOOL_REGISTRY,
  type ToolCategory,
} from '../lib/registry';

export const head: DocumentHead = {
  title: 'Goblect — Client-Side Security & Cryptography Toolkit',
  meta: [
    {
      name: 'description',
      content:
        '100% browser-side cryptography, password, integrity, privacy, certificate, and redaction utilities with zero servers or uploads.',
    },
  ],
};

export default component$(() => {
  const searchQuery = useSignal('');
  const activeCategory = useSignal<'All' | ToolCategory>('All');

  const query = searchQuery.value.trim().toLowerCase();
  const filteredTools = TOOL_REGISTRY.filter((tool) => {
    const matchesCat =
      activeCategory.value === 'All' || tool.category === activeCategory.value;
    if (!matchesCat) return false;
    if (!query) return true;
    const haystack = [
      tool.name,
      tool.description,
      tool.category,
      ...tool.modes,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  });

  return (
    <main class="app-main">
      <div class="suite-container">
        <div class="directory-toolbar">
          <div class="directory-search-row">
            <div class="directory-search-wrap">
              <span class="directory-search-icon">
                <SearchIcon />
              </span>
              <input
                type="search"
                class="directory-search-input"
                aria-label="Search tools"
                placeholder="Search tools, algorithms, or tasks (e.g. AES, TOTP, JWT, PDF, EXIF, Shamir)..."
                value={searchQuery.value}
                onInput$={(_, el) => {
                  searchQuery.value = el.value;
                }}
              />
            </div>
            <span class="directory-count-note">
              Showing {filteredTools.length} of {TOOL_REGISTRY.length} local utilities
            </span>
          </div>

          <div class="category-tabs" role="tablist" aria-label="Filter tools by category">
            <button
              type="button"
              class={`cat-tab ${activeCategory.value === 'All' ? 'active' : ''}`}
              onClick$={() => {
                activeCategory.value = 'All';
              }}
            >
              All ({TOOL_REGISTRY.length})
            </button>
            {TOOL_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                class={`cat-tab ${activeCategory.value === cat ? 'active' : ''}`}
                onClick$={() => {
                  activeCategory.value = cat;
                }}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {filteredTools.length === 0 ? (
          <div class="empty-state-box">
            <p>No tools match &ldquo;{searchQuery.value}&rdquo;.</p>
            <button
              type="button"
              class="secondary-btn"
              style={{ marginTop: '12px' }}
              onClick$={() => {
                searchQuery.value = '';
                activeCategory.value = 'All';
              }}
            >
              Clear Search &amp; Filters
            </button>
          </div>
        ) : (
          <div class="tool-hub-grid">
            {filteredTools.map((tool) => (
              <Link key={tool.id} href={tool.route} class="tool-hub-card">
                <div class="tool-hub-header">
                  <div class="tool-hub-icon">
                    <ToolIcon id={tool.icon} />
                  </div>
                  <h2 class="tool-hub-title">{tool.name}</h2>
                  <span class="tool-hub-arrow">
                    <ArrowRightIcon />
                  </span>
                </div>
                <p class="tool-hub-desc">{tool.description}</p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
});
