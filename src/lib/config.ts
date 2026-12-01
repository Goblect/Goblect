/**
 * Goblect — Global Client-Side Configuration & Bounded Limits
 * ─────────────────────────────────────────────────────────────────────────────
 * All cryptographic operations run 100% locally in the browser using the
 * Web Cryptography API and bundled TypeScript/WASM libraries.
 */

export const GOBLECT_CONFIG = {
  APP_NAME: 'Goblect',
  TAGLINE: 'Client-side privacy & security tools',

  /** PBKDF2-HMAC-SHA256 iterations for the outer metadata-hiding envelope */
  OUTER_KDF_ITERATIONS: 150_000,

  /** PBKDF2-HMAC-SHA256 iterations for the inner file-content key (OWASP 2023+) */
  INNER_KDF_ITERATIONS: 600_000,

  /** Legacy v1 outer KDF iteration count */
  LEGACY_V1_ITERATIONS: 100_000,

  /** Salt length in bytes (16 bytes = 128 bits) */
  SALT_BYTES: 16,

  /** AES-GCM IV length in bytes (12 bytes = 96 bits, NIST SP 800-38D) */
  IV_BYTES: 12,

  /** .gob container markers */
  GOB_MAGIC: '%gob',
  GOB_VERSION: 2,
  GOB_TEXT_PREFIX: 'gobtext1:',
  GOB_END_MARKER: '--- END OF NOTICE ---',

  /** Bounded processing limits to prevent browser OOM */
  MAX_SINGLE_FILE_BYTES: 50 * 1024 * 1024, // 50 MiB for in-memory AES-GCM
  MAX_ARCHIVE_UNCOMPRESSED_BYTES: 100 * 1024 * 1024, // 100 MiB zip-bomb guard
  MAX_ARCHIVE_ENTRIES: 250,
  MAX_ARCHIVE_COMPRESSION_RATIO: 100,
} as const;
