/** Unicode alphabet mappers. Everything runs locally, nothing is uploaded. */
export type FontCategory = 'classic' | 'boxed' | 'effects' | 'decorative';

export type FontStyle = {
  id: string;
  name: string;
  category: FontCategory;
  sample: string;
  apply: (text: string) => string;
};

export const FONT_CATEGORIES = [
  { id: 'all', name: 'All' },
  { id: 'classic', name: 'Classic' },
  { id: 'boxed', name: 'Boxed' },
  { id: 'effects', name: 'Effects' },
  { id: 'decorative', name: 'Decorative' }
] as const;

export type FontCategoryFilter = (typeof FONT_CATEGORIES)[number]['id'];

type AlphabetOptions = {
  upper: number;
  lower: number;
  digits?: number;
  exceptions?: Record<string, string>;
};

function mapAlphabet(text: string, options: AlphabetOptions): string {
  const exceptions = options.exceptions ?? {};

  return Array.from(text)
    .map((character) => {
      if (exceptions[character]) return exceptions[character];

      const code = character.codePointAt(0) ?? 0;
      if (code >= 65 && code <= 90) return String.fromCodePoint(options.upper + (code - 65));
      if (code >= 97 && code <= 122) return String.fromCodePoint(options.lower + (code - 97));
      if (options.digits && code >= 48 && code <= 57) {
        return String.fromCodePoint(options.digits + (code - 48));
      }

      return character;
    })
    .join('');
}

function alphabet(
  id: string,
  name: string,
  category: FontCategory,
  options: AlphabetOptions
): FontStyle {
  return custom(id, name, category, (text) => mapAlphabet(text, options));
}

function custom(
  id: string,
  name: string,
  category: FontCategory,
  apply: (text: string) => string
): FontStyle {
  return { id, name, category, sample: apply('Too5'), apply };
}

function replaceMap(
  map: Record<string, string>,
  transform: (text: string) => string = (text) => text
): (text: string) => string {
  return (text) =>
    transform(
      Array.from(text)
        .map((character) => map[character] ?? character)
        .join('')
    );
}

function bothCases(map: Record<string, string>): Record<string, string> {
  const result: Record<string, string> = {};

  for (const [key, value] of Object.entries(map)) {
    result[key] = value;
    result[key.toUpperCase()] = value;
  }

  return result;
}

function combining(mark: string): (text: string) => string {
  return (text) =>
    Array.from(text)
      .map((character) => (/\s/.test(character) ? character : `${character}${mark}`))
      .join('');
}

function wrap(prefix: string, suffix = prefix): (text: string) => string {
  return (text) => `${prefix}${text}${suffix}`;
}

function between(separator: string): (text: string) => string {
  return (text) => Array.from(text).join(separator);
}

function wrapEach(open: string, close: string): (text: string) => string {
  return (text) =>
    Array.from(text)
      .map((character) => (/\s/.test(character) ? character : `${open}${character}${close}`))
      .join('');
}

const SCRIPT_EXCEPTIONS = {
  B: 'ℬ',
  E: 'ℰ',
  F: 'ℱ',
  H: 'ℋ',
  I: 'ℐ',
  L: 'ℒ',
  M: 'ℳ',
  R: 'ℛ',
  e: 'ℯ',
  g: 'ℊ',
  o: 'ℴ'
};

