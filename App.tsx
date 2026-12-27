import Picker from './components/Picker';
import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { GameState, Language, LeaderboardEntry, InterfaceLanguage, LessonMode } from './types';
import { LANGUAGES, SORTED_LANGUAGES, UI_STRINGS } from './constants';
import GameEngine from './components/GameEngine';
import Leaderboard from './components/Leaderboard';
import Manual from './components/Manual';
import { Polar, Logo } from './components/Polar';
import { KeyMap } from './components/KeyMap';
import {coach} from './coachText';
import {History} from './components/History';
import {passage,readings} from './practice';
import {advance,empty,goal,type Progress} from './progress';
import { weakKeys, modes, type Options, type Mode, type Report } from './training';
import { arcade } from './arcadeText';
import { audioService } from './services/audioService';
import { multiplayerService, MatchSettings } from './services/multiplayerService';

// QR generation/scanning is only needed once someone opens multiplayer
const MultiplayerDialog = lazy(() => import('./components/MultiplayerDialog'));

const STORAGE_KEY = 'penko_leaderboard';
const SETTINGS_KEY = 'penko_settings';

// Language names for UI dropdown
const INTERFACE_LANGUAGE_NAMES: Record<InterfaceLanguage, string> = {
  [InterfaceLanguage.ENGLISH]: 'English',
  [InterfaceLanguage.SPANISH]: 'Español',
  [InterfaceLanguage.FRENCH]: 'Français',
  [InterfaceLanguage.GERMAN]: 'Deutsch',
  [InterfaceLanguage.ITALIAN]: 'Italiano',
  [InterfaceLanguage.PORTUGUESE]: 'Português',
  [InterfaceLanguage.RUSSIAN]: 'Русский',
  [InterfaceLanguage.KOREAN]: '한국어',
  [InterfaceLanguage.JAPANESE]: '日本語',
  [InterfaceLanguage.CHINESE]: '中文',
  [InterfaceLanguage.ARABIC]: 'العربية',
  [InterfaceLanguage.HEBREW]: 'עברית'
};

const LEVEL_LABELS: Record<InterfaceLanguage, { title: string, home: string, noShift: string, all: string }> = {
  [InterfaceLanguage.ENGLISH]: { title: "LESSON LEVEL", home: "Level 1: Home Row Only", noShift: "Level 2: Basic Keys (No Shift)", all: "Level 3: Full Keyboard" },
  [InterfaceLanguage.SPANISH]: { title: "NIVEL DE LECCIÓN", home: "Nivel 1: Solo Fila Central", noShift: "Nivel 2: Teclas Básicas (Sin Shift)", all: "Nivel 3: Teclado Completo" },
  [InterfaceLanguage.FRENCH]: { title: "NIVEAU DE LEÇON", home: "Niveau 1: Rangée Milieu", noShift: "Niveau 2: Touches de Base (Sans Shift)", all: "Niveau 3: Clavier Complet" },
  [InterfaceLanguage.GERMAN]: { title: "LEKTIONSSTUFE", home: "Stufe 1: Nur Mittlere Reihe", noShift: "Stufe 2: Basis-Tasten (Ohne Shift)", all: "Stufe 3: Tastatur Komplett" },
  [InterfaceLanguage.ITALIAN]: { title: "LIVELLO DELLA LEZIONE", home: "Livello 1: Solo Riga Centrale", noShift: "Livello 2: Tasti Base (Senza Shift)", all: "Livello 3: Tastiera Completa" },
  [InterfaceLanguage.PORTUGUESE]: { title: "NÍVEL DE LIÇÃO", home: "Nível 1: Apenas Linha Central", noShift: "Nível 2: Teclas Básicas (Sem Shift)", all: "Nível 3: Teclado Completo" },
  [InterfaceLanguage.RUSSIAN]: { title: "УРОВЕНЬ УРОКА", home: "Уровень 1: Только средний ряд", noShift: "Уровень 2: Базовые клавиши (Без Shift)", all: "Уровень 3: Полная клавиатура" },
  [InterfaceLanguage.KOREAN]: { title: "레슨 단계", home: "1단계: 기본 중간 줄만", noShift: "2단계: 기본 키 (Shift 없음)", all: "3단계: 전체 키보드" },
  [InterfaceLanguage.JAPANESE]: { title: "レッスンレベル", home: "レベル1: ホームポジションのみ", noShift: "レベル2: 基本キー (Shiftなし)", all: "レベル3: フルキーボード" },
  [InterfaceLanguage.CHINESE]: { title: "课程级别", home: "级别 1: 仅中排键", noShift: "级别 2: 基础键 (无 Shift)", all: "级别 3: 完整键盘" },
  [InterfaceLanguage.ARABIC]: { title: "مستوى الدرس", home: "المستوى 1: صف الارتكاز فقط", noShift: "المستوى 2: المفاتيح الأساسية (بدون Shift)", all: "المستوى 3: لوحة المفاتيح كاملة" },
  [InterfaceLanguage.HEBREW]: { title: "רמת שיעור", home: "שלב 1: שורת בית בלבד", noShift: "שלב 2: מקשים בסיסיים (בלי Shift)", all: "שלב 3: מקלדת מלאה" }
};

