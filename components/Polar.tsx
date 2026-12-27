import React, { useId } from 'react';
import PenkoMascot from './PenkoMascot';

// Original five-column pixel lettering, independent of installed fonts.
const letters: Record<string, number[]> = {
  P:[30,17,17,30,16,16,16], E:[31,16,16,30,16,16,31], N:[17,25,25,21,19,19,17],
  K:[17,18,20,24,20,18,17], O:[14,17,17,17,17,17,14], T:[31,4,4,4,4,4,4],
  Y:[17,17,10,4,4,4,4], I:[31,4,4,4,4,4,31], G:[15,16,16,23,17,17,15],
};
export function Logo() {
  return <h1 aria-label="Penko Typing" className="polar-title">
    <svg viewBox="0 0 70 9" aria-hidden="true" shapeRendering="crispEdges">
      {[...'PENKOTYPING'].map((char,i) => {
        const path = letters[char].map((row,y) => [16,8,4,2,1].map((bit,x) =>
          row & bit ? `M${x} ${y}h1v1h-1z` : '').join('')).join('');
        return <g key={i} transform={`translate(${i*6+(i>4?4:0)} 0)`}>
          <path d={path} transform="translate(0 1)" fill={i<5?'#478fc0':'#ad4c29'} />
          <path d={path} fill={i<5?'#e8ffff':'#ffcf57'} />
        </g>;
      })}
    </svg>
  </h1>;
}

export function Polar({ progress, pose='idle' }: {progress?: number; pose?: React.ComponentProps<typeof PenkoMascot>['pose']}) {
  const id = useId();
  return <div className="polar" aria-hidden="true">
    <svg width="100%" height="100%" viewBox="0 0 960 180" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="#071633"/><stop offset=".8" stopColor="#216587"/><stop offset="1" stopColor="#568fab"/>
        </linearGradient>
        <linearGradient id={id+'a'} x2="0" y2="1">
          <stop stopColor="#4defd0" stopOpacity="0"/><stop offset="1" stopColor="#4defd0" stopOpacity=".65"/>
        </linearGradient>
      </defs>
      <path d="M0 0H960V180H0Z" fill={`url(#${id})`} />
      <path fill={`url(#${id}a)`} d="M0 0H960V31Q880 110 780 77T570 66Q480 91 300 44T0 98Z"/>
      <path fill={`url(#${id}a)`} opacity=".56" d="M0 0H960V76Q850 10 655 64T312 71T0 60Z"/>
      {Array.from({length:64},(_,i)=><rect key={i} x={i*131%960} y={i*i*7%99} width={i%3+1} height="2" fill="#d9ffff" opacity=".75"/>)}
      <g shapeRendering="crispEdges">
        <path fill="#244375" d="M0 65L88 112 166 56 240 117 309 75 420 135 565 91 632 123 784 46 826 78 891 29 960 77V151H0Z"/>
        <path fill="#89daf1" d="M116 92L166 56 211 93 167 74 153 87 154 76ZM723 77L784 46 825 78 788 61 773 78 769 65ZM836 70L891 29 960 77 894 49 880 65 880 51Z"/>
        <path fill="#112951" d="M0 110L61 69 135 121 199 101 280 140 387 118 493 146 603 109 698 138 807 90 885 116 960 88V168H0Z"/>
        <path fill="#d3f9ff" d="M18 98L61 69 101 97 64 82 45 96 48 86ZM757 112L807 90 847 104 803 100 790 111 793 102Z"/>
        <path fill="#124675" d="M0 146H960V180H0Z"/>
        {Array.from({length:45},(_,i)=><rect key={i} x={i*139%960} y={149+i*17%30} width={8+i%6*6} height="2" fill="#50bada" opacity=".55"/>)}
        {Array.from({length:12},(_,i)=><g key={i} transform={`translate(${i*80} 141)`}>
          <path d="M1 0H76V12H68V24H12V18H5Z" fill="#3caacf"/>
          <path d="M0 0H77V8H59V11H18V7H0Z" fill={progress !== undefined && i/12 < progress?'#ffe078':'#d5fcff'}/>
        </g>)}
      </g>
    </svg>
    <div className="traveller" style={{left:progress === undefined ? '80%' : 5 + progress * 90 + '%'}}>
      <PenkoMascot pose={pose} size={88} className="h-full w-full" />
      <span />
    </div>
  </div>;
}
