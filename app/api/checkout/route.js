import {after,NextResponse} from 'next/server';
import {voucher} from '../../../lib/bookings.js';
import {confirmMockPayment,hostedCheckout,isMockCheckout,reconcileCheckout,sendCheckoutConfirmation} from '../../../lib/checkout.js';
import limit from '../../../lib/limit.js';
import {ip} from '../../../lib/ip.js';

export async function POST(req) {
 if (limit('checkout:'+ip(req),30,60000)) return NextResponse.json({error:'Please wait before checking again.'},{status:429});
 const body = await req.json().catch(()=>null);
 const booking = body && voucher(body.id,body.token);
 if (!booking || !hostedCheckout(booking.id)) return NextResponse.json({error:'Checkout not found.'},{status:404});
 try {
  let checkout;
  if(body.action==='pay'){
   const result=confirmMockPayment(booking.id,body.method);
   if(result.error)return NextResponse.json({
    error:result.error,state:hostedCheckout(booking.id).state,booking:voucher(booking.id,body.token)
   },{status:result.code});
   checkout=result.checkout;
  }else{
   checkout=reconcileCheckout(booking.id,body.abandon===true);
  }
  if(checkout.state==='paid'){
   if(body.retryEmail===true)await sendCheckoutConfirmation(booking.id,true);
   else after(()=>sendCheckoutConfirmation(booking.id));
  }
  const email=hostedCheckout(booking.id);
  const emailState=email.email_state==='sending'&&(!email.email_started_at||Date.now()-email.email_started_at>=60000)?'failed':email.email_state;
  return NextResponse.json({state:checkout.state,emailState,paymentReference:isMockCheckout(checkout)?checkout.payment_id:null,booking:voucher(booking.id,body.token)});
 } catch {
  return NextResponse.json({error:'Payment verification is temporarily unavailable. Check again shortly.'},{status:503});
 }
}
