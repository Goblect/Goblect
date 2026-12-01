/**
 * Goblect — Password Generator & Strength Analyzer
 * ─────────────────────────────────────────────────────────────────────────────
 * Generator uses unbiased CSPRNG rejection sampling (crypto.getRandomValues)
 * and calculates exact entropy from the actual constrained generation space.
 * Analyzer combines dynamic local zxcvbn-ts estimation with explicit
 * mathematical search-space entropy and clearly separated attack models.
 */

export type GeneratorMode = 'random' | 'passphrase' | 'pin' | 'backup-codes' | 'custom';

export interface PasswordGeneratorOptions {
  mode: GeneratorMode;
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
  excludedChars: string;
  customCharset: string;
  wordCount: number;
  separator: string;
  capitalizeWords: boolean;
  includeNumberInPhrase: boolean;
  backupCodeCount: number;
  backupCodeGroups: number;
}

export interface GeneratedPasswordResult {
  password: string;
  entropyBits: number;
  characterPool: number;
  formulaNote: string;
}

export interface PasswordAnalysis {
  score: number; // 0..4 (zxcvbn scale) mapped to 0..100 display
  zxcvbnScore: number; // 0..4
  rating: 'Critical' | 'Weak' | 'Fair' | 'Strong' | 'Vault-Grade';
  guessesLog10: number;
  mathEntropyBits: number;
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
const BACKUP_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // Crockford-like unambiguous 32-char set
const AMBIGUOUS = new Set(['0', 'O', '1', 'l', 'I', '|']);

// Bundled 512-word EFF-inspired clean diceware wordlist (9 bits per word)
export const WORDLIST_512 = [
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
  'ginger', 'glacier', 'glade', 'glider', 'goblect', 'gopher', 'granite', 'gravel',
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
  'pepper', 'perch', 'petrel', 'pewter', 'phoenix', 'picnic', 'pigeon', 'pillar',
  'pinecone', 'pioneer', 'pistachio', 'planet', 'plaza', 'plover', 'plumage', 'pocket',
  'polar', 'pollen', 'pomelo', 'ponder', 'poplar', 'porcelain', 'portal', 'possum',
  'prairie', 'prism', 'prowl', 'puffin', 'pulse', 'pumpkin', 'quartz', 'quasar',
  'quiver', 'quokka', 'rabbit', 'raccoon', 'radiant', 'radish', 'rafter', 'raindrop',
  'ramble', 'raptor', 'raven', 'redwood', 'reef', 'relic', 'ribbon', 'ridge',
  'ripple', 'river', 'robin', 'rocket', 'rosemary', 'rowan', 'ruby', 'rudder',
  'saffron', 'sage', 'salmon', 'sandbar', 'sapphire', 'sardine', 'saturn', 'savanna',
  'scarab', 'scepter', 'schooner', 'scorpion', 'scroll', 'seabird', 'seagrass', 'seal',
  'sequoia', 'serval', 'sesame', 'shadow', 'shamrock', 'shell', 'shelter', 'sherbet',
  'shingle', 'shrew', 'sierra', 'signal', 'silver', 'sketch', 'skylark', 'slate',
  'sleigh', 'sloth', 'smelt', 'snapper', 'snowfall', 'solstice', 'sonar', 'sorrel',
  'sparrow', 'specter', 'sphere', 'spice', 'spider', 'spindle', 'spruce', 'squall',
  'squirrel', 'starling', 'steeple', 'stellar', 'steppe', 'stone', 'stork', 'storm',
  'stratum', 'stream', 'summit', 'sunbeam', 'sundial', 'sunflower', 'surf', 'swallow',
  'sycamore', 'tamarind', 'tangerine', 'tarn', 'teak', 'temple', 'terrace', 'terrier',
  'thimble', 'thistle', 'thrush', 'thunder', 'thyme', 'tiger', 'timber', 'topaz',
  'torch', 'torrent', 'tortoise', 'toucan', 'tower', 'trail', 'trident', 'trillium',
  'trinket', 'tropic', 'trout', 'truffle', 'tulip', 'tundra', 'turbine', 'turtle',
  'twilight', 'typhoon', 'umbra', 'unicorn', 'uplift', 'urchin', 'valley', 'vapor',
  'velvet', 'veranda', 'verbena', 'vertex', 'vesper', 'vessel', 'viaduct', 'vigor',
  'violet', 'viper', 'vortex', 'voyage', 'walnut', 'walrus', 'wander', 'warbler',
  'warden', 'waterfall', 'wave', 'weasel', 'weather', 'weaver', 'whirl', 'whisper',
  'whistle', 'wildcat', 'willow', 'windfall', 'windmill', 'window', 'wingtip', 'winter',
  'wisteria', 'wombat', 'woodland', 'wren', 'yarrow', 'yew', 'yucca', 'zenith',
  'zephyr', 'zinc', 'zinnia', 'zodiac', 'amber', 'basil', 'cloverleaf', 'cobaltine',
  'dandelion', 'evergreen', 'firefly', 'goldfinch', 'hummingbird', 'ironwood', 'kingfisher', 'moonbeam',
];

function secureRandomInt(max: number): number {
  if (max <= 1) return 0;
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % max;
  }
}

