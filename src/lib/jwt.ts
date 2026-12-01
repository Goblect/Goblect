/**
 * Goblect — Local JWT / JWS Inspector & Strict Cryptographic Verifier
 * ─────────────────────────────────────────────────────────────────────────────
 * Separates unverified decode mode from verified mode via `jose`.
 * Explicitly rejects `alg: none`, enforces algorithm allowlists to defeat
 * key-confusion attacks, and never fetches `jku`/`x5u` URLs.
 */

import { importJWK, importSPKI, jwtVerify, type JWK } from 'jose';
import { base64UrlToBytes } from './format';

export interface JwtInspectResult {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signatureBase64Url: string;
  alg: string;
  isUnsecuredNone: boolean;
  hasRemoteKeyUrls: string[];
  timeClaims: Array<{ claim: string; unix: number; iso: string; status?: string }>;
}

export interface JwtVerifyResult {
  valid: boolean;
  reason: string;
  payload?: Record<string, unknown>;
  protectedHeader?: Record<string, unknown>;
}

const ALLOWED_ASYMMETRIC_ALGS = [
  'RS256',
  'RS384',
  'RS512',
  'PS256',
  'PS384',
  'PS512',
  'ES256',
  'ES384',
  'ES512',
  'EdDSA',
] as const;

const ALLOWED_HMAC_ALGS = ['HS256', 'HS384', 'HS512'] as const;

export function inspectJwtUntrusted(token: string): JwtInspectResult {
  const parts = token.trim().split('.');
  if (parts.length !== 3) {
    throw new Error('JWT must contain 3 dot-separated Base64URL segments.');
  }

  let header: Record<string, unknown>;
  let payload: Record<string, unknown>;
  try {
    header = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[0], true)));
  } catch {
    throw new Error('Malformed JWT header JSON/Base64URL.');
  }
  try {
    payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[1], true)));
  } catch {
    throw new Error('Malformed JWT payload JSON/Base64URL.');
  }

  const alg = typeof header.alg === 'string' ? header.alg : '(missing)';
  const isUnsecuredNone = alg.toLowerCase() === 'none';

  const hasRemoteKeyUrls: string[] = [];
  if (typeof header.jku === 'string') hasRemoteKeyUrls.push(`jku: ${header.jku}`);
  if (typeof header.x5u === 'string') hasRemoteKeyUrls.push(`x5u: ${header.x5u}`);

  const now = Math.floor(Date.now() / 1000);
  const timeClaims: JwtInspectResult['timeClaims'] = [];
  for (const claimName of ['iat', 'nbf', 'exp'] as const) {
    const val = payload[claimName];
    if (typeof val === 'number' && Number.isFinite(val)) {
      let status: string | undefined;
      if (claimName === 'exp') status = val < now ? 'EXPIRED' : 'Not expired';
      if (claimName === 'nbf') status = val > now ? 'NOT YET VALID' : 'Active';
      timeClaims.push({
        claim: claimName,
        unix: val,
        iso: new Date(val * 1000).toISOString(),
        status,
      });
    }
  }

  return {
    header,
    payload,
    signatureBase64Url: parts[2],
    alg,
    isUnsecuredNone,
    hasRemoteKeyUrls,
    timeClaims,
  };
}

export async function verifyJwtStrict(opts: {
  token: string;
  keyType: 'secret' | 'pem' | 'jwk';
  keyMaterial: string;
  selectedAlg?: string;
  issuer?: string;
  audience?: string;
}): Promise<JwtVerifyResult> {
  const inspected = inspectJwtUntrusted(opts.token);

  if (inspected.isUnsecuredNone) {
    return {
      valid: false,
      reason: 'Rejected: unsigned JWT with alg="none" is never accepted in verify mode.',
    };
  }
  if (inspected.hasRemoteKeyUrls.length > 0) {
    // Still require explicit local key — remote URLs are never fetched
  }

  const allowedList: string[] = opts.selectedAlg
    ? [opts.selectedAlg]
    : opts.keyType === 'secret'
      ? [...ALLOWED_HMAC_ALGS]
      : [...ALLOWED_ASYMMETRIC_ALGS];

  if (!allowedList.includes(inspected.alg)) {
    return {
      valid: false,
      reason: `Rejected by algorithm policy: token declares alg="${inspected.alg}", expected [${allowedList.join(
        ', '
      )}]. Prevents alg-confusion attacks.`,
    };
  }

  let verifyKey: CryptoKey | Uint8Array | JWK;
  try {
    if (opts.keyType === 'secret') {
      if (!opts.keyMaterial) throw new Error('HMAC secret cannot be empty.');
      verifyKey = new TextEncoder().encode(opts.keyMaterial);
    } else if (opts.keyType === 'pem') {
      verifyKey = await importSPKI(opts.keyMaterial.trim(), inspected.alg);
    } else {
      const parsedJwk = JSON.parse(opts.keyMaterial) as JWK;
      if (parsedJwk.kty === 'oct' && !ALLOWED_HMAC_ALGS.includes(inspected.alg as 'HS256')) {
        throw new Error('Symmetric oct JWK cannot verify asymmetric signature.');
      }
      verifyKey = (await importJWK(parsedJwk, inspected.alg)) as CryptoKey;
    }
  } catch (err) {
    return {
      valid: false,
      reason: `Malformed key material: ${err instanceof Error ? err.message : 'invalid key'}`,
    };
  }

  try {
    const res = await jwtVerify(opts.token.trim(), verifyKey as Parameters<typeof jwtVerify>[1], {
      algorithms: allowedList,
      issuer: opts.issuer?.trim() || undefined,
      audience: opts.audience?.trim() || undefined,
    });
    return {
      valid: true,
      reason: `Signature and claims verified locally with ${res.protectedHeader.alg}.`,
      payload: res.payload as Record<string, unknown>,
      protectedHeader: res.protectedHeader as unknown as Record<string, unknown>,
    };
  } catch (err) {
    return {
      valid: false,
      reason: err instanceof Error ? err.message : 'JWT signature or claim verification failed.',
    };
  }
}
