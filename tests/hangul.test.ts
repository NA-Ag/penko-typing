import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decomposeHangul, LANGUAGES } from '../constants';
import { Language } from '../types';

const korean = LANGUAGES[Language.KOREAN];

// Uppercase letters represent Shift + the corresponding physical key.
const cases = [
  ['죄', 'ㅈㅗㅣ', 'whl'],
  ['과', 'ㄱㅗㅏ', 'rhk'],
  ['왜', 'ㅇㅗㅐ', 'dho'],
  ['워', 'ㅇㅜㅓ', 'dnj'],
  ['웨', 'ㅇㅜㅔ', 'dnp'],
  ['위', 'ㅇㅜㅣ', 'dnl'],
  ['의', 'ㅇㅡㅣ', 'dml'],
  ['넋', 'ㄴㅓㄱㅅ', 'sjrt'],
  ['앉', 'ㅇㅏㄴㅈ', 'dksw'],
  ['않', 'ㅇㅏㄴㅎ', 'dksg'],
  ['닭', 'ㄷㅏㄹㄱ', 'ekfr'],
  ['삶', 'ㅅㅏㄹㅁ', 'tkfa'],
  ['여덟', 'ㅇㅕㄷㅓㄹㅂ', 'duejfq'],
  ['곬', 'ㄱㅗㄹㅅ', 'rhft'],
  ['핥', 'ㅎㅏㄹㅌ', 'gkfx'],
  ['읊', 'ㅇㅡㄹㅍ', 'dmfv'],
  ['싫', 'ㅅㅣㄹㅎ', 'tlfg'],
  ['값', 'ㄱㅏㅂㅅ', 'rkqt'],
  ['죄송합니다', 'ㅈㅗㅣㅅㅗㅇㅎㅏㅂㄴㅣㄷㅏ', 'whlthdgkqslek'],
  ['꽤', 'ㄲㅗㅐ', 'Rho'],
  ['깎', 'ㄲㅏㄲ', 'RkR'],
  ['있', 'ㅇㅣㅆ', 'dlT'],
  ['쨰', 'ㅉㅒ', 'WO'],
  ['뼤', 'ㅃㅖ', 'QP'],
  ['때', 'ㄸㅐ', 'Eo'],
];

for (const [input, jamo, keys] of cases) {
  test(`${input}: decomposes to two-set jamo and physical keys`, () => {
    const actual = decomposeHangul(input);
    assert.equal(actual, jamo);
    const physicalKeys = Array.from(actual, char => {
      const mapping = korean.mappings.find(m => m.char === char || m.shiftChar === char);
      assert.ok(mapping, `No physical key for ${char}`);
      const letter = mapping.code.slice(3);
      return mapping.char === char ? letter.toLowerCase() : letter;
    }).join('');
    assert.equal(physicalKeys, keys);
  });
}

test('preserves empty strings, standalone jamo and non-Hangul text', () => {
  for (const input of ['', 'ㄱㅏㅘㄳ', 'Hello 123!\nПривет 日本語 😀']) {
    assert.equal(decomposeHangul(input), input);
  }
  assert.equal(decomposeHangul('죄 값! 😀'), 'ㅈㅗㅣ ㄱㅏㅂㅅ! 😀');
});

test('every modern Hangul syllable resolves to existing keyboard mappings', () => {
  const supported = new Set(korean.mappings.flatMap(m => [m.char, m.shiftChar]));
  for (let code = 0xac00; code <= 0xd7a3; code++) {
    const syllable = String.fromCharCode(code);
    const jamo = decomposeHangul(syllable);
    assert.ok(jamo.length >= 2 && jamo.length <= 5, syllable);
    for (const char of jamo) assert.ok(supported.has(char), `${syllable}: ${char}`);
  }
});

test('all built-in Korean lesson words have playable target sequences', () => {
  for (const word of korean.sampleWords) {
    for (const char of decomposeHangul(word)) {
      assert.ok(korean.mappings.some(m => m.char === char || m.shiftChar === char), `${word}: ${char}`);
    }
  }
});