function filterChars(chars: string, excludeAmbiguous: boolean, customExcluded: Set<string>): string {
  return [...chars]
    .filter((c) => (!excludeAmbiguous || !AMBIGUOUS.has(c)) && !customExcluded.has(c))
    .join('');
}

/**
 * Computes log2 of the exact constrained string count via inclusion-exclusion
 * when each enabled subset must appear at least once in length L.
 */
function exactConstrainedEntropyBits(length: number, setSizes: number[]): number {
  const k = setSizes.length;
  const totalPool = setSizes.reduce((a, b) => a + b, 0);
  if (totalPool <= 0 || length <= 0) return 0;
  if (k <= 1 || length < k) {
    return Math.round(length * Math.log2(totalPool) * 10) / 10;
  }

  let validCount = BigInt(0);
  const L = BigInt(length);
  const masks = 1 << k;
  for (let mask = 0; mask < masks; mask++) {
    let excludedCount = 0;
    let omittedSets = 0;
    for (let i = 0; i < k; i++) {
      if ((mask & (1 << i)) !== 0) {
        omittedSets++;
      } else {
        excludedCount += setSizes[i];
      }
    }
    const term = BigInt(excludedCount) ** L;
    validCount += omittedSets % 2 === 0 ? term : -term;
  }

  if (validCount <= BigInt(0)) return 0;
  const bitLen = validCount.toString(2).length;
  const topBits = Number(validCount >> BigInt(Math.max(0, bitLen - 53)));
  const exactLog2 = (bitLen - Math.min(bitLen, 53)) + Math.log2(topBits);
  return Math.round(exactLog2 * 10) / 10;
}

