import {randomBytes} from 'node:crypto';
import {audit,getDb,getBooking,insertEntry,setGroupStatus,tx} from './db.js';
import {notify} from './bookings.js';
import {rewardAdjustment,settleRewards} from './loyalty.js';
import {MOCK_METHODS} from './payment-methods.js';

export const mockEnabled=()=>process.env.PAYMENT_MODE==='mock';
export const hostedCheckout=id=>getDb().prepare('SELECT * FROM hosted_checkouts WHERE booking_id=?').get(id);
export const isMockCheckout=checkout=>checkout?.session_id?.startsWith('mock:')===true;

function closeCheckout(db,checkout){
 const id=checkout.booking_id;
 db.prepare("UPDATE hosted_checkouts SET state='expired' WHERE booking_id=?").run(id);
 if(getBooking(id)?.status==='pending')setGroupStatus(db,id,'cancelled');
 audit('Checkout','checkout.expired',id);
 settleRewards(db,id);
 return hostedCheckout(id);
}

export function reconcileCheckout(id,abandon=false){
 const checkout=hostedCheckout(id);
 if(!checkout||!['creating','open'].includes(checkout.state))return checkout;
 if(!isMockCheckout(checkout)&&checkout.session_id)return checkout;
 if(!abandon&&checkout.expires_at>Date.now())return checkout;
 return tx(db=>{
  const current=hostedCheckout(id);
  if(!current||!['creating','open'].includes(current.state))return current;
  return closeCheckout(db,current);
 });
}

export async function reconcileExpiredCheckouts(){
 const entries=getDb().prepare("SELECT booking_id FROM hosted_checkouts WHERE state IN ('creating','open') AND expires_at<=? AND (session_id IS NULL OR session_id LIKE 'mock:%') LIMIT 20").all(Date.now());
 for(const entry of entries)reconcileCheckout(entry.booking_id);
}

export function confirmMockPayment(id,method){
 if(!mockEnabled())return {error:'Checkout is unavailable.',code:503};
 return tx(db=>{
  const checkout=hostedCheckout(id);
  if(!isMockCheckout(checkout))return {error:'Online checkout is unavailable for this booking.',code:409};
  if(checkout.state==='paid')return {checkout};
  const booking=getBooking(id);
  if(checkout.state!=='open'||booking?.status!=='pending')return {error:'This checkout is closed.',code:409};
  if(checkout.expires_at<=Date.now()){
   closeCheckout(db,checkout);
   return {error:'The booking hold expired. Your dates were released.',code:409};
  }
  const option=MOCK_METHODS.find(item=>item.id===method);
  if(checkout.amount>0&&!option)return {error:'Choose a payment method.',code:400};
  let ref;
  do{ref='MOCK-'+randomBytes(3).toString('hex').toUpperCase()}
  while(db.prepare('SELECT 1 FROM hosted_checkouts WHERE payment_id=?').get(ref));
  db.prepare("UPDATE hosted_checkouts SET state='paid',payment_id=? WHERE booking_id=?").run(ref,id);
  if(checkout.amount)insertEntry(db,{group:id,kind:'payment',amount:checkout.amount/100,method:option.name,ref,note:'Paid in demo mode',by:'Mock checkout'});
  setGroupStatus(db,id,'confirmed');
  audit('Mock checkout','checkout.verified',id,ref);
  if(booking.points&&booking.userId){
   rewardAdjustment(db,booking.userId,id,booking.points,'reservation settled');
   rewardAdjustment(db,booking.userId,id,-booking.points,'redeemed');
  }
  settleRewards(db,id);
  return {checkout:hostedCheckout(id)};
 });
}

export async function sendCheckoutConfirmation(id, retry = false) {
 const db = getDb();
 if (getBooking(id)?.status === 'cancelled') return;
 const started=Date.now();
 const changed = db.prepare(`UPDATE hosted_checkouts SET email_state='sending',email_started_at=? WHERE booking_id=? AND state='paid'
  AND (email_state='pending' OR (?=1 AND (email_state='failed' OR (email_state='sending' AND COALESCE(email_started_at,0)<=?))))`)
  .run(started,id,Number(retry),started-60000);
 if (!changed.changes) return;
 const result = await notify('confirmed', id);
 db.prepare('UPDATE hosted_checkouts SET email_state=?,email_started_at=NULL WHERE booking_id=? AND email_started_at=?')
  .run(result?.ok ? 'sent' : 'failed',id,started);
}

