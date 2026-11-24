'use client';

import {useEffect,useState} from 'react';
import Link from 'next/link';
import {LogoFull} from './Logo';
import RequiredMark from './RequiredMark';
import {signupDraft,clearSignupDraft} from '../lib/signup-draft.js';

const fields=[
 {name:'firstName',label:'First name',autoComplete:'given-name',maxLength:79},
 {name:'lastName',label:'Last name',autoComplete:'family-name',maxLength:79},
 {name:'email',label:'Email',type:'email',autoComplete:'email',maxLength:120},
 {name:'address',label:'Address',autoComplete:'street-address',maxLength:250},
 {name:'age',label:'Age',type:'number',min:18,max:120,step:1},
 {name:'gender',label:'Gender'},
 {name:'password',label:'Password',type:'password',autoComplete:'new-password',minLength:8,maxLength:128},
 {name:'confirmPassword',label:'Retype password',type:'password',autoComplete:'new-password',minLength:8,maxLength:128}
];

const groups=[
 {label:'Personal details',fields:fields.slice(0,6)},
 {label:'Password',fields:fields.slice(6)}
];

export default function SignUp({bookingId,confirm,verifiedEmail,expired}) {
 const [prefill,setPrefill]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[passwordMismatch,setPasswordMismatch]=useState(false),[sentTo,setSentTo]=useState('');
 useEffect(()=>setPrefill(signupDraft(bookingId)),[bookingId]);
 const bookingHref=prefill?.token?'/checkout/'+bookingId+'?t='+encodeURIComponent(prefill.token):'';
 async function submit(event){
  event.preventDefault();
  setError('');
  const form=event.currentTarget;
  const {confirmPassword,...data}=Object.fromEntries(new FormData(form));
  if(confirm&&data.password!==confirmPassword){
   setPasswordMismatch(true);
   form.elements.namedItem('confirmPassword').focus();
   return;
  }
  setPasswordMismatch(false);setBusy(true);
  try{
   const response=await fetch('/api/customer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(confirm?{...data,action:'signup',confirm,bookingId,signupKey:prefill?.signupKey}:{action:'signup-start',email:data.email,bookingId})});
   const result=await response.json();
   if(!response.ok)throw Error(result.error);
   if(!confirm){
    setSentTo(data.email);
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
    <h1 id="signup-title" className="font-display h-lg">Create an account</h1>
    {bookingHref&&<p className="mt-3 break-words text-sm">Reservation <strong>{bookingId}</strong> &middot; <Link className="lnk" href={bookingHref} onClick={()=>clearSignupDraft(bookingId)}>View reservation</Link></p>}
    {expired&&<p role="alert" className="mt-3 text-sm text-red-800">This link has expired or was already used. Request a new link below.</p>}
    <p className="mt-2 text-sm text-ash">{confirm?'All fields are required.':'Verify your email to create an account.'}</p>
    <form key={prefill?'prefilled':'empty'} className="mt-6 space-y-6" onSubmit={submit}>
     {!confirm?<div>
      <label htmlFor="signup-email" className="field-label">Email address<RequiredMark/></label>
      <input id="signup-email" name="email" className="fld mt-1" type="email" autoComplete="email" defaultValue={prefill?.email||''} maxLength={120} required readOnly={busy}
       onChange={()=>{setSentTo('');setError('')}}/>
      {sentTo&&<p role="status" className="mt-3 break-words text-sm text-ash">If <strong>{sentTo}</strong> can be used for a new account, a verification link will arrive shortly. If you already have an account, sign in or reset your password.</p>}
     </div>:groups.map(group=><fieldset className="min-w-0" key={group.label}>
      <legend className="mb-3 text-base font-semibold">{group.label}</legend>
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
       {group.fields.map(({label,name,...input})=><div key={name} className={['email','address'].includes(name)?'sm:col-span-2':undefined}>
        <label className="field-label" htmlFor={'signup-'+name}>{label}<RequiredMark/></label>
        {name==='gender'?<select id="signup-gender" name="gender" className="fld mt-1" defaultValue="" required>
         <option value="" disabled>Select an option</option><option value="woman">Woman</option><option value="man">Man</option>
         <option value="nonbinary">Nonbinary</option><option value="other">Other</option><option value="prefer-not-to-say">Prefer not to say</option>
        </select>:<input id={'signup-'+name} name={name} className="fld mt-1" required defaultValue={name==='email'?verifiedEmail:input.type==='password'?'':prefill?.[name]||''} readOnly={name==='email'}
         onChange={input.type==='password'?()=>setPasswordMismatch(false):undefined}
         aria-invalid={name==='confirmPassword'&&passwordMismatch?true:undefined}
         aria-describedby={name==='age'?'signup-age-hint':name==='password'?'signup-password-hint':name==='confirmPassword'&&passwordMismatch?'signup-password-error':undefined} {...input}/>}
        {name==='confirmPassword'&&passwordMismatch&&<p id="signup-password-error" className="mt-1 text-sm text-red-800" role="alert">Passwords do not match.</p>}
        {name==='age'&&<p id="signup-age-hint" className="mt-1 text-sm text-ash">You must be at least 18.</p>}
        {name==='password'&&<p id="signup-password-hint" className="mt-1 text-sm text-ash">Use at least 8 characters.</p>}
       </div>)}
      </div>
     </fieldset>)}
     {error&&<p className="rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
     <div className="border-t border-line pt-5">
      <button className="btn w-full sm:w-auto" disabled={busy}>{busy?(confirm?'Creating account...':'Sending link...'):confirm?'Create account':sentTo?'Resend verification link':'Send verification link'}</button>
     </div>
    </form>
   </section>
  </div>
 </main>;
}
