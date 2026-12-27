import test from 'node:test';
import assert from 'node:assert/strict';
import { LANGUAGES, KEYBOARD_ROWS, TYPING_CODES } from '../constants.ts';
import { bindings, makeRound, metrics } from '../training.ts';

for (const lang of Object.values(LANGUAGES)) {
  test(lang.id + ' has playable course stages and varied home rounds', () => {
    const build = (mode, stage, level, seed = 17) => makeRound(lang, {mode, stage, level, review: []}, seed).map(w => w.text);
    for (let i = 0; i < 10; i++) {
      const course = build('school', i, 'all');
      assert.equal(course.length, 10);
      for (const text of course) {
        assert.ok(text && !text.includes('undefined'));
        for (const ch of text) assert.ok(bindings(lang.mappings, ch).some(k => TYPING_CODES.has(k.code)), ch);
      }
    }
    for (const level of ['home', 'no-shift', 'all']) {
      const round = build('ice', 0, level);
      assert.deepEqual(round, build('ice', 0, level));
      assert.notDeepEqual(round, build('ice', 0, level, 18));
      assert.ok(new Set(round).size > 20);
      for (const ch of round.join('')) assert.ok(bindings(lang.mappings, ch).some(k =>
        level === 'all' || (!k.shift && (level !== 'home' || KEYBOARD_ROWS[2].includes(k.code)))));
    }
  });
}
test('perfect rounds have equal scores regardless of length', () => {
  for (const size of [72, 111, 198]) assert.equal(metrics('ice',size,0,size,60000,0).score,10000);
  assert.equal(metrics('ice',80,20,80,60000,0).accuracy,80);
});

test('timed, untimed and streak scoring use distinct rules', () => {
  assert.deepEqual(metrics('dash',100,25,5000,60000,12),{score:800,wpm:20,accuracy:80});
  assert.equal(metrics('zen',100,25,100,60000,12).score,1000);
  assert.equal(metrics('precision',100,25,100,60000,12).score,12);
  assert.equal(metrics('snow',0,30,30,120000,0).score,0);
});
test('review only includes requested keys, including spaces and shifted characters',()=>{
  for (const lang of Object.values(LANGUAGES)) {
    const review = [' ',lang.mappings[0].char,lang.mappings.find(m=>m.shiftChar)?.shiftChar].filter(Boolean);
    const prompts = makeRound(lang,{mode:'review',level:'home',stage:0,review},1);
    assert.equal(prompts.length,12);
    assert.deepEqual(new Set(prompts.map(w=>w.text).join('')),new Set(review));
  }
});
test('snow uses single targets and dash has enough prompts for a minute',()=>{
  for (const lang of Object.values(LANGUAGES)) {
    const make = mode=>makeRound(lang,{mode,level:'all',stage:0,review:[]},123);
    assert.ok(make('snow').every(word=>word.text.length===1));
    assert.ok(make('dash').length>=1000);
    assert.equal(make('zen').length,15);
  }
});

import { arcade } from '../arcadeText.ts';
import { InterfaceLanguage } from '../types.ts';
import { modes } from '../training.ts';
test('each interface has all controls, lesson titles and play instructions',()=>{
  for (const id of Object.values(InterfaceLanguage)) {
    const copy = arcade[id];
    assert.deepEqual(Object.keys(copy).sort(),Object.keys(arcade.EN).sort());
    assert.equal(copy.stages.length,10);
    assert.ok(copy.stages.every(label=>label.trim()));
    for (const mode of [...modes,'review']) {
      assert.ok(copy[mode].trim() && copy.tips[mode].trim());
    }
  }
});

import {coach} from '../coachText.ts';
import {matches,weakKeys} from '../training.ts';
import {passage,readings} from '../practice.ts';
import {advance,empty,restore} from '../progress.ts';
import {toKeystrokes} from '../constants.ts';

