import React, { useEffect, useReducer, useRef, useState } from 'react';
import type { InterfaceLanguage, LanguageConfig } from '../types';
import { toKeystrokes, NUMBER_ROW, QWERTY_LABELS, TYPING_CODES, UI_STRINGS } from '../constants';
import { matches, bindings, makeRound, metrics, type Options, type Report } from '../training';
import { arcade } from '../arcadeText';
import { audioService } from '../services/audioService';
import { multiplayerService, type MultiplayerPlayer } from '../services/multiplayerService';
import HandOverlay from './HandOverlay';
import VirtualKeyboard from './VirtualKeyboard';
import {Trail,FingerCue} from './Trail';
import {coach} from '../coachText';
import {goal} from '../progress';

type Props = {
  language: LanguageConfig; uiLanguage: InterfaceLanguage; options: Options; seed: number;
  manualShift: boolean; showHands: boolean; onExit: () => void; onGameOver: (report: Report) => void;
};

export default function GameEngine({language, uiLanguage, options, seed, manualShift, showHands, onExit, onGameOver}: Props) {
  const ui = UI_STRINGS[uiLanguage], t = {...arcade[uiLanguage],...coach[uiLanguage]};
  const { mode } = options;
  const explore = mode === 'explore', snow = mode === 'snow', dash = mode === 'dash';
  const manual = manualShift || explore;
  const map = language.mappings;
  const [multiplayers, setMultiplayers] = useState<MultiplayerPlayer[]>([]);
  const localId = multiplayerService.getLocalId();
  const race = !!multiplayerService.getSession();
  useEffect(() => multiplayerService.subscribe(setMultiplayers), []);
  const composer = useRef<HTMLInputElement>(null);
  const focusPractice=()=> (composer.current??area.current)?.focus({preventScroll:true});
  const area = useRef<HTMLDivElement>(null);
  const [, refresh] = useReducer(n=>n+1,0);
  // Key presses and timer ticks must see the same cursor, even before React paints.
  const [round] = useState(()=>{
    const words = explore ? [] : makeRound(language, options, seed);
    return {
      words, total: words.reduce((n,w)=>n+w.text.length,0),
      numbers: explore || words.some(w=>[...w.text].some(c=>NUMBER_ROW.includes(bindings(map,c)[0]?.code))),
      index:0, offset:0, good:0, bad:0, best:0, streak:0, hits:{} as Report['hits'],
      started:0, paused:0, deadline:0, done:false, tap:false, keys:false,
      shifted:false, pressed:'', preview:'', reaction:'', until:0
    };
  });
  const r = round;
  const elapsed = () => r.started ? (r.paused || performance.now()) - r.started : 0;
  const stats = () => metrics(mode,r.good,r.bad,r.total,dash ? Math.min(60000,elapsed()) : elapsed(),r.best);
  function publish() {
    if (r.done) return;
    const done = r.index >= r.words.length || (dash && elapsed() >= 60000);
    const result = stats();
    if (race) multiplayerService.updateLocalProgress(100*r.good/r.total,result.wpm,result.score,done);
    if (done) {
      r.done = true;
      onGameOver({...result, best:r.best, hits:r.hits, input:r.tap ? r.keys?'mixed':'tap':'keys'});
    } else refresh();
  }
  function record(correct:boolean, missed=false) {
    const word = r.words[r.index];
    const hit = r.hits[word.text[r.offset]] ??= {good:0,bad:0};
    hit.recent=((hit.recent??'')+(correct?'1':'0')).slice(-12);
    r.until = performance.now()+310;
    if (correct) {
      hit.good++;
      r.good++;
      r.best = Math.max(r.best,++r.streak);
      r.reaction = ++r.offset === word.text.length ? 'jump' : 'walk';
      if (r.reaction === 'jump' && !snow && mode!=='zen') audioService.playSuccess();
    } else {
      hit.bad++;
      r.bad++;
      r.streak = 0;
      r.reaction = 'hurt';
      if(mode!=='zen') audioService.playError();
    }
    if (missed || r.offset === word.text.length) {
      r.index++;
      r.offset = 0;
      r.deadline = performance.now()+4000;
    }
    publish();
  }
  function expired() {
    if (dash && elapsed()>=60000) { publish(); return true; }
    if (snow && r.started && performance.now()>=r.deadline) { record(false,true); return true; }
    return false;
  }
  function pause() {
    if (race || r.done) return;
    if (r.paused) {
      const delta = performance.now()-r.paused;
      if (r.started) r.started += delta;
      r.deadline += delta;
      r.paused = 0;
      requestAnimationFrame(focusPractice);
    } else r.paused = performance.now();
    refresh();
  }
  useEffect(()=>{
    focusPractice();
    const hide = ()=>{ if (document.hidden && !r.paused) pause(); };
    document.addEventListener('visibilitychange', hide);
    const timer = window.setInterval(()=>{
      if (r.done || r.paused) return;
      if (r.until && performance.now()>r.until) {
        r.until=0; r.reaction=''; r.pressed=''; refresh();
      }
      if (r.started && !expired() && mode!=='zen') refresh();
    },snow ? 50 : 200);
    return ()=>{clearInterval(timer); document.removeEventListener('visibilitychange',hide);};
  },[round]);

  function press(code:string, e?:{key:string;shiftKey:boolean}) {
    if (r.paused || r.done || expired()) return;
    if (!e && code.startsWith('Shift')) { r.shifted=!r.shifted; refresh(); return; }
    const shift = e ? e.shiftKey : r.shifted;
    r.shifted=false;
    r.pressed=code;
    if(mode!=='zen') audioService.playKey();
    if (explore) {
      const m = map.find(k=>k.code===code);
      r.preview = code==='Space' ? ui.space : e&&options.native?e.key:(shift && m?.shiftChar || m?.char || '–');
      refresh(); return;
    }
    if (!r.started) { r.started=performance.now(); r.deadline=r.started+4000; }
    if (e) r.keys=true; else r.tap=true;
    const target = r.words[r.index].text[r.offset];
    const layer=!e&&!manual?bindings(map,target).find(k=>k.code===code)?.shift:shift;
    record(matches(map,target,code,!!layer,e&&options.native?e.key:undefined));
  }
  function committed(value:string) {
    // An input method can commit a full syllable in one event.
    for(const key of toKeystrokes(language.id,value.normalize('NFC'))) {
      if(r.done || r.paused) break;
      const binding=bindings(map,key)[0];
      press(binding?.code??'',{key,shiftKey:!!binding?.shift});
    }
  }
  function keydown(e:React.KeyboardEvent) {
    if(e.nativeEvent.isComposing || e.key==='Process' || e.key==='Dead') {
      if(options.native) return;
      if(e.key==='Process' && !TYPING_CODES.has(e.code)) return;
    }
    if (e.key==='Escape') { onExit(); return; }
    if (e.target!==area.current && e.target!==composer.current && (e.key===' ' || e.key==='Enter')) return;
    if (e.metaKey || ((e.ctrlKey || e.altKey) && !e.getModifierState('AltGraph')) || !(TYPING_CODES.has(e.code) || options.native&&e.key.length===1)) return;
    if(options.native && e.target===composer.current && !e.repeat) return;
    e.preventDefault();
    if (!e.repeat) press(e.code,e);
  }
  const word = r.words[r.index];
  const target = word?.text[r.offset];
  const binding = explore ? undefined : bindings(map,target)[0];
  const result = stats();
  const progress = dash ? elapsed()/60000 : explore ? undefined : r.index/r.words.length;
  const remaining = snow && r.started ? Math.max(0,r.deadline-(r.paused||performance.now())) : 4000;
  const keyLabel = (code:string) => code==='Space' ? ui.space : QWERTY_LABELS[code] || code;
  const school=mode==='school';
  const hints=!(school&&options.fade&&r.index>=6&&r.streak>=5);
  const guide=explore?r.pressed:hints?binding?.code:null;
  const stage=options.stage===7&&!map.some(m=>m.shiftChar&&!map.some(k=>k.char===m.shiftChar))?6:options.stage;
  const note=school?t.stages[stage]+' · '+t.goal+' ≥ '+goal+'%':
    mode==='daily'?t.tips.ice:mode==='custom'||mode==='reading'?language.name:t.tips[mode];
  return <main className={'game play-'+mode+(options.large?' enlarged':'')} onKeyDown={keydown}>
    <header className="hud">
      <strong>{t[mode]}</strong>
      {!explore && <>
        <span>{ui.score} <b>{result.score}</b></span>
        <span>{t.accuracy} <b>{result.accuracy}%</b></span>
        {mode!=='zen' && <span>{ui.wpm} <b>{result.wpm}</b></span>}
        <b>{dash ? Math.ceil(60-elapsed()/1000)+'s' : (r.index+1)+' / '+r.words.length}</b>
      </>}
      {!race && <button onClick={pause}>{r.paused?t.resume:t.pause}</button>}
      <button onClick={onExit}>{ui.quit}</button>
    </header>
    <div className="practice" ref={area} tabIndex={0} aria-label={t[mode]} onClick={focusPractice}>
      {r.paused ? <button className="launch" onClick={pause}>{t.resume}</button> : <>
        <p>{note}</p>
        {options.native && <input ref={composer} aria-label={t.native} placeholder={t.native}
          className="composer" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
          onPaste={e=>e.preventDefault()} onDrop={e=>e.preventDefault()}
          onInput={e=>{
            if((e.nativeEvent as InputEvent).isComposing) return;
            const value=e.currentTarget.value;
            e.currentTarget.value='';
            committed(value);
          }}
          onCompositionEnd={e=>{
            const field=e.currentTarget;
            // Some browsers leave the final input event marked as composing.
            setTimeout(()=>{if(field.isConnected&&field.value){committed(field.value);field.value='';}},0);
          }}/>}
        {school && !r.started && <div className="lesson-keys" dir="ltr">
          {[...new Set<string>(r.words.map(w=>w.text).join(''))].slice(0,10).map(c=>{
            const key=bindings(map,c)[0];
            return <kbd key={c}>{key.shift?'⇧':''}{keyLabel(key.code)}<b>{c===' '?'␣':c}</b></kbd>;
          })}
        </div>}
        {school && <small>{!r.started&&showHands?t.help:r.reaction==='hurt'?t.retry:r.streak>=10?t.praise:
          hints?(options.native?t.native:t.position):t.fade}</small>}
        <div className="prompt" role="status" aria-atomic="true">
          {explore ? <strong>{keyLabel(r.pressed)} {r.preview?'→ '+r.preview:'⌨'}</strong> : <>
            {word.display!==word.text && <div dir="auto">{word.display}</div>}
            <strong dir={language.isRTL?'rtl':'ltr'} className={(snow?'falling ':'')+(word.text.length>9?'long ':'')+(r.reaction==='jump'?'pop':'')} style={snow?{transform:'translateY('+((1-remaining/4000)*68-34)+'px)'}:undefined}>
              <span>{word.text.slice(0,r.offset)}</span><mark className={r.reaction==='hurt'?'error':''}>{target===' '?'␣':target}</mark>{word.text.slice(r.offset+1)}
            </strong>
            <div className="cue">{hints&&<>{ui.typeHint} <kbd dir="ltr">{options.native?(target===' '?ui.space:target):<>{binding.shift?'⇧ + ':''}{keyLabel(binding.code)}</>}</kbd></>} <span aria-hidden="true">{snow ? (remaining/1000).toFixed(1)+'s' : '×'+r.streak}</span></div>
          </>}
        </div>
        {showHands && guide && <>
          <FingerCue code={guide}/>
          <HandOverlay activeCode={guide}/>
        </>}
      </>}
    </div>
    <Trail mode={mode} progress={progress} reaction={r.reaction} streak={r.streak} started={!!r.started} paused={!!r.paused}/>
      {/* Opponent Progress Tracks in Multiplayer */}
      {multiplayers.length > 1 && (
        <div className="flex-none bg-slate-950/60 border-t border-cyan-500/10 px-3 sm:px-6 py-2 sm:py-3 w-full flex flex-col gap-1.5 z-30 relative backdrop-blur-md max-h-[22dvh] overflow-y-auto custom-scrollbar">
           <div className="text-[9px] font-retro text-cyan-400/80 uppercase tracking-widest text-center md:text-left">{ui.liveRacers}</div>
           <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 sm:gap-2">
             {multiplayers.map(p => {
               const isLocal = p.id === localId;
               return (
                 <div key={p.id} className={`flex items-center justify-between px-2 py-1.5 rounded-xl border ${isLocal ? 'border-cyan-500/25 bg-cyan-950/20' : 'border-slate-800 bg-slate-950/40'}`}>
                    <div className="flex items-center gap-2 flex-none">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                      <span className="font-retro text-[9px] text-slate-200 uppercase">{p.name} {isLocal && `(${ui.you})`}</span>
                    </div>
                    <div className="flex items-center gap-3 flex-1 justify-end ml-4">
                       <div className="w-full max-w-[6rem] bg-slate-900 h-1.5 rounded-full overflow-hidden border border-slate-800">
                          <div className="h-full rounded-full transition-all duration-300" style={{ width: `${p.progress}%`, backgroundColor: p.color }} />
                       </div>
                       <span className="font-vt323 text-cyan-300 text-xs w-14 text-right flex-none">{p.isFinished ? '🏁 ' : ''}{p.wpm} {ui.wpm}</span>
                    </div>
                 </div>
               );
             })}
           </div>
        </div>
      )}

    <div dir="ltr" inert={!!r.paused} className="board">
      <VirtualKeyboard mappings={map} activeKeyCode={guide??null} lastPressedCode={r.pressed || null}
        needsShift={hints&&!!binding?.shift} shifted={manual?r.shifted:!!binding?.shift} manual={manual}
        showNumberRow={r.numbers} spaceLabel={ui.space} onKeyTap={code=>{press(code);if(options.native&&document.activeElement===document.body)focusPractice();}}/>
    </div>
  </main>;
}
