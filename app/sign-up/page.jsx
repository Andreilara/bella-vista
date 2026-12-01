import SignUp from '../../components/SignUp';
import {cookies} from 'next/headers';
import {signupVerification,SIGNUP_BROWSER_COOKIE} from '../../lib/customers.js';

export const metadata={title:'Create an account',robots:{index:false,follow:false},referrer:'no-referrer'};

export default async function SignUpPage({searchParams}) {
 const params=await searchParams;
 const browserToken=(await cookies()).get(SIGNUP_BROWSER_COOKIE)?.value;
 const proof=signupVerification(browserToken);
 const bookingId=proof?.bookingId||(typeof params.booking==='string'&&/^BV-[A-F0-9]{8}$/.test(params.booking)?params.booking:'');
 return <SignUp bookingId={bookingId} confirm={Boolean(proof)} waiting={Boolean(browserToken&&!proof)} verifiedEmail={proof?.email} expired={Boolean(params.confirm&&!proof)}/>;
}
