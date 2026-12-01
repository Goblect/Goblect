/**
 * Goblect — Local X.509 Certificate Inspector, Offline Chain Verifier & Key Converter
 * ─────────────────────────────────────────────────────────────────────────────
 * Dynamically imports @peculiar/x509. Inspects single X.509 certificates,
 * cryptographically verifies pasted Leaf -> Intermediate -> Root PEM chains
 * offline, and converts keys across SPKI/PKCS#8 PEM, DER, and JWK.
 */

import { bytesToBase64, bytesToHex } from './format';
import { derToPem, pemToDer } from './keys';

export interface ParsedX509Report {
  subject: string;
  issuer: string;
  serialNumber: string;
  notBefore: string;
  notAfter: string;
  validityStatus: 'Valid Time Window' | 'Expired' | 'Not Yet Valid';
  signatureAlgorithm: string;
  publicKeyAlgorithm: string;
  sha256Fingerprint: string;
  sha1Fingerprint: string;
  sanEntries: string[];
  keyUsages: string[];
  isCa: boolean | null;
}

export interface ChainLinkVerification {
  index: number;
  subject: string;
  issuer: string;
  validityStatus: 'Valid Time Window' | 'Expired' | 'Not Yet Valid';
  isCa: boolean | null;
  signatureVerified: boolean;
  issuerMatched: boolean;
  detail: string;
}

export interface X509ChainReport {
  certificateCount: number;
  allSignaturesValid: boolean;
  allDatesValid: boolean;
  endsWithSelfSignedRoot: boolean;
  links: ChainLinkVerification[];
}

async function loadX509() {
  await import('reflect-metadata');
  return await import('@peculiar/x509');
}

export async function inspectX509Certificate(input: string | Uint8Array): Promise<ParsedX509Report> {
  const x509 = await loadX509();
  const rawInput = typeof input === 'string' ? input.trim() : input;
  if (!rawInput || (typeof rawInput === 'string' && rawInput.length === 0)) {
    throw new Error('Paste a PEM certificate or upload a .cer/.crt/.der/.pem file.');
  }

  let cert: InstanceType<typeof x509.X509Certificate>;
  try {
    cert = new x509.X509Certificate(rawInput as BufferSource | string);
  } catch (err) {
    throw new Error(
      `Unable to parse X.509 certificate: ${err instanceof Error ? err.message : 'invalid ASN.1'}`
    );
  }

  const now = Date.now();
  const nb = cert.notBefore.getTime();
  const na = cert.notAfter.getTime();
  const validityStatus: ParsedX509Report['validityStatus'] =
    now < nb ? 'Not Yet Valid' : now > na ? 'Expired' : 'Valid Time Window';

  const thumb256 = new Uint8Array(await cert.getThumbprint('SHA-256'));
  const thumb1 = new Uint8Array(await cert.getThumbprint('SHA-1'));

  const sanExt = cert.getExtension(x509.SubjectAlternativeNameExtension);
  const sanEntries: string[] = [];
  if (sanExt?.names?.items) {
    for (const item of sanExt.names.items) {
      sanEntries.push(`${item.type}: ${item.value}`);
    }
  }

  const kuExt = cert.getExtension(x509.KeyUsagesExtension);
  const keyUsages: string[] = [];
  if (kuExt) {
    const flags = kuExt.usages;
    const map: Array<[number, string]> = [
      [x509.KeyUsageFlags.digitalSignature, 'digitalSignature'],
      [x509.KeyUsageFlags.nonRepudiation, 'nonRepudiation'],
      [x509.KeyUsageFlags.keyEncipherment, 'keyEncipherment'],
      [x509.KeyUsageFlags.dataEncipherment, 'dataEncipherment'],
      [x509.KeyUsageFlags.keyAgreement, 'keyAgreement'],
      [x509.KeyUsageFlags.keyCertSign, 'keyCertSign'],
      [x509.KeyUsageFlags.cRLSign, 'cRLSign'],
    ];
    for (const [bit, label] of map) {
      if ((flags & bit) !== 0) keyUsages.push(label);
    }
  }

  const bcExt = cert.getExtension(x509.BasicConstraintsExtension);
  const isCa = bcExt ? bcExt.ca : null;

  return {
    subject: cert.subject,
    issuer: cert.issuer,
    serialNumber: cert.serialNumber,
    notBefore: cert.notBefore.toISOString(),
    notAfter: cert.notAfter.toISOString(),
    validityStatus,
    signatureAlgorithm: cert.signatureAlgorithm.name,
    publicKeyAlgorithm: JSON.stringify(cert.publicKey.algorithm),
    sha256Fingerprint: Array.from(thumb256, (b) => b.toString(16).padStart(2, '0'))
      .join(':')
      .toUpperCase(),
    sha1Fingerprint: Array.from(thumb1, (b) => b.toString(16).padStart(2, '0'))
      .join(':')
      .toUpperCase(),
    sanEntries,
    keyUsages,
    isCa,
  };
}

/**
 * Cryptographically verifies an ordered PEM certificate chain (Leaf -> Intermediate -> Root)
 * offline using Web Crypto via @peculiar/x509. Note: Does not check OS trust store or live OCSP/CRL.
 */
