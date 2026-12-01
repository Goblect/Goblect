import { describe, expect, it } from 'vitest';
import { argon2id, argon2Verify, bcrypt } from 'hash-wasm';
import { SignJWT } from 'jose';
import { computeHash, computeHmac, digestsEqualHex, verifyHmac } from '../src/lib/hash';
import { generateHotp, generateTotp } from '../src/lib/otp';
import { convertEncoding } from '../src/lib/encoding';
import { generateBulkUuids, generateUuidV4, generateUuidV7, randomIntRange } from '../src/lib/random';
import { verifyJwtStrict } from '../src/lib/jwt';
import { generateSigningKeyPair, signPayload, verifyPayloadSignature } from '../src/lib/signatures';
import { recoverSecretFromShares, splitSecretIntoShares } from '../src/lib/secret-sharing';
import { decryptHybridJwe, encryptHybridJwe, generateAsymmetricEncryptionKeyPair } from '../src/lib/asymmetric';
import { deriveHkdfBits, serializeOpenSshEd25519 } from '../src/lib/keys';

describe('Official RFC & Cryptographic Test Vectors', () => {
  it('matches NIST / RFC / official hash & HMAC vectors', async () => {
    const abc = new TextEncoder().encode('abc');
    const sha256Abc = await computeHash(abc, 'SHA-256');
    expect(sha256Abc.hex).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );

    const sha3Empty = await computeHash(new Uint8Array(0), 'SHA3-256');
    expect(sha3Empty.hex).toBe(
      'a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a'
    );

    const blake3Empty = await computeHash(new Uint8Array(0), 'BLAKE3');
    expect(blake3Empty.hex).toBe(
      'af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262'
    );

    const crcCheck = await computeHash(new TextEncoder().encode('123456789'), 'CRC32');
    expect(crcCheck.hex).toBe('cbf43926');

    // RFC 4231 Test Case 1 (HMAC-SHA-256)
    const key = new Uint8Array(20).fill(0x0b);
    const data = new TextEncoder().encode('Hi There');
    const mac = await computeHmac(key, data, 'SHA-256');
    expect(mac.hex).toBe('b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7');
    expect(await verifyHmac(key, data, mac.hex, 'hex', 'SHA-256')).toBe(true);
    expect(digestsEqualHex(mac.hex, mac.hex.toUpperCase())).toBe(true);
  });

  it('matches RFC 4226 Appendix D HOTP and RFC 6238 TOTP vectors', async () => {
    const secret = new TextEncoder().encode('12345678901234567890');
    const expectedHotp = [
      '755224',
      '287082',
      '359152',
      '969429',
      '338314',
      '254676',
      '287922',
      '162583',
      '399871',
      '520489',
    ];
    for (let c = 0; c < expectedHotp.length; c++) {
      expect(await generateHotp(secret, c, 6, 'SHA-1')).toBe(expectedHotp[c]);
    }

    // RFC 6238 Table 1 vector for Unix time 59 (SHA-1, 8 digits) -> 94287082
    const totp59 = await generateTotp(secret, 59 * 1000, 30, 8, 'SHA-1');
    expect(totp59.code).toBe('94287082');
  });

  it('preserves leading zero bytes and enforces strict RFC Base32/Base64/Hex decoding', () => {
    expect(convertEncoding('00ff0a', 'hex', 'base64', true).output).toBe('AP8K');
    expect(convertEncoding('AP8K', 'base64', 'hex', true).output).toBe('00ff0a');
    expect(convertEncoding('foobar', 'utf8', 'base32', true).output).toBe('MZXW6YTBOI======');
    expect(() => convertEncoding('MZXW6', 'base32', 'utf8', true)).toThrow();
    expect(() => convertEncoding('abc', 'hex', 'utf8', true)).toThrow();
  });

  it('generates RFC 9562 UUID v4 / monotonic v7 and bounded unbiased ints', () => {
    const v4 = generateUuidV4();
    expect(v4).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

    const bulkV7 = generateBulkUuids(7, 25);
    for (let i = 0; i < bulkV7.length; i++) {
      expect(bulkV7[i]).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
      );
      if (i > 0) expect(bulkV7[i] >= bulkV7[i - 1]).toBe(true);
    }

    for (let i = 0; i < 50; i++) {
      const r = randomIntRange(10, 20);
      expect(r).toBeGreaterThanOrEqual(10);
      expect(r).toBeLessThanOrEqual(20);
    }
  });

  it('enforces JWT alg:none rejection, key-confusion blocking, and strict verification', async () => {
    // alg: none unsigned token
    const noneHdr = convertEncoding(JSON.stringify({ alg: 'none', typ: 'JWT' }), 'utf8', 'base64url', true).output;
    const pay = convertEncoding(JSON.stringify({ sub: 'admin' }), 'utf8', 'base64url', true).output;
    const noneToken = `${noneHdr}.${pay}.`;
    const resNone = await verifyJwtStrict({
      token: noneToken,
      keyType: 'secret',
      keyMaterial: 'any',
    });
    expect(resNone.valid).toBe(false);
    expect(resNone.reason).toContain('alg="none"');

    // Valid HS256 signed token
    const secretStr = 'super-secret-hmac-key-256-bits-ok';
    const token = await new SignJWT({ role: 'user' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer('goblect')
      .sign(new TextEncoder().encode(secretStr));

    const ok = await verifyJwtStrict({
      token,
      keyType: 'secret',
      keyMaterial: secretStr,
      issuer: 'goblect',
    });
    expect(ok.valid).toBe(true);

    // Block asymmetric key verify path with HMAC token
    const keyConfusion = await verifyJwtStrict({
      token,
      keyType: 'pem',
      keyMaterial: '-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEA\n-----END PUBLIC KEY-----',
    });
    expect(keyConfusion.valid).toBe(false);
  });

  it('signs and verifies Ed25519 / ECDSA P-256 payloads and serializes OpenSSH ed25519 keys', async () => {
    const kp = await generateSigningKeyPair('Ed25519');
    const msg = new TextEncoder().encode('Signed release manifest');
    const sig = await signPayload(msg, kp.privatePem, 'Ed25519');

    const valid = await verifyPayloadSignature(msg, sig, kp.publicPem, 'Ed25519');
    expect(valid.status).toBe('valid');

    const tampered = await verifyPayloadSignature(
      new TextEncoder().encode('Signed release manifesT'),
      sig,
      kp.publicPem,
      'Ed25519'
    );
    expect(tampered.status).toBe('invalid');

    const ssh = serializeOpenSshEd25519(new Uint8Array(32).fill(1), new Uint8Array(32).fill(2));
    expect(ssh.opensshPublic.startsWith('ssh-ed25519 ')).toBe(true);
    expect(ssh.opensshPrivate).toContain('BEGIN OPENSSH PRIVATE KEY');
  });

  it('splits & reconstructs secrets via Shamir GF(256) and rejects invalid/duplicate/under-threshold sets', async () => {
    const secret = new TextEncoder().encode('correct-recovery-seed-phrase-goblect');
    const shares = await splitSecretIntoShares(secret, 5, 3);
    expect(shares).toHaveLength(5);

    const rec = await recoverSecretFromShares([shares[0].token, shares[2].token, shares[4].token]);
    expect(new TextDecoder().decode(rec.recoveredBytes)).toBe(
      'correct-recovery-seed-phrase-goblect'
    );

    await expect(recoverSecretFromShares([shares[0].token, shares[1].token])).rejects.toThrow(
      /Insufficient/i
    );
    await expect(
      recoverSecretFromShares([shares[0].token, shares[0].token, shares[1].token])
    ).rejects.toThrow(/Duplicate/i);
  });

  it('performs Hybrid JWE RSA-OAEP-256 + ECDH-ES+A256KW encryption, Argon2id, and HKDF', async () => {
    const kp = await generateAsymmetricEncryptionKeyPair('ECDH-ES+A256KW');
    const jwe = await encryptHybridJwe(
      new TextEncoder().encode('Confidential JWE body'),
      kp.publicPem,
      'ECDH-ES+A256KW'
    );
    const dec = await decryptHybridJwe(jwe, kp.privatePem);
    expect(new TextDecoder().decode(dec.plaintext)).toBe('Confidential JWE body');

    const otherKp = await generateAsymmetricEncryptionKeyPair('ECDH-ES+A256KW');
    await expect(decryptHybridJwe(jwe, otherKp.privatePem)).rejects.toThrow();

    // RFC 5869 Test Case 1 HKDF-SHA256
    const hkdfOut = await deriveHkdfBits({
      ikmBytes: new Uint8Array(22).fill(0x0b),
      saltBytes: Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]),
      infoBytes: Uint8Array.from([0xf0, 0xf1, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8, 0xf9]),
      hash: 'SHA-256',
      lengthBytes: 42,
    });
    expect(hkdfOut.hex).toBe(
      '3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865'
    );

    const enc = await argon2id({
      password: 'test-pw',
      salt: new Uint8Array(16).fill(7),
      parallelism: 1,
      iterations: 1,
      memorySize: 1024,
      hashLength: 32,
      outputType: 'encoded',
    });
    expect(await argon2Verify({ password: 'test-pw', hash: enc })).toBe(true);
    expect(
      await bcrypt({ password: 'short', salt: new Uint8Array(16).fill(1), costFactor: 4, outputType: 'encoded' })
    ).toMatch(/^\$2[aby]\$/);
  });
});
