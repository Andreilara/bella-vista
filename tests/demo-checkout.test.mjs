import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

process.env.DB_PATH=':memory:';
process.env.MAIL_MODE='json';
process.env.PAYMENT_MODE='mock';
const {createReservation,addEntry,changeStatus,lookup,recoverReferences}=await import('../lib/bookings.js');
const {finishVerification,emailVerification,emailPasswordReset,requestCustomerSignup,resetCustomerPassword,authenticateCustomer,customerSession,customerForSession,registerCustomer,linkBookingAfterSignIn}=await import('../lib/customers.js');
const {confirmSignupEmail,signupVerification,cancelCustomerSignup}=await import('../lib/customers.js');
const {getDb,getBooking,ledgerFor}=await import('../lib/db.js');
const {rewardBalance}=await import('../lib/loyalty.js');
const {confirmMockPayment,reconcileCheckout,sendCheckoutConfirmation}=await import('../lib/checkout.js');
const {mockPaymentData}=await import('../lib/mock-payment-data.js');
const {addDays,today}=await import('../lib/rules.js');
const {sentMessages}=await import('../lib/mail.js');

const email='demo@example.com';
async function signupProof(email,bookingId){
 const {ok,browserToken}=await requestCustomerSignup(email,bookingId);
 assert.equal(ok,true);
 const link=new URL(sentMessages().at(-1).text.match(/https?:\/\/\S+/)[0]);
 assert.equal(link.pathname,'/verify-email');
 const token=link.searchParams.get('token');
 assert.equal(signupVerification(browserToken),null);
 assert.deepEqual(confirmSignupEmail(token),{status:'confirmed'});
 assert.equal(signupVerification(token),null);
 assert.deepEqual(confirmSignupEmail(token),{status:'invalid'});
 assert.equal(signupVerification(browserToken)?.email,email);
 return browserToken;
}
const profile=(email,password)=>({firstName:'Demo',lastName:'Guest',email,address:'Test address',birthdate:'1990-01-01',sex:'female',password,confirmPassword:password});
test('cancelled signup cannot reuse the previous browser verification',async()=>{
 const email='cancelled-signup@example.com',confirm=await signupProof(email);
 cancelCustomerSignup(confirm);
 assert.equal(signupVerification(confirm),null);
 assert.match(registerCustomer({...profile(email,'Cancelled-signup1!'),confirm}).error,/Verify this email/);
});
test('expired email links cannot authorize account creation',async()=>{
 const {browserToken}=await requestCustomerSignup('expired-signup@example.com');
 const url=new URL(sentMessages().at(-1).text.match(/https?:\/\/\S+/)[0]);
 const token=url.searchParams.get('token');
 const key=createHash('sha256').update('signup-link:'+token).digest('hex');
 getDb().prepare('UPDATE customer_verifications SET expires_at=? WHERE token=?').run(Date.now()-1,key);
 assert.deepEqual(confirmSignupEmail(token),{status:'expired'});
 assert.deepEqual(confirmSignupEmail('invalid'),{status:'invalid'});
 assert.equal(signupVerification(browserToken),null);
});
const guest={name:'Demo Guest',email,phone:'9123456789',type:'std',unit:'Room A',guests:2,
 in:addDays(today(),3),out:addDays(today(),4)};

