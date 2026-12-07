/** Unicode alphabet mappers. Everything runs locally, nothing is uploaded. */
export type FontStyle = {
  id: string;
  name: string;
  sample: string;
  apply: (text: string) => string;
};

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

function alphabet(id: string, name: string, options: AlphabetOptions): FontStyle {
  return { id, name, sample: mapAlphabet('Sedara', options), apply: (text) => mapAlphabet(text, options) };
}

function replaceMap(
  map: Record<string, string>,
  transform?: (text: string) => string
): (text: string) => string {
  const apply = transform ?? ((text: string) => text);

  return (text) =>
    apply(
      Array.from(text)
        .map((character) => map[character] ?? character)
        .join('')
    );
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

const SMALL_CAPS_MAP: Record<string, string> = {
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
  T: 'ʇ',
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

function fullwidth(text: string): string {
  return Array.from(text)
    .map((character) => {
      const code = character.codePointAt(0) ?? 0;
      if (code >= 0x21 && code <= 0x7e) return String.fromCodePoint(code + 0xfee0);
      return character;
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

function squared(text: string): string {
  return Array.from(text)
    .map((character) => {
      const code = character.codePointAt(0) ?? 0;
      if (code >= 65 && code <= 90) return String.fromCodePoint(0x1f130 + (code - 65));
      if (code >= 97 && code <= 122) return String.fromCodePoint(0x1f130 + (code - 97));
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

function combining(mark: string): (text: string) => string {
  return (text) =>
    Array.from(text)
      .map((character) => (character === '\n' || character === '\r' ? character : `${character}${mark}`))
      .join('');
}

export const FONT_STYLES: FontStyle[] = [
  alphabet('bold', 'Bold', { upper: 0x1d400, lower: 0x1d41a, digits: 0x1d7ce }),
  alphabet('italic', 'Italic', {
    upper: 0x1d434,
    lower: 0x1d44e,
    exceptions: { h: 'ℎ' }
  }),
  alphabet('bold-italic', 'Bold italic', { upper: 0x1d468, lower: 0x1d482 }),
  alphabet('script', 'Script', {
    upper: 0x1d49c,
    lower: 0x1d4b6,
    exceptions: SCRIPT_EXCEPTIONS
  }),
  alphabet('bold-script', 'Bold script', { upper: 0x1d4d0, lower: 0x1d4ea }),
  alphabet('fraktur', 'Fraktur', {
    upper: 0x1d504,
    lower: 0x1d51e,
    exceptions: FRAKTUR_EXCEPTIONS
  }),
  alphabet('double-struck', 'Double-struck', {
    upper: 0x1d538,
    lower: 0x1d552,
    digits: 0x1d7d8,
    exceptions: DOUBLE_STRUCK_EXCEPTIONS
  }),
  alphabet('sans', 'Sans-serif', { upper: 0x1d5a0, lower: 0x1d5ba, digits: 0x1d7e2 }),
  alphabet('sans-bold', 'Sans bold', { upper: 0x1d5d4, lower: 0x1d5ee, digits: 0x1d7ec }),
  alphabet('sans-italic', 'Sans italic', { upper: 0x1d608, lower: 0x1d622 }),
  alphabet('monospace', 'Monospace', { upper: 0x1d670, lower: 0x1d68a, digits: 0x1d7f6 }),
  {
    id: 'small-caps',
    name: 'Small caps',
    sample: replaceMap(SMALL_CAPS_MAP)('Sedara'),
    apply: replaceMap(SMALL_CAPS_MAP)
  },
  {
    id: 'fullwidth',
    name: 'Fullwidth',
    sample: fullwidth('Sedara'),
    apply: fullwidth
  },
  {
    id: 'circled',
    name: 'Circled',
    sample: circled('Sedara'),
    apply: circled
  },
  {
    id: 'squared',
    name: 'Squared',
    sample: squared('Sedara'),
    apply: squared
  },
  {
    id: 'negative-circled',
    name: 'Negative circled',
    sample: negativeCircled('Sedara'),
    apply: negativeCircled
  },
  {
    id: 'parenthesized',
    name: 'Parenthesized',
    sample: parenthesized('sedara'),
    apply: parenthesized
  },
  {
    id: 'upside-down',
    name: 'Upside down',
    sample: replaceMap(UPSIDE_DOWN_MAP, (text) => Array.from(text).reverse().join(''))('Sedara'),
    apply: replaceMap(UPSIDE_DOWN_MAP, (text) => Array.from(text).reverse().join(''))
  },
  {
    id: 'strikethrough',
    name: 'Strikethrough',
    sample: combining('\u0336')('Sedara'),
    apply: combining('\u0336')
  },
  {
    id: 'underline',
    name: 'Underline',
    sample: combining('\u0332')('Sedara'),
    apply: combining('\u0332')
  }
];
