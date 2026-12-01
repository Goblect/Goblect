# Goblect Security & Architecture Documentation

Goblect is a static, 100% client-side privacy, cryptography, and educational toolkit built with Qwik City (`dist/` SSG output). All cryptographic, hashing, metadata, certificate, and document-redaction operations execute locally in the user's browser with zero backend APIs or remote telemetry.

---

## 1. Threat Model & Privacy Guarantees

- **Zero Server Storage / Upload:** No files, passphrases, private keys, JWTs, certificates, TOTP secrets, or plaintext inputs leave the browser process.
- **No Persistent Secret Storage:** Secrets exist strictly in volatile JavaScript runtime state (`noSerialize(...)` wrappers for binary buffers/File handles) and are never written to `localStorage`, `sessionStorage`, `IndexedDB`, cookies, or URL fragments.
- **Zero External Runtime Calls:** No Google Fonts CDN, no remote WASM fetches, and no automatic fetch/prefetch of user-inspected URLs (`url-privacy`), JWT remote headers (`jku`/`x5u`), or QR payloads.
- **Content Security Policy (`public/_headers`):**
  - Restricts `default-src 'self'`, `object-src 'none'`, `form-action 'none'`, `frame-ancestors 'none'`, and `connect-src 'self'` (permitting only same-origin Qwik module/bundle-graph loads while blocking third-party network exfiltration).
  - Permits `'wasm-unsafe-eval'` for bundled `hash-wasm` WebAssembly and `'self' blob:` for Web Workers.

> **Browser Memory Caveat:** Because JavaScript runtimes manage garbage collection automatically, Goblect overwrites mutable temporary `Uint8Array` buffers via `zeroizeBytes(...)` where possible, but immutable JavaScript strings cannot be deterministically zeroized in RAM until collected. Users handling ultra-sensitive material should close the tab/browser when done.

---

## 2. `.gob` v2 & `gobtext1:` Cryptographic Architecture

### `.gob` v2 Container Format
1. **Inner Encryption Layer:**
   - Random 16-byte salt + random 12-byte IV (`crypto.getRandomValues`).
   - Key derived with `PBKDF2-HMAC-SHA256` at **600,000 iterations**.
   - Payload encrypted using `AES-256-GCM` with Additional Authenticated Data (`goblect:v2:inner:<kind>:<iterations>`).
   - Multi-file archives (`kind === 'archive'`) bundle files via `fflate` (`zipSync`) inside the inner ciphertext so filenames stay hidden until decryption.
2. **Outer Metadata-Hiding Envelope:**
   - Random 16-byte salt + random 12-byte IV.
   - Key derived with `PBKDF2-HMAC-SHA256` at **150,000 iterations**.
   - Encrypts serialized inner metadata + ciphertext with `AES-256-GCM` binding AAD (`goblect:v2:outer:PBKDF2-HMAC-SHA256:150000`).
3. **Backward Compatibility & Archive Safety:**
   - `.gob` v1 and legacy `Gob-Goblet` containers remain readable via `parseGobFile` + `retrieveFileLocally`.
   - `Gob-Goblet`'s optional deployment `SECRET_PEPPER` (never committed in source; public defaults used empty pepper) is supported optionally through the Advanced Legacy Decryption field.
   - Safe ZIP extraction rejects `..` traversal, Windows drive letters, null bytes, total extracted bytes above `100 MiB`, entry counts above `250`, and compression ratios exceeding `100:1`.

---

## 3. Tool Inventory & Library Map (21 Utilities)

