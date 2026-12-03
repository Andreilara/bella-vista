'use client';

import {useEffect,useState} from 'react';
import Link from 'next/link';
import Logo from './Logo';
import LoadingSkeleton from './LoadingSkeleton';
import CancellationDialog from './CancellationDialog';
import ProfileEditor from './ProfileEditor';
import ActionDialog from './ActionDialog';
import {Stars} from './Reviews';
import {checkoutReached,fmt,today} from '../lib/rules.js';
import {fmtDate} from '../lib/format.js';

const status={
 pending:['Awaiting downpayment','bg-amber-100 text-amber-900'],
 confirmed:['Confirmed','bg-emerald-100 text-emerald-900'],
 completed:['Completed','bg-fog text-ink'],
 cancelled:['Cancelled','bg-red-100 text-red-900'],
 expired:['Expired','bg-fog text-ash']
};

export default function CustomerReservations() {
 const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[editing,setEditing]=useState(null);
 const [settingsOpen,setSettingsOpen]=useState(false);
 const [emailChangeToken,setEmailChangeToken]=useState('');
 useEffect(()=>{
  const token=new URLSearchParams(window.location.search).get('verifyEmailChange');
  if(token){setEmailChangeToken(token);setSettingsOpen(true)}
 },[]);
 async function load() {
  try {
   const response=await fetch('/api/customer/reservations',{cache:'no-store'});
   if(response.status===401){location.replace('/sign-in');return}
   if(!response.ok)throw Error();
   setData(await response.json());setError('');
  } catch {setError('Could not load your reservations.')}
 }
 useEffect(()=>{
  load();
  const refresh=()=>{if(!document.hidden)load()};
  const timer=setInterval(refresh,30000);
  window.addEventListener('focus',refresh);
  return()=>{clearInterval(timer);window.removeEventListener('focus',refresh)};
 },[]);
 async function action(body) {
  setBusy(true);setError('');
  if(body.action==='review')setEditing(current=>({...current,error:''}));
  try {
   const response=await fetch('/api/customer/reservations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   if(response.status===401){location.replace('/sign-in');return}
   const result=await response.json();
   if(!response.ok)throw new Error(result.error);
   setEditing(null);await load();
  } catch(e){
   const message=e.message||'Could not update the reservation.';
   if(['review','cancel'].includes(body.action))setEditing(current=>({...current,error:message}));
   else setError(message);
  } finally{setBusy(false)}
 }
 const isPast=booking=>booking.stayEnded||checkoutReached(booking.out)||['cancelled','expired'].includes(booking.status);
 const rewards=data?.rewards;
 const points=Math.max(0,rewards?.balance??0);
 return <main className="mx-auto min-h-screen max-w-6xl px-5 py-6 sm:px-8 sm:py-10">
  <header className="flex min-h-12 flex-wrap items-center justify-between gap-x-5 gap-y-2 border-b border-line pb-4">
   <Link href="/"><Logo/></Link>
   <button className="pill" disabled={busy} onClick={async()=>{
    setBusy(true);
    try{const response=await fetch('/api/customer',{method:'DELETE'});if(!response.ok)throw Error();location.replace('/sign-in')}
    catch{setError('Could not sign out. Try again.');setBusy(false)}
   }}>Sign out</button>
  </header>
  <div className="mt-7 flex flex-wrap items-end justify-between gap-x-5 gap-y-4 sm:mt-10">
   <div className="min-w-0">
    <h1 className="font-display h-xl">My Reservations</h1>
    {data?.user?.email&&<p className="mt-1 break-all text-sm text-ash">{data.user.email}</p>}
   </div>
   <div className="flex flex-wrap gap-2"><button type="button" className="pill" onClick={()=>setSettingsOpen(true)}>Account settings</button><Link className="btn" href="/?reserve=1#reserve">Make a reservation</Link></div>
  </div>
  {settingsOpen&&<ActionDialog title="Account settings" wide onClose={()=>setSettingsOpen(false)}>
   <ProfileEditor compact emailChangeToken={emailChangeToken}/>
   <div className="mt-5 flex justify-end border-t border-line pt-4"><button type="button" className="pill" onClick={()=>setSettingsOpen(false)}>Close</button></div>
  </ActionDialog>}
  {error&&<p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error} <button className="lnk" onClick={load}>Refresh</button></p>}
  {!data&&!error&&<LoadingSkeleton label="Loading your reservations" variant="account" className="mt-6"/>}
  {data&&<div className="mt-7 grid items-start gap-y-7 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,.44fr)] lg:gap-x-8">
   <div className="min-w-0 space-y-7">
    {[false,true].map(past=>{
     const bookings=data.bookings.filter(booking=>isPast(booking)===past);
     const title=past?'Past stays':'Upcoming stays';
     return <section key={title} aria-labelledby={past?'past-stays':'upcoming-stays'}>
      <h2 id={past?'past-stays':'upcoming-stays'} className="font-display h-md">{title}</h2>
      {!bookings.length&&<div className="mt-3 rounded-xl border border-line bg-surface p-5 text-sm text-ash">
       {past?'No past reservations yet.':'You have no upcoming reservations.'}
       {!past&&<> <Link className="lnk" href="/my-booking">Find a booking</Link>.</>}
      </div>}
      {bookings.length>0&&<ul className="mt-3 space-y-3">{bookings.map(booking=>{
       const [statusLabel,tone]=status[booking.status]||[booking.status,'bg-fog text-ink'];
       return <li key={booking.id} className="min-w-0 rounded-xl border border-line bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
         <div className="min-w-0">
          <h3 className="break-words font-display h-sm">{booking.units.map(unit=>unit.unit).join(', ')}</h3>
          <p className="mt-1 break-words text-sm text-ash">{booking.id}</p>
         </div>
         <span className={'rounded-md px-2.5 py-1 text-xs font-semibold '+tone}>{statusLabel}</span>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 border-y border-line py-3 text-sm">
         <div><dt className="text-ash">Check-in</dt><dd className="mt-0.5 font-semibold">{fmtDate(booking.in)}</dd></div>
         <div><dt className="text-ash">Check-out</dt><dd className="mt-0.5 font-semibold">{fmtDate(booking.out)}</dd></div>
        </dl>
        <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm tabular-nums">
         <div className="flex gap-1.5"><dt className="text-ash">Total</dt><dd>{fmt(booking.total)}</dd></div>
         <div className="flex gap-1.5"><dt className="text-ash">Paid</dt><dd>{fmt(booking.paid)}</dd></div>
         <div className="flex gap-1.5 font-semibold"><dt>Balance</dt><dd>{fmt(Math.max(0,booking.balance))}</dd></div>
         {booking.discount>0&&<div className="flex gap-1.5"><dt className="text-ash">Loyalty discount</dt><dd>{fmt(booking.discount)}</dd></div>}
        </dl>
        <div className="mt-4 flex flex-wrap gap-2">
         <Link className="pill" href={'/voucher/'+booking.id+'?t='+booking.token}>View voucher</Link>
         {booking.canReview&&<button className="pill" disabled={busy} onClick={()=>setEditing({id:booking.id,action:'review'})}>Rate your stay</button>}
         {past&&<Link className="pill" href={'/?reserve=1&again='+booking.id+'#reserve'}>Book again</Link>}
         {booking.hosted&&booking.status==='pending'&&<Link className="pill" href={'/checkout/'+booking.id+'?t='+booking.token}>Check payment</Link>}
         {booking.canCancel&&(!booking.hosted||['confirmed','completed'].includes(booking.status))&&<button className="pill" disabled={busy} onClick={()=>setEditing({id:booking.id,action:'reschedule'})}>Reschedule</button>}
         {booking.canCancel&&<button className="lnk inline-flex min-h-11 items-center px-2 text-sm" disabled={busy} onClick={()=>setEditing({id:booking.id,action:'cancel'})}>Cancel reservation</button>}
        </div>
        {booking.cancellation&&<p className="mt-3 text-sm"><strong>Cancellation reason:</strong> {booking.cancellation.reason}{booking.cancellation.details&&<> · {booking.cancellation.details}</>}</p>}
        {booking.review&&<div className="mt-4 border-t border-line pt-3">
         <p className="text-sm text-ash">Your review &middot; {booking.review.status==='approved'?'Published':booking.review.status==='rejected'?'Declined':'Awaiting approval'}</p>
         <Stars n={booking.review.rating} className="mt-1 block"/>
         <p className="mt-1 break-words text-sm">{booking.review.text}</p>
         <p className="mt-1 text-sm text-ash">Shown as {booking.review.name}</p>
         <button type="button" className="pill mt-2" disabled={busy} onClick={()=>setEditing({id:booking.id,action:'review'})}>Edit review</button>
        </div>}
        {editing?.id===booking.id&&editing.action==='cancel'&&<CancellationDialog
         busy={busy} error={editing.error} onClose={()=>setEditing(null)}
         policy={booking.cancel?.refundable?'The hotel will arrange any eligible refund.':'Payments are non-refundable within three days of check-in.'}
         onConfirm={fields=>action({id:booking.id,action:'cancel',...fields})}/>}
        {editing?.id===booking.id&&editing.action!=='cancel'&&<form className="mt-4 rounded-lg border border-line bg-paper p-3 sm:p-4" onSubmit={e=>{
         e.preventDefault();const fields=Object.fromEntries(new FormData(e.currentTarget));
         if(editing.action==='review')fields.isAnonymous=fields.isAnonymous==='on';
         action({id:editing.id,action:editing.action,...fields})
        }}>
         {editing.action==='review'?<>
          <label className="field-label" htmlFor={'rating-'+booking.id}>Rating</label>
          <select id={'rating-'+booking.id} name="rating" className="fld mt-1 sm:max-w-48" defaultValue={booking.review?.rating??''} required>
           <option value="" disabled>Choose a rating</option>
           {[5,4,3,2,1].map(rating=><option key={rating} value={rating}>{rating} {rating===1?'star':'stars'}</option>)}
          </select>
          <label className="field-label mt-3" htmlFor={'review-'+booking.id}>Your review</label>
          <textarea id={'review-'+booking.id} name="text" className="fld mt-1" rows={4} minLength={10} maxLength={600} defaultValue={booking.review?.text??''} required/>
          <label className="inline-flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="isAnonymous" defaultChecked={booking.review?.isAnonymous??true}/> Post as anonymous</label>
          <p className="text-sm text-ash">If unchecked, readers see your masked name.</p>
          <p className="mt-1 text-sm text-ash">Our team checks reviews before they appear on the site.</p>
          {editing.error&&<p className="mt-2 text-sm text-red-800" role="alert">{editing.error}</p>}
         </>:<div className="grid gap-3 sm:grid-cols-2">
          <label className="min-w-0 text-sm font-semibold">Check-in<input name="in" type="date" className="fld mt-1" min={today()} required/></label>
          <label className="min-w-0 text-sm font-semibold">Check-out<input name="out" type="date" className="fld mt-1" min={today()} required/></label>
         </div>}
         <div className="mt-3 flex flex-wrap gap-2"><button className="btn" disabled={busy}>{busy?'Saving...':editing.action==='review'?'Submit review':'Save new dates'}</button><button className="pill" type="button" disabled={busy} onClick={()=>setEditing(null)}>{editing.action==='review'?'Close':'Keep reservation'}</button></div>
        </form>}
       </li>;
      })}</ul>}
     </section>;
    })}
   </div>
   {rewards&&<aside className="min-w-0 rounded-xl border border-line bg-fog p-5" aria-labelledby="loyalty-title">
    <h2 id="loyalty-title" className="font-display h-md">Loyalty rewards</h2>
    <p className="mt-1 text-sm text-ash">Earn 1 point per {fmt(rewards.earnPerPesos)} paid toward your reservation, including downpayments.</p>
    <p className="mt-2 text-xl font-semibold tabular-nums">{points} {points===1?'point':'points'}</p>
    <p className="mt-1 text-sm text-ash">{points>=rewards.points?fmt(rewards.discount)+' off available':(rewards.points-points)+' more until '+fmt(rewards.discount)+' off'}</p>
    <progress className="mt-3 block h-2 w-full accent-tile" aria-label="Progress toward a reward" max={rewards.points} value={Math.min(rewards.points,points)}/>
    {rewards.history.length>0&&<details className="mt-4 border-t border-ink/15 pt-2">
     <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Recent activity</summary>
     <ul className="divide-y divide-ink/10 text-sm">
      {rewards.history.map((entry,index)=><li key={index} className="flex justify-between gap-2 py-2">
       <div className="min-w-0"><p className="capitalize">{entry.kind}</p><p className="break-all text-xs text-ash">{entry.booking_id}</p></div>
       <span className="shrink-0 font-semibold tabular-nums">{entry.points>0?'+':''}{entry.points} pts</span>
      </li>)}
     </ul>
    </details>}
   </aside>}
  </div>}
 </main>;
}
