import React from 'react';
import {Polar} from './Polar';
import type {Mode} from '../training';
import {KEY_TO_FINGER} from '../constants';

export function FingerCue({code}:{code:string}) {
  return <svg aria-hidden="true" width="90" height="30" viewBox="0 0 90 30">
    {[12,17,21,17,9,9,17,21,17,12].map((height,i)=>{
      const active=KEY_TO_FINGER[code]===i;
      return <rect key={i} x={8*i+(i>=5?10:1)} y={27-height-(active?4:0)} width="6"
        height={height+(active?4:0)} rx="3" fill={active?'var(--sun)':'var(--line)'} />;
    })}
  </svg>;
}

export function Trail({mode,progress,reaction,streak,started,paused}:{
  mode:Mode;progress?:number;reaction:string;streak:number;started:boolean;paused:boolean;
}){
  const pose=paused?'idle':reaction==='hurt'?'hurt':reaction==='jump'?'jump_right':
    reaction||mode==='dash'&&started?'walk_right':!started&&mode==='school'?'talk':'idle';
  return <div className={'journey scene-'+mode+(paused?' still':'')} aria-hidden="true">
    <Polar progress={progress} pose={pose}/>
    {mode==='school' && <div className="flags">{Array.from({length:10},(_,i)=>
      <span key={i}>{i<Math.round((progress??0)*10)?'★':i+1}</span>)}</div>}
    {mode==='dash' && <><div className="speed"/><span className="finish">🏁</span></>}
    {mode==='snow' && Array.from({length:14},(_,i)=><i key={i} className="flake"
      style={{left:((i*23)%99)+'%',animationDelay:-i*.67+'s',animationDuration:3+i%4+'s'}}>❄</i>)}
    {mode==='zen' && <div className="moon"/>}
    {mode==='precision' && <div className="crystals">{Array.from({length:10},(_,i)=>
      <i key={i} className={streak>i?'lit':''}>◆</i>)}</div>}
    {reaction==='jump' && <div className="spark" style={{left:(5+(progress??0)*90)+'%'}}>✦</div>}
    {!started && mode==='ice' && <span className="fish">◀◉</span>}
  </div>;
}
