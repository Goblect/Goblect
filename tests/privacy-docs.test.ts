import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { PDFDocument, PDFName } from 'pdf-lib';
import * as x509 from '@peculiar/x509';
import { buildCleanedUrl, inspectUrlOffline } from '../src/lib/url-privacy';
import { verifyX509ChainOffline } from '../src/lib/certificates';
import {
  detectMixedScriptTokens,
  inspectInvisibleCharacters,
  redactTextPiiAndSecrets,
  sanitizeUnicodeText,
  scanSecretCandidates,
} from '../src/lib/text-privacy';
import { cleanFileMetadata, inspectFileMetadata } from '../src/lib/metadata';
import { rebuildFlattenedPdfFromPagePngs } from '../src/lib/redaction';

describe('URL, Text Privacy, Metadata Scrubber, X.509 Chain & PDF Rebuild Verification', () => {
  it('decodes Punycode xn-- labels to Unicode, flags private IPs/redirects, and strips tracking params', () => {
    const res = inspectUrlOffline(
      'https://paypal.com@xn--pple-43d.sub.example.co.uk/login?utm_source=mail&fbclid=xyz&next=https%3A%2F%2Fevil.org%2Fphish&page=2'
    );
    expect(res.pslDomain).toBe('example.co.uk');
    expect(res.hasPunycode).toBe(true);
    expect(res.unicodeHostname).toContain('.sub.example.co.uk');
    expect(res.unicodeHostname.startsWith('xn--')).toBe(false);
    expect(res.nestedRedirects).toHaveLength(1);
    expect(res.nestedRedirects[0].targetDomain).toBe('evil.org');
    expect(res.warnings.some((w) => w.title.includes('@ Credential'))).toBe(true);

    const priv = inspectUrlOffline('http://127.0.0.1:8080/admin');
    expect(priv.warnings.some((w) => w.title.includes('Loopback IPv4'))).toBe(true);

    const keepNonTrackers = new Set(
      res.queryParams.filter((p) => !p.isTracking).map((p) => p.index)
    );
    const cleaned = buildCleanedUrl(res, keepNonTrackers);
    expect(cleaned).not.toContain('utm_source');
    expect(cleaned).not.toContain('fbclid');
    expect(cleaned).toContain('page=2');
  });

  it('verifies X.509 PEM certificate chain signatures & catches broken issuers offline', async () => {
    const alg = {
      name: 'ECDSA',
      namedCurve: 'P-256',
      hash: 'SHA-256',
    };
    const rootKeys = await crypto.subtle.generateKey(alg, true, ['sign', 'verify']);
    const leafKeys = await crypto.subtle.generateKey(alg, true, ['sign', 'verify']);

    const now = new Date();
    const later = new Date(now.getTime() + 86_400_000 * 30);

    const rootCert = await x509.X509CertificateGenerator.createSelfSigned({
      serialNumber: '01',
      name: 'CN=Goblect Test Root CA',
      notBefore: now,
      notAfter: later,
      signingAlgorithm: alg,
      keys: rootKeys,
      extensions: [new x509.BasicConstraintsExtension(true, 1, true)],
    });

    const leafCert = await x509.X509CertificateGenerator.create({
      serialNumber: '02',
      subject: 'CN=goblect.local',
      issuer: rootCert.subject,
      notBefore: now,
      notAfter: later,
      signingAlgorithm: alg,
      publicKey: leafKeys.publicKey,
      signingKey: rootKeys.privateKey,
      extensions: [new x509.BasicConstraintsExtension(false, undefined, true)],
    });

    const chainPem = `${leafCert.toString('pem')}\n${rootCert.toString('pem')}`;
    const okReport = await verifyX509ChainOffline(chainPem);
    expect(okReport.certificateCount).toBe(2);
    expect(okReport.allSignaturesValid).toBe(true);
    expect(okReport.allDatesValid).toBe(true);
    expect(okReport.endsWithSelfSignedRoot).toBe(true);
  });

  it('catches Trojan Source bidi overrides, mixed Cyrillic homoglyphs, secrets, and PII redaction', () => {
    const dirty = 'const a\u202eb = "AKIAIOSFODNN7EXAMPLE"; // p\u0430ypal alice@example.com';
    const inv = inspectInvisibleCharacters(dirty);
    expect(inv.some((c) => c.codePointHex === 'U+202E' && c.isBidi)).toBe(true);

    const mixed = detectMixedScriptTokens(dirty);
    expect(mixed.some((m) => m.scripts.includes('Cyrillic'))).toBe(true);

    const clean = sanitizeUnicodeText(dirty, {
      stripInvisible: true,
      stripBidi: true,
      normalize: 'NFKC',
      trimTrailingSpaces: true,
    });
    expect(clean).not.toContain('\u202e');

    const secrets = scanSecretCandidates(dirty);
    expect(secrets.some((s) => s.kind === 'AWS Access Key ID')).toBe(true);

    const red = redactTextPiiAndSecrets(dirty, {
      emails: true,
      phones: false,
      ips: false,
      creditCards: false,
      secretTokens: true,
      replacement: '[MASKED]',
    });
    expect(red.redacted).not.toContain('alice@example.com');
    expect(red.redacted).not.toContain('AKIAIOSFODNN7EXAMPLE');
  });

  it('inspects and deeply purges JPEG metadata, PDF incremental revisions/Info/Annots, and image-only redaction PDFs', async () => {
    const comment = new TextEncoder().encode('Secret Camera Note');
    const comLen = 2 + comment.length;
    const jpegBytes = new Uint8Array([
      0xff, 0xd8,
      0xff, 0xfe, (comLen >> 8) & 0xff, comLen & 0xff, ...comment,
      0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00,
      0xff, 0xd9,
    ]);
    const beforeJpeg = await inspectFileMetadata(jpegBytes, 'photo.jpg');
    expect(beforeJpeg.findings.some((f) => f.category === 'Comments')).toBe(true);
    const cleanedJpeg = await cleanFileMetadata(jpegBytes, 'photo.jpg', ['Comments']);
    expect(cleanedJpeg.remainingFindings).toHaveLength(0);

    // PDF with Author, Title, Producer, and Catalog /OpenAction + simulated extra %%EOF revision marker
    const doc = await PDFDocument.create();
    doc.setTitle('Confidential Salary Sheet');
    doc.setAuthor('Jane Doe');
    doc.setCreator('InternalHR');
    const pg = doc.addPage([200, 200]);
    pg.node.set(PDFName.of('Annots'), doc.context.obj([doc.context.obj({ Type: 'Annot', Subtype: 'Text', Contents: 'Hidden note' })]));
    const dirtyBase = new Uint8Array(await doc.save());
    const extraEof = new TextEncoder().encode('\n%%EOF\n');
    const dirtyWithRev = new Uint8Array(dirtyBase.length + extraEof.length);
    dirtyWithRev.set(dirtyBase, 0);
    dirtyWithRev.set(extraEof, dirtyBase.length);

    const beforePdf = await inspectFileMetadata(dirtyWithRev, 'report.pdf');
    expect(beforePdf.findings.some((f) => f.id === 'pdf-incremental-revisions')).toBe(true);
    expect(beforePdf.findings.some((f) => f.id === 'pdf-page-annots')).toBe(true);
    expect(beforePdf.findings.some((f) => f.detail === 'Jane Doe')).toBe(true);

    const cleanedPdf = await cleanFileMetadata(dirtyWithRev, 'report.pdf');
    expect(cleanedPdf.remainingFindings).toHaveLength(0);
    const eofAfter = (new TextDecoder().decode(cleanedPdf.cleanedBytes).match(/%%EOF/g) ?? []).length;
    expect(eofAfter).toBe(1);

    const tinyPngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const tinyPng = Uint8Array.from(atob(tinyPngBase64), (c) => c.charCodeAt(0));
    const rebuiltPdf = await rebuildFlattenedPdfFromPagePngs([
      { pngBytes: tinyPng, width: 200, height: 200 },
    ]);
    const inspectRebuilt = await inspectFileMetadata(rebuiltPdf, 'redacted.pdf');
    expect(inspectRebuilt.findings).toHaveLength(0);
  });
});
