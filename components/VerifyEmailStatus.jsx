'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import LoadingSkeleton from './LoadingSkeleton';

const messages={
 confirmed:['Email confirmed 🎉','Thank you for confirming your email address. Your email has been successfully verified.'],
 already:['Already confirmed',"This email address has already been verified. You're all set."],
 expired:['This link has expired','For your security, verification links expire after 24 hours. Request a new one below.'],
 invalid:['Invalid verification link','This link is invalid or has already been used. Please request a new verification email.'],
 error:['Confirm email address','Something went wrong while verifying your email. Please try again in a moment.']
};

export default function VerifyEmailStatus({token}){
 const request=useRef(null),[status,setStatus]=useState(''),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  let active=true;
  if(!request.current||request.current.token!==token||request.current.attempt!==attempt){
   const result=!/^[-\w]{43}$/.test(token)?Promise.resolve('invalid'):
    fetch('/api/verify-email',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token})})
    .then(async response=>response.ok?(await response.json()).status:'error').catch(()=>'error');
   request.current={token,attempt,result};
  }
  request.current.result.then(value=>{if(active)setStatus(Object.hasOwn(messages,value)?value:'error')});
  return()=>{active=false};
 },[token,attempt]);
 const message=messages[status],verified=status==='confirmed'||status==='already';
 return <main className="mx-auto max-w-lg px-5 py-16">
  <section className="card space-y-5 p-6 sm:p-8">
   {!message?<LoadingSkeleton label="Verifying email address" variant="actions"/>:<>
    <h1 className="font-display h-lg">{message[0]}</h1>
    <p role={status==='error'?'alert':'status'}>{message[1]}</p>
    {verified?<p className="text-sm text-ash">Return to the sign-up tab where you requested the email.</p>
     :status==='error'?<button type="button" className="pill" onClick={()=>{setStatus('');setAttempt(value=>value+1)}}>Try again</button>
     :<Link href="/sign-up" prefetch={false} className="btn">Send a new verification email</Link>}
   </>}
  </section>
 </main>;
}
