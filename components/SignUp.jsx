'use client';

import {useEffect,useState} from 'react';
import Link from 'next/link';
import {LogoFull} from './Logo';
import RequiredMark from './RequiredMark';
import {ageOn,today} from '../lib/rules.js';
import {MIN_PASSWORD_LENGTH,strongPassword,PASSWORD_HINT} from '../lib/password-rules.js';
import PasswordChecklist from './PasswordChecklist';
import {signupDraft,clearSignupDraft} from '../lib/signup-draft.js';

const fields=[
 {name:'firstName',label:'First name',autoComplete:'given-name',maxLength:79},
 {name:'lastName',label:'Last name',autoComplete:'family-name',maxLength:79},
 {name:'email',label:'Email',type:'email',autoComplete:'email',maxLength:120},
 {name:'address',label:'Address',autoComplete:'street-address',maxLength:250},
 {name:'birthdate',label:'Date of birth',type:'date',autoComplete:'bday'},
 {name:'sex',label:'Sex'},
 {name:'password',label:'Password',type:'password',autoComplete:'new-password',minLength:MIN_PASSWORD_LENGTH,maxLength:128},
 {name:'confirmPassword',label:'Confirm password',type:'password',autoComplete:'new-password',minLength:MIN_PASSWORD_LENGTH,maxLength:128}
];

const groups=[
 {label:'Personal details',fields:fields.slice(0,6)},
 {label:'Password',fields:fields.slice(6)}
];