const FRAKTUR_EXCEPTIONS = { C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' };

const DOUBLE_STRUCK_EXCEPTIONS = {
  C: 'ℂ',
  H: 'ℍ',
  N: 'ℕ',
  P: 'ℙ',
  Q: 'ℚ',
  R: 'ℝ',
  Z: 'ℤ'
};

const SMALL_CAPS_LOWER: Record<string, string> = {
  a: 'ᴀ',
  b: 'ʙ',
  c: 'ᴄ',
  d: 'ᴅ',
  e: 'ᴇ',
  f: 'ꜰ',
  g: 'ɢ',
  h: 'ʜ',
  i: 'ɪ',
  j: 'ᴊ',
  k: 'ᴋ',
  l: 'ʟ',
  m: 'ᴍ',
  n: 'ɴ',
  o: 'ᴏ',
  p: 'ᴘ',
  q: 'ǫ',
  r: 'ʀ',
  s: 'ꜱ',
  t: 'ᴛ',
  u: 'ᴜ',
  v: 'ᴠ',
  w: 'ᴡ',
  x: 'x',
  y: 'ʏ',
  z: 'ᴢ'
};

const SMALL_CAPS_MAP = bothCases(SMALL_CAPS_LOWER);

const SUPERSCRIPT_MAP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  a: 'ᵃ',
  b: 'ᵇ',
  c: 'ᶜ',
  d: 'ᵈ',
  e: 'ᵉ',
  f: 'ᶠ',
  g: 'ᵍ',
  h: 'ʰ',
  i: 'ⁱ',
  j: 'ʲ',
  k: 'ᵏ',
  l: 'ˡ',
  m: 'ᵐ',
  n: 'ⁿ',
  o: 'ᵒ',
  p: 'ᵖ',
  r: 'ʳ',
  s: 'ˢ',
  t: 'ᵗ',
  u: 'ᵘ',
  v: 'ᵛ',
  w: 'ʷ',
  x: 'ˣ',
  y: 'ʸ',
  z: 'ᶻ',
  A: 'ᴬ',
  B: 'ᴮ',
  C: 'ᶜ',
  D: 'ᴰ',
  E: 'ᴱ',
  F: 'ᶠ',
  G: 'ᴳ',
  H: 'ᴴ',
  I: 'ᴵ',
  J: 'ᴶ',
  K: 'ᴷ',
  L: 'ᴸ',
  M: 'ᴹ',
  N: 'ᴺ',
  O: 'ᴼ',
  P: 'ᴾ',
  R: 'ᴿ',
  S: 'ˢ',
  T: 'ᵀ',
  U: 'ᵁ',
  V: 'ⱽ',
  W: 'ᵂ',
  X: 'ˣ',
  Y: 'ʸ',
  Z: 'ᶻ'
};

const SUBSCRIPT_MAP: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  a: 'ₐ',
  e: 'ₑ',
  h: 'ₕ',
  i: 'ᵢ',
  j: 'ⱼ',
  k: 'ₖ',
  l: 'ₗ',
  m: 'ₘ',
  n: 'ₙ',
  o: 'ₒ',
  p: 'ₚ',
  r: 'ᵣ',
  s: 'ₛ',
  t: 'ₜ',
  u: 'ᵤ',
  v: 'ᵥ',
  x: 'ₓ'
};

const UPSIDE_DOWN_MAP: Record<string, string> = {
  a: 'ɐ',
  b: 'q',
  c: 'ɔ',
  d: 'p',
  e: 'ǝ',
  f: 'ɟ',
  g: 'ƃ',
  h: 'ɥ',
  i: 'ᴉ',
  j: 'ɾ',
  k: 'ʞ',
  l: 'l',
  m: 'ɯ',
  n: 'u',
  o: 'o',
  p: 'd',
  q: 'b',
  r: 'ɹ',
  s: 's',
  t: 'ʇ',
  u: 'n',
  v: 'ʌ',
  w: 'ʍ',
  x: 'x',
  y: 'ʎ',
  z: 'z',
  A: '∀',
  B: 'ᗺ',
  C: 'Ɔ',
  D: 'ᗡ',
  E: 'Ǝ',
  F: 'Ⅎ',
  G: '⅁',
  H: 'H',
  I: 'I',
  J: 'ſ',
  K: 'ʞ',
  L: '˥',
  M: 'W',
  N: 'N',
  O: 'O',
  P: 'Ԁ',
  Q: 'Ό',
  R: 'ᴚ',
  S: 'S',
  T: '┴',
  U: '∩',
  V: 'Λ',
  W: 'M',
  X: 'X',
  Y: '⅄',
  Z: 'Z',
  '0': '0',
  '1': 'Ɩ',
  '2': 'ᄅ',
  '3': 'Ɛ',
  '4': 'ㄣ',
  '5': 'ϛ',
  '6': '9',
  '7': 'ㄥ',
  '8': '8',
  '9': '6'
};

