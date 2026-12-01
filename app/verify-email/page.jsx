import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import Link from 'next/link';
import {confirmSignupEmail,SIGNUP_BROWSER_COOKIE} from '../../lib/customers.js';

export const metadata={title:'Confirm email address',robots:{index:false,follow:false},referrer:'no-referrer'};

async function confirm(form){
 'use server';
 const browserToken=(await cookies()).get(SIGNUP_BROWSER_COOKIE)?.value;
 const result=confirmSignupEmail(form.get('token'),browserToken);
 redirect(result.sameBrowser?'/sign-up':result.ok?'/verify-email?confirmed=1':'/verify-email?expired=1');
}

export default async function VerifyEmail({searchParams}){
 const {token,confirmed,expired}=await searchParams;
 const valid=typeof token==='string'&&/^[-\w]{43}$/.test(token);
 return <main className="mx-auto max-w-lg px-5 py-16">
  <section className="card space-y-5 p-6 sm:p-8">
   <h1 className="font-display h-lg">{confirmed==='1'?'Email confirmed':'Confirm email address'}</h1>
   {confirmed==='1'?<p>Return to the browser where you started signing up. The account creation form will open there.</p>
    :expired==='1'||!valid?<><p>This link is invalid, expired, or already used. Return to the original browser to continue or request another link.</p><Link href="/sign-up" className="lnk">Go to sign-up</Link></>
    :<form action={confirm} className="space-y-5">
     <p>Confirm this email address for Bella Vista. You’ll finish creating your account in the browser where you started.</p>
     <input type="hidden" name="token" value={token}/>
     <button className="btn">Confirm Email Address</button>
    </form>}
  </section>
 </main>;
}
