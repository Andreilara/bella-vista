import {NextResponse} from 'next/server';import limit from '../../../../lib/limit';import {cancelByGuest,lookup} from '../../../../lib/bookings.js';import {ip} from '../../../../lib/ip.js';
import {reconcileCheckout} from '../../../../lib/checkout.js';
export const dynamic='force-dynamic';
export async function POST(req){
 if(limit('cancel:'+ip(req),5,9e5))return NextResponse.json({error:'Too many attempts. Please try again in a few minutes.'},{status:429});
 let b;try{b=await req.json()}catch{b={}}
 const booking=b?.id&&b?.email?lookup(b.id,b.email):null;
 if(booking?.hosted&&booking.canCancel){
  try{
   const checkout=await reconcileCheckout(booking.id,true);
   if(checkout.state==='expired')return NextResponse.json(lookup(b.id,b.email));
   if(checkout.state==='creating'||checkout.state==='open')throw Error();
  }catch{return NextResponse.json({error:'Payment is still being checked. Please try again.'},{status:503})}
 }
 const r=b&&b.id&&b.email?cancelByGuest(b.id,b.email):{error:'Enter your reference and email.',code:400};
 return r.error?NextResponse.json({error:r.error},{status:r.code||400}):NextResponse.json(r.summary)}
