# Hangul regression tests

Install dependencies with `npm ci`, then run `npm test` (Node.js 18+).
Run `npm run build` to verify the production bundle and PWA generation.

The suite checks two-set jamo sequences and physical key mappings for all seven
compound vowels, all eleven final consonant clusters, shifted jamo, and mixed
text. It also checks keyboard mapping coverage for all 11,172 modern precomposed
Hangul syllables and every built-in Korean sample word.

Uppercase letters in expected key sequences mean Shift + that key. Standalone
jamo and other non-syllable text are preserved. These tests cover decomposition
and mapping compatibility; they do not simulate browser keyboard or IME events.
