import SignUp from '../../components/SignUp';
import {signupVerification} from '../../lib/customers.js';

export const metadata={title:'Create an account',robots:{index:false,follow:false},referrer:'no-referrer'};

export default async function SignUpPage({searchParams}) {
 const params=await searchParams;
 const bookingId=typeof params.booking==='string'&&/^BV-[A-F0-9]{8}$/.test(params.booking)?params.booking:'';
 const confirm=typeof params.confirm==='string'?params.confirm:'';
 const proof=confirm?signupVerification(confirm):null;
 return <SignUp bookingId={bookingId} confirm={proof?confirm:''} verifiedEmail={proof?.email} expired={!!confirm&&!proof}/>;
}
