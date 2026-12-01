'use client';

import {useEffect,useState} from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Logo from './Logo';
import PayInfo from './PayInfo';
import ActionDialog from './ActionDialog';
import LoadingSkeleton from './LoadingSkeleton';
import {signupDraft} from '../lib/signup-draft.js';
import {MOCK_METHODS} from '../lib/payment-methods.js';
import {mockPaymentData} from '../lib/mock-payment-data.js';
import {fmt} from '../lib/rules.js';
import {fmtShort} from '../lib/format.js';

function Chevron(){
 return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" className="ml-auto text-tile"><path d="m6 4 4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}

function MethodLogos({method}){
 return <span className="flex w-16 shrink-0 items-center justify-center gap-1.5">
  {method.logos.map(logo=><Image key={logo} src={'/payment/'+logo+'.svg'} alt="" width={method.id==='card'?28:64} height={20} unoptimized className={method.id==='card'?'h-5 w-7 object-contain':'h-5 w-16 object-contain'}/>)}
 </span>;
}

export default function CheckoutResult({booking,mock,enabled,customer,claimable}){
 const [result,setResult]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [method,setMethod]=useState(null),[fields,setFields]=useState([]),[accountDraft,setAccountDraft]=useState(false);
 const [abandon,setAbandon]=useState(false);
 useEffect(()=>setAccountDraft(!!signupDraft(booking.id)),[booking.id]);

 async function check(options={}){
  setBusy(true);setError('');
  try{
   const response=await fetch('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:booking.id,token:booking.token,...options})});
   const data=await response.json();
   if(data.booking)setResult(data);
   if(!response.ok)throw new Error(data.error);
   if(['confirmed','completed'].includes(data.booking?.status)&&!customer&&signupDraft(booking.id)){
    location.replace('/sign-up?booking='+encodeURIComponent(booking.id));
   }
  }catch(e){setError(e.message||'Could not check payment.')}finally{setBusy(false)}
 }
 useEffect(()=>{if(booking.hosted)check()},[booking.id]);
 const current=result?.booking||booking;
 const confirmed=['confirmed','completed'].includes(current.status);
 const closed=!!current&&['expired','cancelled'].includes(current.status);
 const signupHref='/sign-up?booking='+booking.id;
 const balance=Math.max(0,confirmed?current.balance:current.balance-Math.max(0,current.down-current.paid));
 function pick(option){
  setError('');
  setMethod(option);
  setFields(mockPaymentData(option.id));
 }
 return <main className="mx-auto min-h-screen max-w-6xl px-5 py-6 sm:px-8 sm:py-10">
  <header className="flex min-h-12 flex-wrap items-center justify-between gap-x-5 gap-y-2">
   <Link href="/"><Logo/></Link>
   <Link className="lnk inline-flex min-h-11 items-center text-sm" href={'/my-booking?ref='+booking.id}>Find this reservation</Link>
  </header>
  <h1 className="font-display h-xl mt-7 sm:mt-10">{confirmed?'Reservation confirmed':closed?'Checkout closed':'Reservation payment'}</h1>
  <div className="mt-5 grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_minmax(18rem,.72fr)] md:gap-7">
   <aside className="min-w-0 rounded-2xl border border-line bg-fog p-5 md:col-start-2 md:row-start-1 sm:p-6" aria-labelledby="checkout-summary">
    <h2 id="checkout-summary" className="font-display h-md">Your stay</h2>
    <p className="mt-2 break-words font-semibold">{current.units.map(unit=>unit.unit).join(', ')}</p>
    <p className="mt-1 text-sm text-ash">{fmtShort(current.in)} &ndash; {fmtShort(current.out)}</p>
    <p className="mt-1 break-words text-sm text-ash">Booking reference <span className="font-semibold text-ink">{current.id}</span></p>
    <dl className="mt-4 space-y-2 border-t border-ink/15 pt-4 text-sm tabular-nums">
     <div className="flex justify-between gap-3"><dt>Booking total</dt><dd>{fmt(current.total)}</dd></div>
     {current.discount>0&&<div className="flex justify-between gap-3"><dt>Loyalty discount</dt><dd>{fmt(current.discount)}</dd></div>}
     <div className="flex justify-between gap-3 font-semibold"><dt>50% downpayment</dt><dd>{fmt(current.down)}</dd></div>
     <div className="flex justify-between gap-3"><dt>{mock?'Deposit recorded':'Amount paid'}</dt><dd>{fmt(current.paid)}</dd></div>
     <div className="flex justify-between gap-3 border-t border-ink/15 pt-3 font-semibold"><dt>{confirmed?'Balance due at check-in':'Balance after deposit'}</dt><dd>{fmt(balance)}</dd></div>
    </dl>
   </aside>
   <section className="min-w-0 rounded-2xl border border-line bg-surface p-5 sm:p-6 md:col-start-1 md:row-start-1" aria-label="Checkout actions" aria-busy={busy}>
    {error&&<p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {booking.hosted&&!result&&!error?<LoadingSkeleton label="Checking reservation payment" variant="actions"/>:<>
    {!booking.hosted&&current.status==='pending'&&<PayInfo id={current.id} down={Math.max(0,current.down-current.paid)} dueBy={current.dueBy}/>}
    {mock&&!enabled&&!closed&&!confirmed&&<p role="status">Checkout is unavailable right now.</p>}
    {mock&&enabled&&!closed&&!confirmed&&(
     current.down===0?<button className="btn" disabled={busy} onClick={()=>check({action:'pay'})}>Confirm with rewards</button>
     :method?<div>
      <div className="flex flex-wrap items-center justify-between gap-2">
       <h2 className="font-display h-md flex items-center gap-3"><MethodLogos method={method}/>{method.name}</h2>
       <button className="lnk inline-flex min-h-11 items-center text-sm" disabled={busy} onClick={()=>{setMethod(null);setError('')}}>Change method</button>
      </div>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
       {fields.map(([label,value])=><div key={label} className="min-w-0 rounded-lg bg-paper px-3 py-2.5">
        <dt className="text-sm text-ash">{label}</dt>
        <dd className="break-words font-semibold tabular-nums">{value}</dd>
       </div>)}
      </dl>
      <p className="mt-4 text-sm text-ash">No money is collected through this checkout.</p>
      <button className="btn mt-4 w-full sm:w-auto" disabled={busy} onClick={()=>check({action:'pay',method:method.id})}>
       {busy?'Processing...':'Confirm reservation'}
      </button>
     </div>:<div>
      <h2 className="font-display h-md">Choose a payment method</h2>
      <p className="mt-1 text-sm text-ash">No money is collected through this checkout.</p>
      <div className="mt-4 grid gap-2">
       {MOCK_METHODS.map(option=><button type="button" key={option.id} disabled={busy} className="flex min-h-14 items-center gap-3 rounded-lg border border-line bg-paper px-3 py-2 text-left font-semibold transition-colors hover:border-tile hover:bg-fog focus-visible:outline-2 focus-visible:outline-tile disabled:opacity-60" onClick={()=>pick(option)}>
        <MethodLogos method={option}/>{option.name}<Chevron/>
       </button>)}
      </div>
     </div>
    )}
    {mock&&!closed&&!confirmed&&<>
     <button type="button" className="lnk mt-3 min-h-11 text-sm" disabled={busy} onClick={()=>{setError('');setAbandon(true)}}>Abandon checkout</button>
     {abandon&&<ActionDialog title="Abandon checkout?" busy={busy} onClose={()=>setAbandon(false)}>
      <p className="mt-2 text-sm text-ash">This releases the dates held for your unpaid reservation.</p>
      {error&&<p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-line pt-4">
       <button autoFocus type="button" className="pill" disabled={busy} onClick={()=>setAbandon(false)}>Keep checkout</button>
       <button type="button" className="btn !bg-red-800" disabled={busy} onClick={()=>check({abandon:true})}>{busy?'Closing…':'Abandon checkout'}</button>
      </div>
     </ActionDialog>}
    </>}
    {booking.hosted&&!mock&&!closed&&!confirmed&&<p>Contact Bella Vista to check this earlier checkout.</p>}
    {closed&&<Link className="btn" href="/?reserve=1#reserve">Start a new reservation</Link>}
    {confirmed&&<div className="flex flex-wrap gap-3">
     <Link className="btn" href={'/voucher/'+current.id+'?t='+current.token}>Open your voucher</Link>
     {!customer&&accountDraft&&<Link className="pill" href={signupHref}>Continue to create an account</Link>}
     {!customer&&claimable&&!accountDraft&&<Link className="pill" href="/sign-up">Create an account</Link>}
    </div>}
    </>}
   </section>
  </div>
 </main>;
}
