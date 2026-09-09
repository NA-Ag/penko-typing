const MODIFIER_CODES = new Set([
  'ShiftLeft', 'ShiftRight',
  'ControlLeft', 'ControlRight',
  'AltLeft', 'AltRight',
  'MetaLeft', 'MetaRight',
]);
const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'AltGraph', 'Meta']);

// Modifiers prepare a character input; they are never typing attempts themselves.
// Virtual taps supply only code; some physical keyboards supply only key.
export const isModifierKey = (code: string, key: string | null): boolean =>
  MODIFIER_CODES.has(code) || (key !== null && MODIFIER_KEYS.has(key));
