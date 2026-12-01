/**
 * Goblect — Shared Utility Registry
 * ─────────────────────────────────────────────────────────────────────────────
 * Single source of truth for tool metadata, categories, routes, supported
 * modes, browser requirements, and Goblect Chronicles cross-links.
 */

export type ToolCategory =
  | 'Encryption'
  | 'Passwords & Authentication'
  | 'Hashing & Integrity'
  | 'Privacy'
  | 'Cryptographic Keys & Signatures'
  | 'Developer Utilities';

export const TOOL_CATEGORIES: ToolCategory[] = [
  'Encryption',
  'Passwords & Authentication',
  'Hashing & Integrity',
  'Privacy',
  'Cryptographic Keys & Signatures',
  'Developer Utilities',
];

export type ToolIconId =
  | 'lock'
  | 'key'
  | 'gauge'
  | 'hash'
  | 'check-shield'
  | 'eraser'
  | 'clock'
  | 'shuffle'
  | 'cpu'
  | 'pen'
  | 'shield-lock'
  | 'share'
  | 'layers'
  | 'file-search'
  | 'eye-off'
  | 'badge'
  | 'award'
  | 'link'
  | 'qr'
  | 'code'
  | 'text-scan';

export interface ToolRegistryEntry {
  id: string;
  name: string;
  description: string;
  category: ToolCategory;
  route: string;
  icon: ToolIconId;
  modes: string[];
  chroniclesChapter?: {
    id: string;
    label: string;
  };
  compatibilityNote?: string;
}

