import {NextResponse} from 'next/server';
import {currentCustomer} from '../../../../lib/customer-auth.js';
import {bookingsForUser,getBooking,getDb,getGroup} from '../../../../lib/db.js';
import {cancelByGuest,reschedule,submitReview,summarize} from '../../../../lib/bookings.js';
import {mockEnabled,reconcileCheckout,reconcileExpiredCheckouts} from '../../../../lib/checkout.js';
import {rewardBalance,REWARDS} from '../../../../lib/loyalty.js';

export async function GET() {
 const user = await currentCustomer();
 if (!user) return NextResponse.json({error:'Sign in to view reservations.'},{status:401});
 await reconcileExpiredCheckouts();
 const bookings = bookingsForUser(user.id).map(row=>summarize(getGroup(row.group)));
 const history = getDb().prepare("SELECT booking_id,points,kind,at FROM loyalty_history WHERE user_id=? AND kind NOT IN ('reserved','reservation settled') ORDER BY id DESC LIMIT 8").all(user.id);
 return NextResponse.json({user,bookings,hosted:mockEnabled(),rewards:{...REWARDS,balance:rewardBalance(user.id),history}});
}

export async function POST(req) {
 const user = await currentCustomer();
 if (!user) return NextResponse.json({error:'Sign in to manage reservations.'},{status:401});
 const body = await req.json().catch(()=>null);
 const booking = typeof body?.id==='string' ? getBooking(body.id) : null;
 if (booking?.userId!==user.id) return NextResponse.json({error:'Reservation not found.'},{status:404});
 let result;
 if (body.action==='cancel') {
  const summary=summarize(getGroup(booking.group));
  if(!summary.canCancel)return NextResponse.json({error:'This reservation can no longer be cancelled online.'},{status:400});
  try {
   const checkout=await reconcileCheckout(booking.group,true);
   if(checkout&&['open','creating'].includes(checkout.state))throw Error();
  }
  catch {return NextResponse.json({error:'Payment is still being checked. Please try again.'},{status:503});}
  const updated = getBooking(booking.group);
  result = updated.status==='cancelled' ? {ok:true} : cancelByGuest(booking.group,booking.email);
 } else if (body.action==='reschedule') {
  if(!summarize(getGroup(booking.group)).canCancel)return NextResponse.json({error:'This reservation can no longer be rescheduled online.'},{status:400});
  if (typeof body.in!=='string' || typeof body.out!=='string') return NextResponse.json({error:'Choose new reservation dates.'},{status:400});
  result = reschedule(booking.group,{in:body.in,out:body.out},'customer');
 } else if (body.action==='review') {
  result=submitReview({id:booking.group,email:booking.email,rating:body.rating,text:body.text});
 } else return NextResponse.json({error:'Choose a reservation action.'},{status:400});
 return NextResponse.json(result,{status:result.error ? result.code||400 : 200});
}
