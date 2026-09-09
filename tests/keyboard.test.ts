import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isModifierKey } from '../utils/keyboard';

test('physical and virtual left/right Shift are not typing attempts', () => {
  for (const code of ['ShiftLeft', 'ShiftRight']) {
    assert.equal(isModifierKey(code, 'Shift'), true);
    assert.equal(isModifierKey(code, null), true);
  }
});

test('recognizes Shift when the browser omits its physical code', () => {
  assert.equal(isModifierKey('', 'Shift'), true);
  assert.equal(isModifierKey('Unidentified', 'Shift'), true);
});

test('both sides of other modifiers are also ignored', () => {
  for (const key of ['Control', 'Alt', 'Meta']) {
    for (const side of ['Left', 'Right']) {
      assert.equal(isModifierKey(key + side, key), true);
      assert.equal(isModifierKey(key + side, null), true);
    }
  }
  assert.equal(isModifierKey('', 'AltGraph'), true);
});

test('Shift followed by a character filters only the modifier', () => {
  for (const key of ['R', 'ㄲ', 'Process', null]) {
    const attempts = [
      { code: 'ShiftLeft', key: 'Shift' },
      { code: 'KeyR', key },
    ].filter(event => !isModifierKey(event.code, event.key));
    assert.deepEqual(attempts, [{ code: 'KeyR', key }]);
  }
  assert.equal(isModifierKey('KeyR', 'r'), false);
  assert.equal(isModifierKey('Space', ' '), false);
  assert.equal(isModifierKey('Digit1', '!'), false);
});
