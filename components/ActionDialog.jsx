'use client';
import {useEffect,useId,useRef} from 'react';

export default function ActionDialog({title,onClose,busy=false,wide=false,explicitClose=false,children}){
 const dialog=useRef(null),heading=useId();
 useEffect(()=>{
  const element=dialog.current;
  element.showModal();
  return()=>element.close();
 },[]);
 return <dialog ref={dialog} aria-labelledby={heading}
  className={`m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-xl border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-ink/60 ${wide?'max-w-2xl':'max-w-md'}`}
  onCancel={event=>{event.preventDefault();if(!busy&&!explicitClose)onClose()}}>
  <div className="p-5 sm:p-6">
   <div className="flex items-start justify-between gap-3">
    <h2 id={heading} className="font-display h-md">{title}</h2>
    {explicitClose&&<button type="button" aria-label="Close" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-[1.75rem] font-bold leading-none text-white hover:bg-tile focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tile disabled:opacity-50" disabled={busy} onClick={onClose}><span aria-hidden="true">×</span></button>}
   </div>
   {children}
  </div>
 </dialog>;
}
