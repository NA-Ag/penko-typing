import { LANGUAGES } from './constants.ts';
import { bindings, modes, recent, type Mode, type Report } from './training.ts';
import type { Language } from './types.ts';

export const goal=90;
export type Session=Pick<Report,'accuracy'|'wpm'|'best'> & {mode:Mode; day:string};
export type Learning={stages:number[]; hits:Report['hits']; grades?:number[]; history?:Session[]; records?:Record<string,number>};
export type Progress=Partial<Record<Language,Learning>>;
export const empty:Learning={stages:[],hits:{}};

export function advance(prev:Learning, report:Report, mode:Mode, stage:number, day:string, category:string):Learning {
  const hits={...prev.hits};
  for (const [key,h] of Object.entries(report.hits)) {
    const old=hits[key]??{good:0,bad:0};
    hits[key]={good:old.good+h.good,bad:old.bad+h.bad,recent:(recent(old)+recent(h)).slice(-12)};
  }
  const grades=Array.from({length:10},(_,i)=>prev.grades?.[i]??0);
  const stages=new Set(prev.stages);
  if(mode==='school'){
    grades[stage]=Math.max(grades[stage],report.accuracy);
    if(report.accuracy>=goal) stages.add(stage);
  }
  const {accuracy,wpm,best}=report;
  const history=[...prev.history??[],{day,mode,accuracy,wpm,best}].slice(-20);
  const records={...prev.records};
  if(mode!=='custom' && mode!=='review') records[category]=Math.max(records[category]??0,report.score);
  return {hits,grades,stages:[...stages],history,records};
}

// Validate backups before merging. Keep the more practiced copy of each key,
// so importing the same snapshot twice never doubles counts.
export function restore(current:Progress, file:unknown):Progress {
  const incoming=(file as {penkoTyping1?:Progress})?.penkoTyping1;
  function check(ok:unknown){if(!ok) throw new Error('Invalid backup');}
  const count=(v:number,max=1e9)=>Number.isInteger(v)&&v>=0&&v<=max;
  check(incoming && typeof incoming==='object' && !Array.isArray(incoming));
  const output={...current};
  for(const id of Object.keys(incoming!) as Language[]){
    check(Object.hasOwn(LANGUAGES,id));
    const a=current[id]??empty,b=incoming![id]!;
    check(Array.isArray(b.stages)&&b.stages.every(i=>count(i,9)));
    check(b.hits && typeof b.hits==='object' && !Array.isArray(b.hits));
    const hits={...a.hits};
    for(const [c,h] of Object.entries(b.hits)){
      check(c.length===1&&bindings(LANGUAGES[id].mappings,c).length&&count(h.good)&&count(h.bad));
      check(h.recent===undefined||typeof h.recent==='string'&&/^[01]{0,12}$/.test(h.recent));
      if(!hits[c]||hits[c].good+hits[c].bad<h.good+h.bad) hits[c]={good:h.good,bad:h.bad,recent:recent(h)};
    }
    const grades=b.grades??[];
    check(Array.isArray(grades)&&grades.length<=10&&grades.every(g=>count(g,100)));
    const history=b.history??[];
    check(Array.isArray(history)&&history.length<=20);
    const merged=[...a.history??[]];
    for(const {day,mode,wpm,accuracy,best} of history){
      check(typeof day==='string'&&/^\d{4}-\d\d-\d\d$/.test(day)&&[...modes,'custom','review','reading','daily'].includes(mode));
      check(count(wpm)&&count(accuracy,100)&&count(best));
      if(!merged.some(s=>s.day===day&&s.mode===mode&&s.wpm===wpm&&s.accuracy===accuracy&&s.best===best))
        merged.push({day,mode,wpm,accuracy,best});
    }
    const records={...a.records};
    for(const [key,value] of Object.entries(b.records??{})){
      check(/^[a-z]+\|[a-z0-9-]*\|(keys|tap|mixed)\|(manual)?\|(native|position)$/.test(key)&&count(value));
      records[key]=Math.max(records[key]??0,value);
    }
    output[id]={hits,records,history:merged.sort((x,y)=>x.day.localeCompare(y.day)).slice(-20),
      stages:[...new Set([...a.stages,...b.stages])],
      grades:Array.from({length:10},(_,i)=>Math.max(a.grades?.[i]??0,grades[i]??0))};
  }
  return output;
}
