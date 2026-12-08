import type { KeyDef } from '../types';

export const AZERTY_LAYOUT: KeyDef[][] = [
  [
    { id: 'k-sup2', m: '²', w: 1, finger: 'pinky-l' },
    { id: 'k-1', m: '&', s: '1', w: 1, finger: 'pinky-l' },
    { id: 'k-2', m: 'é', s: '2', a: '~', w: 1, finger: 'ring-l' },
    { id: 'k-3', m: '"', s: '3', a: '#', w: 1, finger: 'middle-l' },
    { id: 'k-4', m: "'", s: '4', a: '{', w: 1, finger: 'index-l' },
    { id: 'k-5', m: '(', s: '5', a: '[', w: 1, finger: 'index-l' },
    { id: 'k-6', m: '-', s: '6', a: '|', w: 1, finger: 'index-l' },
    { id: 'k-7', m: 'è', s: '7', a: '`', w: 1, finger: 'index-r' },
    { id: 'k-8', m: '_', s: '8', a: '\\', w: 1, finger: 'index-r' },
    { id: 'k-9', m: 'ç', s: '9', a: '^', w: 1, finger: 'middle-r' },
    { id: 'k-0', m: 'à', s: '0', a: '@', w: 1, finger: 'ring-r' },
    { id: 'k-deg', m: ')', s: '°', a: ']', w: 1, finger: 'pinky-r' },
    { id: 'k-eq', m: '=', s: '+', a: '}', w: 1, finger: 'pinky-r' },
    { id: 'k-back', m: '⌫', w: 2, spec: true, finger: 'pinky-r' },
  ],
  [
    { id: 'k-tab', m: 'Tab', w: 1.5, spec: true, finger: 'pinky-l' },
    { id: 'k-a', m: 'A', isLetter: true, w: 1, finger: 'pinky-l' },
    { id: 'k-z', m: 'Z', isLetter: true, w: 1, finger: 'ring-l' },
    { id: 'k-e', m: 'E', a: '€', isLetter: true, w: 1, finger: 'middle-l' },
    { id: 'k-r', m: 'R', isLetter: true, w: 1, finger: 'index-l' },
    { id: 'k-t', m: 'T', isLetter: true, w: 1, finger: 'index-l' },
    { id: 'k-y', m: 'Y', isLetter: true, w: 1, finger: 'index-r' },
    { id: 'k-u', m: 'U', isLetter: true, w: 1, finger: 'index-r' },
    { id: 'k-i', m: 'I', isLetter: true, w: 1, finger: 'middle-r' },
    { id: 'k-o', m: 'O', isLetter: true, w: 1, finger: 'ring-r' },
    { id: 'k-p', m: 'P', isLetter: true, w: 1, finger: 'pinky-r' },
    { id: 'k-caret', m: '^', s: '¨', w: 1, finger: 'pinky-r' },
    { id: 'k-dollar', m: '$', s: '£', a: '¤', w: 1, finger: 'pinky-r' },
    { id: 'k-ent', m: 'Entrée', w: 1.5, spec: true, finger: 'pinky-r' },
  ],
  [
    { id: 'k-caps', m: 'Verr', w: 1.8, spec: true, finger: 'pinky-l' },
    { id: 'k-q', m: 'Q', isLetter: true, w: 1, finger: 'pinky-l' },
    { id: 'k-s', m: 'S', isLetter: true, w: 1, finger: 'ring-l' },
    { id: 'k-d', m: 'D', isLetter: true, w: 1, finger: 'middle-l' },
    { id: 'k-f', m: 'F', isLetter: true, w: 1, finger: 'index-l' },
    { id: 'k-g', m: 'G', isLetter: true, w: 1, finger: 'index-l' },
    { id: 'k-h', m: 'H', isLetter: true, w: 1, finger: 'index-r' },
    { id: 'k-j', m: 'J', isLetter: true, w: 1, finger: 'index-r' },
    { id: 'k-k', m: 'K', isLetter: true, w: 1, finger: 'middle-r' },
    { id: 'k-l', m: 'L', isLetter: true, w: 1, finger: 'ring-r' },
    { id: 'k-m', m: 'M', isLetter: true, w: 1, finger: 'pinky-r' },
    { id: 'k-uacc', m: 'ù', s: '%', w: 1, finger: 'pinky-r' },
    { id: 'k-star', m: '*', s: 'µ', w: 1, finger: 'pinky-r' },
    { id: 'k-ent2', m: '↵', w: 0.7, spec: true, finger: 'pinky-r' },
  ],
  [
    { id: 'k-maj-l', m: 'Maj', w: 2.2, spec: true, finger: 'pinky-l' },
    { id: 'k-less', m: '<', s: '>', w: 1, finger: 'pinky-l' },
    { id: 'k-w', m: 'W', isLetter: true, w: 1, finger: 'pinky-l' },
    { id: 'k-x', m: 'X', isLetter: true, w: 1, finger: 'ring-l' },
    { id: 'k-c', m: 'C', isLetter: true, w: 1, finger: 'middle-l' },
    { id: 'k-v', m: 'V', isLetter: true, w: 1, finger: 'index-l' },
    { id: 'k-b', m: 'B', isLetter: true, w: 1, finger: 'index-l' },
    { id: 'k-n', m: 'N', isLetter: true, w: 1, finger: 'index-r' },
    { id: 'k-comma', m: ',', s: '?', w: 1, finger: 'index-r' },
    { id: 'k-semi', m: ';', s: '.', w: 1, finger: 'middle-r' },
    { id: 'k-colon', m: ':', s: '/', w: 1, finger: 'ring-r' },
    { id: 'k-exclam', m: '!', s: '§', w: 1, finger: 'pinky-r' },
    { id: 'k-maj-r', m: 'Maj', w: 2.8, spec: true, finger: 'pinky-r' },
  ],
  [
    { id: 'k-ctrl-l', m: 'Ctrl', w: 1.5, spec: true, finger: 'pinky-l' },
    { id: 'k-win', m: 'Win', w: 1.4, spec: true, finger: 'thumb' },
    { id: 'k-alt', m: 'Alt', w: 1.4, spec: true, finger: 'thumb' },
    { id: 'k-space', m: 'Espace', w: 7.2, spec: true, finger: 'thumb' },
    { id: 'k-altgr', m: 'Alt Gr', w: 1.5, spec: true, finger: 'thumb' },
    { id: 'k-fn', m: 'Fn', w: 1.4, spec: true, finger: 'pinky-r' },
    { id: 'k-ctrl-r', m: 'Ctrl', w: 1.5, spec: true, finger: 'pinky-r' },
  ],
];

