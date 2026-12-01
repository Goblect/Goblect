/**
 * Goblect — Client-Side Password Generator & Strength Analyzer
 * ─────────────────────────────────────────────────────────────────────────────
 * 100% local using Web Crypto CSPRNG (crypto.getRandomValues) with unbiased
 * rejection sampling. Zero network requests.
 */

export interface PasswordGeneratorOptions {
  mode: 'random' | 'passphrase';
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
  wordCount: number;
  separator: string;
  capitalizeWords: boolean;
  includeNumberInPhrase: boolean;
}

export interface GeneratedPasswordResult {
  password: string;
  entropyBits: number;
  characterPool: number;
}

export interface PasswordAnalysis {
  score: number; // 0..100
  rating: 'Critical' | 'Weak' | 'Fair' | 'Strong' | 'Vault-Grade';
  entropyBits: number;
  shannonBits: number;
  poolSize: number;
  length: number;
  uniqueChars: number;
  classes: {
    lowercase: boolean;
    uppercase: boolean;
    digits: boolean;
    symbols: boolean;
    spacesOrUnicode: boolean;
  };
  crackTimes: {
    onlineThrottled: string;
    onlineUnthrottled: string;
    offlineSlowKdf: string;
    offlineFastGpu: string;
  };
  warnings: string[];
  suggestions: string[];
}

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const DIGITS = '0123456789';
const SYMBOLS = '!@#$%^&*()-_=+[]{};:,.<>?/|~';
const AMBIGUOUS = new Set(['0', 'O', '1', 'l', 'I', '|']);

// Curated 256-word clean EFF-inspired mnemonic wordlist (8 bits per word)
const WORDLIST = [
  'acorn', 'anchor', 'anvil', 'apricot', 'arcade', 'arch', 'arrow', 'aspen',
  'atlas', 'aurora', 'autumn', 'avocado', 'badge', 'badger', 'bamboo', 'banjo',
  'banner', 'banyan', 'barrel', 'basalt', 'beacon', 'beetle', 'belfry', 'bison',
  'blizzard', 'blossom', 'bobcat', 'bonfire', 'bonsai', 'boulder', 'bramble', 'breeze',
  'briar', 'bronze', 'brook', 'buckle', 'buffalo', 'cactus', 'cairn', 'caldera',
  'camper', 'candle', 'canopy', 'canyon', 'caravan', 'carbon', 'cascade', 'cashew',
  'castle', 'cedar', 'cellar', 'chalice', 'chapel', 'cinder', 'cipher', 'citadel',
  'citron', 'clover', 'cobalt', 'cobble', 'comet', 'compass', 'condor', 'copper',
  'coral', 'cornet', 'cosmos', 'cougar', 'crater', 'crescent', 'cricket', 'crimson',
  'crystal', 'cypress', 'dagger', 'dahlia', 'delta', 'denim', 'desert', 'diamond',
  'dingo', 'dolphin', 'domino', 'dragon', 'drift', 'drizzle', 'druid', 'dune',
  'eclipse', 'eddy', 'elder', 'ember', 'emerald', 'enigma', 'equinox', 'ermine',
  'estuary', 'falcon', 'fathom', 'feather', 'fennel', 'fern', 'fiddle', 'fjord',
  'flannel', 'flint', 'flora', 'flute', 'forest', 'forge', 'fossil', 'foxglove',
  'fresco', 'frost', 'galley', 'gannet', 'garden', 'garnet', 'gazelle', 'geyser',
  'ginger', 'glacier', 'glade', 'glider', 'goblet', 'gopher', 'granite', 'gravel',
  'griffin', 'grotto', 'harbor', 'harvest', 'haven', 'hawthorn', 'hazel', 'heather',
  'helmet', 'hemlock', 'heron', 'hickory', 'horizon', 'hornet', 'hyacinth', 'iceberg',
  'iguana', 'indigo', 'ingot', 'iris', 'island', 'ivory', 'jackal', 'jade',
  'jaguar', 'jasper', 'javelin', 'juniper', 'kestrel', 'kettle', 'keyhole', 'kodiak',
  'lagoon', 'lantern', 'larch', 'larkspur', 'lattice', 'laurel', 'lava', 'lemon',
  'leopard', 'lichen', 'lilac', 'linden', 'linnet', 'lizard', 'lotus', 'lumber',
  'lunar', 'lupine', 'lynx', 'magma', 'magnet', 'magpie', 'mahogany', 'mallet',
  'mammoth', 'mango', 'mantis', 'maple', 'marble', 'marigold', 'marmot', 'meadow',
  'mercury', 'mesa', 'meteor', 'mica', 'mirage', 'mistletoe', 'monarch', 'monsoon',
  'mosaic', 'moss', 'mountain', 'mulberry', 'mustang', 'myrtle', 'narwhal', 'nebula',
  'nectar', 'nettle', 'nickel', 'nimbus', 'nomad', 'nugget', 'nutmeg', 'oak',
  'oasis', 'obsidian', 'ocelot', 'octane', 'octopus', 'olive', 'omega', 'onyx',
  'opal', 'orchid', 'oriole', 'osprey', 'otter', 'outpost', 'owl', 'oxbow',
  'paddle', 'pagoda', 'paladin', 'palmetto', 'panther', 'papaya', 'paradox', 'parcel',
  'parchment', 'parrot', 'pasture', 'pebble', 'pelican', 'pendulum', 'penguin', 'peony',
];

