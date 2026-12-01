/**
 * Goblect — Offline URL Inspector & Tracking Parameter Cleaner
 * ─────────────────────────────────────────────────────────────────────────────
 * Parses URLs purely offline using WHATWG URL + bundled tldts Public Suffix List.
 * Includes RFC 3492 Punycode decoding, private/loopback IP flags, nested redirect
 * destination inspection, and interactive tracker stripping. Never fetches URLs.
 */

import { parse as parseTld } from 'tldts';

export interface QueryParamEntry {
  index: number;
  key: string;
  value: string;
  isTracking: boolean;
  reason?: string;
}

export interface NestedRedirectHint {
  paramKey: string;
  rawTarget: string;
  targetDomain: string | null;
}

export interface UrlInspectionResult {
  normalizedInput: string;
  protocol: string;
  username: string;
  password: string;
  hostname: string;
  unicodeHostname: string;
  port: string;
  pathname: string;
  hash: string;
  pslDomain: string | null;
  pslSubdomain: string | null;
  publicSuffix: string | null;
  isIp: boolean | null;
  hasPunycode: boolean;
  punycodeLabels: string[];
  queryParams: QueryParamEntry[];
  nestedRedirects: NestedRedirectHint[];
  warnings: Array<{ level: 'high' | 'medium'; title: string; detail: string }>;
}

// RFC 3492 Punycode Bootstring Decoder
function decodePunycodeLabel(input: string): string {
  const lower = input.toLowerCase();
  if (!lower.startsWith('xn--')) return input;
  const encoded = lower.slice(4);
  const output: number[] = [];

  let i = 0;
  let n = 128;
  let bias = 72;

  const delimIdx = encoded.lastIndexOf('-');
  const basicEnd = delimIdx > 0 ? delimIdx : 0;
  for (let j = 0; j < basicEnd; j++) {
    const c = encoded.charCodeAt(j);
    if (c >= 0x80) return input;
    output.push(c);
  }

  let idx = delimIdx > 0 ? delimIdx + 1 : 0;
  while (idx < encoded.length) {
    const oldi = i;
    let w = 1;
    for (let k = 36; ; k += 36) {
      if (idx >= encoded.length) return input;
      const code = encoded.charCodeAt(idx++);
      const digit =
        code - 48 < 10
          ? code - 22
          : code - 65 < 26
            ? code - 65
            : code - 97 < 26
              ? code - 97
              : 36;
      if (digit >= 36) return input;
      i += digit * w;
      const t = k <= bias ? 1 : k >= bias + 26 ? 26 : k - bias;
      if (digit < t) break;
      w *= 36 - t;
    }
    const outLen = output.length + 1;
    let delta = oldi === 0 ? Math.floor((i - oldi) / 700) : (i - oldi) >> 1;
    delta += Math.floor(delta / outLen);
    let k2 = 0;
    while (delta > ((35 * 26) >> 1)) {
      delta = Math.floor(delta / 35);
      k2 += 36;
    }
    bias = k2 + Math.floor((36 * delta) / (delta + 38));
    n += Math.floor(i / outLen);
    i %= outLen;
    output.splice(i, 0, n);
    i++;
  }

  try {
    return String.fromCodePoint(...output);
  } catch {
    return input;
  }
}

export function punycodeHostnameToUnicode(hostname: string): string {
  return hostname
    .split('.')
    .map((lbl) => (lbl.toLowerCase().startsWith('xn--') ? decodePunycodeLabel(lbl) : lbl))
    .join('.');
}