const LESSON_MODES: LessonMode[] = ['home', 'no-shift', 'all'];

interface Settings {
  uiLang: InterfaceLanguage;
  selectedLang: Language;
  showHands: boolean;
  lessonMode: LessonMode;
  mpName: string;
}

const DEFAULT_SETTINGS: Settings = {
  uiLang: InterfaceLanguage.ENGLISH,
  selectedLang: Language.ENGLISH,
  showHands: true,
  lessonMode: 'all',
  mpName: 'PNK'
};

// Storage can be unavailable (private mode, blocked site data) - the game must still work
const readJson = <T,>(key: string): T | null => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : null;
  } catch {
    return null;
  }
};

const writeJson = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota / access errors
  }
};

const loadSettings = (): Settings => {
  const saved = readJson<Partial<Settings>>(SETTINGS_KEY) ?? {};
  const isOneOf = <T,>(values: T[], value: unknown): value is T => values.includes(value as T);
  return {
    uiLang: isOneOf(Object.values(InterfaceLanguage), saved.uiLang) ? saved.uiLang : DEFAULT_SETTINGS.uiLang,
    selectedLang: isOneOf(SORTED_LANGUAGES, saved.selectedLang) ? saved.selectedLang : DEFAULT_SETTINGS.selectedLang,
    showHands: typeof saved.showHands === 'boolean' ? saved.showHands : DEFAULT_SETTINGS.showHands,
    lessonMode: isOneOf(LESSON_MODES, saved.lessonMode) ? saved.lessonMode : DEFAULT_SETTINGS.lessonMode,
    mpName: typeof saved.mpName === 'string' ? saved.mpName.slice(0, 3) : DEFAULT_SETTINGS.mpName
  };
};

const randomSeed = () => Math.floor(Math.random() * 2 ** 32);

// Read (and strip) a shared ?room=CODE multiplayer link once at startup
const takeRoomFromUrl = (): string | undefined => {
  const url = new URL(window.location.href);
  const room = url.searchParams.get('room');
  if (!room) return undefined;
  url.searchParams.delete('room');
  window.history.replaceState(null, '', url.pathname + url.search + url.hash);
  return room;
};

// Read at module load (not in a state initializer, which StrictMode runs twice)
const ROOM_FROM_URL = takeRoomFromUrl();

