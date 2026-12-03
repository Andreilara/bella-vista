import {after,NextResponse} from 'next/server';import {listBookings,busyList,ledgerTotals,dataVersion} from '../../../lib/db.js';import {need} from '../../../lib/auth';import limit from '../../../lib/limit';
import {createReservation,reconcileCompletedStays} from '../../../lib/bookings.js';import {ip} from '../../../lib/ip.js';
import {currentCustomer} from '../../../lib/customer-auth.js';
import {bookingName} from '../../../lib/rules.js';
import {mockEnabled,reconcileExpiredCheckouts} from '../../../lib/checkout.js';
import {MOCK_METHODS} from '../../../lib/payment-methods.js';
import {inventory} from '../../../lib/inventory.js';
import {createHash} from 'node:crypto';
export const dynamic='force-dynamic';
const err=(error,status)=>NextResponse.json({error},{status});
export async function GET(req){
 if(new URL(req.url).searchParams.get('all')){const a=await need();if(a.error)return err(a.error,a.code);
  reconcileCompletedStays();
  // The staff screens poll every few seconds. If nothing changed since their last fetch, answer 304 and skip building ~1 MB of JSON.
  const facilities=inventory();
  const v='W/"'+createHash('sha256').update(dataVersion()+JSON.stringify(facilities)).digest('hex')+'"';
  const h={ETag:v,'Cache-Control':'private, no-cache'};if(req.headers.get('if-none-match')===v)return new NextResponse(null,{status:304,headers:h});
  return NextResponse.json({bookings:listBookings(),money:ledgerTotals(),facilities},{headers:h})}
 after(reconcileExpiredCheckouts);
 const hosted=mockEnabled();
 return NextResponse.json({busy:busyList(),facilities:inventory().filter(row=>row.status==='available'),hosted,paymentMethods:hosted?MOCK_METHODS.map(method=>method.name):[]})}
export async function POST(req){
 if(limit('book:'+ip(req),10,36e5))return err('Too many requests. Please try again later.',429);
 let b;try{b=await req.json()}catch{b=null}if(!b||typeof b!=='object')return err('Bad request',400);
 if(b.acceptedTerms!==true)return err('Please accept the Terms & Conditions to continue.',400);
 const {name,error}=bookingName(b);
 if(error)return err(error,400);
 try{
  if(!mockEnabled())return err('Checkout is unavailable. Please try again later.',503);
  const customer=b.accountBooking===false?null:await currentCustomer();
  if(b.accountBooking===true&&!customer)return err('Your sign-in expired. Sign in again to book with your account.',401);
  if(customer&&String(b.email||'').trim().toLowerCase()!==customer.email.toLowerCase()){
   return err('Use your account email or sign out to make a guest reservation.',400);
  }
  await reconcileExpiredCheckouts();
  const r=createReservation({...b,name},{userId:customer?.id,hosted:true,requireAccountSignIn:true});
  if(r.error)return err(r.error,r.code||(/already booked/.test(r.error)?409:400));
  return NextResponse.json({...r,checkoutUrl:'/checkout/'+r.id+'?t='+encodeURIComponent(r.token)})
 }
 catch(e){
  console.error(e);
  return err('Could not save your reservation. Please try again.',500)
 }}