const AESTHETIC_MAP: Record<string, string> = {
  a: 'ǟ',
  b: 'ɮ',
  c: 'ƈ',
  d: 'ɖ',
  e: 'ɛ',
  f: 'ʄ',
  g: 'ɢ',
  h: 'ɦ',
  i: 'ɨ',
  j: 'ʝ',
  k: 'ӄ',
  l: 'ʟ',
  m: 'ʍ',
  n: 'ռ',
  o: 'օ',
  p: 'ք',
  q: 'զ',
  r: 'ʀ',
  s: 'ֆ',
  t: 'ȶ',
  u: 'ʊ',
  v: 'ʋ',
  w: 'ա',
  x: 'Ӽ',
  y: 'ʏ',
  z: 'ʐ',
  A: 'Ǟ',
  B: 'Ƀ',
  C: 'Ƈ',
  D: 'Ɗ',
  E: 'Ɛ',
  F: 'Ƒ',
  G: 'Ɠ',
  H: 'Ƕ',
  I: 'Ɨ',
  J: 'Ɉ',
  K: 'Ӄ',
  L: 'Ⱡ',
  M: 'Ɱ',
  N: 'Ɲ',
  O: 'Ɵ',
  P: 'Ƥ',
  Q: 'Ɋ',
  R: 'Ʀ',
  S: 'ֆ',
  T: 'Ⱦ',
  U: 'Ʊ',
  V: 'Ʋ',
  W: 'Ⱳ',
  X: 'Ӿ',
  Y: 'Ɏ',
  Z: 'Ƶ'
};

const CJK_MAP: Record<string, string> = {
  ...bothCases({
    a: '卂',
    b: '乃',
    c: '匚',
    d: '刀',
    e: '乇',
    f: '下',
    g: '厶',
    h: '卄',
    i: '工',
    j: '丿',
    k: '长',
    l: '乚',
    m: '从',
    n: '几',
    o: '口',
    p: '尸',
    q: '㔿',
    r: '尺',
    s: '丂',
    t: 'ㄒ',
    u: '凵',
    v: 'ᐯ',
    w: '山',
    x: '乂',
    y: '丫',
    z: '乙'
  }),
  '0': '〇',
  '1': '一',
  '2': '二',
  '3': '三',
  '4': '四',
  '5': '五',
  '6': '六',
  '7': '七',
  '8': '八',
  '9': '九'
};

const SLASHED_MAP: Record<string, string> = {
  a: 'ⱥ',
  b: 'ƀ',
  c: 'ȼ',
  d: 'đ',
  e: 'ɇ',
  f: 'ƒ',
  g: 'ǥ',
  h: 'ħ',
  i: 'ɨ',
  j: 'ɉ',
  k: 'ꝁ',
  l: 'ł',
  m: 'm',
  n: 'n',
  o: 'ø',
  p: 'ᵽ',
  q: 'q',
  r: 'ɍ',
  s: 's',
  t: 'ŧ',
  u: 'u',
  v: 'v',
  w: 'w',
  x: 'x',
  y: 'ɏ',
  z: 'ƶ',
  A: 'Ⱥ',
  B: 'Ƀ',
  C: 'Ȼ',
  D: 'Đ',
  E: 'Ɇ',
  F: 'Ƒ',
  G: 'Ǥ',
  H: 'Ħ',
  I: 'Ɨ',
  J: 'Ɉ',
  K: 'Ꝁ',
  L: 'Ł',
  M: 'M',
  N: 'N',
  O: 'Ø',
  P: 'Ᵽ',
  Q: 'Q',
  R: 'Ɍ',
  S: 'S',
  T: 'Ŧ',
  U: 'U',
  V: 'V',
  W: 'W',
  X: 'X',
  Y: 'Ɏ',
  Z: 'Ƶ',
  '0': 'Ø'
};