export const SPECIAL_CHARS_SEQUENCE = [
  '@', '#', '€', '?', '%', '+', '/', '.', '{', '[', '|', '\\', ']', '}',
];

export const CHAR_TO_KEYS_HIGHLIGHT: Record<string, string[]> = {
  '@': ['k-altgr', 'k-0'],
  '#': ['k-altgr', 'k-3'],
  '€': ['k-altgr', 'k-e'],
  '?': ['k-maj-l', 'k-comma'],
  '%': ['k-maj-l', 'k-uacc'],
  '+': ['k-maj-l', 'k-eq'],
  '/': ['k-maj-l', 'k-colon'],
  '.': ['k-maj-l', 'k-semi'],
  '>': ['k-maj-l', 'k-less'],
  '{': ['k-altgr', 'k-4'],
  '[': ['k-altgr', 'k-5'],
  '|': ['k-altgr', 'k-6'],
  '\\': ['k-altgr', 'k-8'],
  ']': ['k-altgr', 'k-deg'],
  '}': ['k-altgr', 'k-eq'],
  '~': ['k-altgr', 'k-2'],
  '`': ['k-altgr', 'k-7'],
  // Circumflex / diaeresis vowels on French AZERTY
  'â': ['k-caret', 'k-a'],
  'ê': ['k-caret', 'k-e'],
  'î': ['k-caret', 'k-i'],
  'ô': ['k-caret', 'k-o'],
  'û': ['k-caret', 'k-u'],
  'ë': ['k-maj-l', 'k-caret', 'k-e'],
  'ï': ['k-maj-l', 'k-caret', 'k-i'],
  'ü': ['k-maj-l', 'k-caret', 'k-u'],
  ' ': ['k-space'],
};

export const CODE_TO_KEY_IDS: Record<string, string[]> = {
  ShiftLeft: ['k-maj-l'],
  ShiftRight: ['k-maj-r'],
  AltRight: ['k-altgr'],
  AltLeft: ['k-alt'],
  Space: ['k-space'],
  Tab: ['k-tab'],
  Backspace: ['k-back'],
  Enter: ['k-ent'],
  CapsLock: ['k-caps'],
};

// Build fast char -> keyId lookup map
const keyMapCache: Record<string, string[]> = {};
for (const row of AZERTY_LAYOUT) {
  for (const k of row) {
    if (k.spec) continue;
    if (k.isLetter) {
      const lower = k.m.toLowerCase();
      const upper = k.m.toUpperCase();
      keyMapCache[lower] = [...(keyMapCache[lower] || []), k.id];
      keyMapCache[upper] = [...(keyMapCache[upper] || []), k.id];
      if (k.a) {
        keyMapCache[k.a] = [...(keyMapCache[k.a] || []), k.id];
      }
    } else {
      if (k.m) keyMapCache[k.m] = [...(keyMapCache[k.m] || []), k.id];
      if (k.s) keyMapCache[k.s] = [...(keyMapCache[k.s] || []), k.id];
      if (k.a) keyMapCache[k.a] = [...(keyMapCache[k.a] || []), k.id];
    }
  }
}

export function getKeyIdsForChar(char: string): string[] {
  if (!char) return [];
  if (CHAR_TO_KEYS_HIGHLIGHT[char]) return CHAR_TO_KEYS_HIGHLIGHT[char];
  const lower = char.toLowerCase();
  if (CHAR_TO_KEYS_HIGHLIGHT[lower]) return CHAR_TO_KEYS_HIGHLIGHT[lower];
  if (keyMapCache[char]) return keyMapCache[char];
  if (keyMapCache[lower]) return keyMapCache[lower];
  return [];
}

export function getPrimaryKeyId(char: string): string | null {
  const ids = getKeyIdsForChar(char);
  if (ids.length === 0) return null;
  // Prefer the non-modifier key for heatmap attribution
  const nonMod = ids.find(
    (id) => id !== 'k-maj-l' && id !== 'k-maj-r' && id !== 'k-altgr' && id !== 'k-caret'
  );
  return nonMod || ids[0];
}
