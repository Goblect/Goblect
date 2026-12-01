/**
 * Goblect — Unicode / Invisible-Character Inspector, Secret Scanner & Text Redactor
 * ─────────────────────────────────────────────────────────────────────────────
 * Purely local string inspection, Unicode NFKC/NFC normalization, bidi/zero-width
 * detection, heuristic secret candidate detection (masked by default), and PII redaction.
 */

export interface InvisibleCharFinding {
  index: number;
  codePointHex: string;
  name: string;
  isBidi: boolean;
}

export interface MixedScriptToken {
  token: string;
  index: number;
  scripts: string[];
}

export interface SecretCandidate {
  id: string;
  kind: string;
  maskedValue: string;
  rawValue: string;
  index: number;
}

export interface RedactionOptions {
  emails: boolean;
  phones: boolean;
  ips: boolean;
  creditCards: boolean;
  secretTokens: boolean;
  replacement: string;
}

const INVISIBLE_MAP: Record<number, { name: string; isBidi: boolean }> = {
  0x00ad: { name: 'SOFT HYPHEN', isBidi: false },
  0x034f: { name: 'COMBINING GRAPHEME JOINER', isBidi: false },
  0x061c: { name: 'ARABIC LETTER MARK', isBidi: true },
  0x200b: { name: 'ZERO WIDTH SPACE', isBidi: false },
  0x200c: { name: 'ZERO WIDTH NON-JOINER', isBidi: false },
  0x200d: { name: 'ZERO WIDTH JOINER', isBidi: false },
  0x200e: { name: 'LEFT-TO-RIGHT MARK', isBidi: true },
  0x200f: { name: 'RIGHT-TO-LEFT MARK', isBidi: true },
  0x202a: { name: 'LEFT-TO-RIGHT EMBEDDING', isBidi: true },
  0x202b: { name: 'RIGHT-TO-LEFT EMBEDDING', isBidi: true },
  0x202c: { name: 'POP DIRECTIONAL FORMATTING', isBidi: true },
  0x202d: { name: 'LEFT-TO-RIGHT OVERRIDE', isBidi: true },
  0x202e: { name: 'RIGHT-TO-LEFT OVERRIDE (Trojan Source)', isBidi: true },
  0x2060: { name: 'WORD JOINER', isBidi: false },
  0x2066: { name: 'LEFT-TO-RIGHT ISOLATE', isBidi: true },
  0x2067: { name: 'RIGHT-TO-LEFT ISOLATE', isBidi: true },
  0x2068: { name: 'FIRST STRONG ISOLATE', isBidi: true },
  0x2069: { name: 'POP DIRECTIONAL ISOLATE', isBidi: true },
  0xfeff: { name: 'ZERO WIDTH NO-BREAK SPACE (BOM)', isBidi: false },
};

export function inspectInvisibleCharacters(text: string): InvisibleCharFinding[] {
  const findings: InvisibleCharFinding[] = [];
  let idx = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined) {
      const hit = INVISIBLE_MAP[cp];
      if (hit) {
        findings.push({
          index: idx,
          codePointHex: `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`,
          name: hit.name,
          isBidi: hit.isBidi,
        });
      }
    }
    idx += ch.length;
  }
  return findings;
}

export function detectMixedScriptTokens(text: string): MixedScriptToken[] {
  const results: MixedScriptToken[] = [];
  const tokenRe = /[\p{L}\p{N}_-]+/gu;
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(text)) !== null) {
    const tok = m[0];
    const scripts = new Set<string>();
    for (const ch of tok) {
      if (/\p{Script=Latin}/u.test(ch)) scripts.add('Latin');
      else if (/\p{Script=Cyrillic}/u.test(ch)) scripts.add('Cyrillic');
      else if (/\p{Script=Greek}/u.test(ch)) scripts.add('Greek');
    }
    if (scripts.size > 1) {
      results.push({
        token: tok,
        index: m.index,
        scripts: Array.from(scripts),
      });
    }
  }
  return results;
}