/** Unbiased random integer in [0, max) using crypto.getRandomValues */
function secureRandomInt(max: number): number {
  if (max <= 1) return 0;
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % max;
  }
}

function filterChars(chars: string, excludeAmbiguous: boolean): string {
  if (!excludeAmbiguous) return chars;
  return [...chars].filter((c) => !AMBIGUOUS.has(c)).join('');
}

export function generatePassword(opts: PasswordGeneratorOptions): GeneratedPasswordResult {
  if (opts.mode === 'passphrase') {
    const count = Math.max(3, Math.min(12, opts.wordCount));
    const words: string[] = [];
    for (let i = 0; i < count; i++) {
      let word = WORDLIST[secureRandomInt(WORDLIST.length)];
      if (opts.capitalizeWords) {
        word = word.charAt(0).toUpperCase() + word.slice(1);
      }
      words.push(word);
    }

    let extraBits = 0;
    if (opts.includeNumberInPhrase) {
      const idx = secureRandomInt(words.length);
      const digit = secureRandomInt(100);
      words[idx] = `${words[idx]}${digit}`;
      extraBits = Math.log2(100 * words.length);
    }

    const password = words.join(opts.separator);
    const entropyBits = Math.round(count * Math.log2(WORDLIST.length) + extraBits);
    return { password, entropyBits, characterPool: WORDLIST.length };
  }

  const sets: string[] = [];
  if (opts.uppercase) sets.push(filterChars(UPPER, opts.excludeAmbiguous));
  if (opts.lowercase) sets.push(filterChars(LOWER, opts.excludeAmbiguous));
  if (opts.numbers) sets.push(filterChars(DIGITS, opts.excludeAmbiguous));
  if (opts.symbols) sets.push(filterChars(SYMBOLS, opts.excludeAmbiguous));

  // Fallback to lowercase if user turned everything off
  if (sets.length === 0) {
    sets.push(filterChars(LOWER, opts.excludeAmbiguous));
  }

  const pool = sets.join('');
  const length = Math.max(4, Math.min(128, opts.length));
  const chars: string[] = [];

  // Ensure at least one character from each enabled class (when length permits)
  for (let i = 0; i < sets.length && chars.length < length; i++) {
    const set = sets[i];
    chars.push(set[secureRandomInt(set.length)]);
  }

  while (chars.length < length) {
    chars.push(pool[secureRandomInt(pool.length)]);
  }

  // Cryptographic Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  const entropyBits = Math.round(length * Math.log2(pool.length));
  return {
    password: chars.join(''),
    entropyBits,
    characterPool: pool.length,
  };
}

// ─── Strength Analyzer ────────────────────────────────────────────────────────

