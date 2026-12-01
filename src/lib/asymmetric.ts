/**
 * Goblect — Hybrid Asymmetric Encryption (Standard JWE via jose)
 * ─────────────────────────────────────────────────────────────────────────────
 * Uses RSA-OAEP-256 + A256GCM or ECDH-ES+A256KW + A256GCM compact JWE tokens.
 * Supports generating encryption keypairs and encrypting/decrypting UTF-8 text
 * or bounded files cleanly inside the browser.
 */

import {
  CompactEncrypt,
  compactDecrypt,
  exportJWK,
  exportPKCS8,
  exportSPKI,
  generateKeyPair,
  importJWK,
  importPKCS8,
  importSPKI,
  type JWK,
} from 'jose';

export type HybridAlg = 'RSA-OAEP-256' | 'ECDH-ES+A256KW';

export async function generateAsymmetricEncryptionKeyPair(alg: HybridAlg): Promise<{
  publicPem: string;
  privatePem: string;
  publicJwk: string;
  privateJwk: string;
}> {
  const { publicKey, privateKey } =
    alg === 'RSA-OAEP-256'
      ? await generateKeyPair('RSA-OAEP-256', { modulusLength: 2048, extractable: true })
      : await generateKeyPair('ECDH-ES+A256KW', { crv: 'P-256', extractable: true });

  const [publicPem, privatePem, jwkPub, jwkPriv] = await Promise.all([
    exportSPKI(publicKey),
    exportPKCS8(privateKey),
    exportJWK(publicKey),
    exportJWK(privateKey),
  ]);

  return {
    publicPem,
    privatePem,
    publicJwk: JSON.stringify(jwkPub, null, 2),
    privateJwk: JSON.stringify(jwkPriv, null, 2),
  };
}

async function resolvePublicKey(keyMaterial: string, alg: HybridAlg): Promise<CryptoKey | JWK> {
  const t = keyMaterial.trim();
  if (!t) throw new Error('Recipient public key cannot be empty.');
  if (t.startsWith('{')) {
    return (await importJWK(JSON.parse(t) as JWK, alg)) as CryptoKey;
  }
  return await importSPKI(t, alg);
}

async function resolvePrivateKey(keyMaterial: string, alg: HybridAlg): Promise<CryptoKey | JWK> {
  const t = keyMaterial.trim();
  if (!t) throw new Error('Private decryption key cannot be empty.');
  if (t.startsWith('{')) {
    return (await importJWK(JSON.parse(t) as JWK, alg)) as CryptoKey;
  }
  return await importPKCS8(t, alg);
}

export async function encryptHybridJwe(
  plaintextBytes: Uint8Array,
  recipientPublicKeyText: string,
  alg: HybridAlg
): Promise<string> {
  const pubKey = await resolvePublicKey(recipientPublicKeyText, alg);
  const jwe = await new CompactEncrypt(plaintextBytes)
    .setProtectedHeader({ alg, enc: 'A256GCM' })
    .encrypt(pubKey as Parameters<CompactEncrypt['encrypt']>[0]);
  return jwe;
}

export async function decryptHybridJwe(
  compactJwe: string,
  privateKeyText: string
): Promise<{ plaintext: Uint8Array; alg: string; enc: string }> {
  const token = compactJwe.trim();
  const firstSeg = token.split('.')[0];
  if (!firstSeg) throw new Error('Invalid compact JWE format.');

  let alg: HybridAlg = 'RSA-OAEP-256';
  try {
    const padded = firstSeg.replace(/-/g, '+').replace(/_/g, '/');
    const header = JSON.parse(atob(padded)) as { alg?: string };
    if (header.alg === 'ECDH-ES+A256KW') alg = 'ECDH-ES+A256KW';
    else if (header.alg !== 'RSA-OAEP-256') {
      throw new Error(`Unsupported or disallowed JWE key management algorithm: "${header.alg}"`);
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Unsupported')) throw err;
    throw new Error('Malformed JWE protected header.');
  }

  const privKey = await resolvePrivateKey(privateKeyText, alg);
  const { plaintext, protectedHeader } = await compactDecrypt(
    token,
    privKey as Parameters<typeof compactDecrypt>[1]
  );
  return {
    plaintext,
    alg: protectedHeader.alg ?? alg,
    enc: protectedHeader.enc ?? 'A256GCM',
  };
}