const App: React.FC = () => {
  const [initialSettings] = useState(loadSettings);
  const [gameState, setGameState] = useState<GameState>(GameState.MENU);
  const [selectedLang, setSelectedLang] = useState<Language>(initialSettings.selectedLang);
  const [uiLang, setUiLang] = useState<InterfaceLanguage>(initialSettings.uiLang);

  const [showManual, setShowManual] = useState(false);


  const [showHands, setShowHands] = useState(initialSettings.showHands);
  const [lessonMode, setLessonMode] = useState<LessonMode>(initialSettings.lessonMode);
  const [seed, setSeed] = useState(randomSeed);

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() => {
    const saved = readJson<LeaderboardEntry[]>(STORAGE_KEY);
    return Array.isArray(saved) ? saved : [];
  });
  const [playerName, setPlayerName] = useState('');
  const [mpName, setMpName] = useState(initialSettings.mpName);
  const [pendingRoom, setPendingRoom] = useState(ROOM_FROM_URL);
  const [showMultiplayer, setShowMultiplayer] = useState(!!ROOM_FROM_URL && multiplayerService.isAvailable);

  const [mode,setMode] = useState<Mode>('ice');
  const [stage,setStage] = useState(0);
  const [review,setReview] = useState<string[]>([]);
  const [report,setReport] = useState<Report>();
  const [source,setSource]=useState('');
  const [newRecord,setNewRecord]=useState(false);
  const [tone,setTone]=useState<'blue'|'red'|'typewriter'>(()=> {
    const tone=readJson<string>('penko_tone');
    return tone==='red'||tone==='typewriter'?tone:'blue';
  });
  const [prefs,setPrefs] = useState(()=>{
    const saved = readJson<Record<string,boolean>>('penko_arcade_v1');
    return {native:saved?.native===true,large:saved?.large===true,fade:saved?.fade!==false,sound:saved?.sound!==false, shift:saved?.shift===true, contrast:saved?.contrast===true, save:saved?.save===true};
  });

  const [progress,setProgress] = useState<Progress>(()=>readJson<Progress>('penko_learning_v1') ?? {});
  const learned = progress[selectedLang] ?? empty;
  const ui = UI_STRINGS[uiLang], t = {...arcade[uiLang],...coach[uiLang]}, labels = LEVEL_LABELS[uiLang];
  const language = LANGUAGES[selectedLang];
  const isRTL = uiLang===InterfaceLanguage.ARABIC || uiLang===InterfaceLanguage.HEBREW;
  const levels = {home:labels.home,'no-shift':labels.noShift,all:labels.all};
  const tones=['blue','red','typewriter'] as const;
  const interfaces=Object.keys(INTERFACE_LANGUAGE_NAMES) as InterfaceLanguage[];
  const layouts = ['English','Español','Français','Deutsch','Italiano','Português','Türkçe','Русский','Українська','العربية','עברית','한국어','かな','注音'];
  const custom=mode==='custom'?passage(language,source):null;
  const nextStage=t.stages.findIndex((_,i)=>(learned.grades?.[i]??0)<goal);
  const mastery=learned.grades?.filter(v=>v>=goal).length??0;
  const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);};
  const allModes:Mode[]=[...modes,'reading','custom','daily'];
  const glyphs = ['◆','✎','⚡︎','❄︎','☾','◎','⌨︎','▤','✐','☀︎'];
  const shell = useRef<HTMLDivElement>(null);
  const stageTitle = (i:number)=>t.stages[i===7 && !language.mappings.some(m=>m.shiftChar&&!language.mappings.some(k=>k.char===m.shiftChar))?6:i];
  const options:Options = {mode,stage,level:lessonMode,review,source,native:prefs.native&&!multiplayerService.getSession(),large:prefs.large,fade:prefs.fade};
  useEffect(()=>{
    writeJson(SETTINGS_KEY,{uiLang,selectedLang,showHands,lessonMode,mpName});
    document.documentElement.lang=uiLang.toLowerCase();
  },[uiLang,selectedLang,showHands,lessonMode,mpName]);
  useEffect(()=>{
    writeJson('penko_arcade_v1',prefs);
    writeJson('penko_tone',tone);
    audioService.setProfile(prefs.sound?tone:'off');
  },[prefs,tone]);
  useEffect(()=>{
    if (prefs.save) writeJson('penko_learning_v1',progress);
  },[progress,prefs.save]);
  useEffect(()=>{shell.current?.scrollTo(0,0);},[gameState]);
  function toMenu() {
    multiplayerService.cleanup();
    if (mode==='review') setMode('ice');
    setGameState(GameState.MENU);
  }
  function start(next=mode,step=stage,keys=review) {
    multiplayerService.cleanup();
    setMode(next); setStage(step); setReview(keys);
    setPlayerName(''); setSeed(next==='daily'?Number(today().replaceAll('-','')):randomSeed());
    setGameState(GameState.PLAYING);
  }
  function handleMatchStart(settings:MatchSettings) {
    setSelectedLang(settings.language); setLessonMode(settings.lessonMode);
    setMode('ice'); setSeed(settings.seed); setPlayerName('');
    setPendingRoom(undefined); setShowMultiplayer(false); setShowManual(false);
    setGameState(GameState.PLAYING);
  }
  function categoryFor(result:Report) {
    const level=mode==='school'?stage:['review','reading','custom'].includes(mode)?'':lessonMode;
    return [mode,level,result.input,prefs.shift&&result.input!=='keys'?'manual':'',
      options.native&&result.input!=='tap'?'native':'position'].join('|');
  }
  function finish(result:Report) {
    const category=categoryFor(result);
    const previous=learned.records?.[category];
    setNewRecord(previous!==undefined && result.score>previous);
    setProgress({...progress,[selectedLang]:advance(learned,result,mode,stage,today(),category)});
    setReport(result);
    setGameState(GameState.GAME_OVER);
  }
  function saveScore(e:React.FormEvent) {
    e.preventDefault();
    if (!playerName.trim() || !report) return;
    const category=categoryFor(report);
    const entry = {name:playerName.trim().toUpperCase().slice(0,3),date:Date.now(),languageId:selectedLang,
      score:report.score,wpm:report.wpm,accuracy:report.accuracy,category};
    const updated = [...leaderboard,entry];
    setLeaderboard(updated); writeJson(STORAGE_KEY,updated);
    multiplayerService.cleanup();
    setGameState(GameState.LEADERBOARD);
  }
  function categoryLabel(category:string) {
    if (!category) return t.legacy;
    const [m,l,k,manual,method] = category.split('|');
    return [t[m as Mode],m==='school'?stageTitle(Number(l)):levels[l as LessonMode],t[k as Report['input']],manual&&t.shift,method==='native'?t.native:!method?t.legacy:''].filter(Boolean).join(' · ');
  }
  function reviewButton(hits:Report['hits']) {
    const missed=weakKeys(hits);
    return missed.length>0 && <button className="action" onClick={()=>start('review',0,missed)}>{t.review} <bdi>{missed.map(c=>c===' '?'␣':c).join(' ')}</bdi></button>;
  }
  return (<div ref={shell} className={'arcade'+(prefs.contrast?' contrast':'')} dir={isRTL?'rtl':'ltr'}>
    {gameState===GameState.MENU && <main className="lobby" inert={showManual||showMultiplayer}>
      <nav>
        <Picker globe label={t.language} options={interfaces.map(id=>INTERFACE_LANGUAGE_NAMES[id])}
          index={interfaces.indexOf(uiLang)} choose={i=>setUiLang(interfaces[i])}/>
        <small>◆ {ui.offlineCapable}</small>
        <button onClick={()=>setShowManual(true)}>{ui.manual}</button>
        <button onClick={()=>setGameState(GameState.LEADERBOARD)}>★ {ui.leaderboard}</button>
      </nav>
      <div className="hero"><Polar/><Logo/><p>{ui.subtitle}</p></div>
      <div className="quick">
        <button onClick={()=>start('school',Math.max(0,nextStage))}>
          <strong>▶ {nextStage<0?t.graduate:learned.grades?.some(Boolean)?t.continue:t.learn}</strong>
          <span>{layouts[SORTED_LANGUAGES.indexOf(selectedLang)]} · {stageTitle(Math.max(0,nextStage))}</span>
        </button>
        <div className="steps" aria-label={t.school}>
          {t.stages.map((_,i)=><button key={i} title={stageTitle(i)} aria-label={stageTitle(i)}
            className={(learned.grades?.[i]??0)>=goal?'passed':i===nextStage?'up-next':''} onClick={()=>start('school',i)}>
            {(learned.grades?.[i]??0)>=goal?'★':i+1}</button>)}
        </div>
      </div>
      <div className="setup">
        <section>
          <h2><i>01</i>{ui.selectLang}</h2>
          <div className="layouts">
            {SORTED_LANGUAGES.map((id,i)=><button key={id} title={LANGUAGES[id].name} aria-pressed={selectedLang===id}
              onClick={()=>setSelectedLang(id)}><bdi>{layouts[i]}</bdi></button>)}
          </div>
          {!['school','explore','reading','custom'].includes(mode) && <div className="level">{labels.title}
            <Picker label={labels.title} options={LESSON_MODES.map(l=>levels[l])} index={LESSON_MODES.indexOf(lessonMode)}
              choose={i=>setLessonMode(LESSON_MODES[i])}/>
          </div>}
          {mode==='school' && <div className="level">{labels.title}
            <Picker label={labels.title} index={stage} choose={setStage} options={t.stages.map((_,i)=>
              ((learned.grades?.[i]??0)>=goal?'★ ':learned.stages.includes(i)?'✓ ':'')+(i+1)+' · '+stageTitle(i)+(learned.grades?.[i]?' '+learned.grades[i]+'%':''))}/>
          </div>}
          <div className="level">{t.keys}
            <Picker label={t.keys} options={[t.position,t.native]} index={Number(prefs.native)}
              choose={i=>setPrefs({...prefs,native:i===1})}/>
          </div>
        </section>
        <section>
          <h2><i>02</i>{t.mode}</h2>
          <div className="modes">
            {allModes.map((m,i)=><button key={m} aria-pressed={mode===m} onClick={()=>{setMode(m);if(m==='school')setStage(Math.max(0,nextStage));}}>
              <span aria-hidden="true">{glyphs[i]}</span>{t[m]}</button>)}
          </div>
          {custom && <textarea aria-label={t.custom} dir="auto" value={source} placeholder={t.custom} maxLength={2000} onChange={e=>setSource(e.target.value)}/>}
          <p role="status">{mode==='reading'?<bdi>{readings[selectedLang].split('|')[0]}</bdi>:mode==='daily'?today()+' · '+t.tips.ice:
            custom?custom.unsupported.length?t.invalid+' · '+custom.unsupported.join(' '):source.length+' / 2000':
            mode==='school'?t.goal+' ≥ '+goal+'% · '+stageTitle(stage):t.tips[mode]}</p>
          <button className="launch" disabled={!!custom&&(!custom.words.length||!!custom.unsupported.length)} onClick={()=>start()}>▶ {ui.start}</button>
          {multiplayerService.isAvailable && mode==='ice' && <button className="action" onClick={()=>setShowMultiplayer(true)}>{ui.multiplayer}</button>}
        </section>
        <section className="settings">
          <h2><i>03</i>{t.settings}</h2>
          <div className="switches">
            <label><input type="checkbox" checked={showHands} onChange={()=>setShowHands(!showHands)}/><span>{ui.showHands}</span></label>
        {(['sound','shift','large','fade','contrast','save'] as const).map(k=><label key={k}><input type="checkbox" checked={prefs[k]} onChange={()=>{
          setPrefs({...prefs,[k]:!prefs[k]});
        }}/>{t[k]}</label>)}
          </div>
          <div className="level">{t.sound}
            <Picker label={t.sound} options={tones.map(k=>t[k])} index={tones.indexOf(tone)}
              choose={i=>{setTone(tones[i]);setPrefs({...prefs,sound:true});}}/>
          </div>
        </section>
      </div>
      <History learned={learned} progress={progress} lang={uiLang} merge={setProgress}/>
      {Object.keys(learned.hits).length>0 && <div className="history">
        <KeyMap hits={learned.hits} language={language} label={t.map+' · '+language.name}/>
        {reviewButton(learned.hits)}
      </div>}

    </main>}
    {showManual && <Manual uiLanguage={uiLang} onClose={()=>setShowManual(false)}/>}
    {gameState===GameState.PLAYING && <GameEngine options={options} seed={seed} language={language} uiLanguage={uiLang}
      manualShift={prefs.shift} showHands={showHands} onGameOver={finish} onExit={toMenu}/>}
    {gameState===GameState.GAME_OVER && report && <main className="results">
      <div className="hero"><Polar pose="jump"/><h1>{mode==="school"&&mastery===10&&report.accuracy>=goal?t.graduate:newRecord?t.record:ui.sessionComplete}</h1><p>{t[mode]} · {t[report.input]}</p></div>
      <section>
        {mode==='school' && <div className="award" role="status">
          <strong>{report.accuracy>=goal?'★ '+t.praise:t.retry} · {stageTitle(stage)}</strong>
          <span>{t.goal} ≥ {goal}% · ★ {mastery}/10</span>
        </div>}
        <div className="figures">
          {[[ui.score,report.score],[t.accuracy,report.accuracy+'%'],[t.best,report.best],[ui.wpm,report.wpm]].map(([name,value])=>
            <div key={name}>{name}<strong>{value}</strong></div>)}
        </div>
        <div className="actions">
          {mode==='school' && nextStage>=0 && report.accuracy>=goal && <button className="launch" onClick={()=>start('school',nextStage)}>▶ {stageTitle(nextStage)}</button>}
          {reviewButton(report.hits)}
          <button className={mode==='school'&&report.accuracy<goal?'launch':'action'} onClick={()=>start()}>↻ {t.again}</button>
          <button className="action" onClick={toMenu}>{ui.backToMenu}</button>
        </div>
        <KeyMap hits={report.hits} language={language} label={t.map}/>
        <form onSubmit={saveScore}>
          <label>{ui.enterInitials} <input maxLength={3} value={playerName} onChange={e=>setPlayerName(e.target.value)} autoComplete="off"/></label>
          <button className="action" disabled={!playerName.trim()}>{ui.save}</button>
        </form>
      </section>
    </main>}
    {gameState===GameState.LEADERBOARD && <Leaderboard entries={leaderboard} currentLanguage={selectedLang}
      uiLanguage={uiLang} onClose={toMenu} categoryLabel={categoryLabel}/>}
       {/* Multiplayer Connection Dialog */}
       {showMultiplayer && (
         <Suspense fallback={null}>
           <MultiplayerDialog
             uiLanguage={uiLang}
             language={selectedLang}
             lessonMode={lessonMode}
             playerName={mpName}
             initialRoomId={pendingRoom}
             onPlayerNameChange={setMpName}
             onClose={() => {
               setShowMultiplayer(false);
               setPendingRoom(undefined);
               multiplayerService.cleanup();
             }}
             onMatchStart={handleMatchStart}
           />
         </Suspense>
       )}
     </div>
  );
};

export default App;
