
import React, { useEffect, useState, useRef } from 'react';
import { LanguageConfig, WordObject, Language, InterfaceLanguage } from '../types';
import { decomposeHangul, UI_STRINGS } from '../constants';
import VirtualKeyboard from './VirtualKeyboard';
import { isModifierKey } from '../utils/keyboard';
import { PenkoMascot } from './PenkoMascot';
import { audioService } from '../services/audioService';
import { multiplayerService, MultiplayerPlayer } from '../services/multiplayerService';

interface GameEngineProps {
  language: LanguageConfig;
  showHands: boolean;
  uiLanguage: InterfaceLanguage;
  lessonMode: 'all' | 'home' | 'no-shift';
  onGameOver: (score: number, wpm: number) => void;
  onExit: () => void;
}

const GameEngine: React.FC<GameEngineProps> = ({ language, showHands, uiLanguage, lessonMode, onGameOver, onExit }) => {
  const [words, setWords] = useState<WordObject[]>([]);
  const [score, setScore] = useState(0);
  const [typedChars, setTypedChars] = useState(0);
  const [startTime, setStartTime] = useState<number | null>(null);
  
  // Game state
  const [activeCode, setActiveCode] = useState<string | null>(null);
  const [needsShift, setNeedsShift] = useState(false);
  const [lastPressed, setLastPressed] = useState<string | null>(null);
  const [mascotPose, setMascotPose] = useState<'idle' | 'talk' | 'hurt' | 'jump' | 'walk' | 'walk_right' | 'jump_right'>('idle');
  const [multiplayers, setMultiplayers] = useState<MultiplayerPlayer[]>([]);
  
  // Track multiplayer presence updates
  useEffect(() => {
    const session = multiplayerService.getSession();
    if (session) {
      const listener = () => {
        const states = Array.from(session.awareness.getStates().entries());
        const list = states
          .map(([clientId, state]: [number, any]) => {
            if (state && state.user) {
              return {
                id: clientId,
                name: state.user.name,
                progress: state.user.progress || 0,
                wpm: state.user.wpm || 0,
                score: state.user.score || 0,
                isFinished: state.user.isFinished || false,
                color: state.user.color || '#06b6d4'
              };
            }
            return null;
          })
          .filter((p): p is MultiplayerPlayer => p !== null);
        setMultiplayers(list);
      };
      session.awareness.on('change', listener);
      listener();
      return () => session.awareness.off('change', listener);
    }
  }, []);

  // Sync local typing updates to remote peers
  const activeWordIndex = words.findIndex(w => !w.isCompleted);
  const safeActiveIndex = activeWordIndex === -1 ? words.length : activeWordIndex;

  useEffect(() => {
    if (multiplayerService.getSession()) {
      const progressPercent = words.length > 0 ? Math.min(100, Math.round((safeActiveIndex / words.length) * 100)) : 0;
      const elapsed = startTime ? (Date.now() - startTime) / 60000 : 0;
      const currentWpm = elapsed > 0 ? Math.round((typedChars / 5) / elapsed) : 0;
      multiplayerService.updateLocalProgress(
        progressPercent,
        currentWpm,
        score,
        safeActiveIndex === words.length
      );
    }
  }, [safeActiveIndex, typedChars, score, startTime, words.length]);

  // Ref for focus and input capture
  const inputRef = useRef<HTMLInputElement>(null);

  const ui = UI_STRINGS[uiLanguage];

  // Initialize words
  useEffect(() => {
    // Determine allowed keys
    const allowedCodes = lessonMode === 'home' 
      ? ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote']
      : null;

    // Filter characters
    const isCharAllowed = (char: string) => {
      if (char === ' ') return true;
      
      const mapping = language.mappings.find(m => m.char === char || m.shiftChar === char);
      if (!mapping) return true; // Accept default characters if not mapped

      // Home row filter
      if (allowedCodes && !allowedCodes.includes(mapping.code)) {
        return false;
      }

      // No shift filter
      if (lessonMode === 'no-shift' && mapping.shiftChar === char) {
        return false;
      }

      return true;
    };

    // Filter sample words list
    let filteredList = language.sampleWords.filter(word => {
      const decomp = language.id === Language.KOREAN ? decomposeHangul(word) : word;
      return [...decomp].every(isCharAllowed);
    });

    // Fallback: If no vocabulary matches the filter, generate dynamic typing drills!
    const availableChars = language.mappings
      .filter(m => {
        const primaryAllowed = m.char ? isCharAllowed(m.char) : false;
        const shiftAllowed = m.shiftChar ? isCharAllowed(m.shiftChar) : false;
        return primaryAllowed || shiftAllowed;
      })
      .map(m => {
        if (m.char && isCharAllowed(m.char)) return m.char;
        return m.shiftChar || '';
      })
      .filter(c => c !== '');

    const generateDrillWord = (index: number) => {
      if (availableChars.length === 0) return 'penko';
      
      // Rhythm drills for home-row practice
      if (lessonMode === 'home') {
        const patterns = [
          ['f', 'j', 'd', 'k', 's', 'l', 'a', ';'],
          ['f', 'f', 'j', 'j', 'd', 'd', 'k', 'k'],
          ['d', 'k', 's', 'l', 'a', ';', 'f', 'j'],
          ['a', 's', 'd', 'f'],
          ['j', 'k', 'l', ';'],
          ['f', 'd', 's', 'a'],
          [';', 'l', 'k', 'j'],
          ['s', 'a', 'l', 'a', 'd'],
          ['g', 'l', 'a', 's', 's'],
          ['f', 'l', 'a', 's', 'k'],
          ['a', 's', 'h'],
          ['a', 's', 'k'],
          ['g', 'l', 'a', 'd'],
          ['f', 'a', 'l', 'l'],
          ['a', 'd', 'd'],
          ['s', 'a', 'd'],
          ['h', 'a', 's'],
          ['l', 'a', 'd'],
          ['d', 'a', 's', 'h']
        ];
        
        const pattern = patterns[index % patterns.length];
        return pattern.map(qwertyChar => {
          const mapping = language.mappings.find(m => m.label.toLowerCase() === qwertyChar || m.char === qwertyChar);
          return mapping ? mapping.char : qwertyChar;
        }).join('');
      }

      const len = Math.floor(Math.random() * 3) + 3; // 3-5 chars
      return Array(len).fill(null).map(() => availableChars[Math.floor(Math.random() * availableChars.length)]).join('');
    };

    const sessionWords = Array(30).fill(null).map((_, i) => {
      let originalText = '';
      if (filteredList.length > 0 && Math.random() > 0.4) {
        // Mix vocabulary words and key drills if vocab exists
        originalText = filteredList[Math.floor(Math.random() * filteredList.length)];
      } else {
        originalText = generateDrillWord(i);
      }

      // For Korean, decompose into Jamo
      const textToType = language.id === Language.KOREAN ? decomposeHangul(originalText) : originalText;

      return {
        id: `w-${i}`,
        text: textToType,
        display: originalText,
        typed: '',
        isCompleted: false,
        isError: false,
        isSuccess: false
      };
    });

    setWords(sessionWords);
    inputRef.current?.focus();
    // Reset state on language/lesson changes
    setScore(0);
    setTypedChars(0);
    setStartTime(null);
  }, [language, lessonMode]);

  // Check for Game Over condition
  useEffect(() => {
    if (words.length > 0 && words.every(w => w.isCompleted)) {
       const durationMin = (Date.now() - (startTime || Date.now())) / 60000;
       const wpm = Math.round((typedChars / 5) / (durationMin || 1));
       // Small delay to let the user see the last success
       setTimeout(() => {
         onGameOver(score, wpm);
       }, 500);
    }
  }, [words, startTime, typedChars, score, onGameOver]);

  // Determine current active character and visual hints
  useEffect(() => {
    const currentWord = words.find(w => !w.isCompleted);
    if (currentWord) {
      const nextChar = currentWord.text[currentWord.typed.length];
      
      // Find the key code for this char
      // 1. Exact match (lowercase/base)
      let mapping = language.mappings.find(m => m.char === nextChar);
      let shiftRequired = false;

      // 2. Shift match (uppercase/symbol)
      if (!mapping) {
        mapping = language.mappings.find(m => m.shiftChar === nextChar);
        if (mapping) shiftRequired = true;
      }
      
      // 3. Space
      if (!mapping && nextChar === ' ') {
         setActiveCode('Space');
         setNeedsShift(false);
      } else {
         setActiveCode(mapping ? mapping.code : null);
         setNeedsShift(shiftRequired);
      }

    } else {
      setActiveCode(null);
      setNeedsShift(false);
    }
  }, [words, language]);

  // Timer for WPM
  useEffect(() => {
    if (!startTime && typedChars > 0) {
      setStartTime(Date.now());
    }
  }, [typedChars, startTime]);

  // Unified input processing logic
  const processInput = (code: string, key: string | null, isShift: boolean, isVirtualTap: boolean = false) => {
    // Guard both physical keys and virtual taps before any sound or scoring.
    if (isModifierKey(code, key)) {
      setLastPressed(code || key);
      setTimeout(() => setLastPressed(null), 200);
      return;
    }
    
    // Play normal switch click sound
    audioService.playKey();

    // Visual feedback
    setLastPressed(code);
    setTimeout(() => setLastPressed(null), 150);

    setWords(prev => {
      const newWords = [...prev];
      const activeIndex = newWords.findIndex(w => !w.isCompleted);
      
      if (activeIndex === -1) {
        return prev;
      }

      const activeWord = newWords[activeIndex];
      const nextCharNeeded = activeWord.text[activeWord.typed.length];
      
      let isCorrect = false;

      // Logic Split:
      // 1. Physical Keyboard: We check 'key' (the character produced) first for direct match
      // 2. If no direct match, fall back to positional checks for learning/virtual taps

      // Direct character match (Physical Keyboard with correct layout)
      if (!isVirtualTap && key === nextCharNeeded) {
        isCorrect = true;
      }
      // Positional/Simulation Logic (for virtual taps or learning mode)
      else {
        // Determine what the target CODE should be
        let targetMapping = language.mappings.find(m => m.char === nextCharNeeded);
        let requiresShift = false;

        if (!targetMapping) {
            targetMapping = language.mappings.find(m => m.shiftChar === nextCharNeeded);
            requiresShift = true;
        }

        // Special case for Space
        if (nextCharNeeded === ' ' && code === 'Space') {
           isCorrect = true;
        }
        // Check Mapping
        else if (targetMapping && code === targetMapping.code) {
           // If it's a virtual tap, we accept the correct KEY POSITION regardless of shift state
           // This provides a better mobile experience (tactile memory)
           if (isVirtualTap) {
             isCorrect = true;
           } else {
             // Physical keyboard must respect shift
             if (requiresShift && isShift) isCorrect = true;
             else if (!requiresShift && !isShift) isCorrect = true;
           }
        }
      }
      
      if (isCorrect) {
        // Correct Hit - advance to next letter
        const newTyped = activeWord.typed + nextCharNeeded;
        const isWordComplete = newTyped === activeWord.text;

        if (isWordComplete) {
          audioService.playSuccess();
        }

        // Create new object instead of mutating
        newWords[activeIndex] = {
          ...activeWord,
          typed: newTyped,
          isCompleted: isWordComplete,
          isError: false,
          isSuccess: true
        };

        setTypedChars(c => c + 1);
        setScore(s => s + 10 + (isWordComplete ? 50 : 0));
        setMascotPose('talk');

        // Clear green flash and reset pose after 300ms
        setTimeout(() => {
          setMascotPose(prev => prev === 'talk' ? 'idle' : prev);
          setWords(prev => {
            const updated = [...prev];
            const idx = updated.findIndex(w => w.id === activeWord.id);
            if (idx !== -1 && updated[idx]) {
              updated[idx] = { ...updated[idx], isSuccess: false };
            }
            return updated;
          });
        }, 300);

      } else {
        // Play error buzzer
        audioService.playError();

        // Mistake - don't advance
        // Create new object instead of mutating
        newWords[activeIndex] = {
          ...activeWord,
          isError: true,
          isSuccess: false
        };

        setScore(s => Math.max(0, s - 5));
        setMascotPose('hurt');

        // Clear red shake and reset pose after 600ms
        setTimeout(() => {
          setMascotPose(prev => prev === 'hurt' ? 'idle' : prev);
          setWords(prev => {
            const updated = [...prev];
            const idx = updated.findIndex(w => w.id === activeWord.id);
            if (idx !== -1 && updated[idx]) {
              updated[idx] = { ...updated[idx], isError: false };
            }
            return updated;
          });
        }, 500);
      }

      return newWords;
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    processInput(e.code, e.key, e.shiftKey, false);
  };

  const handleVirtualTap = (code: string) => {
    // For virtual taps, key char is null (we rely on code match), shift is ignored/auto-handled
    processInput(code, null, false, true);
  };

  const handleContainerClick = (e: React.MouseEvent) => {
    // Only focus input if we didn't click on a virtual key (which stops propagation)
    // This allows virtual keyboard use on mobile without popping up OS keyboard
    inputRef.current?.focus();
  };
  
  const cardWidth = 280; 
  const cardMargin = 40; 
  const totalCardWidth = cardWidth + cardMargin;
  const centerOffset = `calc(50vw - ${cardWidth/2}px - ${safeActiveIndex * totalCardWidth}px)`;

  return (
    <div className="flex flex-col h-full w-full bg-[#05070d] overflow-hidden relative" onClick={handleContainerClick}>
      
      <input 
        ref={inputRef}
        className="opacity-0 absolute top-0 left-0 h-0 w-0"
        onKeyDown={handleKeyDown}
        autoFocus
        autoComplete="off"
        inputMode="none"
        onBlur={(e) => setTimeout(() => e.target.focus(), 10)}
      />

      {/* Screen Vignette Red Error Flash */}
      <div className={`absolute inset-0 pointer-events-none z-50 transition-all duration-150 ${
        words.some(w => w.isError) 
          ? 'shadow-[inset_0_0_60px_rgba(239,68,68,0.4)] border border-red-500/30' 
          : 'shadow-none'
      }`} />

      {/* Main Game Area */}
      <div className="flex-1 relative flex flex-col justify-center overflow-hidden bg-[url('https://www.transparenttextures.com/patterns/dark-matter.png')]">
        
        {/* Retro Grid Background */}
        <div className="absolute inset-0 opacity-10 pointer-events-none" 
             style={{ 
               backgroundImage: 'linear-gradient(to right, #22d3ee 1px, transparent 1px), linear-gradient(to bottom, #22d3ee 1px, transparent 1px)', 
               backgroundSize: '60px 60px',
               transform: 'perspective(400px) rotateX(15deg) scale(1.1)'
             }}>
        </div>

        {/* Floor Line */}
        <div className="absolute top-[68%] left-0 right-0 h-0.5 bg-cyan-500/20 shadow-[0_0_15px_rgba(34,211,238,0.3)] z-0"></div>

        {/* 🎛️ Unified Arcade Bezel (Center Dashboard) */}
        <div className="absolute top-8 left-1/2 -translate-x-1/2 w-full max-w-2xl px-4 z-40">
          <div className="glass-panel p-4 rounded-2xl flex items-center justify-between shadow-[0_0_30px_rgba(34,211,238,0.15)] border border-cyan-500/20">
            {/* Mascot Sidecar */}
            <div className="flex items-center gap-3.5">
              <div className="bg-slate-950/60 p-1.5 rounded-xl border border-cyan-500/20 drop-shadow-[0_4px_8px_rgba(34,211,238,0.25)]">
                <PenkoMascot pose={mascotPose} size={56} />
              </div>
              <div className="flex flex-col">
                <span className="text-[9px] font-retro text-cyan-400 animate-pulse uppercase tracking-wider">PENKO RACER</span>
                <span className="text-white font-vt323 text-lg font-bold">{language.name}</span>
              </div>
            </div>

            {/* Stats Dashboard */}
            <div className="flex items-center gap-6 md:gap-8">
              <div className="text-center">
                <div className="text-[9px] font-retro text-slate-500 uppercase">{ui.score}</div>
                <div className="text-2xl font-vt323 font-bold text-amber-400 drop-shadow-[0_0_5px_rgba(251,191,36,0.5)]">{score}</div>
              </div>
              <div className="text-center">
                <div className="text-[9px] font-retro text-slate-500 uppercase">{ui.wpm}</div>
                <div className="text-2xl font-vt323 font-bold text-cyan-400 drop-shadow-[0_0_5px_rgba(34,211,238,0.5)]">
                  {startTime ? Math.round((typedChars / 5) / ((Date.now() - startTime) / 60000)) : 0}
                </div>
              </div>
            </div>

            {/* Beveled Exit Button */}
            <button 
              onClick={onExit}
              className="px-4 py-1.5 bg-red-950/40 border border-red-500/30 hover:bg-red-900 hover:text-white text-red-300 font-retro text-[9px] rounded-lg transition-all transform active:scale-95"
            >
              {ui.quit}
            </button>
          </div>
        </div>

        {/* Word Track */}
        <div className="absolute top-[68%] -translate-y-[90%] left-0 flex items-end transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] will-change-transform h-48"
             style={{ transform: `translateX(${centerOffset})` }}>
           
           {words.map((word, idx) => {
             const isActive = idx === activeWordIndex;
             const isDone = idx < activeWordIndex;

             return (
               <div key={word.id} 
                    className={`
                      relative flex-shrink-0 mx-[20px] transition-all duration-300 flex flex-col justify-end w-[280px]
                      ${isActive ? 'z-10' : 'opacity-30 grayscale blur-[2px]'}
                      ${isDone ? 'opacity-0 scale-90 translate-y-4 pointer-events-none' : ''} 
                    `}
               >
                 {/* Floating Target Hint (Attached to Card) */}
                 {isActive && (
                    <div className="absolute -top-16 left-0 right-0 flex justify-center animate-bounce-slow z-30">
                         <div className="bg-amber-500 text-slate-950 px-3.5 py-1 rounded-full font-retro text-[9px] border border-amber-400 shadow-md">
                            TYPE: {word.text[word.typed.length] === ' ' ? 'SPACE' : word.text[word.typed.length]}
                         </div>
                    </div>
                 )}

                 <div className={`
                    h-36 rounded-2xl border flex flex-col items-center justify-center p-4
                    transition-all duration-200
                    ${word.isSuccess ? '!border-green-400 !bg-green-950/20 !shadow-[0_0_30px_rgba(34,197,94,0.3)] animate-success' :
                      word.isError ? '!border-red-500 !bg-red-950/30 !shadow-[0_0_30px_rgba(239,68,68,0.3)] animate-[shake_0.4s_ease-in-out]' :
                      isActive ? 'bg-slate-900/60 border-cyan-500/30 shadow-[0_0_30px_rgba(34,211,238,0.15)]' : 'bg-slate-950/40 border-slate-900'}
                  `}>
                    {/* Main Text */}
                    <div className="text-4xl font-bold font-mono tracking-wider text-center leading-none mb-2" dir={language.isRTL ? "rtl" : "ltr"}>
                        <span className="text-cyan-400 drop-shadow-[0_0_5px_rgba(34,211,238,0.5)]">{word.typed}</span>
                        <span className={`inline-block border-b-2 min-w-[20px] ${word.isError ? "text-red-400 border-red-500 animate-pulse" : "text-white border-amber-400 bg-white/10 rounded px-1"}`}>
                            {word.text.slice(word.typed.length, word.typed.length + 1)}
                        </span>
                        <span className="text-slate-500">
                            {word.text.slice(word.typed.length + 1)}
                        </span>
                    </div>

                    {/* Subtext */}
                    {language.id === Language.KOREAN && (
                       <div className="text-sm text-slate-400 font-retro mt-2">
                          {word.display}
                       </div>
                    )}
                 </div>
               </div>
             );
           })}
        </div>
      </div>

      {/* Opponent Progress Tracks in Multiplayer */}
      {multiplayers.length > 1 && (
        <div className="flex-none bg-slate-950/60 border-t border-cyan-500/10 px-6 py-3 w-full flex flex-col gap-2 z-30 relative backdrop-blur-md">
           <div className="text-[9px] font-retro text-cyan-400/80 uppercase tracking-widest mb-1 text-center md:text-left">LIVE RACERS</div>
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
             {multiplayers.map(p => {
               const isLocal = p.id === multiplayerService.getSession()?.provider.awareness.clientID;
               return (
                 <div key={p.id} className={`flex items-center justify-between p-2 rounded-xl border ${isLocal ? 'border-cyan-500/25 bg-cyan-950/20' : 'border-slate-800 bg-slate-950/40'}`}>
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                      <span className="font-retro text-[9px] text-slate-200 uppercase">{p.name} {isLocal && '(YOU)'}</span>
                    </div>
                    <div className="flex items-center gap-3 flex-1 justify-end ml-4">
                       <div className="w-24 bg-slate-900 h-1.5 rounded-full overflow-hidden border border-slate-850">
                          <div className="h-full rounded-full transition-all duration-300" style={{ width: `${p.progress}%`, backgroundColor: p.color }} />
                       </div>
                       <span className="font-vt323 text-cyan-300 text-xs w-12 text-right">{p.wpm} WPM</span>
                    </div>
                 </div>
               );
             })}
           </div>
        </div>
      )}

      {/* Bottom Keyboard Area - Fixed Height */}
      <div className="flex-none bg-[#05070d]/80 border-t border-cyan-500/10 backdrop-blur-md relative z-30 w-full flex justify-center py-4">
         <div className="w-full max-w-5xl">
            <VirtualKeyboard 
                mappings={language.mappings} 
                activeKeyCode={activeCode} 
                lastPressedCode={lastPressed}
                needsShift={needsShift}
                showHands={showHands}
                onKeyTap={handleVirtualTap}
            />
         </div>
      </div>
      
      <style>{`
        @keyframes shake {
          10%, 90% { transform: translate3d(-2px, 0, 0); }
          20%, 80% { transform: translate3d(4px, 0, 0); }
          30%, 50%, 70% { transform: translate3d(-6px, 0, 0); }
          40%, 60% { transform: translate3d(6px, 0, 0); }
        }
        @keyframes success-pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.02); }
        }
        .animate-bounce-slow {
          animation: bounce 2s infinite;
        }
        .animate-success {
          animation: success-pulse 0.25s ease-in-out;
        }
      `}</style>
    </div>
  );
};

export default GameEngine;