const CYRILLIC_MAP: Record<string, string> = {
  a: 'д',
  b: 'б',
  c: 'ҫ',
  d: 'д',
  e: 'є',
  f: 'ғ',
  g: 'ԍ',
  h: 'н',
  i: 'и',
  j: 'ј',
  k: 'к',
  l: 'л',
  m: 'м',
  n: 'и',
  o: 'ө',
  p: 'р',
  q: 'ԛ',
  r: 'я',
  s: 'ѕ',
  t: 'ƭ',
  u: 'ц',
  v: 'v',
  w: 'ш',
  x: 'х',
  y: 'ү',
  z: 'з',
  A: 'Д',
  B: 'Б',
  C: 'Ҫ',
  D: 'Д',
  E: 'Є',
  F: 'Ғ',
  G: 'Ԍ',
  H: 'Н',
  I: 'И',
  J: 'Ј',
  K: 'К',
  L: 'Л',
  M: 'М',
  N: 'И',
  O: 'Ө',
  P: 'Р',
  Q: 'Ԛ',
  R: 'Я',
  S: 'Ѕ',
  T: 'Ƭ',
  U: 'Ц',
  V: 'V',
  W: 'Ш',
  X: 'Х',
  Y: 'Ү',
  Z: 'З'
};

const RUNIC_MAP = bothCases({
  a: 'ᚨ',
  b: 'ᛒ',
  c: 'ᚲ',
  d: 'ᛞ',
  e: 'ᛖ',
  f: 'ᚠ',
  g: 'ᚷ',
  h: 'ᚺ',
  i: 'ᛁ',
  j: 'ᛃ',
  k: 'ᚲ',
  l: 'ᛚ',
  m: 'ᛗ',
  n: 'ᚾ',
  o: 'ᛟ',
  p: 'ᛈ',
  q: 'ᚲ',
  r: 'ᚱ',
  s: 'ᛋ',
  t: 'ᛏ',
  u: 'ᚢ',
  v: 'ᚹ',
  w: 'ᚹ',
  x: 'ᚲ',
  y: 'ᛃ',
  z: 'ᛉ'
});

const ZALGO_MARKS = [
  '\u0300',
  '\u0301',
  '\u0302',
  '\u0303',
  '\u0308',
  '\u030a',
  '\u0316',
  '\u0317',
  '\u0323',
  '\u0324'
];

function fullwidthChar(character: string): string {
  if (character === ' ') return '\u3000';

  const code = character.codePointAt(0) ?? 0;
  return code >= 0x21 && code <= 0x7e ? String.fromCodePoint(code + 0xfee0) : character;
}

function fullwidth(text: string): string {
  return Array.from(text).map(fullwidthChar).join('');
}

function vaporwave(text: string): string {
  return text
    .split(/(\s+)/)
    .map((chunk) => {
      if (!chunk) return '';
      if (/^\s+$/.test(chunk)) return '  ';
      return Array.from(chunk).map(fullwidthChar).join(' ');
    })
    .join('');
}

function circled(text: string): string {
  return Array.from(text)
    .map((character) => {
      const code = character.codePointAt(0) ?? 0;
      if (code >= 65 && code <= 90) return String.fromCodePoint(0x24b6 + (code - 65));
      if (code >= 97 && code <= 122) return String.fromCodePoint(0x24d0 + (code - 97));
      if (code === 48) return '⓪';
      if (code >= 49 && code <= 57) return String.fromCodePoint(0x2460 + (code - 49));
      return character;
    })
    .join('');
}

