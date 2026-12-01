/**
 * Goblect — Cryptographic Keypair, Symmetric Key, OpenSSH & HKDF Engine
 * ─────────────────────────────────────────────────────────────────────────────
 * Generates symmetric keys & asymmetric keypairs via Web Crypto, exports
 * PEM (SPKI/PKCS#8), JWK, DER hex, SHA-256 fingerprints, and OpenSSH ed25519
 * wire format (`openssh-key-v1`).
 */

import { bytesToBase64, bytesToHex } from './format';

export type KeyPresetId =
  | 'aes-256'
  | 'aes-128'
  | 'hmac-sha256'
  | 'hmac-sha512'
  | 'raw-256'
  | 'ed25519'
  | 'x25519'
  | 'ecdsa-p256'
  | 'ecdsa-p384'
  | 'ecdh-p256'
  | 'rsa-oaep-2048'
  | 'rsa-oaep-4096'
  | 'rsa-pss-2048';

export interface GeneratedKeyMaterial {
  kind: 'symmetric' | 'asymmetric';
  algorithmLabel: string;
  fingerprintSha256: string;
  rawHex?: string;
  rawBase64?: string;
  jwkPublicOrSecret: string;
  jwkPrivate?: string;
  pemPublic?: string;
  pemPrivate?: string;
  derPublicHex?: string;
  derPrivateHex?: string;
  opensshPublic?: string;
  opensshPrivate?: string;
}