export default function SignUp({bookingId,confirm,verifiedEmail,expired}) {
 const [prefill,setPrefill]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[passwordMismatch,setPasswordMismatch]=useState(false),[sentTo,setSentTo]=useState('');
 const [birthdate,setBirthdate]=useState(''),[resendAt,setResendAt]=useState(0),[seconds,setSeconds]=useState(0);
 const [password,setPassword]=useState('');
 const [resendNotice,setResendNotice]=useState('');
 const [emailConfirmed,setEmailConfirmed]=useState(false);
 const age=ageOn(birthdate);
 useEffect(()=>{
  if(confirm||!sentTo)return;
  const controller=new AbortController();
  let checking=false;
  const check=async()=>{
   if(checking||controller.signal.aborted)return;
   checking=true;
   try{
    const response=await fetch('/api/customer?signup=status',{cache:'no-store',signal:controller.signal});
    if(response.ok&&!controller.signal.aborted)setEmailConfirmed((await response.json()).verified);
   }catch{}finally{checking=false}
  };
  void check();
  const timer=setInterval(check,2500);
  window.addEventListener('focus',check);
  return()=>{controller.abort();clearInterval(timer);window.removeEventListener('focus',check)};
 },[confirm,sentTo]);
 useEffect(()=>{
  if(!resendAt)return;
  const tick=()=>setSeconds(Math.max(0,Math.ceil((resendAt-Date.now())/1000)));
  tick();
  const timer=setInterval(tick,1000);
  return()=>clearInterval(timer);
 },[resendAt]);
 useEffect(()=>setPrefill(signupDraft(bookingId)),[bookingId]);
 const bookingHref=prefill?.token?'/checkout/'+bookingId+'?t='+encodeURIComponent(prefill.token):'';
 async function cancelSignup(){
  if(busy)return;
  setBusy(true);setError('');
  try{
   const response=await fetch('/api/customer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'signup-cancel'})});
   if(!response.ok)throw Error();
   location.replace('/sign-in');
  }catch{setError('Could not cancel sign-up. Please try again.');setBusy(false)}
 }
 async function submit(event){
  event.preventDefault();
  setError('');
  const form=event.currentTarget;
  const {confirmPassword,...data}=Object.fromEntries(new FormData(form));
  if(!confirm&&seconds>0)return;
  if(confirm&&(age===null||age<18)){setError('You must be at least 18 to create an account.');return}
  if(confirm&&!strongPassword(data.password)){setError(PASSWORD_HINT);return}
  if(confirm&&data.password!==confirmPassword){
   setPasswordMismatch(true);
   form.elements.namedItem('confirmPassword').focus();
   return;
  }
  setPasswordMismatch(false);setBusy(true);
  try{
   const response=await fetch('/api/customer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(confirm?{...data,confirmPassword,action:'signup',signupKey:prefill?.signupKey}:{action:'signup-start',email:data.email,bookingId})});
   const result=await response.json();
   if(!response.ok)throw Error(result.error);
   if(!confirm){
    if(sentTo)setResendNotice(`A new verification email has been sent to ${data.email}.`);
    setEmailConfirmed(false);setSentTo(data.email);setSeconds(60);setResendAt(Date.now()+60000);
    setBusy(false);
    return;
   }
   clearSignupDraft(bookingId);
   location.replace(bookingHref||'/reservations');
  }catch(e){setError(e.message||'Could not create your account.');setBusy(false)}
 }
 return <main className="mx-auto min-h-screen max-w-6xl px-5 py-6 sm:px-8 sm:py-10">
  <header className="flex min-h-12 items-center justify-center">
   <Link href="/"><LogoFull className="h-24"/></Link>
  </header>
  <div className="mt-6 grid overflow-hidden rounded-2xl border border-line bg-surface lg:grid-cols-[minmax(0,.7fr)_minmax(0,1fr)]">
   <div aria-hidden="true" className="hidden bg-night lg:block lg:bg-[url('/experience/house-entrance.webp')] lg:bg-cover lg:bg-center"/>
   <section className="min-w-0 px-5 py-7 sm:px-9 sm:py-9" aria-labelledby="signup-title">
    <h1 id="signup-title" className="font-display h-lg">{sentTo?'Check your inbox':'Create an account'}</h1>
    {bookingHref&&<p className="mt-3 break-words text-sm">Reservation <strong>{bookingId}</strong> &middot; <Link className="lnk" href={bookingHref} onClick={()=>clearSignupDraft(bookingId)}>View reservation</Link></p>}
    {expired&&<p role="alert" className="mt-3 text-sm text-red-800">This link has expired or was already used. Request a new link below.</p>}
    {!sentTo&&<p className="mt-2 text-sm text-ash">{confirm?'All fields are required.':'Verify your email to create an account.'}</p>}
    <form key={prefill?'prefilled':'empty'} className="mt-6 space-y-6" onSubmit={submit}>
     {!confirm?(sentTo?<div className="space-y-3">
      <input type="hidden" name="email" value={sentTo}/>
      <p className="break-words">We've sent a verification link to {sentTo}. Click the "Confirm Email Address" button in the email to verify it. The link expires in 24 hours.</p>
      <p className="text-sm text-ash">Didn't get it? Check your spam folder or <button type="submit" className="lnk" disabled={busy||seconds>0}>Resend email</button>.</p>
      {seconds>0&&<p className="text-sm text-ash">Resend available in {seconds}s.</p>}
      {resendNotice&&<p role="status" className="text-sm text-tile">{resendNotice}</p>}
     </div>:<div>
      <label htmlFor="signup-email" className="field-label">Email address<RequiredMark/></label>
      <input id="signup-email" name="email" className="fld mt-1" type="email" autoComplete="email" defaultValue={prefill?.email||''} maxLength={120} required readOnly={busy}
       onChange={()=>{setSentTo('');setError('')}}/>
     </div>):groups.map(group=><fieldset className="min-w-0" key={group.label}>
      <legend className="mb-3 text-base font-semibold">{group.label}</legend>
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
       {group.fields.map(({label,name,...input})=><div key={name} className={['email','address'].includes(name)?'sm:col-span-2':undefined}>
        <label className="field-label" htmlFor={'signup-'+name}>{label}<RequiredMark/></label>
        {name==='sex'?<select id="signup-sex" name="sex" className="fld mt-1" defaultValue="" required>
         <option value="" disabled>Select an option</option><option value="male">Male</option><option value="female">Female</option>
        </select>:<input id={'signup-'+name} name={name} className="fld mt-1" required defaultValue={name==='email'?verifiedEmail:input.type==='password'?'':prefill?.[name]||''} readOnly={name==='email'}
         onChange={name==='birthdate'?e=>setBirthdate(e.target.value):input.type==='password'?e=>{setPasswordMismatch(false);if(name==='password')setPassword(e.target.value)}:undefined}
         max={name==='birthdate'?today():undefined}
         aria-invalid={name==='confirmPassword'&&passwordMismatch?true:undefined}
         aria-describedby={name==='birthdate'?'signup-age-hint':name==='password'?'signup-password-hint':name==='confirmPassword'&&passwordMismatch?'signup-password-error':undefined} {...input}/>}
        {name==='confirmPassword'&&passwordMismatch&&<p id="signup-password-error" className="mt-1 text-sm text-red-800" role="alert">Passwords do not match.</p>}
        {name==='birthdate'&&<p id="signup-age-hint" className="mt-1 text-sm text-ash">{age!==null&&<>Age {age}. </>}You must be at least 18.</p>}
        {name==='password'&&<PasswordChecklist id="signup-password-hint" password={password}/>}
       </div>)}
      </div>
     </fieldset>)}
     {error&&<p className="rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
     {!sentTo&&<div className="flex flex-wrap gap-3 border-t border-line pt-5">
      <button className="btn w-full sm:w-auto" disabled={busy}>{busy?(confirm?'Creating account...':'Sending link...'):confirm?'Create account':'Send verification link'}</button>
      {confirm&&<button type="button" className="pill" disabled={busy} onClick={cancelSignup}>Cancel</button>}
     </div>}
     {!confirm&&emailConfirmed&&<Link href="/sign-up?continue=1" prefetch={false} className="btn inline-block">Continue to create account</Link>}
    </form>
   </section>
  </div>
 </main>;
}