function negativeCircled(text: string): string {
  return Array.from(text)
    .map((character) => {
      const code = character.codePointAt(0) ?? 0;
      if (code >= 65 && code <= 90) return String.fromCodePoint(0x1f150 + (code - 65));
      if (code >= 97 && code <= 122) return String.fromCodePoint(0x1f150 + (code - 97));
      if (code === 48) return '⓿';
      if (code >= 49 && code <= 57) return String.fromCodePoint(0x2776 + (code - 49));
      return character;
    })
    .join('');
}

function squared(text: string, base = 0x1f130): string {
  return Array.from(text)
    .map((character) => {
      const code = character.codePointAt(0) ?? 0;
      if (code >= 65 && code <= 90) return String.fromCodePoint(base + (code - 65));
      if (code >= 97 && code <= 122) return String.fromCodePoint(base + (code - 97));
      return character;
    })
    .join('');
}

function parenthesized(text: string): string {
  return Array.from(text)
    .map((character) => {
      const code = character.codePointAt(0) ?? 0;
      if (code >= 97 && code <= 122) return String.fromCodePoint(0x249c + (code - 97));
      if (code >= 49 && code <= 57) return String.fromCodePoint(0x2474 + (code - 49));
      return character;
    })
    .join('');
}

function keycap(text: string): string {
  return Array.from(text)
    .map((character) => (/[0-9]/.test(character) ? `${character}\uFE0F\u20E3` : character))
    .join('');
}

function lightZalgo(text: string): string {
  return Array.from(text)
    .map((character, index) => {
      if (/\s/.test(character)) return character;

      const first = ZALGO_MARKS[index % ZALGO_MARKS.length];
      const second = ZALGO_MARKS[(index * 3 + 5) % ZALGO_MARKS.length];
      return `${character}${first}${second}`;
    })
    .join('');
}