export function derToPem(der: Uint8Array, label: 'PUBLIC KEY' | 'PRIVATE KEY' | 'CERTIFICATE'): string {
  const b64 = bytesToBase64(der);
  const lines = b64.match(/.{1,64}/g) ?? [];
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----`;
}

export function pemToDer(pem: string): { label: string; bytes: Uint8Array } {
  const match = pem
    .trim()
    .match(/-----BEGIN ([A-Z0-9 ]+)-----\s*([\s\S]+?)\s*-----END \1-----/);
  if (!match) {
    throw new Error('Invalid PEM block framing.');
  }
  const cleanB64 = match[2].replace(/\s+/g, '');
  const bin = atob(cleanB64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return { label: match[1], bytes: out };
}

function writeSshString(chunks: Uint8Array[], data: Uint8Array): void {
  const hdr = new Uint8Array(4);
  new DataView(hdr.buffer).setUint32(0, data.length, false);
  chunks.push(hdr, data);
}

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

/**
 * Serializes raw 32-byte Ed25519 public + 32-byte seed into OpenSSH
 * `ssh-ed25519` public key and `openssh-key-v1` private key PEM.
 */
export function serializeOpenSshEd25519(
  pub32: Uint8Array,
  seed32: Uint8Array,
  comment = 'goblect-ed25519'
): { opensshPublic: string; opensshPrivate: string } {
  if (pub32.length !== 32 || seed32.length !== 32) {
    throw new Error('Ed25519 OpenSSH serialization requires 32-byte public & seed buffers.');
  }
  const te = new TextEncoder();
  const keyType = te.encode('ssh-ed25519');
  const pubBlobChunks: Uint8Array[] = [];
  writeSshString(pubBlobChunks, keyType);
  writeSshString(pubBlobChunks, pub32);
  const pubBlob = concatBytes(pubBlobChunks);
  const opensshPublic = `ssh-ed25519 ${bytesToBase64(pubBlob)} ${comment}`.trim();

  // Checkint pair (uniform random 32-bit unsigned)
  const check = new Uint8Array(4);
  crypto.getRandomValues(check);

  const privKeyPair = concatBytes([seed32, pub32]); // 64 bytes: sk || pk
  const privSectionChunks: Uint8Array[] = [check, check];
  writeSshString(privSectionChunks, keyType);
  writeSshString(privSectionChunks, pub32);
  writeSshString(privSectionChunks, privKeyPair);
  writeSshString(privSectionChunks, te.encode(comment));

  // Pad to 8-byte cipher block size with 1, 2, 3...
  const unpaddedPriv = concatBytes(privSectionChunks);
  const blockSize = 8;
  const padLen = (blockSize - (unpaddedPriv.length % blockSize)) % blockSize || 0;
  const padBytes = new Uint8Array(padLen);
  for (let i = 0; i < padLen; i++) padBytes[i] = i + 1;
  const paddedPriv = concatBytes([unpaddedPriv, padBytes]);

  const outerChunks: Uint8Array[] = [
    te.encode('openssh-key-v1\0'),
  ];
  writeSshString(outerChunks, te.encode('none')); // ciphername
  writeSshString(outerChunks, te.encode('none')); // kdfname
  writeSshString(outerChunks, new Uint8Array(0)); // kdfoptions
  const nkeys = new Uint8Array(4);
  new DataView(nkeys.buffer).setUint32(0, 1, false);
  outerChunks.push(nkeys);
  writeSshString(outerChunks, pubBlob);
  writeSshString(outerChunks, paddedPriv);

  const fullBlob = concatBytes(outerChunks);
  const b64Lines = bytesToBase64(fullBlob).match(/.{1,70}/g) ?? [];
  const opensshPrivate = `-----BEGIN OPENSSH PRIVATE KEY-----\n${b64Lines.join(
    '\n'
  )}\n-----END OPENSSH PRIVATE KEY-----`;

  return { opensshPublic, opensshPrivate };
}

export async function sha256FingerprintBase64(bytes: Uint8Array): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource));
  return `SHA256:${bytesToBase64(digest).replace(/=+$/, '')}`;
}

export async function generateKeyMaterial(preset: KeyPresetId): Promise<GeneratedKeyMaterial> {
  if (
    preset === 'aes-256' ||
    preset === 'aes-128' ||
    preset === 'hmac-sha256' ||
    preset === 'hmac-sha512' ||
    preset === 'raw-256'
  ) {
    const byteLen =
      preset === 'aes-128' ? 16 : preset === 'hmac-sha512' ? 64 : 32;
    const raw = new Uint8Array(byteLen);
    crypto.getRandomValues(raw);
    const jwkObj: JsonWebKey = {
      kty: 'oct',
      k: bytesToBase64(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
      alg:
        preset === 'aes-256'
          ? 'A256GCM'
          : preset === 'aes-128'
            ? 'A128GCM'
            : preset === 'hmac-sha256'
              ? 'HS256'
              : preset === 'hmac-sha512'
                ? 'HS512'
                : undefined,
      ext: true,
    };
    return {
      kind: 'symmetric',
      algorithmLabel: preset.toUpperCase(),
      fingerprintSha256: await sha256FingerprintBase64(raw),
      rawHex: bytesToHex(raw),
      rawBase64: bytesToBase64(raw),
      jwkPublicOrSecret: JSON.stringify(jwkObj, null, 2),
    };
  }

  let keyPair: CryptoKeyPair;
  let label = '';

  if (preset === 'ed25519') {
    label = 'Ed25519 (Signing)';
    keyPair = (await crypto.subtle.generateKey({ name: 'Ed25519' }, true, [
      'sign',
      'verify',
    ])) as CryptoKeyPair;
  } else if (preset === 'x25519') {
    label = 'X25519 (Key Agreement)';
    keyPair = (await crypto.subtle.generateKey({ name: 'X25519' }, true, [
      'deriveBits',
    ])) as CryptoKeyPair;
  } else if (preset === 'ecdsa-p256' || preset === 'ecdsa-p384') {
    const namedCurve = preset === 'ecdsa-p256' ? 'P-256' : 'P-384';
    label = `ECDSA ${namedCurve}`;
    keyPair = await crypto.subtle.generateKey(
      { name: 'ECDSA', namedCurve },
      true,
      ['sign', 'verify']
    );
  } else if (preset === 'ecdh-p256') {
    label = 'ECDH P-256';
    keyPair = await crypto.subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveBits', 'deriveKey']
    );
  } else if (preset === 'rsa-oaep-2048' || preset === 'rsa-oaep-4096') {
    const modulusLength = preset === 'rsa-oaep-4096' ? 4096 : 2048;
    label = `RSA-OAEP-256 (${modulusLength}-bit)`;
    keyPair = await crypto.subtle.generateKey(
      {
        name: 'RSA-OAEP',
        modulusLength,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      },
      true,
      ['encrypt', 'decrypt']
    );
  } else {
    label = 'RSA-PSS SHA-256 (2048-bit)';
    keyPair = await crypto.subtle.generateKey(
      {
        name: 'RSA-PSS',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      },
      true,
      ['sign', 'verify']
    );
  }

  const spki = new Uint8Array(await crypto.subtle.exportKey('spki', keyPair.publicKey));
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', keyPair.privateKey));
  const jwkPub = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
  const jwkPriv = await crypto.subtle.exportKey('jwk', keyPair.privateKey);

  let opensshPublic: string | undefined;
  let opensshPrivate: string | undefined;
  if (preset === 'ed25519' && spki.length >= 44 && pkcs8.length >= 48) {
    const pub32 = spki.slice(spki.length - 32);
    const seed32 = pkcs8.slice(pkcs8.length - 32);
    const ssh = serializeOpenSshEd25519(pub32, seed32);
    opensshPublic = ssh.opensshPublic;
    opensshPrivate = ssh.opensshPrivate;
  }

  return {
    kind: 'asymmetric',
    algorithmLabel: label,
    fingerprintSha256: await sha256FingerprintBase64(spki),
    jwkPublicOrSecret: JSON.stringify(jwkPub, null, 2),
    jwkPrivate: JSON.stringify(jwkPriv, null, 2),
    pemPublic: derToPem(spki, 'PUBLIC KEY'),
    pemPrivate: derToPem(pkcs8, 'PRIVATE KEY'),
    derPublicHex: bytesToHex(spki),
    derPrivateHex: bytesToHex(pkcs8),
    opensshPublic,
    opensshPrivate,
  };
}

export async function deriveHkdfBits(opts: {
  ikmBytes: Uint8Array;
  saltBytes: Uint8Array;
  infoBytes: Uint8Array;
  hash: 'SHA-256' | 'SHA-384' | 'SHA-512';
  lengthBytes: number;
}): Promise<{ hex: string; base64: string }> {
  const len = Math.max(16, Math.min(128, Math.floor(opts.lengthBytes)));
  const key = await crypto.subtle.importKey(
    'raw',
    opts.ikmBytes as BufferSource,
    'HKDF',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'HKDF',
      hash: opts.hash,
      salt: opts.saltBytes as BufferSource,
      info: opts.infoBytes as BufferSource,
    },
    key,
    len * 8
  );
  const out = new Uint8Array(bits);
  return { hex: bytesToHex(out), base64: bytesToBase64(out) };
}