export function sanitizeUnicodeText(
  text: string,
  opts: {
    stripInvisible: boolean;
    stripBidi: boolean;
    normalize: 'none' | 'NFC' | 'NFKC';
    trimTrailingSpaces: boolean;
  }
): string {
  let out = '';
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    const meta = cp !== undefined ? INVISIBLE_MAP[cp] : undefined;
    if (meta) {
      if (meta.isBidi && opts.stripBidi) continue;
      if (!meta.isBidi && opts.stripInvisible) continue;
    }
    out += ch;
  }
  if (opts.normalize !== 'none') {
    out = out.normalize(opts.normalize);
  }
  if (opts.trimTrailingSpaces) {
    out = out
      .split('\n')
      .map((l) => l.replace(/[ \t]+$/g, ''))
      .join('\n');
  }
  return out;
}

function maskSecret(val: string): string {
  if (val.length <= 8) return '*'.repeat(val.length);
  return `${val.slice(0, 4)}...${val.slice(-4)} (${val.length} chars)`;
}

const SECRET_REGEXES: Array<{ kind: string; re: RegExp }> = [
  { kind: 'AWS Access Key ID', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { kind: 'GitHub Token', re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,255}\b/g },
  { kind: 'GitHub Fine-Grained PAT', re: /\bgithub_pat_[A-Za-z0-9_]{22,255}\b/g },
  { kind: 'Stripe API Key', re: /\b(?:sk|rk)_(?:live|test)_[0-9A-Za-z]{16,99}\b/g },
  { kind: 'Slack Token', re: /\bxox[baprs]-[0-9A-Za-z-]{10,120}\b/g },
  {
    kind: 'PEM Private Key Header',
    re: /-----BEGIN (?:RSA |EC |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY-----/g,
  },
  {
    kind: 'JWT Token Pattern',
    re: /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
  },
  {
    kind: 'Authorization Bearer / Token Assignment',
    re: /\b(?:Bearer\s+[A-Za-z0-9._~+/-]{20,}|(?:api[_-]?key|secret|token)\s*[:=]\s*['"]?[A-Za-z0-9._-]{16,}['"]?)/gi,
  },
];

export function scanSecretCandidates(text: string): SecretCandidate[] {
  const found: SecretCandidate[] = [];
  let seq = 0;
  for (const { kind, re } of SECRET_REGEXES) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      found.push({
        id: `sec-${++seq}`,
        kind,
        maskedValue: maskSecret(m[0]),
        rawValue: m[0],
        index: m.index,
      });
      if (found.length >= 200) break;
    }
  }
  return found;
}

function luhnCheck(numStr: string): boolean {
  const digits = numStr.replace(/[\s-]/g, '');
  if (!/^\d{13,19}$/.test(digits)) return false;
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = parseInt(digits[i], 10);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function redactTextPiiAndSecrets(
  text: string,
  opts: RedactionOptions
): { redacted: string; replacementCount: number } {
  let out = text;
  let count = 0;
  const tag = opts.replacement || '[REDACTED]';

  if (opts.secretTokens) {
    for (const { re } of SECRET_REGEXES) {
      re.lastIndex = 0;
      out = out.replace(re, () => {
        count++;
        return tag;
      });
    }
  }

  if (opts.emails) {
    out = out.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, () => {
      count++;
      return tag;
    });
  }

  if (opts.ips) {
    out = out.replace(
      /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g,
      () => {
        count++;
        return tag;
      }
    );
  }

  if (opts.creditCards) {
    out = out.replace(/\b(?:\d[ -]*?){13,19}\b/g, (match) => {
      if (luhnCheck(match)) {
        count++;
        return tag;
      }
      return match;
    });
  }

  if (opts.phones) {
    out = out.replace(
      /(?<!\w)(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]?\d{3,4}[\s.-]?\d{3,4}(?!\w)/g,
      (m) => {
        const digitCount = m.replace(/\D/g, '').length;
        if (digitCount >= 7 && digitCount <= 15) {
          count++;
          return tag;
        }
        return m;
      }
    );
  }

  return { redacted: out, replacementCount: count };
}