function isPrivateOrLoopbackHost(host: string): string | null {
  const clean = host.replace(/^\[|\]$/g, '').toLowerCase();
  if (clean === 'localhost' || clean.endsWith('.localhost')) {
    return 'Loopback hostname (localhost)';
  }
  if (clean === '::1' || clean.startsWith('fe80:') || clean.startsWith('fc') || clean.startsWith('fd')) {
    return 'Private / Link-Local / Loopback IPv6 address';
  }
  const v4 = clean.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 127) return 'Loopback IPv4 (127.0.0.0/8)';
    if (a === 10) return 'Private RFC 1918 IPv4 (10.0.0.0/8)';
    if (a === 172 && b >= 16 && b <= 31) return 'Private RFC 1918 IPv4 (172.16.0.0/12)';
    if (a === 192 && b === 168) return 'Private RFC 1918 IPv4 (192.168.0.0/16)';
    if (a === 169 && b === 254) return 'Cloud Metadata / Link-Local IPv4 (169.254.0.0/16)';
    if (a === 0) return 'Unspecified IPv4 (0.0.0.0/8)';
  }
  return null;
}

const KNOWN_TRACKERS = new Map<string, string>([
  ['fbclid', 'Meta / Facebook click ID'],
  ['gclid', 'Google Ads click ID'],
  ['gbraid', 'Google Ads iOS web-to-app click ID'],
  ['wbraid', 'Google Ads web-to-app click ID'],
  ['dclid', 'Google DoubleClick click ID'],
  ['msclkid', 'Microsoft / Bing Ads click ID'],
  ['yclid', 'Yandex click ID'],
  ['ttclid', 'TikTok click ID'],
  ['twclid', 'X / Twitter click ID'],
  ['igshid', 'Instagram share tracking ID'],
  ['si', 'YouTube / Spotify share identifier'],
  ['mc_cid', 'Mailchimp campaign ID'],
  ['mc_eid', 'Mailchimp subscriber email ID'],
  ['_hsenc', 'HubSpot tracking token'],
  ['_hsmi', 'HubSpot email message ID'],
  ['mkt_tok', 'Marketo email tracking token'],
  ['oli', 'LinkedIn tracking param'],
  ['trk', 'Referral campaign tracker'],
  ['ref', 'Referral tag (may be functional or tracking)'],
  ['ref_src', 'Referral source tracker'],
  ['ref_url', 'Referral URL tracker'],
  ['oly_anon_id', 'Omeda analytics ID'],
  ['oly_enc_id', 'Omeda encrypted subscriber ID'],
  ['wickedid', 'Wicked Reports ad click ID'],
  ['_openstat', 'OpenStat campaign tracker'],
]);

const REDIRECT_PARAM_KEYS = new Set([
  'url',
  'u',
  'redirect',
  'redirect_uri',
  'redirect_url',
  'next',
  'target',
  'dest',
  'destination',
  'continue',
  'goto',
  'r',
  'return',
  'return_url',
]);

function classifyQueryParam(key: string): { isTracking: boolean; reason?: string } {
  const lower = key.toLowerCase();
  if (lower.startsWith('utm_')) {
    return { isTracking: true, reason: 'Urchin / Google Analytics campaign parameter' };
  }
  if (lower.startsWith('hsa_')) {
    return { isTracking: true, reason: 'HubSpot Ad attribution parameter' };
  }
  if (lower.startsWith('mtm_') || lower.startsWith('pk_')) {
    return { isTracking: true, reason: 'Matomo / Piwik campaign tracker' };
  }
  const hit = KNOWN_TRACKERS.get(lower);
  if (hit) {
    return { isTracking: true, reason: hit };
  }
  return { isTracking: false };
}