test('claim one paid reservation, spend its points once, verify a deposit, and restore expired reservations',async()=>{
 const old=createReservation(guest);
 const unclaimed=createReservation({...guest,unit:'Room B'});
 const db=getDb();
 db.prepare("UPDATE bookings SET total=5000,down=1250,check_in='2020-01-01',check_out='2020-01-02' WHERE id=?").run(old.id);
 assert.equal(addEntry(old.id,{kind:'payment',amount:1250,method:'Cash',confirm:true}).confirmed,true);
 await emailVerification(email,old.id);
 const token=sentMessages().at(-1).text.match(/verify=([\w-]+)/)[1];
 assert.match(finishVerification(token,'Demo-password1!').error,/Create an account/);
 registerCustomer({...profile(email,'Demo-password1!'),confirm:await signupProof(email)});
 const {user}=finishVerification(token,'Demo-password1!');
 assert.equal(getBooking(old.id).userId,user.id);
 assert.equal(getBooking(unclaimed.id).userId,null);
 assert.ok(finishVerification(token,'demo-password').error);
 assert.equal(rewardBalance(user.id),12);
 assert.equal(changeStatus(old.id,'completed').ok,true);
 assert.equal(rewardBalance(user.id),12);
 addEntry(old.id,{kind:'payment',amount:3750,method:'Cash'});
 assert.equal(rewardBalance(user.id),50);
 changeStatus(old.id,'completed');
 assert.equal(rewardBalance(user.id),50);

 const discounted=createReservation({...guest,redeem:true},{hosted:true,userId:user.id});
 assert.equal(discounted.total,3400);
 assert.equal(discounted.down,1700);
 assert.equal(rewardBalance(user.id),0);
 assert.match(createReservation({...guest,unit:'Room C',redeem:true},{hosted:true,userId:user.id}).error,/reward/);

 db.prepare('UPDATE hosted_checkouts SET expires_at=0 WHERE booking_id=?').run(discounted.id);
 assert.equal(reconcileCheckout(discounted.id).state,'expired');
 assert.equal(rewardBalance(user.id),50);
 const next=createReservation({...guest,redeem:true},{hosted:true,userId:user.id});
 const paid=confirmMockPayment(next.id,'card').checkout;
 assert.match(paid.payment_id,/^MOCK-[0-9A-F]{6}$/);
 assert.equal(confirmMockPayment(next.id,'card').checkout.payment_id,paid.payment_id);
  assert.equal(ledgerFor(next.id).length,1);
  assert.equal(rewardBalance(user.id),17);
  assert.equal(lookup(next.id,email).balance,1700);
  assert.equal(lookup(next.id,email).discount,100);
  const count=sentMessages().filter(m=>m.subject.includes(next.id)).length;
  await Promise.all([sendCheckoutConfirmation(next.id),sendCheckoutConfirmation(next.id)]);
  assert.equal(sentMessages().filter(m=>m.subject.includes(next.id)).length,count+1);
  db.prepare("UPDATE hosted_checkouts SET email_state='sending',email_started_at=0 WHERE booking_id=?").run(next.id);
  await Promise.all([sendCheckoutConfirmation(next.id,true),sendCheckoutConfirmation(next.id,true)]);
  assert.equal(sentMessages().filter(m=>m.subject.includes(next.id)).length,count+2);
  assert.equal(changeStatus(next.id,'cancelled','maria',{reason:'Guest requested cancellation',role:'frontdesk'}).ok,true);
  assert.equal(addEntry(next.id,{kind:'refund',amount:1700,method:'Cash'}).ok,true);
  assert.equal(rewardBalance(user.id),50);
  assert.equal(addEntry(old.id,{kind:'refund',amount:1000,method:'Cash'}).ok,true);
  assert.equal(rewardBalance(user.id),40);
  await recoverReferences(email);
  assert.match(sentMessages().at(-1).text,new RegExp(old.id));
  assert.match(sentMessages().at(-1).text,new RegExp(unclaimed.id));

});

test('password reset is single-use and signs out old sessions',async()=>{
 const account='reset@example.com';
 const {user}=registerCustomer({...profile(account,'Old-demo-password1!'),confirm:await signupProof(account)});
 const {token:session}=customerSession(user);
 const before=sentMessages().length;
 await emailPasswordReset('missing@example.com');
 assert.equal(sentMessages().length,before);
 await emailPasswordReset(account,true);
 const message=sentMessages().at(-1).text;
 assert.match(message,/&next=reserve/);
 const reset=message.match(/reset=([\w-]+)/)[1];
 assert.ok(resetCustomerPassword(reset,'short').error);
 assert.equal(resetCustomerPassword(reset,'New-demo-password1!').ok,true);
 assert.ok(resetCustomerPassword(reset,'another-password').error);
 assert.equal(customerForSession(session),null);
 assert.equal(authenticateCustomer(account,'Old-demo-password1!'),null);
 assert.equal(authenticateCustomer(account,'New-demo-password1!').id,user.id);
});

test('verified registration links only the reservation that opted in',async()=>{
 const email='signup@example.com';
 const profile={firstName:'Ana Maria',lastName:'De la Cruz',email,address:'Test address',birthdate:'1990-01-01',sex:'female',password:'Manual-demo-password1!',confirmPassword:'Manual-demo-password1!'};
 const optedIn=createReservation({...guest,email,unit:'Room C',createAccount:true});
 const other=createReservation({...guest,email,unit:'FR1',type:'fam',guests:4});
 assert.ok(optedIn.signupKey);
 assert.ok(registerCustomer({...profile,address:''}).error);
 assert.ok(registerCustomer({...profile,birthdate:'2099-01-01'}).error);
 const confirm=await signupProof(email,optedIn.id);
 assert.match(registerCustomer(profile).error,/Verify this email/);
 assert.match(registerCustomer({...profile,email:'other@example.com',confirm}).error,/Verify this email/);
 const {user}=registerCustomer({...profile,confirm,bookingId:optedIn.id,signupKey:optedIn.signupKey});
 assert.ok(registerCustomer({...profile,confirm}).error);
 const conflicting=createReservation({...guest,email:email.toUpperCase(),unit:'Room B'},{hosted:true,requireAccountSignIn:true});
 assert.equal(conflicting.code,409);
 assert.match(conflicting.error,/Sign in/);
 assert.equal(getBooking(optedIn.id).userId,user.id);
 assert.equal(getBooking(other.id).userId,null);
 const saved=getDb().prepare('SELECT address,birthdate,sex FROM customers WHERE id=?').get(user.id);
 assert.deepEqual({...saved},{address:'Test address',birthdate:'1990-01-01',sex:'female'});
 assert.equal(authenticateCustomer(email,profile.password).firstName,'Ana Maria');
 assert.equal(getDb().prepare('SELECT signup_key FROM bookings WHERE id=?').get(optedIn.id).signup_key,null);
 assert.ok(registerCustomer(profile).error);
});

