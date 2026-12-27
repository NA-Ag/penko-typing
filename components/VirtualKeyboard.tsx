
import React from 'react';
import { KeyMapping } from '../types';
import { KEYBOARD_ROWS, QWERTY_LABELS } from '../constants';


interface VirtualKeyboardProps {
  mappings: KeyMapping[];
  activeKeyCode: string | null;
  lastPressedCode: string | null;
  needsShift: boolean;
  shifted: boolean;
  manual: boolean;

  showNumberRow: boolean; // Force the number row on small screens when the session needs it
  spaceLabel: string;
  onKeyTap: (code: string) => void;
}

const VirtualKeyboard: React.FC<VirtualKeyboardProps> = ({ mappings, activeKeyCode, lastPressedCode, needsShift, shifted, manual, showNumberRow, spaceLabel, onKeyTap }) => {
  const getMapping = (code: string) => mappings.find(m => m.code === code);

  function navigate(e:React.KeyboardEvent<HTMLDivElement>){
    if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key)) return;
    const button=e.target as HTMLButtonElement;
    const current=button.getBoundingClientRect();
    const x=current.left+current.width/2,y=current.top+current.height/2;
    const vertical=e.key==='ArrowUp'||e.key==='ArrowDown';
    const sign=e.key==='ArrowUp'||e.key==='ArrowLeft'?-1:1;
    let best=Infinity;
    let next:HTMLButtonElement|undefined;
    for(const key of e.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled')){
      const box=key.getBoundingClientRect();
      if(!box.width) continue;
      const dx=box.left+box.width/2-x,dy=box.top+box.height/2-y;
      if((vertical?dy:dx)*sign<2) continue;
      const distance=vertical?Math.abs(dy)*10+Math.abs(dx):Math.abs(dx)+Math.abs(dy)*10;
      if(distance<best){best=distance;next=key;}
    }
    e.preventDefault();
    next?.focus();
  }
  return (
    <div className="w-full px-1 sm:px-2 relative" onKeyDown={navigate}>

      <div className="flex flex-col gap-1 md:gap-2 relative z-10 py-1 md:py-2">
        {KEYBOARD_ROWS.map((row, rowIndex) => (
          <div
            key={rowIndex}
            className={`w-full justify-center gap-0.5 sm:gap-1 md:gap-2 ${rowIndex === 0 && !showNumberRow ? 'hidden md:flex short:hidden' : 'flex'}`}
          >
            {row.map((code) => {
              const isShiftKey = code.startsWith('Shift');
              const mapping = getMapping(code);

              const isShiftActive = isShiftKey && (needsShift || shifted);
              const isActive = activeKeyCode === code;
              const isPressed = lastPressedCode === code || (isShiftKey && lastPressedCode?.startsWith('Shift'));

              let bgClass = "bg-slate-950/60 border-slate-800 shadow-sm";
              let textClass = mapping || isShiftKey ? "text-cyan-400/80" : "text-slate-600";

              if (isShiftActive) {
                bgClass = "key-shift-highlight z-20";
                textClass = "text-white";
              } else if (isActive) {
                bgClass = "key-highlight z-20";
                textClass = "text-white";
              } else if (isPressed) {
                bgClass = "bg-cyan-600 border-cyan-400 transform translate-y-[2px]";
                textClass = "text-white";
              }

              const widthClass = isShiftKey
                ? "flex-[1.6] max-w-[8rem] lg:max-w-[10rem] 2xl:max-w-[12rem]"
                : "flex-1 max-w-[4.75rem] lg:max-w-[6rem] 2xl:max-w-[7rem]";

              const baseClasses = `
                kb-key relative flex flex-col items-center justify-center min-w-0
                ${widthClass}
                border border-b-2 rounded-md md:rounded-lg
                transition-all duration-75 select-none touch-manipulation
                ${bgClass}
                ${isShiftKey ? 'cursor-pointer' : 'cursor-pointer active:scale-95'}
              `;

              if (isShiftKey) {
                return (
                  <button key={code} className={baseClasses} disabled={!manual} aria-pressed={shifted} onClick={()=>onKeyTap(code)}>
                    <span className={`text-[8px] sm:text-[10px] md:text-sm lg:text-base font-bold ${textClass}`}>⇧</span>
                  </button>
                );
              }

              return (
                <button
                  key={code}
                  type="button"
                  disabled={!mapping}
                  aria-label={[QWERTY_LABELS[code],mapping?.char, mapping?.shiftChar].filter(Boolean).join(' ') || QWERTY_LABELS[code]}
                  className={baseClasses}
                  onClick={() => onKeyTap(code)}
                  onMouseDown={(e) => e.preventDefault()}
                >
                  {/* QWERTY/Layout Label (Small) */}
                  <span className={`absolute top-0.5 left-1 md:top-1 md:left-1.5 text-[7px] sm:text-[8px] md:text-[10px] lg:text-xs uppercase opacity-40 ${textClass}`}>
                    {QWERTY_LABELS[code] || mapping?.label}
                  </span>

                  {/* Target Char (Large) */}
                  <span className={`text-sm sm:text-lg md:text-2xl lg:text-3xl font-bold leading-none ${textClass}`}>
                    {shifted && mapping?.shiftChar || mapping?.char || ''}
                  </span>

                  {/* Shift Char (Tiny) */}
                  {mapping?.shiftChar && (
                    <span className={`absolute bottom-0.5 right-1 md:bottom-1 md:right-1.5 text-[7px] sm:text-[8px] md:text-[10px] lg:text-xs opacity-60 ${textClass}`}>
                      {shifted ? mapping.char : mapping.shiftChar}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
        {/* Space Bar */}
        <div className="flex justify-center mt-0.5 md:mt-1">
           <button
              type="button"
              
              className={`
                kb-space w-1/2 max-w-md lg:max-w-xl 2xl:max-w-2xl border border-b-2 rounded-lg bg-slate-950/60 border-slate-800
                flex items-center justify-center text-slate-500 text-[10px] md:text-xs lg:text-sm tracking-[0.2em] font-bold transition-all duration-75
                cursor-pointer active:scale-95 touch-manipulation select-none
                ${lastPressedCode === 'Space' ? 'bg-cyan-700 border-cyan-500 text-white transform translate-y-[2px]' : ''}
                ${activeKeyCode === 'Space' ? 'key-highlight text-white' : ''}
              `}
              onClick={() => onKeyTap('Space')}
              onMouseDown={(e) => e.preventDefault()}
           >
             {spaceLabel}
           </button>
        </div>
      </div>
    </div>
  );
};

export default VirtualKeyboard;