test('position matching and typed-character matching stay separate',()=>{
  const fr=LANGUAGES.FRENCH.mappings;
  assert.equal(matches(fr,'a','KeyA',false),false);
  assert.equal(matches(fr,'a','KeyQ',false),true);
  assert.equal(matches(fr,'a','KeyQ',true),false);
  assert.equal(matches(fr,'A','KeyQ',true),true);
  assert.equal(matches(fr,'a','KeyA',false,'a'),true);
  assert.equal(matches(fr,'a','KeyQ',false,'q'),false);
  assert.equal(matches(fr,'1','Digit1',false),false);
  assert.equal(matches(fr,'1','Digit1',true),true);
  assert.equal(matches(fr,' ','Space',false),true);
});
test('each reading can be completed on its keyboard, including every space',()=>{
  for(const lang of Object.values(LANGUAGES)){
    const text=readings[lang.id].split('|').join(' ');
    const round=makeRound(lang,{mode:'reading',stage:0,level:'home',review:[]},10);
    assert.equal(round.map(w=>w.text).join(''),toKeystrokes(lang.id,text));
    assert.ok(round.every(w=>w.text.length<=18));
    for(const ch of round.map(w=>w.text).join('')) {
      const [key]=bindings(lang.mappings,ch);
      assert.ok(TYPING_CODES.has(key.code)&&matches(lang.mappings,ch,key.code,key.shift));
    }
  }
});
test('custom passages preserve long words, normalize spaces and flag unsupported characters',()=>{
  const lang=LANGUAGES.ENGLISH;
  const source='  twelve\n   longlonglonglonglonglonglong words! ';
  const p=passage(lang,source);
  assert.deepEqual(p.unsupported,[]);
  assert.equal(p.words.map(w=>w.text).join(''),'twelve longlonglonglonglonglonglong words!');
  assert.deepEqual(passage(lang,'test 🐧').unsupported,['🐧']);
  assert.throws(()=>makeRound(lang,{mode:'custom',source:'   '},10));
  assert.throws(()=>makeRound(lang,{mode:'custom',source:'🐧'},10));
});
test('daily drills repeat for a given day and change on the next day',()=>{
  const build=day=>makeRound(LANGUAGES.ENGLISH,{mode:'daily',level:'all',stage:0,review:[]},day);
  assert.deepEqual(build(20261216),build(20261216));
  assert.notDeepEqual(build(20261216),build(20261217));
});
const attempt=(accuracy,hits={})=>({accuracy,hits,wpm:32,score:accuracy*100,best:7,input:'keys'});
const lesson=(prev,result)=>advance(prev,result,'school',2,'2026-12-16','school|2|keys||position');
test('school awards mastery at 90%, preserves old completions and retains personal bests',()=>{
  let progress=lesson({stages:[0],hits:{}},attempt(89));
  assert.deepEqual(progress.stages,[0]);
  assert.equal(progress.grades[0],0);
  progress=lesson(progress,attempt(90));
  assert.deepEqual(progress.stages,[0,2]);
  for(let i=0;i<21;i++)progress=lesson(progress,attempt(65));
  assert.equal(progress.grades[2],90);
  assert.equal(progress.history.length,20);
  assert.equal(progress.records['school|2|keys||position'],9000);
});
test('recent errors outweigh frequent practice and drop out after twelve correct hits',()=>{
  const prev={stages:[],hits:{a:{good:1000,bad:1},b:{good:10,bad:10},c:{good:2,bad:6}}};
  assert.deepEqual(weakKeys(prev.hits),['c','b']);
  const next=lesson(prev,attempt(100,{c:{good:12,bad:0}}));
  assert.deepEqual(weakKeys(next.hits),['b']);
  assert.equal(next.hits.c.bad,6);
});
test('backups merge idempotently and reject invalid or unrelated records',()=>{
  const data={ENGLISH:lesson(empty,attempt(95,{a:{good:19,bad:1,recent:'011111111111'}}))};
  const file=JSON.parse(JSON.stringify({penkoTyping1:data}));
  assert.deepEqual(restore({},file),data);
  assert.deepEqual(restore(data,file),data);
  assert.throws(()=>restore(data,{penkoTyping1:{ENGLISH:{stages:[12],hits:{}}}}));
  assert.throws(()=>restore(data,{penkoTyping1:{ENGLISH:{stages:[],hits:{a:{bad:-1,good:1}}}}}));
  assert.throws(()=>restore(data,{penkoTyping1:{OTHER:{stages:[],hits:{}}}}));
  assert.throws(()=>restore(data,null));
});
test('coaching controls cover every language',()=>{
  for(const id of Object.values(InterfaceLanguage)){
    assert.deepEqual(Object.keys(coach[id]).sort(),Object.keys(coach.EN).sort());
    assert.ok(Object.values(coach[id]).every(label=>label.trim()));
  }
});
