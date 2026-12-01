import {after,NextResponse} from 'next/server';
import {cookies} from 'next/headers';
import {currentCustomer} from '../../../lib/customer-auth.js';
import {CUSTOMER_COOKIE, authenticateCustomer, customerSession, deleteCustomerSession, finishVerification, emailPasswordReset, resetCustomerPassword, requestCustomerSignup, registerCustomer} from '../../../lib/customers.js';
import {validEmail} from '../../../lib/rules.js';
import limit from '../../../lib/limit.js';
import {ip} from '../../../lib/ip.js';
import {mailConfigured} from '../../../lib/mail.js';
import {linkBookingAfterSignIn} from '../../../lib/customers.js';
import {SIGNUP_BROWSER_COOKIE,SIGNUP_TTL,signupVerification,cancelCustomerSignup} from '../../../lib/customers.js';

const error = (message,status=400) => NextResponse.json({error:message},{status});
export async function GET(request) {
 if(new URL(request.url).searchParams.get('signup')==='status'){
  const proof=signupVerification((await cookies()).get(SIGNUP_BROWSER_COOKIE)?.value);
  return NextResponse.json({verified:Boolean(proof)},{headers:{'Cache-Control':'private, no-store'}});
 }
 return NextResponse.json({customer:await currentCustomer()},{headers:{'Cache-Control':'private, no-store'}});
}
export async function DELETE() {
 deleteCustomerSession((await cookies()).get(CUSTOMER_COOKIE)?.value);
 const response = NextResponse.json({ok:true});
 response.cookies.delete(CUSTOMER_COOKIE);
 return response;
}
export async function POST(req) {
 const data = await req.json().catch(()=>null);
 if (!data) return error('Invalid request.');
 if(data.action==='signup-cancel'){
  cancelCustomerSignup((await cookies()).get(SIGNUP_BROWSER_COOKIE)?.value);
  const response=NextResponse.json({ok:true});
  response.cookies.delete(SIGNUP_BROWSER_COOKIE);
  return response;
 }
 if (limit('customer:'+ip(req),20,15*60000)) return error('Please try again later.',429);
 const email = String(data.email||'').trim().toLowerCase();
 const password = String(data.password||'');
 if (password.length > 128) return error('Use at most 128 characters for your password.');
 if(data.action==='forgot'){
  if(!validEmail(email))return error('Enter a valid email address.');
  if(!mailConfigured())return error('Password reset email is unavailable right now.',503);
  if(limit('password-reset:'+email,1,60000))return error('Wait one minute between requests before resending.',429);
  after(()=>emailPasswordReset(email,data.next==='reserve'));
  return NextResponse.json({ok:true});
 }
 if(data.action==='reset'){
  if(password!==data.confirmPassword)return error('Passwords do not match.');
  const result=resetCustomerPassword(String(data.reset||''),password);
  if(result.error)return error(result.error);
  return NextResponse.json({ok:true});
 }
 if(data.action==='signup-start'){
  if(!validEmail(email)||email.length>120)return error('Enter a valid email address.');
  if(!mailConfigured())return error('Email verification is unavailable right now.',503);
  if(limit('customer-signup:'+email,1,60000))return error('Wait one minute before requesting another link.',429);
  const result=await requestCustomerSignup(email,data.bookingId);
  if(!result.ok)return error('Could not send a verification email. Try again later.',502);
  const response=NextResponse.json({ok:true});
  response.cookies.set(SIGNUP_BROWSER_COOKIE,result.browserToken,{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/',maxAge:2*SIGNUP_TTL});
  return response;
 }
 let user,bookingLinked=false;
 if(data.action==='signup'){
  const result=registerCustomer({...data,confirm:(await cookies()).get(SIGNUP_BROWSER_COOKIE)?.value});
  if(result.error)return error(result.error);
  user=result.user;
 } else if (data.action === 'verify') {
  const result = finishVerification(String(data.verify||''),password,await currentCustomer());
  if (result.error) return error(result.error);
  user = result.user;
 } else if(!data.action||data.action==='login'){
  user = authenticateCustomer(email,password);
  if (!user) return error('Incorrect email or password.',401);
  bookingLinked=linkBookingAfterSignIn(user,data.bookingId,data.signupKey);
 } else return error('Invalid request.');
 deleteCustomerSession((await cookies()).get(CUSTOMER_COOKIE)?.value);
 const session = customerSession(user);
 const response = NextResponse.json({customer:user,bookingLinked});
 if(data.action==='signup')response.cookies.delete(SIGNUP_BROWSER_COOKIE);
 response.cookies.set(CUSTOMER_COOKIE,session.token,{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/',maxAge:session.maxAge});
 return response;
}