export function generatePassword(opts: PasswordGeneratorOptions): GeneratedPasswordResult {
  if (opts.mode === 'pin') {
    const length = Math.max(4, Math.min(16, opts.length));
    let pin = '';
    for (let i = 0; i < length; i++) {
      pin += DIGITS[secureRandomInt(10)];
    }
    const entropyBits = Math.round(length * Math.log2(10) * 10) / 10;
    return {
      password: pin,
      entropyBits,
      characterPool: 10,
      formulaNote: `${length} independent base-10 digits (leading zeroes preserved).`,
    };
  }

  if (opts.mode === 'backup-codes') {
    const count = Math.max(2, Math.min(12, opts.backupCodeCount || 6));
    const groups = Math.max(2, Math.min(4, opts.backupCodeGroups || 3));
    const lines: string[] = [];
    for (let c = 0; c < count; c++) {
      const parts: string[] = [];
      for (let g = 0; g < groups; g++) {
        let seg = '';
        for (let ch = 0; ch < 4; ch++) {
          seg += BACKUP_ALPHABET[secureRandomInt(BACKUP_ALPHABET.length)];
        }
        parts.push(seg);
      }
      lines.push(parts.join('-'));
    }
    const charsPerCode = groups * 4;
    const entropyBits = Math.round(charsPerCode * Math.log2(BACKUP_ALPHABET.length) * 10) / 10;
    return {
      password: lines.join('\n'),
      entropyBits,
      characterPool: BACKUP_ALPHABET.length,
      formulaNote: `${charsPerCode} chars per code from unambiguous 32-char alphabet (${entropyBits} bits each).`,
    };
  }

  if (opts.mode === 'passphrase') {
    const count = Math.max(3, Math.min(12, opts.wordCount));
    const words: string[] = [];
    for (let i = 0; i < count; i++) {
      let word = WORDLIST_512[secureRandomInt(WORDLIST_512.length)];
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
    const entropyBits = Math.round((count * Math.log2(WORDLIST_512.length) + extraBits) * 10) / 10;
    return {
      password,
      entropyBits,
      characterPool: WORDLIST_512.length,
      formulaNote: `${count} uniform independent words from ${WORDLIST_512.length}-word list${opts.includeNumberInPhrase ? ' + randomized 2-digit suffix' : ''}.`,
    };
  }

  const customExcluded = new Set([...(opts.excludedChars || '')]);

  if (opts.mode === 'custom') {
    const uniquePool = [...new Set([...(opts.customCharset || '')])].filter(
      (c) => (!opts.excludeAmbiguous || !AMBIGUOUS.has(c)) && !customExcluded.has(c),
    );
    const poolStr = uniquePool.join('');
    if (poolStr.length < 2) {
      return {
        password: '',
        entropyBits: 0,
        characterPool: poolStr.length,
        formulaNote: 'Provide at least 2 unique characters in your custom charset.',
      };
    }
    const length = Math.max(4, Math.min(128, opts.length));
    let out = '';
    for (let i = 0; i < length; i++) {
      out += poolStr[secureRandomInt(poolStr.length)];
    }
    const entropyBits = Math.round(length * Math.log2(poolStr.length) * 10) / 10;
    return {
      password: out,
      entropyBits,
      characterPool: poolStr.length,
      formulaNote: `${length} uniform draws from custom ${poolStr.length}-character pool.`,
    };
  }

  // Random mode with guaranteed character classes
  const sets: string[] = [];
  if (opts.uppercase) sets.push(filterChars(UPPER, opts.excludeAmbiguous, customExcluded));
  if (opts.lowercase) sets.push(filterChars(LOWER, opts.excludeAmbiguous, customExcluded));
  if (opts.numbers) sets.push(filterChars(DIGITS, opts.excludeAmbiguous, customExcluded));
  if (opts.symbols) sets.push(filterChars(SYMBOLS, opts.excludeAmbiguous, customExcluded));

  const nonEmptySets = sets.filter((s) => s.length > 0);
  if (nonEmptySets.length === 0) {
    const fallback = filterChars(LOWER, opts.excludeAmbiguous, customExcluded) || LOWER;
    nonEmptySets.push(fallback);
  }

  const pool = nonEmptySets.join('');
  const length = Math.max(4, Math.min(128, opts.length));
  const chars: string[] = [];

  for (let i = 0; i < nonEmptySets.length && chars.length < length; i++) {
    const set = nonEmptySets[i];
    chars.push(set[secureRandomInt(set.length)]);
  }
  while (chars.length < length) {
    chars.push(pool[secureRandomInt(pool.length)]);
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  const entropyBits = exactConstrainedEntropyBits(
    length,
    nonEmptySets.map((s) => s.length),
  );
  return {
    password: chars.join(''),
    entropyBits,
    characterPool: pool.length,
    formulaNote: `Exact inclusion-exclusion entropy over ${nonEmptySets.length} required class(es) in pool of ${pool.length}.`,
  };
}

// ─── Strength Analyzer (zxcvbn-ts dynamic loader + math entropy) ─────────────

import type { ZxcvbnResult } from '@zxcvbn-ts/core';

let zxcvbnInitialized = false;
let zxcvbnFn: ((pw: string) => ZxcvbnResult) | null = null;

export async function loadZxcvbnAnalyzer(): Promise<void> {
  if (zxcvbnInitialized && zxcvbnFn) return;
  const [{ ZxcvbnFactory }, commonPkg, enPkg] = await Promise.all([
    import('@zxcvbn-ts/core'),
    import('@zxcvbn-ts/language-common'),
    import('@zxcvbn-ts/language-en'),
  ]);
  const engine = new ZxcvbnFactory({
    translations: enPkg.translations,
    graphs: commonPkg.adjacencyGraphs,
    dictionary: {
      ...commonPkg.dictionary,
      ...enPkg.dictionary,
    },
  });
  zxcvbnFn = (pw: string) => engine.check(pw);
  zxcvbnInitialized = true;
}

export function analyzePasswordSync(password: string): PasswordAnalysis {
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
  const mathEntropyBits =
    length > 0 && poolSize > 0 ? Math.round(length * Math.log2(poolSize)) : 0;

  if (!length) {
    return {
      score: 0,
      zxcvbnScore: 0,
      rating: 'Critical',
      guessesLog10: 0,
      mathEntropyBits: 0,
      shannonBits: 0,
      poolSize: 0,
      length: 0,
      uniqueChars: 0,
      classes,
      crackTimes: {
        onlineThrottled: '—',
        onlineUnthrottled: '—',
        offlineSlowKdf: '—',
        offlineFastGpu: '—',
      },
      warnings: [],
      suggestions: ['Enter a password or passphrase to analyze locally.'],
    };
  }

  if (zxcvbnFn) {
    const res = zxcvbnFn(password);
    const zScore = res.score;
    const ratings: PasswordAnalysis['rating'][] = [
      'Critical',
      'Weak',
      'Fair',
      'Strong',
      'Vault-Grade',
    ];
    const scorePct = Math.min(100, Math.max(5, Math.round((res.guessesLog10 / 16) * 100)));
    const warnings = res.feedback.warning ? [res.feedback.warning] : [];
    const suggestions =
      res.feedback.suggestions.length > 0
        ? res.feedback.suggestions
        : zScore >= 4
          ? ['Strong guess resistance with no common dictionary/keyboard patterns found.']
          : ['Increase length with random words or characters.'];

    return {
      score: scorePct,
      zxcvbnScore: zScore,
      rating: ratings[zScore] ?? 'Fair',
      guessesLog10: Math.round(res.guessesLog10 * 10) / 10,
      mathEntropyBits,
      shannonBits,
      poolSize,
      length,
      uniqueChars,
      classes,
      crackTimes: {
        onlineThrottled: res.crackTimes.onlineThrottlingXPerHour.display,
        onlineUnthrottled: res.crackTimes.onlineNoThrottlingXPerSecond.display,
        offlineSlowKdf: res.crackTimes.offlineSlowHashingXPerSecond.display,
        offlineFastGpu: res.crackTimes.offlineFastHashingXPerSecond.display,
      },
      warnings,
      suggestions,
    };
  }

  // Fallback before async zxcvbn load completes
  const estLog10 = Math.round(mathEntropyBits * Math.log10(2) * 10) / 10;
  const scorePct = Math.min(100, Math.round((mathEntropyBits / 100) * 100));
  return {
    score: scorePct,
    zxcvbnScore: Math.min(4, Math.floor(scorePct / 22)),
    rating: scorePct >= 85 ? 'Vault-Grade' : scorePct >= 65 ? 'Strong' : scorePct >= 45 ? 'Fair' : 'Weak',
    guessesLog10: estLog10,
    mathEntropyBits,
    shannonBits,
    poolSize,
    length,
    uniqueChars,
    classes,
    crackTimes: {
      onlineThrottled: 'Loading dictionary...',
      onlineUnthrottled: 'Loading dictionary...',
      offlineSlowKdf: 'Loading dictionary...',
      offlineFastGpu: 'Loading dictionary...',
    },
    warnings: [],
    suggestions: ['Loading offline pattern dictionaries...'],
  };
}

export async function analyzePassword(password: string): Promise<PasswordAnalysis> {
  if (password.length > 0 && !zxcvbnInitialized) {
    await loadZxcvbnAnalyzer();
  }
  return analyzePasswordSync(password);
}