test('existing customer sign-in links only a matching booking and consumes its key',async()=>{
 const email='returning@example.com';
 const {user}=registerCustomer({...profile(email,'Returning-password1!'),confirm:await signupProof(email)});
 const booking=createReservation({...guest,email,in:addDays(today(),10),out:addDays(today(),11),createAccount:true});
 assert.equal(linkBookingAfterSignIn({...user,email:'different@example.com'},booking.id,booking.signupKey),false);
 assert.equal(linkBookingAfterSignIn(user,booking.id,booking.token),false);
 assert.equal(linkBookingAfterSignIn(user,booking.id,booking.signupKey),true);
 assert.equal(getBooking(booking.id).userId,user.id);
 assert.equal(linkBookingAfterSignIn(user,booking.id,booking.signupKey),false);
});

test('all mock methods record exactly the deposit',()=>{
 for(const [index,id,name] of [[0,'maya','Maya'],[1,'gcash','GCash'],[2,'card','Credit/Debit Card']]){
  const booking=createReservation({...guest,in:addDays(today(),20+index),out:addDays(today(),21+index)},{hosted:true});
  assert.equal(getBooking(booking.id).status,'pending');
  assert.equal(ledgerFor(booking.id).length,0);
  const paid=confirmMockPayment(booking.id,id).checkout;
  assert.match(paid.payment_id,/^MOCK-[A-F0-9]{6}$/);
  assert.equal(getBooking(booking.id).status,'confirmed');
  const [entry]=ledgerFor(booking.id);
  assert.equal(entry.amount,1750);
  assert.equal(entry.method,name);
  assert.equal(entry.ref,paid.payment_id);
  assert.equal(entry.kind,'payment');
  assert.ok(entry.at>0);
  assert.equal(lookup(booking.id,guest.email).balance,1750);
 }
});
test('an expired or disabled mock checkout cannot confirm a reservation',()=>{
 const booking=createReservation({...guest,in:addDays(today(),30),out:addDays(today(),31)},{hosted:true});
 process.env.PAYMENT_MODE='disabled';
 try{assert.equal(confirmMockPayment(booking.id,'maya').code,503)}
 finally{process.env.PAYMENT_MODE='mock'}
 getDb().prepare('UPDATE hosted_checkouts SET expires_at=0 WHERE booking_id=?').run(booking.id);
 assert.equal(confirmMockPayment(booking.id,'maya').code,409);
 assert.equal(getBooking(booking.id).status,'cancelled');
 assert.equal(ledgerFor(booking.id).length,0);
 assert.ok(createReservation({...guest,in:addDays(today(),30),out:addDays(today(),31)},{hosted:true}).id);
});
test('mock credentials have the required formats and do not pass real card validation',()=>{
 const wallet=Object.fromEntries(mockPaymentData('maya'));
 assert.match(wallet['Mobile number'],/^\+63 000 \d{3} \d{4}$/);
 assert.match(wallet['OTP (6-digit code)'],/^\d{6}$/);
 const card=Object.fromEntries(mockPaymentData('card'));
 const digits=card['Card number'].replace(/ /g,'');
 assert.match(digits,/^\d{16}$/);
 assert.match(card.CVV,/^\d{3}$/);
 assert.match(card['Name on card'],/^(Arlo Finch|Mira Tempest|Nilo Quartz|Tessa Moon)$/);
 const [month,year]=card['Expiry date'].split('/').map(Number);
 assert.ok(new Date(year,month,0)>new Date());
 const checksum=[...digits].reduce((sum,digit,index)=>{
  const value=Number(digit)*(index%2===0?2:1);
  return sum+(value>9?value-9:value);
 },0);
 assert.notEqual(checksum%10,0);
});
