import { readings, passage } from './practice.ts';
import { KEYBOARD_ROWS, KEY_TO_FINGER, toKeystrokes } from './constants.ts';
import type { KeyMapping, LanguageConfig, LessonMode, WordObject } from './types.ts';

export const modes = ['ice', 'school', 'dash', 'snow', 'zen', 'precision', 'explore'] as const;
export type Mode = typeof modes[number] | 'review' | 'reading' | 'custom' | 'daily';
export type Options = { mode: Mode; stage: number; level: LessonMode; review: string[]; source?:string; native?:boolean; large?:boolean; fade?:boolean };
export type Hit = { good: number; bad: number; recent?:string };
export type Report = {
  score: number; wpm: number; accuracy: number; best: number;
  hits: Record<string, Hit>; input: 'keys' | 'tap' | 'mixed';
};

export const bindings = (map: KeyMapping[], char: string) => char === ' ' ? [{ code: 'Space', shift: false }] : [
  ...map.filter(m => m.char === char).map(m => ({ code: m.code, shift: false })),
  ...map.filter(m => m.shiftChar === char).map(m => ({ code: m.code, shift: true })),
];

export function metrics(mode: Mode, good: number, bad: number, total: number, elapsed: number, best: number) {
  const ratio = good / Math.max(1, good + bad);
  const accuracy = bad ? Math.floor(ratio * 100) : good ? 100 : 0;
  const wpm = Math.round(good * 12000 / Math.max(1000, elapsed));
  const score = mode === 'dash' ? Math.round(good * 10 * ratio)
    : mode === 'precision' ? best
    : mode === 'zen' ? good * 10
    : Math.floor(10000 * (good / total) * ratio);
  return { score, wpm, accuracy };
}

export function makeRound(language: LanguageConfig, options: Options, seed: number): WordObject[] {
  const { mode, stage, level, review } = options;
  const random = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  if (mode==='custom' || mode==='reading') {
    const source = mode==='custom' ? options.source ?? '' : readings[language.id].split('|').join(' ');
    const result = passage(language,source);
    if (result.unsupported.length || !result.words.length) throw new Error('Invalid practice text');
    return result.words;
  }
  const pick = <T,>(items: T[]) => items[Math.floor(random() * items.length)];
  const shuffle = <T,>(items: T[]) => {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  };
  const course = mode === 'school';
  const lesson = course ? stage : -1;
  const map = language.mappings;
  const home = KEYBOARD_ROWS[2];
  const allowed = (code: string, shift: boolean) => {
    if (mode === 'review') return true;
    if (!course) return level === 'all' || (!shift && (level !== 'home' || home.includes(code)));
    if (stage >= 8) return true;
    if (stage === 7) return shift && !map.some(m=>m.char===map.find(k=>k.code===code)?.shiftChar);
    if (shift) return false;
    if (stage === 0) return ['KeyF', 'KeyJ'].includes(code);
    if (stage === 1) return ['KeyD', 'KeyF', 'KeyJ', 'KeyK'].includes(code);
    if (stage <= 3) return home.includes(code);
    if (stage === 4) return KEYBOARD_ROWS[1].includes(code);
    if (stage === 5) return KEYBOARD_ROWS[3].includes(code);
    return true;
  };
  const usable = (c: string) => bindings(map, c).some(k => allowed(k.code, k.shift));
  const base = map.map(m => m.char).filter(c => c.length === 1);
  const shifted = map.flatMap(m => m.shiftChar?.length === 1 ? [m.shiftChar] : []);
  const reviewKeys = [...new Set(review.filter(usable))];
  const candidates = mode === 'review' ? reviewKeys : [...new Set([...base, ...shifted].filter(usable))];
  // Layouts without a Shift layer get a full-board consolidation exercise.
  const pool = candidates.length ? candidates : base;
  const left = pool.filter(c => KEY_TO_FINGER[bindings(map, c)[0].code] < 5);
  const right = pool.filter(c => !left.includes(c));
  const extra = readings[language.id].split(/[ |.!?¿]+/u).filter(Boolean);
  const vocab = shuffle([...new Set([...language.sampleWords,...extra])].filter(w => [...toKeystrokes(language.id, w)].every(usable)));
  const count = mode === 'dash' ? 1500 : mode === 'school' ? 10 : mode === 'review' ? 12 : mode === 'zen' ? 15 : 30;
  const words: WordObject[] = [];
  let bag: string[] = [];
  function drill(length: number) {
    let text = '';
    for (let i = 0; i < length; i++) {
      if (lesson === 0) text += pick(pool);
      else if (lesson === 3 && left.length && right.length) text += pick(i % 2 ? right : left);
      else {
        if (!bag.length) bag = shuffle([...pool]);
        if (bag.length > 1 && bag.at(-1) === (text.at(-1) ?? words.at(-1)?.text.at(-1))) bag.reverse();
        text += bag.pop();
      }
    }
    return text;
  }
  for (let i = 0; i < count; i++) {
    let display: string;
    let text: string;
    if (lesson >= 8 || (!course && mode !== 'review' && mode !== 'snow' && vocab.length && random() < .6)) {
      display = vocab.pop()!;
      if (lesson === 9) display += ' ' + vocab.pop();
      text = toKeystrokes(language.id, display);
    } else {
      const size = mode === 'snow' ? 1 : lesson === 0 ? 2 : lesson === 1 ? 3 : 3 + Math.floor(random() * 3);
      text = drill(size);
      for (let n = 0; n < 4 && text === words.at(-1)?.text && pool.length > 1; n++) text = drill(size);
      // Drills are already physical keystrokes. Only vocabulary gets decomposed.
      display = text;
    }
    words.push({ id: String(i), display, text, typed: '', isCompleted: false });
  }
  return words;
}

export function matches(map:KeyMapping[], target:string, code:string, shift:boolean, nativeKey?:string) {
  if (nativeKey!==undefined) return nativeKey===target;
  return bindings(map,target).some(k=>k.code===code && k.shift===shift);
}

export function recent(hit:Hit) {
  if (hit.recent!==undefined) return hit.recent;
  // Older installations kept counts only. Seed a short window at the same ratio.
  const n=Math.min(12,hit.good+hit.bad);
  const bad=Math.round(n*hit.bad/Math.max(1,hit.good+hit.bad));
  return '0'.repeat(bad)+'1'.repeat(n-bad);
}
export function priority(hit:Hit) {
  const window=recent(hit);
  return window.split('0').length===1 ? 0 : (window.split('0').length-1)/window.length;
}
export function weakKeys(hits:Report['hits']) {
  return Object.keys(hits).filter(c=>priority(hits[c])>0)
    .sort((a,b)=>priority(hits[b])-priority(hits[a])).slice(0,8);
}