const STYLES: FontStyle[] = [
  alphabet('math-bold', 'Mathematical Bold', 'classic', {
    upper: 0x1d400,
    lower: 0x1d41a,
    digits: 0x1d7ce
  }),
  alphabet('math-italic', 'Mathematical Italic', 'classic', {
    upper: 0x1d434,
    lower: 0x1d44e,
    exceptions: { h: 'ℎ' }
  }),
  alphabet('math-bold-italic', 'Mathematical Bold Italic', 'classic', {
    upper: 0x1d468,
    lower: 0x1d482
  }),
  alphabet('sans', 'Sans-Serif', 'classic', {
    upper: 0x1d5a0,
    lower: 0x1d5ba,
    digits: 0x1d7e2
  }),
  alphabet('sans-bold', 'Sans Bold', 'classic', {
    upper: 0x1d5d4,
    lower: 0x1d5ee,
    digits: 0x1d7ec
  }),
  alphabet('sans-italic', 'Sans Italic', 'classic', {
    upper: 0x1d608,
    lower: 0x1d622
  }),
  alphabet('sans-bold-italic', 'Sans Bold Italic', 'classic', {
    upper: 0x1d63c,
    lower: 0x1d656
  }),
  alphabet('monospace', 'Monospace', 'classic', {
    upper: 0x1d670,
    lower: 0x1d68a,
    digits: 0x1d7f6
  }),
  alphabet('double-struck', 'Double-Struck', 'classic', {
    upper: 0x1d538,
    lower: 0x1d552,
    digits: 0x1d7d8,
    exceptions: DOUBLE_STRUCK_EXCEPTIONS
  }),
  alphabet('script', 'Script', 'classic', {
    upper: 0x1d49c,
    lower: 0x1d4b6,
    exceptions: SCRIPT_EXCEPTIONS
  }),
  alphabet('bold-script', 'Bold Script', 'classic', {
    upper: 0x1d4d0,
    lower: 0x1d4ea
  }),
  alphabet('fraktur', 'Fraktur', 'classic', {
    upper: 0x1d504,
    lower: 0x1d51e,
    exceptions: FRAKTUR_EXCEPTIONS
  }),
  alphabet('bold-fraktur', 'Bold Fraktur', 'classic', {
    upper: 0x1d56c,
    lower: 0x1d586
  }),
  custom('fullwidth', 'Fullwidth', 'classic', fullwidth),
  custom('vaporwave', 'Spaced Vaporwave', 'classic', vaporwave),
  custom('small-caps', 'Small Caps', 'classic', replaceMap(SMALL_CAPS_MAP)),
  custom('superscript', 'Superscript', 'classic', replaceMap(SUPERSCRIPT_MAP)),
  custom('subscript', 'Subscript', 'classic', replaceMap(SUBSCRIPT_MAP)),
  custom(
    'upside-down',
    'Upside-Down',
    'classic',
    replaceMap(UPSIDE_DOWN_MAP, (text) => Array.from(text).reverse().join(''))
  ),

  custom('circled', 'Circled', 'boxed', circled),
  custom('negative-circled', 'Negative Circled', 'boxed', negativeCircled),
  custom('squared', 'Squared', 'boxed', (text) => squared(text)),
  custom('negative-squared', 'Negative Squared', 'boxed', (text) => squared(text, 0x1f170)),
  custom('parenthesized', 'Parenthesized', 'boxed', parenthesized),
  custom('bracketed', 'Bracketed', 'boxed', wrapEach('【', '】')),
  custom('double-bracketed', 'Double Bracketed', 'boxed', wrapEach('⟦', '⟧')),
  custom('keycap', 'Keycap Digits', 'boxed', keycap),

  custom('underline', 'Underline', 'effects', combining('\u0332')),
  custom('double-underline', 'Double Underline', 'effects', combining('\u0333')),
  custom('strikethrough', 'Strikethrough', 'effects', combining('\u0336')),
  custom('slash', 'Slash', 'effects', combining('\u0338')),
  custom('tilde', 'Tilde', 'effects', combining('\u0303')),
  custom('arrow', 'Arrow Above', 'effects', combining('\u20d7')),
  custom('light-zalgo', 'Light Zalgo', 'effects', lightZalgo),
  custom('overline', 'Overline', 'effects', combining('\u0305')),
  custom('dot-below', 'Dot Below', 'effects', combining('\u0323')),
  custom('wavy-underline', 'Wavy Underline', 'effects', combining('\u0330')),
  custom('double-strikethrough', 'Double Strikethrough', 'effects', combining('\u0336\u0336')),

  custom('aesthetic', 'Aesthetic', 'decorative', replaceMap(AESTHETIC_MAP)),
  custom('cjk', 'CJK', 'decorative', replaceMap(CJK_MAP)),
  custom('slashed', 'Slashed', 'decorative', replaceMap(SLASHED_MAP)),
  custom('cyrillic', 'Cyrillic', 'decorative', replaceMap(CYRILLIC_MAP)),
  custom('hearts', 'Hearts', 'decorative', wrap('♥ ', ' ♥')),
  custom('fire', 'Fire', 'decorative', wrap('🔥 ', ' 🔥')),
  custom('stars', 'Stars', 'decorative', wrap('⭐ ', ' ⭐')),
  custom('blossoms', 'Blossoms', 'decorative', wrap('🌸 ', ' 🌸')),
  custom('music', 'Music', 'decorative', wrap('🎵 ', ' 🎵')),
  custom('runic', 'Runic', 'decorative', replaceMap(RUNIC_MAP)),
  custom('dot-separated', 'Dot Separated', 'decorative', between('·')),
  custom('sparkle-separated', 'Sparkle Separated', 'decorative', between('✦'))
];

function dedupe(styles: FontStyle[]): FontStyle[] {
  const ids = new Set<string>();
  const names = new Set<string>();

  return styles.filter((style) => {
    const name = style.name.toLowerCase();
    if (ids.has(style.id) || names.has(name)) return false;
    ids.add(style.id);
    names.add(name);
    return true;
  });
}

export const FONT_STYLES = dedupe(STYLES);
