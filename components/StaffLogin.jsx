'use client';
import {useEffect,useState} from 'react';import Link from 'next/link';import BackLink from './BackLink';import {LogoFull} from './Logo';
import {signupDraft,clearSignupDraft} from '../lib/signup-draft.js';
import PasswordChecklist from './PasswordChecklist';
import {MIN_PASSWORD_LENGTH,strongPassword,PASSWORD_HINT} from '../lib/password-rules.js';
const Eye=({off})=><svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>{off&&<path d="M4 4l16 16"/>}</svg>;
export default function StaffLogin({staffPortal=false,returnTo, bookingId, fromBooking, verification, verify, reset, existing}){
 const [mode,setMode]=useState(reset?'reset':verification?'verify':verify?'expired':'in'),[u,setU]=useState(verification?.email||''),[pw,setPw]=useState(''),[show,setShow]=useState(false),[err,setErr]=useState(''),[busy,setBusy]=useState(false),[sent,setSent]=useState(false),[sentTo,setSentTo]=useState('');
 const address=u.trim().toLowerCase();
 const [confirmation,setConfirmation]=useState('');
 const canResend=mode==='forgot'&&!!sentTo&&address===sentTo;
 useEffect(()=>{
  if(verify)return;
  try{
   const email=signupDraft(bookingId)?.email||(fromBooking?JSON.parse(sessionStorage.getItem('bv-resume-booking'))?.fields?.email:'');
   if(email)setU(current=>current||email);
  }catch{}
 },[bookingId,fromBooking,verify]);
 const go=m=>{setMode(m);setErr('');setSent(false);setSentTo('');setShow(false);setPw('');setConfirmation('')};
 const post=async(url,body)=>{try{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return{ok:r.ok,j:await r.json().catch(()=>({}))}}catch{return{ok:false,j:{error:'Could not reach the server. Check your connection and try again.'}}}};
 const signIn=async e=>{
  e.preventDefault();setErr('');setBusy(true);
  const booking=signupDraft(bookingId);
  const {ok,j}=staffPortal
   ?await post('/api/admin',{username:u,password:pw})
   :await post('/api/customer',{action:'login',email:address,password:pw,bookingId,signupKey:booking?.signupKey});
  setBusy(false);
  if(!ok){setErr(j.error||'Sign-in failed.');return}
  if(j.bookingLinked)clearSignupDraft(bookingId);
  location.replace(staffPortal?'/admin':j.bookingLinked&&booking?.token?'/checkout/'+bookingId+'?t='+encodeURIComponent(booking.token):returnTo||'/reservations');
 };
 const recover=async e=>{
  e.preventDefault();setErr('');
  if(mode==='reset'&&!strongPassword(pw)){setErr(PASSWORD_HINT);return}
  if(mode==='reset'&&pw!==confirmation){setErr('Passwords do not match.');return}
  setBusy(true);
  const {ok,j}=mode==='staff-reset'
   ?await post('/api/admin/reset-request',{username:u.trim()})
   :await post('/api/customer',{action:mode,email:address,password:pw,confirmPassword:confirmation,reset,next:fromBooking?'reserve':undefined});
  setBusy(false);
  if(!ok)setErr(j.error||'Please try again.');
  else if(mode==='forgot')setSentTo(address);
  else setSent(true);
 };
 return <main className="staff-signin"><div className="staff-signin-frame"><div className="staff-signin-brand on-dark"><BackLink href={fromBooking?returnTo:'/'}>{fromBooking?'Back to reservation':undefined}</BackLink><LogoFull className="h-24 sm:h-32"/></div><div className="staff-signin-form">
  {mode==='in'?<form onSubmit={signIn} noValidate>
   <h1 className="font-display h-lg">{staffPortal?'Staff sign in':'Sign in'}</h1>
   <label className="field-label mt-5" htmlFor="st-user">{staffPortal?'Username':'Email address'}</label>
   <input id="st-user" autoFocus value={u} onChange={e=>setU(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} className="fld mt-1"/>
   <label className="field-label mt-6" htmlFor="st-pass">Password</label>
   <div className="relative mt-1"><input id="st-pass" type={show?'text':'password'} value={pw} onChange={e=>setPw(e.target.value)} autoComplete="current-password" autoCapitalize="none" spellCheck={false} className="fld !pr-12"/>
    <button type="button" onClick={()=>setShow(s=>!s)} aria-pressed={show} aria-label="Show password" className="absolute right-0 top-0 grid h-full w-12 place-items-center rounded-md text-ash hover:text-ink"><Eye off={show}/></button></div>
   <p className="mt-3 min-h-[1.25rem] text-sm font-medium text-red-700" role="alert">{err}</p>
   <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1"><button disabled={busy} className="btn px-7">{busy?'Signing in…':'Sign in'}</button>
    <button type="button" onClick={()=>go(staffPortal?'staff-reset':'forgot')} className="tap lnk text-sm text-tile">Forgot password?</button></div>{!staffPortal&&<Link href="/sign-up" className="lnk mt-4 inline-block">Create an account</Link>}</form>
  :mode==='expired'?<div><h1 className="font-display h-md">Verification link expired</h1><p className="mt-3">Sign in if you already have an account, or create one below.</p><Link href="/sign-up" className="btn mt-5">Create an account</Link></div>
  :mode==='verify'?<form onSubmit={async e=>{
   e.preventDefault();setBusy(true);setErr('');
   const {ok,j}=await post('/api/customer',{action:'verify',password:pw,verify});
   setBusy(false);
   if(ok)location.replace(returnTo||'/reservations');
   else setErr(j.error||'Verification failed.');
  }}>
   <h1 className="font-display h-lg">{existing?'Sign in to finish linking':'Link a reservation'}</h1>
   {!existing&&<p className="mt-3 text-sm">Create an account using this email, then reopen this link to finish. <Link className="lnk" href="/sign-up">Create an account</Link></p>}
   <label className="field-label mt-5" htmlFor="customer-email">Email</label>
   <input id="customer-email" className="fld mt-1" type="email" value={u} readOnly autoComplete="email"/>
   <label className="field-label mt-5" htmlFor="customer-password">Password</label>
   <input id="customer-password" className="fld mt-1" type="password" value={pw} onChange={e=>setPw(e.target.value)} autoComplete={existing?'current-password':'new-password'} required={!existing}/>
   <p role="alert" className="mt-3 text-sm text-red-700">{err}</p>
   <button className="btn mt-3" disabled={busy}>{busy?'Please wait...':'Finish verification'}</button>
   <p className="mt-6"><BackLink onClick={()=>go('in')}>Back to sign in</BackLink></p>
  </form>:<form onSubmit={recover}>
   <h1 className="font-display h-md">{mode==='reset'?'Choose a new password':mode==='staff-reset'?'Staff password help':'Forgot password?'}</h1>
   {mode!=='forgot'&&sent?<p role="status" className="card mt-5 p-4 text-sm">
    {mode==='reset'?'Your password has been changed. You can sign in now.':'If that staff account exists, an administrator will receive your request.'}
   </p>:<>
    {mode==='reset'?<>
     <label className="field-label mt-5" htmlFor="new-password">New password</label>
     <div className="relative mt-1"><input id="new-password" className="fld !pr-12" type={show?'text':'password'} autoComplete="new-password" value={pw} onChange={e=>setPw(e.target.value)} minLength={MIN_PASSWORD_LENGTH} maxLength={128} aria-describedby="new-password-hint" required/>
      <button type="button" onClick={()=>setShow(value=>!value)} aria-pressed={show} aria-label={show?'Hide password':'Show password'} className="absolute right-0 top-0 grid h-full w-12 place-items-center rounded-md text-ash hover:text-ink"><Eye off={show}/></button></div>
     <PasswordChecklist id="new-password-hint" password={pw}/>
     <label className="field-label mt-5" htmlFor="reset-confirm-password">Confirm password</label>
     <input id="reset-confirm-password" className="fld mt-1" type={show?'text':'password'} autoComplete="new-password" value={confirmation} onChange={e=>setConfirmation(e.target.value)} minLength={MIN_PASSWORD_LENGTH} maxLength={128} required/>
    </>:mode==='staff-reset'?<>
     <label className="field-label mt-5" htmlFor="reset-username">Staff username</label>
     <input id="reset-username" readOnly={busy} className="fld mt-1" autoComplete="username" value={u} onChange={e=>{setU(e.target.value);setErr('')}} maxLength={40} required/>
    </>:<>
     <label className="field-label mt-5" htmlFor="reset-email">Email address</label>
     <input id="reset-email" readOnly={busy} className="fld mt-1" type="email" autoComplete="email" value={u} onChange={e=>{setU(e.target.value);setErr('')}} required/>
    </>}
    {canResend&&!err&&<p role="status" className="mt-3 text-sm">If an account uses that email, we will send a link to reset its password.</p>}
    <p className="mt-3 text-sm text-red-700" role="alert">{err}</p>
    <button disabled={busy} className="btn mt-3 px-7">{busy?'Please wait...':mode==='reset'?'Save new password':mode==='staff-reset'?'Request password reset':canResend?'Resend reset link':'Email me a reset link'}</button>
   </>}
   <p className="mt-6"><BackLink onClick={()=>go('in')}>Back to sign in</BackLink></p>
  </form>}
 </div></div></main>}