| Route | Tool | Core Engine & Safeguards |
|---|---|---|
| `/tools/file-encryptor/` | File & Text Encryptor | Web Crypto AES-256-GCM + `fflate` safe ZIP + `.gob` v1/v2 + `gobtext1:` |
| `/tools/password-generator/` | Password Generator | Rejection-sampled `crypto.getRandomValues`, 512-word passphrase, PIN, recovery codes |
| `/tools/password-analyzer/` | Password Strength Analyzer | Lazy `@zxcvbn-ts/core` + English/common dictionaries + Shannon/math entropy |
| `/tools/hash-hmac/` | Hash & HMAC Calculator | Web Worker (`hash-file`) + `@noble/hashes` (SHA-2/3, BLAKE3/2, legacy) + Web Crypto HMAC |
| `/tools/checksum-verifier/` | Checksum & Diff Verifier | Worker single-file verify, two-file compare, byte diff offsets, manifest check/build |
| `/tools/metadata-manager/` | Metadata Inspector & Scrubber | Selective lossless EXIF/GPS/XMP/IPTC/TIFF IFD/PNG/WebP/SVG/ID3 & PDF `pdf-lib` cleaner |
| `/tools/otp-authenticator/` | TOTP / HOTP Authenticator Lab | RFC 4226 / RFC 6238 Web Crypto HMAC, 64-bit unsigned counter, Base32, `qrcode` |
| `/tools/random-generator/` | Randomness & UUID Generator | Rejection-sampled CSPRNG bytes, bounded integers, RFC 9562 UUID v4 & monotonic v7 |
| `/tools/key-generator/` | Cryptographic Key & SSH Gen | Ed25519 (`openssh-key-v1`), X25519, ECDSA, ECDH, RSA-OAEP/PSS, AES, HMAC, JWK/PEM/DER |
| `/tools/digital-signatures/` | Digital Signatures | Web Crypto Ed25519, ECDSA P-256/P-384, RSA-PSS sign & verify + SPKI fingerprints |
| `/tools/asymmetric-encryption/` | Hybrid Public-Key Encryption | `jose` Compact JWE (`RSA-OAEP-256` & `ECDH-ES+A256KW` with `A256GCM`) |
| `/tools/secret-sharing/` | Shamir Secret Splitting | GF(256) `shamir-secret-sharing` with versioned `gobshare1:` duplicate/threshold checks |
| `/tools/password-kdf/` | Password Hash & KDF Studio | Worker-backed `hash-wasm` Argon2id/scrypt/bcrypt (strict >72B reject), PBKDF2, HKDF |
| `/tools/file-inspector/` | File Type & Magic-Byte Inspector | Bounded 16 KiB slice read, `file-type` magic MIME detection, executable & spoof checks |
| `/tools/redaction/` | Document & Image Redaction | Canvas box painting; offline `pdfjs-dist` rasterizer + `pdf-lib` image-only PDF rebuild |
| `/tools/jwt-toolkit/` | JWT Inspector & Verifier | Unverified inspect vs `jose` strict verify (`alg:none` & `jku`/`x5u` fetch blocked) |
| `/tools/certificate-inspector/` | X.509 & Key Converter | Dynamic `@peculiar/x509` ASN.1 parser, SANs/usages/thumbprints, PEM/DER/JWK converter |
| `/tools/url-privacy/` | URL Inspector & Tracker Cleaner | WHATWG URL + bundled `tldts` PSL parser, Punycode/userinfo flags, tracker stripping |
| `/tools/qr-toolkit/` | QR Generator & Safe Inspector | Offline `qrcode` + `jsqr`, safe text/URL inspect before click, immediate camera track stop |
| `/tools/encoding-toolkit/` | Encoding & Decoding Toolkit | Base64, Base64URL, RFC 4648 Base32, Hex, Percent, Binary with zero-byte preservation |
| `/tools/text-privacy/` | Text Privacy & PII Redactor | Zero-width/bidi (`U+202E`) scan, mixed-script homoglyphs, NFKC, regex secret & PII redact |

---

## 4. Development & Verification Commands

```bash
npm install
npm test          # Vitest cryptographic & unit test suite
npm run build     # TypeScript check + ESLint + Vite client/worker build + Qwik City SSG (dist/)
```