export async function verifyX509ChainOffline(pemChain: string): Promise<X509ChainReport> {
  const x509 = await loadX509();
  const blocks = pemChain.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g);
  if (!blocks || blocks.length === 0) {
    throw new Error('No PEM certificate blocks found (paste one or more BEGIN CERTIFICATE blocks).');
  }

  const certs = blocks.map((blk) => new x509.X509Certificate(blk));
  const now = Date.now();
  const links: ChainLinkVerification[] = [];
  let allSignaturesValid = true;
  let allDatesValid = true;

  for (let i = 0; i < certs.length; i++) {
    const cert = certs[i];
    const nb = cert.notBefore.getTime();
    const na = cert.notAfter.getTime();
    const validityStatus: ChainLinkVerification['validityStatus'] =
      now < nb ? 'Not Yet Valid' : now > na ? 'Expired' : 'Valid Time Window';
    if (validityStatus !== 'Valid Time Window') allDatesValid = false;

    const bc = cert.getExtension(x509.BasicConstraintsExtension);
    const isCa = bc ? bc.ca : null;

    if (i < certs.length - 1) {
      const parent = certs[i + 1];
      const issuerMatched = cert.issuer === parent.subject;
      const parentBc = parent.getExtension(x509.BasicConstraintsExtension);
      const parentIsCa = parentBc ? parentBc.ca : null;

      let signatureVerified = false;
      try {
        signatureVerified = await cert.verify({
          publicKey: parent.publicKey,
          signatureOnly: true,
        });
      } catch {
        signatureVerified = false;
      }

      if (!signatureVerified || !issuerMatched || parentIsCa === false) {
        allSignaturesValid = false;
      }

      links.push({
        index: i,
        subject: cert.subject,
        issuer: cert.issuer,
        validityStatus,
        isCa,
        signatureVerified,
        issuerMatched,
        detail: signatureVerified
          ? issuerMatched
            ? parentIsCa === false
              ? 'Signature verified, but parent certificate lacks CA=true BasicConstraints.'
              : `Signed cleanly by certificate #${i + 2}.`
            : 'Signature matches parent public key, but Subject/Issuer DN mismatch.'
          : `Cryptographic signature check FAILED against certificate #${i + 2}.`,
      });
    } else {
      const selfSigned = await cert.isSelfSigned().catch(() => false);
      let selfSigOk = false;
      if (selfSigned) {
        selfSigOk = await cert
          .verify({ publicKey: cert.publicKey, signatureOnly: true })
          .catch(() => false);
      }
      links.push({
        index: i,
        subject: cert.subject,
        issuer: cert.issuer,
        validityStatus,
        isCa,
        signatureVerified: selfSigned ? selfSigOk : true,
        issuerMatched: true,
        detail: selfSigned
          ? selfSigOk
            ? 'Self-signed root certificate signature verified.'
            : 'Self-signed root certificate signature FAILED.'
          : 'Intermediate endpoint (signed by external root not included in pasted bundle).',
      });
      if (selfSigned && !selfSigOk) allSignaturesValid = false;
    }
  }

  const last = certs[certs.length - 1];
  const endsWithSelfSignedRoot = await last.isSelfSigned().catch(() => false);

  return {
    certificateCount: certs.length,
    allSignaturesValid,
    allDatesValid,
    endsWithSelfSignedRoot,
    links,
  };
}

export async function convertKeyFormat(
  input: string,
  targetAlg: 'Ed25519' | 'X25519' | 'ECDSA-P256' | 'ECDSA-P384' | 'RSA-OAEP-256' | 'RSA-PSS-256'
): Promise<{ pem: string; derBase64: string; derHex: string; jwk: string; keyType: 'public' | 'private' }> {
  const trimmed = input.trim();
  const params =
    targetAlg === 'Ed25519'
      ? { name: 'Ed25519' }
      : targetAlg === 'X25519'
        ? { name: 'X25519' }
        : targetAlg === 'ECDSA-P256'
          ? { name: 'ECDSA', namedCurve: 'P-256' }
          : targetAlg === 'ECDSA-P384'
            ? { name: 'ECDSA', namedCurve: 'P-384' }
            : targetAlg === 'RSA-OAEP-256'
              ? { name: 'RSA-OAEP', hash: 'SHA-256' }
              : { name: 'RSA-PSS', hash: 'SHA-256' };

  const isPrivJwk = trimmed.startsWith('{') && /"d"\s*:/.test(trimmed);
  const isPrivPem = trimmed.includes('PRIVATE KEY');
  const isPrivate = isPrivJwk || isPrivPem;

  let key: CryptoKey;
  if (trimmed.startsWith('{')) {
    const jwkObj = JSON.parse(trimmed) as JsonWebKey;
    const usages: KeyUsage[] =
      targetAlg === 'X25519'
        ? isPrivate
          ? ['deriveBits']
          : []
        : targetAlg === 'RSA-OAEP-256'
          ? isPrivate
            ? ['decrypt']
            : ['encrypt']
          : isPrivate
            ? ['sign']
            : ['verify'];
    key = await crypto.subtle.importKey('jwk', jwkObj, params, true, usages);
  } else {
    const { bytes } = pemToDer(trimmed);
    const usages: KeyUsage[] =
      targetAlg === 'X25519'
        ? isPrivate
          ? ['deriveBits']
          : []
        : targetAlg === 'RSA-OAEP-256'
          ? isPrivate
            ? ['decrypt']
            : ['encrypt']
          : isPrivate
            ? ['sign']
            : ['verify'];
    key = await crypto.subtle.importKey(
      isPrivate ? 'pkcs8' : 'spki',
      bytes as BufferSource,
      params,
      true,
      usages
    );
  }

  const der = new Uint8Array(
    await crypto.subtle.exportKey(isPrivate ? 'pkcs8' : 'spki', key)
  );
  const jwkOut = await crypto.subtle.exportKey('jwk', key);
  return {
    pem: derToPem(der, isPrivate ? 'PRIVATE KEY' : 'PUBLIC KEY'),
    derBase64: bytesToBase64(der),
    derHex: bytesToHex(der),
    jwk: JSON.stringify(jwkOut, null, 2),
    keyType: isPrivate ? 'private' : 'public',
  };
}
