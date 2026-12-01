'use client';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import useVisiblePolling from '../../components/useVisiblePolling';
import {Suspense,useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {reservationReference} from '../../lib/reservation-link.js';
import {fmtDate} from '../../lib/format.js';
import {TYPES,fmt,today,expired,live as liveBookings} from '../../lib/rules.js';import {api} from '../../lib/adminClient.js';import {useStaff} from '../../components/StaffContext';import BookingPanel from '../../components/BookingPanel';
const C={pending:'bg-amber-100 text-amber-900',confirmed:'bg-emerald-100 text-emerald-900',cancelled:'bg-red-100 text-red-900',completed:'bg-sky-100 text-sky-900',expired:'bg-ink/10 text-ash'};
function DashboardLoading(){return <LoadingSkeleton label="Loading dashboard" className="staff-page"/>}

function BookingDialog({id,onChange,onClose}){
 const ref=useRef(null);
 useLayoutEffect(()=>{
  const dialog=ref.current,root=document.documentElement;
  const previousOverflow=root.style.overflow;
  root.style.overflow='hidden';
  dialog.showModal();
  dialog.scrollTop=0;
  return()=>{
   dialog.close();
   root.style.overflow=previousOverflow;
  };
 },[]);
 return <dialog ref={ref} aria-labelledby="manage-booking-title"
  onCancel={event=>{event.preventDefault();onClose()}}
  onClick={event=>{if(event.target===event.currentTarget)onClose()}}
  className="fixed inset-0 m-auto h-[100dvh] max-h-[100dvh] w-full max-w-full overflow-y-auto overscroll-contain bg-paper text-ink [overflow-anchor:none] backdrop:bg-ink/60 md:h-auto md:max-h-[calc(100dvh-4rem)] md:max-w-3xl md:rounded-lg md:border md:border-line">
  <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-paper px-5 pb-1 pt-[max(.25rem,env(safe-area-inset-top))] md:px-8 md:pt-1">
   <h2 id="manage-booking-title" className="text-sm font-semibold">Manage booking</h2>
   <button type="button" aria-label="Close booking details" className="grid h-11 w-11 place-items-center text-3xl leading-none text-ash hover:text-ink" onClick={onClose}>×</button>
  </header>
  <BookingPanel id={id} onChange={onChange}/>
 </dialog>;
}

export default function Page(){
 return <Suspense fallback={<DashboardLoading/>}><Dashboard/></Suspense>;
}

function Dashboard(){
 const reference=reservationReference(useSearchParams().get('ref'));
 const me=useStaff(),[data,setData]=useState(null),[q,setQ]=useState(''),[st,setSt]=useState('all'),[open,setOpen]=useState(null);
 const [loadError,setLoadError]=useState(false),[lastUpdated,setLastUpdated]=useState(null);
 const load=useCallback(async()=>{try{
   const response=await api('/api/bookings?all=1');
   if(!response.ok)throw Error();
   setData(await response.json());
   setLastUpdated(new Date());
   setLoadError(false);
  }catch{setLoadError(true)}},[]);
 useEffect(()=>{
  if(!reference)return;
  setQ(reference);
  setSt('all');
  setOpen(reference);
 },[reference]);
 useVisiblePolling(load,5000);
 const loadWarning=loadError&&<div className="my-4 flex flex-wrap items-center gap-3 text-sm">
  <p role="alert">{data?'Could not refresh bookings. Last updated at '+lastUpdated?.toLocaleTimeString()+'.':'Could not load bookings.'}</p>
  <button type="button" className="pill" onClick={load}>Retry</button>
 </div>;
 if(!data&&loadError)return <main className="staff-page"><h1 className="font-display h-lg">Dashboard</h1>{loadWarning}</main>;
 if(!data)return <DashboardLoading/>;
 const rows=data.bookings,money=data.money,t=today(),live=liveBookings(rows),stat=b=>expired(b)?'expired':b.status;
 const groupSizes=new Map();
 for(const booking of rows)groupSizes.set(booking.group,(groupSizes.get(booking.group)||0)+1);
 const paidOf=b=>b.id===b.group?(money[b.group]?.paid||0):null,refundDue=b=>b.id===b.group&&b.status==='cancelled'&&b.refundable===true&&paidOf(b)>0;
 const rev=k=>rows.filter(b=>['confirmed','completed'].includes(b.status)&&(!k||b.type===k)).reduce((s,b)=>s+b.total,0);
 const arrivals=live.filter(b=>b.in===t).length,departures=live.filter(b=>b.out===t).length,needle=q.trim().toLowerCase(),refunds=rows.filter(refundDue);
 const shown=[...rows].filter(b=>(st==='all'||(st==='refund due'?refundDue(b):stat(b)===st))&&(!needle||[b.id,b.group,b.name,b.email,b.phone,b.unit,b.event].join(' ').toLowerCase().includes(needle))).sort((a,b)=>b.at-a.at);
 const inUse=new Map();
 for(const booking of live){
  if(booking.in<=t&&t<booking.out&&!inUse.has(booking.unit))inUse.set(booking.unit,booking);
 }
 const facilities=data.facilities??[];
 const available=facilities.filter(row=>row.status==='available'&&!inUse.has(row.unit)).length;
 const pending=rows.filter(booking=>stat(booking)==="pending").length;
 const filter=status=>{setSt(status);document.getElementById("reservation-queue")?.scrollIntoView({block:"start"})};
 return <main className="staff-page desk-page">{loadWarning}
  <header className="desk-header"><div><h1 className="font-display h-lg">Dashboard</h1><p className="text-sm text-ash">{fmtDate(t)}</p></div><Link href="/admin/new" className="btn">New booking</Link></header>
  <div className="desk-overview">
   <section className="desk-shift on-dark" aria-labelledby="shift-heading">
    <h2 id="shift-heading" className="font-display h-md">Today at Bella Vista</h2>
    <dl>{[["Check-ins",arrivals],["Check-outs",departures],["Available units",available]].map(([label,count])=><div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}</dl>
    <div className="desk-followups"><button type="button" onClick={()=>filter("pending")}><span>Pending reservations</span><strong>{pending}</strong></button>
     {refunds.length>0&&<button type="button" onClick={()=>filter("refund due")}><span>Refunds due ({refunds.length})</span><strong>{fmt(refunds.reduce((sum, booking)=>sum+paidOf(booking),0))}</strong></button>}</div>
   </section>
   <section className="desk-register staff-panel" aria-labelledby="room-register-heading">
    <h2 id="room-register-heading" className="font-display h-md">Room register</h2>
    <ul>{Object.entries(TYPES).map(([key,type])=><li className="desk-room-group" key={key}><h3>{type.name}</h3><ul>{facilities.filter(row=>row.type===key).map(({unit,name,status:facilityStatus})=>{
     const booking=inUse.get(unit),status=booking?.status==="pending"?"Pending":booking?"Occupied":facilityStatus==='maintenance'?'Maintenance':facilityStatus==='inactive'?'Inactive':'Available';
     return <li key={unit}><div className="desk-unit">{booking?<button type="button" onClick={()=>setOpen(booking.id)} aria-label={"Manage booking for "+name}>{name}</button>:<span>{name}</span>}<span className="desk-unit-status" data-state={status.toLowerCase()}>{status}</span></div></li>;
    })}</ul></li>)}</ul>
   </section>
  </div>
  <section id="reservation-queue" className="desk-queue" aria-labelledby="reservation-queue-heading">
   <div className="desk-queue-heading"><h2 id="reservation-queue-heading" className="font-display h-md">Reservations <span className="text-base text-ash">({shown.length})</span></h2>
    <div className="desk-filters"><label className="field-stack">Search reservations<input value={q} onChange={e=>setQ(e.target.value)} placeholder="Reference, guest, or unit" className="fld text-sm"/></label>
     <label className="field-stack">Status<select value={st} onChange={e=>setSt(e.target.value)} className="fld text-sm">{["all","pending","confirmed","completed","cancelled","expired","refund due"].map(status=><option key={status} value={status}>{status==="all"?"All statuses":status}</option>)}</select></label></div></div>
  <ul className="mt-4 space-y-3 md:hidden">{shown.map(b=>{const s=stat(b),n=groupSizes.get(b.group),paid=paidOf(b);return <li key={b.id} className={'rounded-md border border-line bg-surface p-4 '+(needle&&needle===b.id.toLowerCase()?'bg-tile/10':'')}>
    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="font-medium">{b.id}{b.source!=='online'&&<span className="ml-2 rounded-md border border-tile/40 px-2 py-0.5 text-[.7rem] font-normal text-tile">{b.source}</span>}{n>1&&<span className="ml-2 rounded-md border border-ink/55 px-2 py-0.5 text-[.7rem] font-normal text-ash">package · {n}</span>}</p><p className="mt-1 text-lg leading-tight">{b.name}</p></div>
     <span className={'shrink-0 rounded-md px-3 py-1 text-xs '+C[s]}>{s}</span></div>
    <p className="mt-2 text-sm text-ash">{b.unit} · {b.in} to {b.out} · {b.guests} guest{b.guests===1?'':'s'}</p>
    <p className="mt-1 text-sm">{fmt(b.total)}{paid!==null&&<span className={paid>0?' text-emerald-800':' text-ash'}> · paid {fmt(paid)}</span>}{refundDue(b)&&<span className="text-amber-800"> · refund due</span>}</p>
    {(b.event||b.notes)&&<p className="mt-2 text-sm text-tile">{b.event&&<b className="font-medium">{b.event}. </b>}{b.notes}</p>}
    <p className="mt-1 break-all text-xs text-ash">{[b.email,b.phone].filter(Boolean).join(' · ')}</p>
    <button onClick={()=>setOpen(b.id)} className="mt-3 min-h-11 w-full rounded-md border border-ink/55 text-sm hover:bg-ink hover:text-paper">Manage booking</button></li>})}
   {!shown.length&&<li className="rounded-md border border-line bg-surface p-8 text-center text-ash">{rows.length?'No reservations match.':'No reservations yet.'}</li>}</ul>
  <div className="staff-table mt-4 hidden overflow-x-auto md:block"><table className="w-full min-w-[53.75rem] text-left text-sm"><thead className="text-ash"><tr>{['Ref','Guest','Unit','Stay','Pax','Total / paid','Status',''].map(h=><th key={h} className="p-3 font-normal">{h||<span className="sr-only">Actions</span>}</th>)}</tr></thead><tbody>
   {shown.map(b=>{const s=stat(b),n=groupSizes.get(b.group),paid=paidOf(b);return <tr key={b.id} className={'border-t border-line '+(needle&&needle===b.id.toLowerCase()?'bg-tile/10':'')}><td className="p-3 font-medium">{b.id}{b.source!=='online'&&<span className="ml-2 rounded-md border border-tile/40 px-2 py-0.5 text-[.65rem] font-normal text-tile">{b.source}</span>}{n>1&&<span className="ml-2 rounded-md border border-ink/55 px-2 py-0.5 text-[.65rem] font-normal text-ash" title="Event package: actions apply to every unit in it">package · {n}</span>}</td>
    <td className="p-3">{b.name}<br/><span className="text-xs text-ash">{[b.email,b.phone].filter(Boolean).join(' · ')}</span>{(b.event||b.notes)&&<p className="mt-1 max-w-xs text-xs text-tile">{b.event&&<b className="font-medium">{b.event}. </b>}{b.notes}</p>}</td>
    <td className="p-3">{b.unit}</td><td className="p-3">{b.in} to {b.out}</td><td className="p-3">{b.guests}</td><td className="p-3">{fmt(b.total)}{paid!==null&&<span className={'block text-xs '+(paid>0?'text-emerald-800':'text-ash')}>paid {fmt(paid)}</span>}</td>
    <td className="p-3"><span className={'rounded-md px-3 py-1 text-xs '+C[s]}>{s}</span>{refundDue(b)&&<span className="mt-1 block text-xs text-amber-800">refund due</span>}</td>
    <td className="p-3"><button onClick={()=>setOpen(b.id)} className="rounded-md border border-ink/55 px-4 py-1.5 text-xs hover:bg-ink hover:text-paper">Manage</button></td></tr>})}
   {!shown.length&&<tr><td colSpan={8} className="p-8 text-center text-ash">{rows.length?'No reservations match.':'No reservations yet.'}</td></tr>}</tbody></table></div></section>
  {me.role==="admin"&&<section className="desk-revenue staff-panel" aria-labelledby="desk-revenue-heading"><div><h2 id="desk-revenue-heading" className="font-display h-md">Revenue by facility</h2><p className="mt-1 text-xl font-semibold tabular-nums">{fmt(rev())}</p><p className="text-sm text-ash">Confirmed and completed bookings</p></div><dl>{Object.entries(TYPES).map(([key,type])=><div key={key}><dt>{type.name}</dt><dd>{fmt(rev(key))}</dd></div>)}</dl></section>}
  {open&&<BookingDialog key={open} id={open} onChange={load} onClose={()=>setOpen(null)}/>}
 </main>}
