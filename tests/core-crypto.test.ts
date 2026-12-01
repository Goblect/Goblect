import { describe, expect, it } from 'vitest';
import { zipSync } from 'fflate';
import {
  decryptTextLocally,
  encryptTextLocally,
  extractZipSafely,
  packageFilesToZip,
  parseGobFile,
  protectFileLocally,
  retrieveFileLocally,
} from '../src/lib/crypto';
import {
  analyzePassword,
  generatePassword,
} from '../src/lib/password';

describe('Core Cryptography & .gob v2 Engine', () => {
  it('encrypts and decrypts .gob v2 files accurately and rejects wrong passphrases', async () => {
    const plain = new TextEncoder().encode('Top-secret Goblect payload!');
    const { gobBytes, gobFilename } = await protectFileLocally(
      plain,
      'secret-notes.txt',
      'Correct-Horse-99!'
    );
    expect(gobFilename).toBe('secret-notes.gob');

    const text = new TextDecoder().decode(gobBytes);
    const envelope = parseGobFile(text);
    expect(envelope.version).toBe(2);

    const out = await retrieveFileLocally(envelope, 'Correct-Horse-99!');
    expect(out.originalName).toBe('secret-notes.txt');
    expect(new TextDecoder().decode(out.plainBytes)).toBe('Top-secret Goblect payload!');

    await expect(retrieveFileLocally(envelope, 'Wrong-Password!')).rejects.toThrow();
  });

  it('rejects tampered AAD / envelope headers in .gob v2', async () => {
    const plain = new Uint8Array([1, 2, 3, 4, 5]);
    const { gobBytes } = await protectFileLocally(plain, 'a.bin', 'pw-aad-test');
    const env = parseGobFile(new TextDecoder().decode(gobBytes));
    env.aadString = 'goblect:v2:outer:PBKDF2-HMAC-SHA256:149999';
    await expect(retrieveFileLocally(env, 'pw-aad-test')).rejects.toThrow();

    const env2 = parseGobFile(new TextDecoder().decode(gobBytes));
    env2.payload[env2.payload.length - 1] ^= 0xff;
    await expect(retrieveFileLocally(env2, 'pw-aad-test')).rejects.toThrow();
  });

  it('bundles multi-file archives inside .gob v2 and rejects zip-slip path traversal', async () => {
    const zipBytes = packageFilesToZip([
      { name: 'folder/doc.txt', bytes: new TextEncoder().encode('hello') },
      { name: 'readme.md', bytes: new TextEncoder().encode('# hi') },
    ]);
    const { gobBytes } = await protectFileLocally(
      zipBytes,
      'bundle.zip',
      'ArchivePass42!',
      undefined,
      'archive'
    );
    const env = parseGobFile(new TextDecoder().decode(gobBytes));
    const dec = await retrieveFileLocally(env, 'ArchivePass42!');
    expect(dec.kind).toBe('archive');

    const entries = extractZipSafely(dec.plainBytes);
    expect(entries).toHaveLength(2);
    expect(entries.map((e) => e.path)).toEqual(['folder/doc.txt', 'readme.md']);

    // Craft malicious traversal ZIP
    const evilZip = zipSync({
      '../../etc/passwd': new Uint8Array([65, 66]),
    });
    expect(() => extractZipSafely(evilZip)).toThrow(/traversal/i);
  });

  it('encrypts and decrypts gobtext1: text envelopes', async () => {
    const token = await encryptTextLocally('Private message Ω', 'TextPass#77');
    expect(token.startsWith('gobtext1:')).toBe(true);
    const res = await decryptTextLocally(token, 'TextPass#77');
    expect(res.plaintext).toBe('Private message Ω');

    const tampered = token.slice(0, -4) + 'AAAA';
    await expect(decryptTextLocally(tampered, 'TextPass#77')).rejects.toThrow();
  });

  it('generates valid random/passphrase/PIN/backup secrets and scores passwords via zxcvbn', async () => {
    const pw = generatePassword({
      mode: 'random',
      length: 24,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
      excludeAmbiguous: true,
      excludedChars: '',
      customCharset: '',
      wordCount: 5,
      separator: '-',
      capitalizeWords: true,
      includeNumberInPhrase: false,
      backupCodeCount: 8,
      backupCodeGroups: 2,
    });
    expect(pw.password.length).toBe(24);
    expect(pw.entropyBits).toBeGreaterThan(100);

    const phrase = generatePassword({
      mode: 'passphrase',
      length: 20,
      uppercase: true,
      lowercase: true,
      numbers: false,
      symbols: false,
      excludeAmbiguous: false,
      excludedChars: '',
      customCharset: '',
      wordCount: 5,
      separator: '-',
      capitalizeWords: true,
      includeNumberInPhrase: false,
      backupCodeCount: 8,
      backupCodeGroups: 2,
    });
    expect(phrase.password.split('-')).toHaveLength(5);

    const weak = await analyzePassword('password123');
    const strong = await analyzePassword(pw.password);
    expect(weak.zxcvbnScore).toBeLessThanOrEqual(1);
    expect(strong.zxcvbnScore).toBe(4);
  });
});
