/**
 * Goblect — Digital Signatures (Ed25519, ECDSA, RSA-PSS)
 * ─────────────────────────────────────────────────────────────────────────────
 * Pure Web Crypto signing & verification with JWK / PEM key import & export
 * and SPKI SHA-256 key fingerprint computation.
 */

import { base64ToBytes, bytesToBase64 } from './format';
import { derToPem, pemToDer, sha256FingerprintBase64 } from './keys';

export type SignatureAlgorithmId = 'Ed25519' | 'ECDSA-P256' | 'ECDSA-P384' | 'RSA-PSS-256';

function importParamsForAlg(alg: SignatureAlgorithmId): AlgorithmIdentifier | RsaHashedImportParams | EcKeyImportParams {
  switch (alg) {
    case 'Ed25519':
      return { name: 'Ed25519' };
    case 'ECDSA-P256':
      return { name: 'ECDSA', namedCurve: 'P-256' };
    case 'ECDSA-P384':
      return { name: 'ECDSA', namedCurve: 'P-384' };
    case 'RSA-PSS-256':
      return { name: 'RSA-PSS', hash: 'SHA-256' };
  }
}

function signParamsForAlg(alg: SignatureAlgorithmId): AlgorithmIdentifier | EcdsaParams | RsaPssParams {
  switch (alg) {
    case 'Ed25519':
      return { name: 'Ed25519' };
    case 'ECDSA-P256':
      return { name: 'ECDSA', hash: 'SHA-256' };
    case 'ECDSA-P384':
      return { name: 'ECDSA', hash: 'SHA-384' };
    case 'RSA-PSS-256':
      return { name: 'RSA-PSS', saltLength: 32 };
  }
}

export async function generateSigningKeyPair(alg: SignatureAlgorithmId): Promise<{
  publicPem: string;
  privatePem: string;
  publicJwk: string;
  privateJwk: string;
  fingerprint: string;
}> {
  const kp =
    alg === 'Ed25519'
      ? ((await crypto.subtle.generateKey({ name: 'Ed25519' }, true, [
          'sign',
          'verify',
        ])) as CryptoKeyPair)
      : alg === 'ECDSA-P256' || alg === 'ECDSA-P384'
        ? await crypto.subtle.generateKey(
            { name: 'ECDSA', namedCurve: alg === 'ECDSA-P256' ? 'P-256' : 'P-384' },
            true,
            ['sign', 'verify']
          )
        : await crypto.subtle.generateKey(
            {
              name: 'RSA-PSS',
              modulusLength: 2048,
              publicExponent: new Uint8Array([1, 0, 1]),
              hash: 'SHA-256',
            },
            true,
            ['sign', 'verify']
          );

  const spki = new Uint8Array(await crypto.subtle.exportKey('spki', kp.publicKey));
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', kp.privateKey));
  const jwkPub = await crypto.subtle.exportKey('jwk', kp.publicKey);
  const jwkPriv = await crypto.subtle.exportKey('jwk', kp.privateKey);

  return {
    publicPem: derToPem(spki, 'PUBLIC KEY'),
    privatePem: derToPem(pkcs8, 'PRIVATE KEY'),
    publicJwk: JSON.stringify(jwkPub, null, 2),
    privateJwk: JSON.stringify(jwkPriv, null, 2),
    fingerprint: await sha256FingerprintBase64(spki),
  };
}

async function importSigningPrivateKey(keyText: string, alg: SignatureAlgorithmId): Promise<CryptoKey> {
  const trimmed = keyText.trim();
  const params = importParamsForAlg(alg);
  if (trimmed.startsWith('{')) {
    const jwk = JSON.parse(trimmed) as JsonWebKey;
    return await crypto.subtle.importKey('jwk', jwk, params, false, ['sign']);
  }
  const { bytes } = pemToDer(trimmed);
  return await crypto.subtle.importKey('pkcs8', bytes as BufferSource, params, false, ['sign']);
}

async function importVerifyingPublicKey(keyText: string, alg: SignatureAlgorithmId): Promise<{ key: CryptoKey; fingerprint: string }> {
  const trimmed = keyText.trim();
  const params = importParamsForAlg(alg);
  if (trimmed.startsWith('{')) {
    const jwk = JSON.parse(trimmed) as JsonWebKey;
    const key = await crypto.subtle.importKey('jwk', jwk, params, true, ['verify']);
    const spki = new Uint8Array(await crypto.subtle.exportKey('spki', key));
    return { key, fingerprint: await sha256FingerprintBase64(spki) };
  }
  const { bytes } = pemToDer(trimmed);
  const key = await crypto.subtle.importKey('spki', bytes as BufferSource, params, false, ['verify']);
  return { key, fingerprint: await sha256FingerprintBase64(bytes) };
}

export async function signPayload(
  data: Uint8Array,
  privateKeyText: string,
  alg: SignatureAlgorithmId
): Promise<string> {
  const privKey = await importSigningPrivateKey(privateKeyText, alg);
  const sig = new Uint8Array(
    await crypto.subtle.sign(signParamsForAlg(alg), privKey, data as BufferSource)
  );
  return bytesToBase64(sig);
}

export async function verifyPayloadSignature(
  data: Uint8Array,
  signatureBase64: string,
  publicKeyText: string,
  alg: SignatureAlgorithmId
): Promise<{ status: 'valid' | 'invalid' | 'error'; detail: string; fingerprint?: string }> {
  let sigBytes: Uint8Array;
  try {
    sigBytes = base64ToBytes(signatureBase64.trim(), false);
  } catch {
    return { status: 'error', detail: 'Malformed Base64 signature input.' };
  }
  let imported: { key: CryptoKey; fingerprint: string };
  try {
    imported = await importVerifyingPublicKey(publicKeyText, alg);
  } catch (err) {
    return {
      status: 'error',
      detail: `Invalid public key (${alg}): ${err instanceof Error ? err.message : 'parse failure'}`,
    };
  }

  try {
    const ok = await crypto.subtle.verify(
      signParamsForAlg(alg),
      imported.key,
      sigBytes as BufferSource,
      data as BufferSource
    );
    return ok
      ? {
          status: 'valid',
          detail: `${alg} cryptographic signature VALID for key ${imported.fingerprint}.`,
          fingerprint: imported.fingerprint,
        }
      : {
          status: 'invalid',
          detail: `${alg} signature INVALID — payload modified or wrong key.`,
          fingerprint: imported.fingerprint,
        };
  } catch (err) {
    return {
      status: 'error',
      detail: err instanceof Error ? err.message : 'Verification error.',
      fingerprint: imported.fingerprint,
    };
  }
}
