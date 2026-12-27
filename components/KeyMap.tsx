import React from 'react';
import { KEYBOARD_ROWS } from '../constants';
import type { LanguageConfig } from '../types';
import { priority, recent, type Report } from '../training';

export function KeyMap({ hits, language, label }: {hits: Report['hits']; language: LanguageConfig; label: string}) {
  return <details className="key-map" open>
    <summary>{label}</summary>
    {KEYBOARD_ROWS.map((row,i) => <div key={i} dir="ltr">{row.map(code => {
      const m = language.mappings.find(k => k.code === code);
      if (!m) return null;
      const stats = [m.char,m.shiftChar].flatMap(c=>c && hits[c] ? [hits[c]] : []);
      const samples=stats.map(recent).join('');
      const good=samples.replaceAll('0','').length;
      const bad=samples.length-good;
      const accuracy = good+bad ? Math.floor(good*100/(good+bad)) + '%' : '–';
      return <span key={code} className={bad?'miss':good?'hit':''} title={m.char+' '+accuracy}>
        {m.char}<small>{bad?'!':good?'✓':'·'}</small><small className="percent">{accuracy}</small>
      </span>;
    })}</div>)}
    {hits[' '] && <div><span style={{width:'42%'}} className={priority(hits[' '])?'miss':'hit'}>␣ {priority(hits[' '])?'!':'✓'}</span></div>}
  </details>;
}