const COMMON_PASSWORDS = new Set([
  'password', 'password1', 'password123', '123456', '12345678', '123456789',
  '1234567890', 'qwerty', 'qwerty123', 'abc123', 'letmein', 'welcome', 'admin',
  'administrator', 'root', 'toor', 'passw0rd', 'p@ssword', 'p@ssw0rd', 'monkey',
  'dragon', 'master', 'sunshine', 'princess', 'football', 'baseball', 'iloveyou',
  'trustno1', 'shadow', 'superman', 'michael', 'jennifer', 'jordan', 'hunter',
  'freedom', 'whatever', 'qazwsx', '1q2w3e4r', 'zaq12wsx', 'secret', 'changeme',
  'goblet', 'goblect', 'gobgoblet', 'test1234', 'asdfghjkl', 'zxcvbnm',
]);

const KEYBOARD_WALKS = [
  'qwertyuiop',
  'asdfghjkl',
  'zxcvbnm',
  '1234567890',
  '0987654321',
  'qazwsxedc',
  '1qaz2wsx',
];

function unleet(input: string): string {
  return input
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/1|!/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4|@/g, 'a')
    .replace(/5|\$/g, 's')
    .replace(/7/g, 't')
    .replace(/8/g, 'b')
    .replace(/9/g, 'g');
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds > 3.15576e13) return 'Millions of years';
  if (seconds < 0.01) return 'Instant';
  if (seconds < 1) return '< 1 second';
  if (seconds < 60) return `${Math.round(seconds)} seconds`;
  const mins = seconds / 60;
  if (mins < 60) return `${Math.round(mins)} minutes`;
  const hours = mins / 60;
  if (hours < 24) return `${Math.round(hours)} hours`;
  const days = hours / 24;
  if (days < 30) return `${Math.round(days)} days`;
  const months = days / 30.44;
  if (months < 12) return `${Math.round(months)} months`;
  const years = days / 365.25;
  if (years < 1000) return `${Math.round(years)} years`;
  if (years < 1_000_000) return `${(years / 1000).toFixed(1)}k years`;
  return `${(years / 1_000_000).toFixed(1)}M years`;
}

