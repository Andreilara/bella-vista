'use client';
import {useEffect,useState} from 'react';
import PasswordChecklist from './PasswordChecklist';
import LoadingSkeleton from './LoadingSkeleton';
import {MIN_PASSWORD_LENGTH,strongPassword,PASSWORD_HINT} from '../lib/password-rules.js';

export default function ProfileEditor({staff=false,compact=false,emailChangeToken='',activeSection,onSectionChange}){
 const endpoint='/api/profile'+(staff?'?portal=staff':'');
 const [profile,setProfile]=useState(null),[token,setToken]=useState(''),[password,setPassword]=useState('');
 const [feedback,setFeedback]=useState(null),[busy,setBusy]=useState(false);
 const [localSection,setSection]=useState('name');
 const section=activeSection??localSection;
 useEffect(()=>{
  const url=new URL(location.href);
  const emailToken=emailChangeToken||(url.searchParams.get('verifyEmailChange')??'');
  if(emailToken){
   setToken(emailToken);
   if(onSectionChange)onSectionChange('email');
   else setSection('email');
  }
  if(url.searchParams.has('verifyEmailChange')){
   url.searchParams.delete('verifyEmailChange');
   history.replaceState(history.state,'',url);
  }
  fetch(endpoint).then(async response=>{
   if(!response.ok)throw Error();
   setProfile((await response.json()).profile);
  }).catch(()=>setFeedback({error:'Could not load your account details.'}));
 },[endpoint,emailChangeToken,onSectionChange]);
 async function save(event,action){
  event.preventDefault();
  const form=event.currentTarget,fields=Object.fromEntries(new FormData(form));
  if(action==='password'&&!strongPassword(fields.password)){setFeedback({error:PASSWORD_HINT});return}
  if(action==='password'&&fields.password!==fields.confirmPassword){setFeedback({error:'Passwords do not match.'});return}
  setBusy(true);setFeedback(null);
  try{
   const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...fields,action,token})});
   const result=await response.json();
   if(!response.ok)throw Error(result.error);
   if(action==='password'){location.assign('/sign-in');return}
   if(action==='name'||action==='verify-email'){location.reload();return}
   form.reset();
   setFeedback({message:'Check the new inbox for the verification link. Your current email stays in place until you confirm.'});
  }catch(error){setFeedback({error:error.message||'Could not save your changes.'})}
  finally{setBusy(false)}
 }
 const names=profile?.name?.trim().split(/\s+/)??[];
 return <section className={compact?'mt-4 space-y-4':'card mt-5 space-y-5 p-5'} aria-label="Account details">
  {!compact&&<h2 className="font-display h-md">Account details</h2>}
  {compact&&activeSection===undefined&&<div role="group" aria-label="Settings sections" className="flex flex-wrap gap-2 border-b border-line pb-3">
   {[['name','Name'],['email','Email'],['password','Password']].map(([value,label])=><button key={value} type="button" aria-pressed={section===value} disabled={busy} onClick={()=>{setSection(value);setPassword('');setFeedback(null)}} className={section===value?'pill !border-tile !bg-fog':'pill'}>{label}</button>)}
  </div>}
  {feedback&&<p className={feedback.error?'text-sm text-red-800':'text-sm text-tile'} role={feedback.error?'alert':'status'}>{feedback.error||feedback.message}</p>}
  {!profile&&!feedback&&<LoadingSkeleton label="Loading account details" variant="form"/>}
  {profile&&<>
   {token&&(!compact||section==='email')&&<form onSubmit={event=>save(event,'verify-email')}><button className="btn" disabled={busy}>Confirm new email</button></form>}
   {(!compact||section==='name')&&<form className="space-y-3" onSubmit={event=>save(event,'name')}>
    {staff?<label className="field-stack">Full name<input name="name" className="fld" defaultValue={profile.name} maxLength={80} required/></label>:<div className="grid gap-3 sm:grid-cols-2">
     <label className="field-stack">First name<input name="firstName" className="fld" defaultValue={profile.firstName||names[0]} maxLength={79} required/></label>
     <label className="field-stack">Last name<input name="lastName" className="fld" defaultValue={profile.lastName||names.slice(1).join(' ')} maxLength={79} required/></label>
    </div>}
    <button className="pill" disabled={busy}>Save name</button>
   </form>}
   {(!compact||section==='email')&&<form className={compact?'space-y-3':'space-y-3 border-t border-line pt-4'} onSubmit={event=>save(event,'email')}>
    <p className="break-all text-sm text-ash">{profile.email?'Current email '+profile.email:'No verified email on file.'}</p>
    <label className="field-stack">New email address<input type="email" name="email" className="fld" autoComplete="email" maxLength={120} required/></label>
    <label className="field-stack">Current password<input type="password" name="currentPassword" className="fld" autoComplete="current-password" required/></label>
    <button className="pill" disabled={busy}>Send verification link</button>
   </form>}
   {!staff&&(!compact||section==='password')&&<form className={compact?'space-y-3':'space-y-3 border-t border-line pt-4'} onSubmit={event=>save(event,'password')}>
    {!compact&&<h3 className="font-display h-md">Change password</h3>}
    <label className="field-stack">Current password<input type="password" name="currentPassword" className="fld" autoComplete="current-password" required/></label>
    <label className="field-stack">New password<input type="password" name="password" className="fld" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} maxLength={128} aria-describedby="profile-password-checklist" value={password} onChange={event=>setPassword(event.target.value)} required/></label>
    <PasswordChecklist id="profile-password-checklist" password={password}/>
    <label className="field-stack">Confirm password<input type="password" name="confirmPassword" className="fld" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} maxLength={128} required/></label>
    <button className="btn" disabled={busy}>Save new password</button>
   </form>}
  </>}
 </section>;
}