export function inspectUrlOffline(rawInput: string): UrlInspectionResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Enter a URL to inspect locally.');
  }

  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error('Invalid URL syntax.');
  }

  const tldInfo = parseTld(parsed.hostname, { allowPrivateDomains: true });
  const labels = parsed.hostname.split('.').filter(Boolean);
  const punycodeLabels = labels.filter((l) => l.toLowerCase().startsWith('xn--'));
  const hasPunycode = punycodeLabels.length > 0;
  const unicodeHostname = punycodeHostnameToUnicode(parsed.hostname);

  const warnings: UrlInspectionResult['warnings'] = [];

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    warnings.push({
      level: 'high',
      title: `Uncommon Scheme (${parsed.protocol})`,
      detail: 'Non-HTTP schemes can trigger external OS apps or local code/script execution.',
    });
  } else if (parsed.protocol === 'http:') {
    warnings.push({
      level: 'medium',
      title: 'Unencrypted HTTP Transport',
      detail: 'Traffic over http:// can be inspected or tampered with in transit.',
    });
  }

  if (parsed.username || parsed.password) {
    warnings.push({
      level: 'high',
      title: 'Embedded Userinfo (@ Credential Trick)',
      detail: `Authority contains "${parsed.username}@..." — often used to disguise the real destination domain ("${parsed.hostname}").`,
    });
  }

  if (hasPunycode) {
    warnings.push({
      level: 'high',
      title: 'Internationalized / Punycode Domain (xn--)',
      detail: `ASCII host "${parsed.hostname}" decodes to Unicode "${unicodeHostname}". Inspect carefully for homograph lookalike characters.`,
    });
  }

  const privateHostReason = isPrivateOrLoopbackHost(parsed.hostname);
  if (privateHostReason) {
    warnings.push({
      level: 'high',
      title: privateHostReason,
      detail: 'Points to a local device or internal network address rather than a public Internet host.',
    });
  } else if (tldInfo.isIp) {
    warnings.push({
      level: 'medium',
      title: 'Raw Public IP Address Host',
      detail: 'Links pointing to raw IP addresses instead of a registered domain warrant extra caution.',
    });
  }

  if (parsed.port && !['80', '443', ''].includes(parsed.port)) {
    warnings.push({
      level: 'medium',
      title: `Non-Standard Port (:${parsed.port})`,
      detail: 'Verify this port is intentionally hosting a trusted service.',
    });
  }

  if (tldInfo.subdomain && tldInfo.subdomain.split('.').length >= 3) {
    warnings.push({
      level: 'medium',
      title: 'Deep Subdomain Nesting',
      detail: `Multiple subdomain levels ("${tldInfo.subdomain}") can obscure the true registrable domain ("${
        tldInfo.domain ?? parsed.hostname
      }").`,
    });
  }

  const queryParams: QueryParamEntry[] = [];
  const nestedRedirects: NestedRedirectHint[] = [];
  let idx = 0;
  for (const [key, value] of parsed.searchParams.entries()) {
    const c = classifyQueryParam(key);
    queryParams.push({
      index: idx++,
      key,
      value,
      isTracking: c.isTracking,
      reason: c.reason,
    });
    if (REDIRECT_PARAM_KEYS.has(key.toLowerCase()) && /^https?:\/\//i.test(value.trim())) {
      try {
        const inner = new URL(value.trim());
        const innerTld = parseTld(inner.hostname, { allowPrivateDomains: true });
        nestedRedirects.push({
          paramKey: key,
          rawTarget: inner.href,
          targetDomain: innerTld.domain ?? inner.hostname,
        });
      } catch {
        // Ignore unparseable inner string
      }
    }
  }

  if (nestedRedirects.length > 0) {
    warnings.push({
      level: 'medium',
      title: 'Open-Redirect / Wrapper Query Parameter',
      detail: `Parameter "${nestedRedirects[0].paramKey}" points to external target "${nestedRedirects[0].targetDomain}".`,
    });
  }

  return {
    normalizedInput: parsed.href,
    protocol: parsed.protocol,
    username: parsed.username,
    password: parsed.password,
    hostname: parsed.hostname,
    unicodeHostname,
    port: parsed.port,
    pathname: parsed.pathname,
    hash: parsed.hash,
    pslDomain: tldInfo.domain,
    pslSubdomain: tldInfo.subdomain,
    publicSuffix: tldInfo.publicSuffix,
    isIp: tldInfo.isIp,
    hasPunycode,
    punycodeLabels,
    queryParams,
    nestedRedirects,
    warnings,
  };
}

export function buildCleanedUrl(
  inspection: UrlInspectionResult,
  indicesToKeep: Set<number>
): string {
  const url = new URL(inspection.normalizedInput);
  url.search = '';
  for (const param of inspection.queryParams) {
    if (indicesToKeep.has(param.index)) {
      url.searchParams.append(param.key, param.value);
    }
  }
  return url.toString();
}
