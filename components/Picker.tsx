import React, {useId, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';

type Props = {
  label:string;
  options:string[];
  index:number;
  choose:(index:number)=>void;
  globe?:boolean;
};

// A select-only combobox. Focus stays on its trigger, including while filtering by prefix.
export default function Picker({label,options,index,choose,globe}:Props) {
  const id=useId();
  const trigger=useRef<HTMLButtonElement>(null);
  const popup=useRef<HTMLUListElement>(null);
  const search=useRef({text:'',time:0});
  const [active,setActive]=useState<number|null>(null);
  const open=active!==null;
  const parent=trigger.current?.closest('.arcade');
  function close(){setActive(null);search.current.text='';}
  function commit(i:number){choose(i);close();trigger.current?.focus({preventScroll:true});}

  useLayoutEffect(()=>{
    const button=trigger.current, list=popup.current;
    if(!button||!list||!open) return;
    function position(){
      if(!button||!list) return;
      const r=button.getBoundingClientRect();
      const height=window.innerHeight, width=document.documentElement.clientWidth;
      if(r.bottom<0||r.top>height){close();return;}
      const above=r.top-14, below=height-r.bottom-14;
      const up=below<Math.min(list.scrollHeight,310)&&above>below;
      const w=Math.min(width-20,Math.max(globe?228:280,r.width));
      const x=getComputedStyle(button).direction==='rtl'?r.right-w:r.left;
      Object.assign(list.style,{
        width:w+'px',left:Math.max(10,Math.min(x,width-w-10))+'px',
        maxHeight:Math.min(390,up?above:below)+'px',
        top:up?'auto':r.bottom+5+'px',bottom:up?height-r.top+5+'px':'auto'
      });
    }
    function outside(e:PointerEvent){
      if(!button?.contains(e.target as Node)&&!list?.contains(e.target as Node)) close();
    }
    position();
    document.addEventListener('pointerdown',outside,true);
    window.addEventListener('resize',position);
    window.addEventListener('scroll',position,true);
    return ()=>{
      document.removeEventListener('pointerdown',outside,true);
      window.removeEventListener('resize',position);
      window.removeEventListener('scroll',position,true);
    };
  },[open,globe]);
  useLayoutEffect(()=>{
    if(active!==null) popup.current?.children[active]?.scrollIntoView({block:'nearest'});
  },[active]);
  function keydown(e:React.KeyboardEvent){
    const i=active??index;
    if(e.key==='Tab'){if(open)close();return;}
    if(e.key==='Escape'){if(open){e.preventDefault();e.stopPropagation();close();}return;}
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    switch(e.key){
      case 'Enter':case ' ': if(open)commit(i);else setActive(index);break;
      case 'Home':setActive(0);break;
      case 'End':setActive(options.length-1);break;
      case 'ArrowUp':case 'ArrowDown':
        setActive(Math.max(0,Math.min(options.length-1,i+(e.key==='ArrowUp'?-1:1))));break;
      default:{
        if(e.key.length!==1)return;
        const now=Date.now();
        const prefix=(now-search.current.time<750?search.current.text:'')+e.key.toLocaleLowerCase();
        search.current={text:prefix,time:now};
        const match=options.findIndex(s=>s.toLocaleLowerCase().startsWith(prefix));
        if(match>=0)setActive(match);
      }
    }
    e.preventDefault();
  }
  return <div className={'picker'+(globe?' language-picker':'')}>
    <button type="button" ref={trigger} role="combobox" aria-label={label} aria-expanded={open}
      aria-controls={open?id:undefined} aria-haspopup="listbox" aria-activedescendant={open?id+'-'+active:undefined}
      onKeyDown={keydown} onBlur={close} onClick={()=>open?close():setActive(index)}>
      {globe&&<svg width="18" height="18" viewBox="0 0 20 20" stroke="currentColor" fill="none" strokeWidth="1.6" aria-hidden="true">
        <circle cx="10" cy="10" r="8.5"/><ellipse cx="10" cy="10" rx="4" ry="8.5"/><path d="M2 10h16"/></svg>}
      <bdi>{options[index]}</bdi><i aria-hidden="true"/>
    </button>
    {open&&parent&&createPortal(<ul ref={popup} id={id} role="listbox" aria-label={label}
      className="picker-list" onMouseDown={e=>e.preventDefault()}>
      {options.map((name,i)=><li key={i} id={id+'-'+i} role="option" aria-selected={index===i}
        className={active===i?'current':''} onClick={()=>commit(i)}>
        <span aria-hidden="true">{index===i?'✓':''}</span><bdi>{name}</bdi>
      </li>)}
    </ul>,parent)}
  </div>;
}
