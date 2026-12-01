import { component$, useSignal } from '@builder.io/qwik';
import type { DocumentHead } from '@builder.io/qwik-city';
import {
  ArrowLeftIcon,
  CheckShieldIcon,
  EraserIcon,
  GaugeIcon,
  HashIcon,
  KeyIcon,
  LayersIcon,
  LockIcon,
  ShieldIcon,
} from '../components/icons/icons';
import { FileVaultTool } from '../components/tools/file-vault-tool';
import { PasswordGeneratorTool } from '../components/tools/password-generator-tool';
import { PasswordAnalyzerTool } from '../components/tools/password-analyzer-tool';
import { FileHashTool } from '../components/tools/file-hash-tool';
import { ChecksumVerifierTool } from '../components/tools/checksum-verifier-tool';
import { MetadataRemoverTool } from '../components/tools/metadata-remover-tool';

type ToolId =
  | 'vault'
  | 'pw-gen'
  | 'pw-analyze'
  | 'hash'
  | 'checksum'
  | 'metadata';

interface ToolMeta {
  id: ToolId;
  shortLabel: string;
  title: string;
  badge: string;
  description: string;
  accent: 'green' | 'indigo' | 'cyan';
}

const TOOLS: ToolMeta[] = [
  {
    id: 'vault',
    shortLabel: 'File Vault',
    title: 'File Encryptor & Decryptor',
    badge: '.gob Vault',
    description:
      'Seal any file into a double-layer AES-256-GCM .gob container or retrieve an existing offering locally.',
    accent: 'green',
  },
  {
    id: 'pw-gen',
    shortLabel: 'Password Gen',
    title: 'Password Generator',
    badge: 'CSPRNG',
    description:
      'Generate unbiased random passwords and memorable diceware-style passphrases using Web Crypto.',
    accent: 'cyan',
  },
  {
    id: 'pw-analyze',
    shortLabel: 'Strength Audit',
    title: 'Password Strength Analyzer',
    badge: 'Entropy',
    description:
      'Audit password entropy, keyboard walks, dictionary tokens, and estimated offline/online crack times.',
    accent: 'indigo',
  },
  {
    id: 'hash',
    shortLabel: 'Hash Creator',
    title: 'File Hash Creator',
    badge: 'Digests',
    description:
      'Compute SHA-256, SHA-512, SHA-384, SHA-1, MD5, and CRC-32 hashes for files or text and export .sha256.',
    accent: 'green',
  },
  {
    id: 'checksum',
    shortLabel: 'Checksum Verify',
    title: 'Checksum Verifier',
    badge: 'Integrity',
    description:
      'Verify a file against an expected checksum hash (GNU/BSD/raw hex) or compare two files bit-for-bit.',
    accent: 'cyan',
  },
  {
    id: 'metadata',
    shortLabel: 'Metadata Scrubber',
    title: 'Metadata Remover',
    badge: 'Privacy',
    description:
      'Inspect and strip hidden EXIF, GPS coordinates, XMP, PNG chunks, SVG editor tags, and MP3 ID3 tags.',
    accent: 'indigo',
  },
];

function renderToolIcon(id: ToolId) {
  switch (id) {
    case 'vault':
      return <LockIcon />;
    case 'pw-gen':
      return <KeyIcon />;
    case 'pw-analyze':
      return <GaugeIcon />;
    case 'hash':
      return <HashIcon />;
    case 'checksum':
      return <CheckShieldIcon />;
    case 'metadata':
      return <EraserIcon />;
  }
}

export default component$(() => {
  const activeTool = useSignal<ToolId | null>(null);

  return (
    <>
      <section class="app-hero">
        <div class="app-hero-eyebrow">
          <span class="app-hero-icon">
            <ShieldIcon />
          </span>
          100% Client-Side &middot; Zero Servers &middot; Runs Locally
        </div>

        <h1 class="app-hero-title">
          Goblect <strong>guards</strong> your files &amp; privacy.
        </h1>

        <p class="app-hero-sub">
          {activeTool.value === null
            ? 'Choose a security utility below. Every cryptographic operation runs purely inside your browser with zero uploads or backend servers.'
            : 'All computations execute locally in your browser memory via the Web Cryptography API.'}
        </p>
      </section>

      <main class="app-main">
        <div class="suite-container">
          {activeTool.value === null ? (
            <>
              <div class="tool-hub-grid" role="list" aria-label="Goblect local tools">
                {TOOLS.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    role="listitem"
                    class="tool-hub-card"
                    onClick$={() => {
                      activeTool.value = tool.id;
                    }}
                  >
                    <div class="tool-hub-card-top">
                      <div
                        class={{
                          'tool-hub-icon': true,
                          'accent-indigo': tool.accent === 'indigo',
                          'accent-cyan': tool.accent === 'cyan',
                        }}
                      >
                        {renderToolIcon(tool.id)}
                      </div>
                      <span class="tool-hub-badge">{tool.badge}</span>
                    </div>
                    <h2 class="tool-hub-title">{tool.title}</h2>
                    <p class="tool-hub-desc">{tool.description}</p>
                    <span class="tool-hub-cta">Open tool &rarr;</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div class="app-wrap">
              <div class="workspace-header">
                <button
                  type="button"
                  class="back-hub-btn"
                  onClick$={() => {
                    activeTool.value = null;
                  }}
                >
                  <ArrowLeftIcon /> All Tools
                </button>

                <div class="tool-tabs" role="tablist" aria-label="Switch tool">
                  {TOOLS.map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      role="tab"
                      aria-selected={activeTool.value === tool.id}
                      class={{
                        'tool-tab': true,
                        active: activeTool.value === tool.id,
                      }}
                      onClick$={() => {
                        activeTool.value = tool.id;
                      }}
                    >
                      {renderToolIcon(tool.id)}
                      <span>{tool.shortLabel}</span>
                    </button>
                  ))}
                </div>
              </div>

              {activeTool.value === 'vault' && <FileVaultTool />}
              {activeTool.value === 'pw-gen' && <PasswordGeneratorTool />}
              {activeTool.value === 'pw-analyze' && <PasswordAnalyzerTool />}
              {activeTool.value === 'hash' && <FileHashTool />}
              {activeTool.value === 'checksum' && <ChecksumVerifierTool />}
              {activeTool.value === 'metadata' && <MetadataRemoverTool />}
            </div>
          )}

          <div class="sec-pills" aria-label="Security guarantees">
            <span class="sec-pill">
              <ShieldIcon /> AES-256-GCM
            </span>
            <span class="sec-pill">
              <KeyIcon /> PBKDF2-HMAC-SHA256 (600k rounds)
            </span>
            <span class="sec-pill">
              <LayersIcon /> Double-layer .gob envelope
            </span>
            <span class="sec-pill">
              <CheckShieldIcon /> 100% Browser-native
            </span>
          </div>
        </div>
      </main>
    </>
  );
});

export const head: DocumentHead = {
  title: 'Goblect — Client-Side Privacy & File Security Suite',
  meta: [
    {
      name: 'description',
      content:
        'Goblect is a 100% client-side privacy suite: AES-256-GCM file encryption, CSPRNG password generator, offline password strength analyzer, file hash creator, checksum verifier, and metadata remover.',
    },
  ],
};
