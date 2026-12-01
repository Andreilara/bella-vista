'use client';
import LoadingSkeleton from '../../../components/LoadingSkeleton';
import {useCallback,useEffect,useRef,useState} from 'react';import Link from 'next/link';
import {api} from '../../../lib/adminClient.js';import {fmtStamp} from '../../../lib/format.js';
const PAGE=50,TONE={'booking.created':'text-emerald-800','booking.status':'text-amber-800','admin.login_failed':'text-red-700','review.deleted':'text-red-700'};
const EMPTY_FILTERS={action:'',actor:'',role:'',from:'',to:''};
export default function Audit(){
 const requestId=useRef(0),[error,setError]=useState('');
 const [rows,setRows]=useState(null),[q,setQ]=useState(''),[more,setMore]=useState(false),[busy,setBusy]=useState(false);
 const [filters,setFilters]=useState(EMPTY_FILTERS);
 const filterCount=Object.values(filters).filter(Boolean).length;
 const filter=event=>{const {name,value}=event.target;setFilters(previous=>({...previous,[name]:value}))};
 const load=useCallback(async(reset,offset=0)=>{
  const current=++requestId.current;
  setBusy(true);setError('');
  try{
   const response=await api('/api/audit?'+new URLSearchParams({limit:PAGE,offset,q,...filters}));
   const result=await response.json();
   if(current!==requestId.current)return;
   if(!response.ok){setError(result.error||'Could not load the audit log.');return}
   setRows(previous=>reset||!previous?result.entries:[...previous,...result.entries]);
   setMore(result.entries.length===PAGE);
  }catch{if(current===requestId.current)setError('Could not load the audit log. Try again.')}
  finally{if(current===requestId.current)setBusy(false)}
 },[q,filters]);
 useEffect(()=>{
  setMore(false);
  const timer=setTimeout(()=>load(true),250);
  return()=>{clearTimeout(timer);requestId.current++};
 },[load]);
 return <main className="staff-page"><h1 className="font-display h-lg">Audit log</h1>
  <div className="staff-toolbar mt-6">
   <div className="relative flex max-w-xl items-center gap-2">
   <details onKeyDown={event=>{if(event.key==='Escape'&&event.currentTarget.open){event.currentTarget.open=false;event.currentTarget.querySelector('summary')?.focus()}}}>
    <summary className="pill flex min-h-11 cursor-pointer items-center gap-2 whitespace-nowrap px-4 text-sm [&::-webkit-details-marker]:hidden">Filters{filterCount>0&&<span className="rounded-full bg-fog px-2 text-xs">{filterCount}</span>}<span aria-hidden="true">▾</span></summary>
    <div className="absolute left-0 top-full z-20 mt-2 grid w-full max-w-sm gap-3 rounded-xl border border-line bg-surface p-4 shadow-lg sm:grid-cols-2">
     <label className="field-stack">Action type<input className="fld" name="action" placeholder="booking.created" value={filters.action} onChange={filter}/></label>
     <label className="field-stack">Actor<input className="fld" name="actor" placeholder="Username" value={filters.actor} onChange={filter}/></label>
     <label className="field-stack sm:col-span-2">Role<select className="fld" name="role" value={filters.role} onChange={filter}><option value="">All roles</option><option value="admin">Administrator</option><option value="frontdesk">Front desk</option><option value="guest">Guest</option></select></label>
     <label className="field-stack">From<input className="fld" name="from" type="date" value={filters.from} onChange={filter}/></label>
     <label className="field-stack">To<input className="fld" name="to" type="date" value={filters.to} onChange={filter}/></label>
     <div className="flex items-center justify-between gap-2 sm:col-span-2">
      <button type="button" className="tap lnk text-sm" disabled={!filterCount} onClick={()=>setFilters(EMPTY_FILTERS)}>Clear filters</button>
      <button type="button" className="pill" onClick={event=>{const details=event.currentTarget.closest('details');details.open=false;details.querySelector('summary')?.focus()}}>Done</button>
     </div>
    </div>
   </details>
   <label className="min-w-0 flex-1"><span className="sr-only">Search audit log</span><input type="search" value={q} onChange={e=>setQ(e.target.value)} placeholder="Search audit log" className="fld min-h-11 w-full !py-2 text-sm"/></label>
   </div>
  </div>
  {error&&<p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
  {!rows?(!error&&<LoadingSkeleton label="Loading audit log" className="mt-4"/>):<div className="staff-table mt-4 overflow-x-auto"><table className="w-full min-w-[45rem] text-left text-sm"><thead className="text-ash"><tr>{['When (PH time)','Who','Action','Reference','Details'].map(h=><th key={h} className="p-3 font-normal">{h}</th>)}</tr></thead><tbody>
   {rows.map(a=><tr key={a.id} className="border-t border-line align-top"><td className="whitespace-nowrap p-3 text-ash">{fmtStamp(a.at)}</td><td className="p-3 capitalize">{a.actor}</td><td className={'p-3 font-mono text-xs '+(TONE[a.action]||'')}>{a.action}</td>
    <td className="p-3">{a.ref?.startsWith('BV-')?<Link className="underline underline-offset-4" href={'/admin?ref='+a.ref}>{a.ref}</Link>:a.ref||'·'}</td><td className="p-3 text-ash">{a.detail}</td></tr>)}
   {!rows.length&&<tr><td colSpan={5} className="p-8 text-center text-ash">No entries{q&&' match'}.</td></tr>}</tbody></table></div>}
  {rows&&busy&&<LoadingSkeleton label="Loading audit entries" variant="actions" className="mt-4"/>}
  {more&&<button disabled={busy} onClick={()=>load(false,rows.length)} className="pill mt-6 hover:bg-ink hover:text-paper">Load more</button>}</main>}
