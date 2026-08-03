import React, { useState, useEffect } from 'react';
import { GameState, Language, LanguageConfig, LeaderboardEntry, InterfaceLanguage } from './types';
import { LANGUAGES, SORTED_LANGUAGES, UI_STRINGS } from './constants';
import GameEngine from './components/GameEngine';
import Leaderboard from './components/Leaderboard';
import Manual from './components/Manual';
import PenkoMascot from './components/PenkoMascot';
import MultiplayerDialog from './components/MultiplayerDialog';
import { multiplayerService } from './services/multiplayerService';

const STORAGE_KEY = 'penko_leaderboard';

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

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>(GameState.MENU);
  const [selectedLang, setSelectedLang] = useState<Language>(Language.ENGLISH);
  const [uiLang, setUiLang] = useState<InterfaceLanguage>(InterfaceLanguage.ENGLISH);
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);

  const [stats, setStats] = useState({ score: 0, wpm: 0 });
  const [showHands, setShowHands] = useState(true);
  const [lessonMode, setLessonMode] = useState<'all' | 'home' | 'no-shift'>('all');

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [playerName, setPlayerName] = useState('');
  const [showMultiplayer, setShowMultiplayer] = useState(false);

  const ui = UI_STRINGS[uiLang];

  // Load leaderboard on mount
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setLeaderboard(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load leaderboard");
      }
    }
  }, []);

  const saveScore = () => {
    if (!playerName) return;
    
    const newEntry: LeaderboardEntry = {
      name: playerName.toUpperCase().slice(0, 3), // Arcade style 3 letters
      score: stats.score,
      wpm: stats.wpm,
      date: Date.now(),
      languageId: selectedLang
    };

    const updated = [...leaderboard, newEntry];
    setLeaderboard(updated);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    setGameState(GameState.LEADERBOARD);
  };

  const startGame = () => {
      setPlayerName('');
      setGameState(GameState.PLAYING);
  };
  
  const handleGameOver = (score: number, wpm: number) => {
    setStats({ score, wpm });
    setGameState(GameState.GAME_OVER);
  };

  const toMenu = () => {
    setGameState(GameState.MENU);
    multiplayerService.cleanup();
  };

  const handleJoinSession = (roomId: string) => {
    setShowMultiplayer(false);
    setGameState(GameState.PLAYING);
  };

  return (
    <div className="h-full bg-slate-900 text-cyan-400 font-mono flex flex-col relative z-10 overflow-hidden">
      
      {/* Top Bar for UI Language (Only show on MENU) */}
      {gameState === GameState.MENU && (
        <div className="absolute top-4 right-4 z-50">
           <div className="relative">
             <button
               onClick={() => setLangDropdownOpen(!langDropdownOpen)}
               className="flex items-center gap-2 px-3 py-2 bg-slate-800/90 border border-cyan-500/50 rounded text-xs font-bold text-cyan-300 hover:bg-slate-700 hover:border-cyan-400 transition-all shadow-[2px_2px_0_rgba(0,0,0,0.5)]"
             >
               <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" />
               </svg>
               <span className="tracking-wide">{INTERFACE_LANGUAGE_NAMES[uiLang]}</span>
               <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" />
               </svg>
             </button>

             {/* Dropdown Menu */}
             {langDropdownOpen && (
               <div className="absolute right-0 mt-2 w-44 bg-slate-800 border border-cyan-500/50 rounded shadow-[4px_4px_0_rgba(0,0,0,0.5)] overflow-hidden max-h-80 overflow-y-auto custom-scrollbar">
                 {Object.values(InterfaceLanguage).map((lang) => (
                   <button
                     key={lang}
                     onClick={() => {
                       setUiLang(lang);
                       setLangDropdownOpen(false);
                     }}
                     className={`w-full text-left px-3 py-2 text-sm font-medium transition-colors ${
                       uiLang === lang
                         ? 'bg-cyan-600 text-white'
                         : 'text-cyan-300 hover:bg-slate-700 hover:text-cyan-100'
                     }`}
                   >
                     {INTERFACE_LANGUAGE_NAMES[lang]}
                   </button>
                 ))}
               </div>
             )}
           </div>
        </div>
      )}

      {/* Manual Overlay (handled independently) */}
      {gameState === GameState.MANUAL && (
        <Manual uiLanguage={uiLang} onClose={toMenu} />
      )}

      {/* Main Content Switch */}
      {gameState === GameState.PLAYING ? (
        <GameEngine 
          language={LANGUAGES[selectedLang]} 
          showHands={showHands}
          uiLanguage={uiLang}
          lessonMode={lessonMode}
          onGameOver={handleGameOver}
          onExit={toMenu}
        />
      ) : (
        /* Scrollable Container for Non-Game Views */
        <div className="flex-1 overflow-y-auto overflow-x-hidden w-full">
           <div className="min-h-full flex flex-col">
              
              {/* MENU VIEW */}
              {gameState === GameState.MENU && (
                <div className="flex-1 flex flex-col items-center justify-center p-6 space-y-6 md:space-y-10 min-h-full">
                  
                  {/* Logo Section */}
                  <div className="text-center flex flex-col items-center animate-mascot-idle mt-8 md:mt-0 relative">
                     <div className="mb-4 drop-shadow-[0_0_15px_rgba(34,211,238,0.3)] bg-slate-900/60 p-2 rounded-2xl border border-cyan-500/20">
                        <PenkoMascot pose="idle" size={96} />
                     </div>
                     <h1 className="text-5xl md:text-7xl font-retro text-transparent bg-clip-text bg-gradient-to-b from-cyan-200 to-cyan-600 glow-text mb-2 tracking-tight">
                      PENKO TYPING
                     </h1>
                     <p className="text-xl md:text-2xl text-cyan-400/80 font-vt323 tracking-widest uppercase">
                       {ui.subtitle}
                     </p>
                  </div>

                  <div className="w-full max-w-4xl space-y-6">
                    {/* Arcade-Style Language Selector */}
                    <div className="glass-panel p-6 shadow-[0_0_30px_rgba(34,211,238,0.15)] rounded-2xl border border-cyan-500/20">
                      <h2 className="text-center text-lg md:text-xl font-retro text-amber-400 uppercase mb-6 tracking-widest animate-pulse">
                        {ui.selectLang}
                      </h2>

                      {/* Compact Grid */}
                      <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 mb-4">
                        {SORTED_LANGUAGES.map((key) => {
                          const lang = LANGUAGES[key];
                          const isSelected = selectedLang === lang.id;

                          return (
                            <button
                              key={lang.id}
                              onClick={() => setSelectedLang(lang.id)}
                              className={`relative aspect-square p-2 border-2 transition-all duration-250 rounded-xl flex flex-col items-center justify-center
                                ${isSelected
                                  ? 'bg-gradient-to-br from-cyan-400 to-cyan-600 border-amber-400 text-slate-950 shadow-[0_0_18px_rgba(34,211,238,0.6)] scale-105 font-bold'
                                  : 'bg-slate-950/60 border-slate-800 text-cyan-300 hover:border-cyan-500 hover:bg-slate-900/80 hover:text-white'
                                }`}
                            >
                              {/* Script Sample - Large */}
                              <div className={`text-3xl md:text-4xl mb-1 font-vt323 ${isSelected ? 'text-slate-950 font-bold' : 'text-cyan-200 drop-shadow-[0_0_4px_rgba(34,211,238,0.3)]'}`}>
                                {lang.mappings[0]?.char || 'A'}
                              </div>

                              {/* Language Code - Small */}
                              <div className={`text-[9px] font-retro tracking-wider ${isSelected ? 'text-slate-950' : 'text-slate-500'}`}>
                                {lang.id.slice(0, 3)}
                              </div>

                              {/* Selection Indicator */}
                              {isSelected && (
                                <div className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-amber-400 rounded-full animate-ping"></div>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Selected Language Name Display */}
                      <div className="text-center py-3 bg-slate-950/80 border border-cyan-500/20 rounded-xl">
                        <div className="font-retro text-amber-400 text-sm uppercase tracking-widest animate-pulse">
                          ▶ {LANGUAGES[selectedLang].name} ◀
                        </div>
                      </div>
                    </div>

                    {/* Selected Language Info & Controls */}
                    <div className="glass-panel p-6 rounded-2xl border border-cyan-500/20 shadow-[0_8px_32px_0_rgba(0,0,0,0.3)]">
                      {/* Language Description */}
                      <div className="p-4 bg-slate-950/40 border border-cyan-500/10 rounded-xl text-center mb-6">
                        <p className="text-xl text-slate-200 font-vt323 mb-3 leading-relaxed">
                          {LANGUAGES[selectedLang].description}
                        </p>
                        <div className="flex flex-wrap gap-2.5 justify-center opacity-95 mt-3">
                           {LANGUAGES[selectedLang].mappings.slice(0, 8).map(m => (
                             <span key={m.code} className="bg-slate-900/80 border border-cyan-500/10 px-3 py-1 text-sm text-cyan-300 font-mono rounded-lg shadow-sm">{m.char}</span>
                           ))}
                           <span className="text-slate-500 px-2 py-1 font-retro text-[9px] flex items-center">...</span>
                        </div>
                      </div>

                      {/* Hand Toggle */}
                      <div className="flex items-center justify-between bg-slate-950/40 p-4 rounded-xl border border-cyan-500/10 cursor-pointer hover:bg-slate-900/60 transition duration-200 mb-6" onClick={() => setShowHands(!showHands)}>
                         <span className="text-cyan-300 font-retro text-xs uppercase tracking-wider">{ui.showHands}</span>
                         <div className={`w-12 h-6 rounded-full p-1 transition-colors duration-200 ${showHands ? 'bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.5)]' : 'bg-slate-700'}`}>
                            <div className={`w-4 h-4 bg-slate-950 rounded-full shadow-md transform transition-transform duration-200 ${showHands ? 'translate-x-6' : 'translate-x-0'}`}></div>
                         </div>
                      </div>

                      {/* Lesson Level Selector */}
                      <div className="bg-slate-950/40 p-4 rounded-xl border border-cyan-500/10 mb-6">
                         <div className="text-cyan-300 font-retro text-xs uppercase tracking-wider mb-3">
                            {LEVEL_LABELS[uiLang]?.title || "LESSON LEVEL"}
                         </div>
                         <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                           <button
                             onClick={() => setLessonMode('home')}
                             className={`px-3 py-2 text-xs font-vt323 tracking-wide border rounded-lg transition-all ${
                               lessonMode === 'home'
                                 ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold shadow-[0_0_8px_rgba(34,211,238,0.4)]'
                                 : 'bg-slate-900 border-slate-750 text-slate-400 hover:text-cyan-300 hover:border-cyan-500/50'
                             }`}
                           >
                             {LEVEL_LABELS[uiLang]?.home || "Level 1: Home Row"}
                           </button>
                           <button
                             onClick={() => setLessonMode('no-shift')}
                             className={`px-3 py-2 text-xs font-vt323 tracking-wide border rounded-lg transition-all ${
                               lessonMode === 'no-shift'
                                 ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold shadow-[0_0_8px_rgba(34,211,238,0.4)]'
                                 : 'bg-slate-900 border-slate-750 text-slate-400 hover:text-cyan-300 hover:border-cyan-500/50'
                             }`}
                           >
                             {LEVEL_LABELS[uiLang]?.noShift || "Level 2: Basic"}
                           </button>
                           <button
                             onClick={() => setLessonMode('all')}
                             className={`px-3 py-2 text-xs font-vt323 tracking-wide border rounded-lg transition-all ${
                               lessonMode === 'all'
                                 ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold shadow-[0_0_8px_rgba(34,211,238,0.4)]'
                                 : 'bg-slate-900 border-slate-750 text-slate-400 hover:text-cyan-300 hover:border-cyan-500/50'
                             }`}
                           >
                             {LEVEL_LABELS[uiLang]?.all || "Level 3: Full"}
                           </button>
                         </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex gap-3">
                         <button
                            onClick={startGame}
                            className="flex-1 py-4 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-retro text-lg shadow-[0_4px_12px_rgba(245,158,11,0.2)] hover:shadow-[0_4px_20px_rgba(245,158,11,0.4)] transform active:scale-98 transition-all rounded-xl"
                          >
                            {ui.start}
                          </button>
                          <button
                            onClick={() => setShowMultiplayer(true)}
                            className="px-6 py-4 bg-slate-800 hover:bg-slate-700 text-amber-400 border border-amber-500/20 font-retro text-lg shadow-lg transform active:scale-98 transition-all rounded-xl"
                            title="Multiplayer Duel"
                          >
                            ⚔️
                          </button>
                          <button
                            onClick={() => setGameState(GameState.LEADERBOARD)}
                            className="px-6 py-4 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/30 font-retro text-lg shadow-lg transform active:scale-98 transition-all rounded-xl"
                            title="Leaderboard"
                          >
                            🏆
                          </button>
                      </div>
                    </div>
                  </div>
                  
                  <div className="text-xs text-slate-500 text-center flex gap-4 items-center pb-6">
                     <span>{ui.offlineCapable}</span> 
                     <span>•</span> 
                     <button onClick={() => setGameState(GameState.MANUAL)} className="underline hover:text-cyan-400 font-retro text-[9px] tracking-wider uppercase transition">
                        {ui.manual}
                     </button>
                  </div>
                </div>
              )}

              {/* GAME OVER VIEW */}
              {gameState === GameState.GAME_OVER && (
                <div className="flex-1 flex flex-col items-center justify-center bg-slate-900/95 p-6 md:p-8 text-center z-50 min-h-full">

                  {/* Title */}
                  <h2 className="text-4xl md:text-6xl font-retro text-cyan-400 glow-text mb-12">
                    {ui.sessionComplete}
                  </h2>

                  {/* Stats Panel */}
                  <div className="w-full max-w-2xl bg-slate-800 border-4 border-cyan-600 shadow-[8px_8px_0_rgba(0,0,0,0.5)] p-8 mb-8">
                    <div className="grid grid-cols-2 gap-8 mb-8">
                      <div className="bg-slate-900/50 p-6 border-2 border-amber-500/50 rounded">
                        <p className="text-slate-400 text-sm font-vt323 uppercase mb-2">{ui.score}</p>
                        <p className="text-5xl md:text-6xl text-amber-400 font-retro">{stats.score}</p>
                      </div>
                      <div className="bg-slate-900/50 p-6 border-2 border-cyan-500/50 rounded">
                        <p className="text-slate-400 text-sm font-vt323 uppercase mb-2">{ui.wpm}</p>
                        <p className="text-5xl md:text-6xl text-cyan-400 font-retro">{stats.wpm}</p>
                      </div>
                    </div>

                    {/* Initials Input */}
                    <div className="border-t-2 border-slate-700 pt-6">
                       <p className="text-cyan-300 font-vt323 text-lg uppercase mb-4 tracking-wider">{ui.enterInitials}</p>
                       <input
                         autoFocus
                         maxLength={3}
                         value={playerName}
                         onChange={(e) => setPlayerName(e.target.value.toUpperCase())}
                         className="bg-black text-amber-400 font-retro text-3xl text-center w-56 px-6 py-4 tracking-[0.3em] border-4 border-amber-600 focus:outline-none focus:border-amber-400 focus:shadow-[0_0_20px_rgba(251,191,36,0.4)] transition-all"
                         placeholder="___"
                       />
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap gap-4 justify-center">
                    <button
                      onClick={saveScore}
                      disabled={!playerName}
                      className="px-8 py-3 bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-500 text-slate-900 font-retro text-lg shadow-[4px_4px_0_rgba(0,0,0,0.8)] active:translate-y-1 active:shadow-none disabled:active:translate-y-0 disabled:active:shadow-[4px_4px_0_rgba(0,0,0,0.8)] transition-all"
                    >
                      {ui.save}
                    </button>
                    <button
                      onClick={startGame}
                      className="px-8 py-3 bg-slate-700 hover:bg-slate-600 text-white font-retro text-lg shadow-[4px_4px_0_rgba(0,0,0,0.8)] active:translate-y-1 active:shadow-none transition-all"
                    >
                      {ui.skip}
                    </button>
                    <button
                      onClick={toMenu}
                      className="px-8 py-3 border-2 border-slate-600 text-slate-400 hover:text-white hover:border-slate-500 font-retro text-lg shadow-[4px_4px_0_rgba(0,0,0,0.5)] active:translate-y-1 active:shadow-none transition-all"
                    >
                      {ui.backToMenu}
                    </button>
                  </div>
                </div>
              )}

              {/* LEADERBOARD VIEW */}
              {gameState === GameState.LEADERBOARD && (
                <Leaderboard 
                  entries={leaderboard} 
                  currentLanguage={selectedLang} 
                  onClose={toMenu} 
                />
              )}
            </div>
         </div>
       )}

       {/* Multiplayer Connection Dialog */}
       {showMultiplayer && (
         <MultiplayerDialog
           uiLanguage={uiLang}
           playerName={playerName}
           onClose={() => {
             setShowMultiplayer(false);
             multiplayerService.cleanup();
           }}
           onJoinSession={handleJoinSession}
         />
       )}
     </div>
  );
};

export default App;