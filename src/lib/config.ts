/**
 * Goblect — Global Client-Side Configuration
 * ─────────────────────────────────────────────────────────────────────────────
 * All cryptographic operations run 100% locally in the browser using the
 * Web Cryptography API. No external servers, workers, or network calls.
 */

export const GOBLECT_CONFIG = {
  APP_NAME: 'Goblect',
  TAGLINE: 'Client-side privacy & security suite',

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
  GOB_END_MARKER: '--- END OF NOTICE ---',
} as const;