export function analyzePassword(password: string): PasswordAnalysis {
  const length = password.length;
  const classes = {
    lowercase: /[a-z]/.test(password),
    uppercase: /[A-Z]/.test(password),
    digits: /[0-9]/.test(password),
    symbols: /[^a-zA-Z0-9\s]/.test(password),
    spacesOrUnicode: /\s|[^\x20-\x7e]/.test(password),
  };

  let poolSize = 0;
  if (classes.lowercase) poolSize += 26;
  if (classes.uppercase) poolSize += 26;
  if (classes.digits) poolSize += 10;
  if (classes.symbols) poolSize += 32;
  if (classes.spacesOrUnicode) poolSize += 32;

  const uniqueChars = new Set(password).size;

  // Shannon entropy across actual characters
  let shannonPerChar = 0;
  if (length > 0) {
    const freq = new Map<string, number>();
    for (const ch of password) {
      freq.set(ch, (freq.get(ch) ?? 0) + 1);
    }
    for (const count of freq.values()) {
      const p = count / length;
      shannonPerChar -= p * Math.log2(p);
    }
  }
  const shannonBits = Math.round(shannonPerChar * length);

  // Base search-space entropy
  const rawEntropy = length > 0 && poolSize > 0 ? length * Math.log2(poolSize) : 0;

  const warnings: string[] = [];
  const suggestions: string[] = [];
  let penaltyBits = 0;

  const lower = password.toLowerCase();
  const deleeted = unleet(password);

  if (length > 0) {
    if (COMMON_PASSWORDS.has(lower) || COMMON_PASSWORDS.has(deleeted)) {
      warnings.push('Matches a widely known breached/common password (even with leetspeak).');
      penaltyBits += 45;
    } else {
      for (const word of COMMON_PASSWORDS) {
        if (word.length >= 5 && (lower.includes(word) || deleeted.includes(word))) {
          warnings.push(`Contains common dictionary token "${word}".`);
          penaltyBits += 22;
          break;
        }
      }
    }

    // Keyboard walks
    for (const walk of KEYBOARD_WALKS) {
      const rev = [...walk].reverse().join('');
      let foundWalk = false;
      for (let i = 0; i <= lower.length - 4; i++) {
        const sub = lower.slice(i, i + 4);
        if (walk.includes(sub) || rev.includes(sub)) {
          warnings.push(`Contains predictable keyboard sequence ("${password.slice(i, i + 4)}").`);
          penaltyBits += 18;
          foundWalk = true;
          break;
        }
      }
      if (foundWalk) break;
    }

    // Repeated characters e.g. "aaa", "1111"
    if (/(.)\1{2,}/.test(password)) {
      warnings.push('Contains 3 or more repeated consecutive characters.');
      penaltyBits += 14;
    }

    // Sequential ASCII runs e.g. "abcd", "4567"
    let seqCount = 1;
    let hasSeq = false;
    for (let i = 1; i < password.length; i++) {
      const diff = password.charCodeAt(i) - password.charCodeAt(i - 1);
      if (diff === 1 || diff === -1) {
        seqCount++;
        if (seqCount >= 4) {
          hasSeq = true;
          break;
        }
      } else {
        seqCount = 1;
      }
    }
    if (hasSeq) {
      warnings.push('Contains sequential alphabetical or numeric runs.');
      penaltyBits += 14;
    }

    // Years / dates
    if (/(?:19[5-9]\d|20[0-3]\d)/.test(password)) {
      warnings.push('Contains a recognizable year pattern (e.g. 1998 or 2026).');
      penaltyBits += 10;
    }

    // Low uniqueness ratio
    if (length >= 8 && uniqueChars / length < 0.5) {
      warnings.push('Low character variety — many characters repeat.');
      penaltyBits += 12;
    }
  }

  const effectiveEntropy = Math.max(0, Math.round(rawEntropy - penaltyBits));

  // Suggestions
  if (length === 0) {
    suggestions.push('Enter a password or passphrase to analyze its strength locally.');
  } else {
    if (length < 12) suggestions.push('Increase length to at least 12–16 characters.');
    if (!classes.uppercase) suggestions.push('Add uppercase letters (A–Z).');
    if (!classes.lowercase) suggestions.push('Add lowercase letters (a–z).');
    if (!classes.digits) suggestions.push('Include numbers (0–9).');
    if (!classes.symbols) suggestions.push('Include special symbols (!@#$%...) or use a 5+ word passphrase.');
    if (warnings.length > 0) suggestions.push('Avoid dictionary words, years, and keyboard walks.');
    if (suggestions.length === 0 && effectiveEntropy >= 80) {
      suggestions.push('Excellent entropy with no weak patterns detected.');
    }
  }

  // Crack time estimation from effective entropy (average half the search space = 2^(bits-1))
  const guesses = length === 0 ? 0 : Math.pow(2, Math.max(0, effectiveEntropy - 1));
  const crackTimes = {
    onlineThrottled: formatDuration(guesses / (100 / 3600)), // 100 guesses / hour
    onlineUnthrottled: formatDuration(guesses / 10), // 10 guesses / sec
    offlineSlowKdf: formatDuration(guesses / 10_000), // 10k guesses / sec (PBKDF2/bcrypt GPU)
    offlineFastGpu: formatDuration(guesses / 100_000_000_000), // 100B guesses / sec (MD5/SHA256 ASIC rig)
  };

  let score = 0;
  if (length > 0) {
    score = Math.min(100, Math.round((effectiveEntropy / 105) * 100));
    if (length < 6) score = Math.min(score, 20);
    else if (length < 8) score = Math.min(score, 35);
  }

  let rating: PasswordAnalysis['rating'] = 'Critical';
  if (score >= 85) rating = 'Vault-Grade';
  else if (score >= 65) rating = 'Strong';
  else if (score >= 45) rating = 'Fair';
  else if (score >= 25) rating = 'Weak';

  return {
    score,
    rating,
    entropyBits: effectiveEntropy,
    shannonBits,
    poolSize,
    length,
    uniqueChars,
    classes,
    crackTimes,
    warnings,
    suggestions,
  };
}
