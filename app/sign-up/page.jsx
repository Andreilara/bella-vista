import SignUp from '../../components/SignUp';
import {cookies} from 'next/headers';
import {signupVerification,SIGNUP_BROWSER_COOKIE} from '../../lib/customers.js';

export const metadata={title:'Create an account',robots:{index:false,follow:false},referrer:'no-referrer'};

export default async function SignUpPage({searchParams}) {
 const params=await searchParams;
 const proof=params.continue==='1'?signupVerification((await cookies()).get(SIGNUP_BROWSER_COOKIE)?.value):null;
 const bookingId=proof?.bookingId||(typeof params.booking==='string'&&/^BV-[A-F0-9]{8}$/.test(params.booking)?params.booking:'');
 const continueSignup=params.continue==='1'&&Boolean(proof);
 return <SignUp key={continueSignup?'account-form':'email-entry'} bookingId={bookingId} confirm={continueSignup} verifiedEmail={proof?.email} expired={Boolean(params.confirm&&!proof)}/>;
}