export const TOOL_REGISTRY: ToolRegistryEntry[] = [
  {
    id: 'file-encryptor',
    name: 'File & Text Encryptor',
    description:
      'Lock single files, multi-file ZIP archives, or text messages with AES-256-GCM inside your browser, or unlock existing .gob files.',
    category: 'Encryption',
    route: '/tools/file-encryptor/',
    icon: 'lock',
    modes: ['Single File', 'Text', 'Multi-File Archive', 'Legacy .gob v1'],
    chroniclesChapter: { id: '09', label: 'Chapter 09: The Keeper of Secrets' },
    compatibilityNote: 'Requires Web Crypto API (SubtleCrypto AES-GCM & PBKDF2).',
  },
  {
    id: 'password-generator',
    name: 'Password Generator',
    description:
      'Create strong random passwords, EFF diceware passphrases, numeric PINs, backup-style codes, or custom-charset strings.',
    category: 'Passwords & Authentication',
    route: '/tools/password-generator/',
    icon: 'key',
    modes: ['Random Password', 'Passphrase', 'Numeric PIN', 'Backup-Style Codes', 'Custom Charset'],
    chroniclesChapter: { id: '01', label: 'Chapter 01: The Forgotten Password' },
  },
  {
    id: 'password-analyzer',
    name: 'Password Strength Analyzer',
    description:
      'Check password guessability, dictionary patterns, and crack-time estimates, or compare multiple passwords side by side.',
    category: 'Passwords & Authentication',
    route: '/tools/password-analyzer/',
    icon: 'gauge',
    modes: ['Single Audit', 'Compare Passwords'],
    chroniclesChapter: { id: '01', label: 'Chapter 01: The Forgotten Password' },
  },
  {
    id: 'hash-hmac',
    name: 'Hash & HMAC Generator',
    description:
      'Generate incremental hashes (SHA-256, SHA-512, SHA-3, BLAKE2, BLAKE3, legacy MD5/SHA-1) and create or verify HMACs.',
    category: 'Hashing & Integrity',
    route: '/tools/hash-hmac/',
    icon: 'hash',
    modes: ['Text', 'File', 'Hex Bytes', 'Base64 Bytes', 'HMAC Sign & Verify'],
    chroniclesChapter: { id: '08', label: 'Chapter 08: The Broken Seal' },
  },
  {
    id: 'checksum-verifier',
    name: 'Checksum Verifier',
    description:
      'Verify files against expected checksums or manifests, compare two files, and inspect exact binary byte differences.',
    category: 'Hashing & Integrity',
    route: '/tools/checksum-verifier/',
    icon: 'check-shield',
    modes: ['Expected Checksum', 'Two-File Compare', 'Binary Diff', 'Manifest Verify & Create'],
    chroniclesChapter: { id: '08', label: 'Chapter 08: The Broken Seal' },
  },
  {
    id: 'metadata-manager',
    name: 'Metadata Manager',
    description:
      'Inspect and selectively or completely remove EXIF, GPS, XMP, IPTC, TIFF, PNG, WebP, SVG, MP3, and PDF metadata.',
    category: 'Privacy',
    route: '/tools/metadata-manager/',
    icon: 'eraser',
    modes: ['Inspect Metadata', 'Remove Metadata'],
    chroniclesChapter: { id: '03', label: 'Chapter 03: The Invisible Footprints' },
  },
  {
    id: 'otp-authenticator',
    name: 'OTP Authenticator',
    description:
      'Generate live TOTP & HOTP codes, validate Base32 secrets, and parse or build otpauth:// QR provisioning URIs locally.',
    category: 'Passwords & Authentication',
    route: '/tools/otp-authenticator/',
    icon: 'clock',
    modes: ['TOTP', 'HOTP', 'otpauth:// URI & QR'],
    chroniclesChapter: { id: '07', label: 'Chapter 07: The Second Key' },
  },
  {
    id: 'random-generator',
    name: 'Secure Random Generator',
    description:
      'Generate cryptographically secure bytes, Hex, Base64, Base64URL tokens, unbiased bounded integers, and UUID v4/v7.',
    category: 'Developer Utilities',
    route: '/tools/random-generator/',
    icon: 'shuffle',
    modes: ['Bytes / Hex / Base64', 'Bounded Integers', 'UUID v4 & v7'],
  },
  {
    id: 'key-generator',
    name: 'Cryptographic Key Generator',
    description:
      'Generate AES, HMAC, RSA, ECDSA, ECDH, Ed25519, X25519, and true OpenSSH format keys in JWK, PEM, PKCS#8, SPKI, or Raw.',
    category: 'Cryptographic Keys & Signatures',
    route: '/tools/key-generator/',
    icon: 'cpu',
    modes: ['Symmetric Keys', 'Asymmetric Keys', 'OpenSSH Keypair'],
    chroniclesChapter: { id: '09', label: 'Chapter 09: The Keeper of Secrets' },
  },
  {
    id: 'digital-signatures',
    name: 'Digital Signatures',
    description:
      'Sign text or bounded files and verify detached signatures using Ed25519, ECDSA (P1363/DER), or RSA-PSS with key fingerprints.',
    category: 'Cryptographic Keys & Signatures',
    route: '/tools/digital-signatures/',
    icon: 'pen',
    modes: ['Sign', 'Verify Signature'],
    chroniclesChapter: { id: '08', label: 'Chapter 08: The Broken Seal' },
  },
  {
    id: 'asymmetric-encryption',
    name: 'Asymmetric Encryption (JWE)',
    description:
      'Encrypt and decrypt text or bounded files with standard JWE hybrid encryption (RSA-OAEP-256 / ECDH-ES + AES-256-GCM).',
    category: 'Encryption',
    route: '/tools/asymmetric-encryption/',
    icon: 'shield-lock',
    modes: ['Encrypt with Public Key', 'Decrypt with Private Key'],
    chroniclesChapter: { id: '09', label: 'Chapter 09: The Keeper of Secrets' },
  },
  {
    id: 'secret-sharing',
    name: 'Secret Sharing',
    description:
      'Split sensitive text or binary secrets into N shares using Shamir’s Secret Sharing so any K shares reconstruct the original.',
    category: 'Encryption',
    route: '/tools/secret-sharing/',
    icon: 'share',
    modes: ['Split Secret', 'Reconstruct Secret'],
    chroniclesChapter: { id: '09', label: 'Chapter 09: The Keeper of Secrets' },
  },
  {
    id: 'password-kdf',
    name: 'Password Hashing & KDF',
    description:
      'Hash and verify passwords with Argon2id, scrypt, bcrypt, or PBKDF2 in a Web Worker, or derive keys with HKDF.',
    category: 'Developer Utilities',
    route: '/tools/password-kdf/',
    icon: 'layers',
    modes: ['Password Hashing', 'Key Derivation (HKDF / KDF)'],
  },
  {
    id: 'file-inspector',
    name: 'File Inspector',
    description:
      'Inspect magic bytes, detect MIME mismatches vs file extension, preview headers in hex, and check structural signatures.',
    category: 'Privacy',
    route: '/tools/file-inspector/',
    icon: 'file-search',
    modes: ['Bounded File Inspection'],
    chroniclesChapter: { id: '06', label: 'Chapter 06: The Uninvited Guest' },
  },
  {
    id: 'redaction-tool',
    name: 'Document & Image Redaction',
    description:
      'Permanently black out sensitive regions on images or rasterized PDF pages and export flattened metadata-free files.',
    category: 'Privacy',
    route: '/tools/redaction/',
    icon: 'eye-off',
    modes: ['Image Redaction', 'Rasterized PDF Redaction'],
    chroniclesChapter: { id: '03', label: 'Chapter 03: The Invisible Footprints' },
  },
  {
    id: 'jwt-toolkit',
    name: 'JWT Toolkit',
    description:
      'Decode JWT headers and claims safely, inspect expiration timestamps, and verify signatures against supplied keys locally.',
    category: 'Developer Utilities',
    route: '/tools/jwt-toolkit/',
    icon: 'badge',
    modes: ['Decode (Untrusted)', 'Verify Signature'],
  },
  {
    id: 'certificate-inspector',
    name: 'Certificate & Key Inspector',
    description:
      'Decode X.509 PEM/DER certificates, inspect SANs, validity, key usage, and SHA-256 fingerprints, and convert key formats.',
    category: 'Cryptographic Keys & Signatures',
    route: '/tools/certificate-inspector/',
    icon: 'award',
    modes: ['Inspect X.509 Certificate', 'Key Format Conversion'],
  },
  {
    id: 'url-privacy',
    name: 'URL Privacy & Security',
    description:
      'Parse URL parts, detect lookalikes, Punycode, embedded credentials, and preview/remove tracking parameters locally.',
    category: 'Privacy',
    route: '/tools/url-privacy/',
    icon: 'link',
    modes: ['Inspect Structure', 'Clean Tracking Parameters'],
    chroniclesChapter: { id: '02', label: 'Chapter 02: A Letter from Nobody' },
  },
  {
    id: 'qr-toolkit',
    name: 'QR Code Toolkit',
    description:
      'Generate local QR codes (Text, URL, Wi-Fi, OTP, Contact) and inspect QR codes from images or optional camera input.',
    category: 'Privacy',
    route: '/tools/qr-toolkit/',
    icon: 'qr',
    modes: ['Generate QR', 'Inspect Image / Camera'],
    chroniclesChapter: { id: '04', label: 'Chapter 04: The False Door' },
  },
  {
    id: 'encoding-toolkit',
    name: 'Encoding Toolkit',
    description:
      'Convert between UTF-8 text, binary files, Base64, Base64URL, Base32, Hex, and URL percent-encoding with strict validation.',
    category: 'Developer Utilities',
    route: '/tools/encoding-toolkit/',
    icon: 'code',
    modes: ['Text & Binary', 'Strict / Permissive Decode'],
  },
  {
    id: 'text-privacy',
    name: 'Text Privacy Inspector',
    description:
      'Detect hidden zero-width/bidi characters, mixed-script homoglyphs, candidate API keys/secrets, and redact PII patterns.',
    category: 'Privacy',
    route: '/tools/text-privacy/',
    icon: 'text-scan',
    modes: ['Unicode & Homoglyph Audit', 'Secret Scan & PII Anonymize'],
    chroniclesChapter: { id: '12', label: 'Chapter 12: The Quiet Observer' },
  },
];

export function getToolById(id: string): ToolRegistryEntry | undefined {
  return TOOL_REGISTRY.find((t) => t.id === id);
}
