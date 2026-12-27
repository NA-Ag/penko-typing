import React, {useState} from 'react';
import {restore, type Progress, type Learning} from '../progress';
import {arcade} from '../arcadeText';
import {coach} from '../coachText';
import type {InterfaceLanguage} from '../types';
import {UI_STRINGS} from '../constants';

export function History({learned,progress,lang,merge}:{learned:Learning;progress:Progress;lang:InterfaceLanguage;merge:(p:Progress)=>void}){
  const t={...coach[lang],...arcade[lang]};
  const [message,setMessage]=useState('');
  const sessions=learned.history??[];
  function download(){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify({penkoTyping1:progress})],{type:'application/json'}));
    a.download='penko-typing.json';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  async function upload(e:React.ChangeEvent<HTMLInputElement>){
    const file=e.target.files?.[0];
    if(!file) return;
    e.target.value='';
    try{
      if(file.size>1000000) throw new Error();
      merge(restore(progress,JSON.parse(await file.text())));
      setMessage(t.imported);
    }catch{setMessage(t.failed);}
  }
  return <details className="history">
    <summary>{t.history} · {sessions.length}</summary>
    {!!sessions.length && <>
      <div className="trend" aria-label={t.accuracy} dir="ltr">{sessions.map((s,i)=>
        <span key={i} style={{height:Math.max(2,s.accuracy)+'%'}} title={s.day+' · '+t[s.mode]+' '+s.accuracy+'%'}/>)}</div>
      <table><thead><tr><th>{t.history}</th><th>{t.mode}</th><th>{t.accuracy}</th><th>{UI_STRINGS[lang].wpm}</th><th>{t.best}</th></tr></thead>
        <tbody>{[...sessions].reverse().map((s,i)=><tr key={i}><td>{s.day}</td><td>{t[s.mode]}</td><td>{s.accuracy}%</td><td>{s.wpm}</td><td>{s.best}</td></tr>)}</tbody>
      </table>
    </>}
    <div className="actions">
      <button className="action" onClick={download}>{t.export}</button>
      <label className="action file">{t.import}<input type="file" accept=".json,application/json" onChange={upload}/></label>
      <span role="status">{message}</span>
    </div>
  </details>;
}
