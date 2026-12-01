import {createHash, randomBytes, scryptSync, timingSafeEqual} from 'node:crypto';
import {getDb, getBooking, tx, audit} from './db.js';
import {sendMail} from './mail.js';
import {settleRewards} from './loyalty.js';
import {SITE} from './site.js';
import {ageOn,bookingName,validEmail} from './rules.js';
import {strongPassword,PASSWORD_HINT} from './password-rules.js';

export const CUSTOMER_COOKIE = 'bv_customer';
const digest = value => createHash('sha256').update(value).digest('hex');
const secret = () => randomBytes(32).toString('base64url');
const publicFields = 'id,email,name,phone,first_name AS firstName,last_name AS lastName';
const dummySalt = randomBytes(16).toString('hex');
function hashPassword(password) {
 const salt=randomBytes(16).toString('hex');
 return salt+':'+scryptSync(password,salt,32).toString('hex');
}

export function listCustomerAccounts({query='', before=null}={}) {
 const search=query.trim().slice(0,120);
 const result=getDb().prepare(
  "SELECT id,name,email,active FROM customers WHERE (? IS NULL OR id<?) AND (instr(lower(name),lower(?))>0 OR instr(lower(email),lower(?))>0 OR ?='') ORDER BY id DESC LIMIT 51"
 ).all(before,before,search,search,search);
 return {customers:result.slice(0,50),next:result.length>50?result[49].id:null};
}

export function setCustomerActive(id,active,actor) {
 return tx(db=>{
  const row=db.prepare('SELECT id,active FROM customers WHERE id=?').get(id);
  if(!row)return null;
  if(Boolean(row.active)===active)return {id,active};
  db.prepare('UPDATE customers SET active=? WHERE id=?').run(Number(active),id);
  if(!active){
   db.prepare('DELETE FROM customer_sessions WHERE user_id=?').run(id);
   db.prepare('DELETE FROM customer_password_resets WHERE user_id=?').run(id);
  }
  audit(actor,active?'customer.reactivate':'customer.suspend',String(id));
  return {id,active};
 });
}

export async function sendCustomerReset(id,actor) {
 const customer=getDb().prepare('SELECT email FROM customers WHERE id=? AND active=1').get(id);
 if(!customer)return {ok:false,error:'Active customer account not found.',code:404};
 const result=await emailPasswordReset(customer.email);
 if(!result.ok)return {ok:false,error:'Could not send a password reset email.',code:502};
 audit(actor,'customer.reset_email',String(id));
 return {ok:true};
}

export async function emailPasswordReset(email, fromBooking = false) {
 const db=getDb();
 const user=db.prepare('SELECT id,email FROM customers WHERE email=? AND active=1').get(email);
 if(!user)return {ok:false};
 const token=secret(), hashed=digest(token);
 const created=db.prepare('INSERT INTO customer_password_resets(token,user_id,expires_at) SELECT ?,id,? FROM customers WHERE id=? AND active=1')
  .run(hashed,Date.now()+30*60000,user.id);
 if(!created.changes)return {ok:false};
 const result=await sendMail({to:user.email,subject:'Reset your Bella Vista password',
  text:'Open this link within 30 minutes to choose a new password. If you did not ask to reset your password, you can ignore this email.\n\n'+SITE+'/sign-in?reset='+token+(fromBooking?'&next=reserve':'')});
 if(!result.ok)db.prepare('DELETE FROM customer_password_resets WHERE token=?').run(hashed);
 return result;
}

export function resetCustomerPassword(token,password) {
 if(!strongPassword(password))return {error:PASSWORD_HINT};
 return tx(db=>{
  const reset=db.prepare('SELECT r.user_id FROM customer_password_resets r JOIN customers c ON c.id=r.user_id WHERE r.token=? AND r.expires_at>? AND c.active=1').get(digest(token),Date.now());
  if(!reset)return {error:'This reset link has expired or was already used.'};
  db.prepare('UPDATE customers SET password=? WHERE id=?').run(hashPassword(password),reset.user_id);
  db.prepare('DELETE FROM customer_sessions WHERE user_id=?').run(reset.user_id);
  db.prepare('DELETE FROM customer_password_resets WHERE user_id=?').run(reset.user_id);
  return {ok:true};
 });
}

export function customerForSession(token) {
 if (!token) return null;
 return getDb().prepare('SELECT c.id,c.email,c.name,c.phone,c.first_name AS firstName,c.last_name AS lastName FROM customer_sessions s JOIN customers c ON c.id=s.user_id WHERE s.token=? AND s.expires_at>? AND c.active=1')
  .get(digest(token), Date.now()) || null;
}

export function deleteCustomerSession(token) {
 if (token) getDb().prepare('DELETE FROM customer_sessions WHERE token=?').run(digest(token));
}

export function customerSession(user) {
 const token = secret();
 const maxAge = 30 * 86400;
 getDb().prepare('INSERT INTO customer_sessions(token,user_id,expires_at) SELECT ?,id,? FROM customers WHERE id=? AND active=1')
  .run(digest(token),Date.now()+maxAge*1000,user.id);
 return {token,maxAge};
}

export function authenticateCustomer(email, password) {
 const user = getDb().prepare('SELECT '+publicFields+',password FROM customers WHERE email=? AND active=1').get(email);
 const [salt, expected] = user?.password.split(':') || [dummySalt, '00'.repeat(32)];
 const actual = scryptSync(password, salt, 32);
 if (!timingSafeEqual(actual, Buffer.from(expected,'hex')) || !user) return null;
 delete user.password;
 return user;
}

export function changeCustomerPassword(user,current,password){
 if(!strongPassword(password))return {error:PASSWORD_HINT};
 return tx(db=>{
  if(authenticateCustomer(user.email,current)?.id!==user.id)return {error:'Your current password is incorrect.'};
  db.prepare('UPDATE customers SET password=? WHERE id=?').run(hashPassword(password),user.id);
  db.prepare('DELETE FROM customer_sessions WHERE user_id=?').run(user.id);
  audit('guest','customer.password_changed',String(user.id));
  return {ok:true};
 });
}

function signupBooking(db,bookingId,signupKey,email){
 if(typeof bookingId!=='string'||typeof signupKey!=='string'||!/^[-\w]{43}$/.test(signupKey))return null;
 return db.prepare("SELECT id,phone FROM bookings WHERE id=? AND signup_key=? AND lower(email)=? AND user_id IS NULL AND status IN ('pending','confirmed','completed') AND created_at>?")
  .get(bookingId,digest(signupKey),email,Date.now()-48*3600000);
}

function linkSignupBooking(db,booking,userId){
 db.prepare('UPDATE bookings SET user_id=?,signup_key=NULL WHERE group_id=?').run(userId,booking.id);
 settleRewards(db,booking.id);
}

export function linkBookingAfterSignIn(user,bookingId,signupKey){
 if(!bookingId||!signupKey)return false;
 return tx(db=>{
  const booking=signupBooking(db,bookingId,signupKey,user.email.toLowerCase());
  if(!booking)return false;
  linkSignupBooking(db,booking,user.id);
  return true;
 });
}

export const SIGNUP_BROWSER_COOKIE='bv_signup_browser';
export const SIGNUP_TTL=24*60*60;
const signupDigest=token=>digest('signup-browser:'+token);
const signupLinkDigest=token=>digest('signup-link:'+token);
const validSignupToken=token=>typeof token==='string'&&/^[-\w]{43}$/.test(token);

export function signupVerification(token,db=getDb()){
 if(!validSignupToken(token))return null;
 return db.prepare("SELECT email,booking_id AS bookingId FROM customer_verifications WHERE token=? AND expires_at>?")
  .get(signupDigest(token),Date.now())||null;
}

export function cancelCustomerSignup(token){
 if(validSignupToken(token))getDb().prepare('DELETE FROM customer_verifications WHERE token=?').run(signupDigest(token));
}

export async function requestCustomerSignup(email,bookingId){
 const db=getDb();
 const browserToken=secret();
 if(db.prepare('SELECT 1 FROM customers WHERE email=?').get(email))return {ok:true,browserToken};
 const token=secret(),hashed=signupLinkDigest(token),now=Date.now();
 const booking=typeof bookingId==='string'&&/^BV-[A-F0-9]{8}$/.test(bookingId)?bookingId:'';
 db.prepare('DELETE FROM customer_verifications WHERE expires_at<=?').run(now-7*86400000);
 db.prepare('INSERT INTO customer_verifications(token,email,booking_id,expires_at) VALUES (?,?,?,?)')
  .run(hashed,email,JSON.stringify({browser:signupDigest(browserToken),booking}),now+SIGNUP_TTL*1000);
 const url=new URL('/verify-email',SITE);
 url.searchParams.set('token',token);
 const instructions='This link only verifies your email address and expires in 24 hours. If you did not request this, ignore the message.';
 const href=url.href.replace(/&/g,'&amp;').replace(/"/g,'&quot;');
 const result=await sendMail({to:email,subject:'Confirm your Bella Vista email address',
  text:'Confirm Email Address\n\n'+url.href+'\n\n'+instructions,
  html:`<p><a href="${href}">Confirm Email Address</a></p><p>${instructions}</p>`});
 if(!result.ok)db.prepare('DELETE FROM customer_verifications WHERE token=?').run(hashed);
 return {...result,browserToken};
}

export function confirmSignupEmail(token){
 if(!validSignupToken(token))return {status:'invalid'};
 return tx(db=>{
  const key=signupLinkDigest(token);
  const pending=db.prepare('SELECT email,booking_id,expires_at FROM customer_verifications WHERE token=?').get(key);
  if(!pending||!validEmail(pending.email))return {status:'invalid'};
  const {browser,booking,used}=JSON.parse(pending.booking_id);
  if(used)return {status:'invalid'};
  if(pending.expires_at<=Date.now())return {status:'expired'};
  db.prepare('INSERT INTO customer_verifications(token,email,booking_id,expires_at) VALUES (?,?,?,?)').run(browser,pending.email,booking||null,Date.now()+SIGNUP_TTL*1000);
  db.prepare('UPDATE customer_verifications SET booking_id=? WHERE token=?').run(JSON.stringify({used:true}),key);
  return {status:'confirmed'};
 });
}

export function registerCustomer(data) {
 const {name,error}=bookingName(data);
 if(error)return {error};
 const email=typeof data.email==='string'?data.email.trim().toLowerCase():'';
 if(!validEmail(email)||email.length>120)return {error:'Enter a valid email address.'};
 const address=typeof data.address==='string'?data.address.trim():'';
 if(!address||address.length>250)return {error:'Enter an address of up to 250 characters.'};
 const age=ageOn(data.birthdate);
 if(age===null||age<18)return {error:'Enter a valid date of birth. You must be at least 18.'};
 if(!['male','female'].includes(data.sex))return {error:'Select Male or Female.'};
 const password=data.password;
 if(!strongPassword(password))return {error:PASSWORD_HINT};
 if(password!==data.confirmPassword)return {error:'Passwords do not match.'};
 const proof=signupVerification(data.confirm);
 if(proof?.email!==email)return {error:'Verify this email address before creating an account.'};
 const firstName=data.firstName.trim(),lastName=data.lastName.trim();
 const hash=hashPassword(password);
 return tx(db=>{
  if(signupVerification(data.confirm,db)?.email!==email)return {error:'This signup link has expired or was already used.'};
  const booking=signupBooking(db,proof.bookingId,data.signupKey,email);
  const phone=booking?.phone||'';
  const result=db.prepare('INSERT INTO customers(email,password,name,first_name,last_name,address,birthdate,sex,phone) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING')
   .run(email,hash,name,firstName,lastName,address,data.birthdate,data.sex,phone);
  if(!result.changes)return {error:'An account already uses this email. Sign in or reset your password.'};
  const id=Number(result.lastInsertRowid);
  db.prepare('DELETE FROM customer_verifications WHERE token=?').run(signupDigest(data.confirm));
  if(booking)linkSignupBooking(db,booking,id);
  return {user:{id,email,name,firstName,lastName,phone}};
 });
}

export async function emailVerification(email, bookingId = null, fromBooking = false) {
 const token = secret();
 const db = getDb();
 db.prepare('INSERT INTO customer_verifications(token,email,booking_id,expires_at) VALUES (?,?,?,?)')
  .run(digest(token),email,bookingId,Date.now()+30*60000);
 const result = await sendMail({to: email, subject: 'Verify your Bella Vista email',
  text: 'Open this link within 30 minutes to verify your email with Bella Vista.\n\n'+SITE+'/sign-in?verify='+token+(fromBooking?'&next=reserve':'')});
 if (!result.ok) db.prepare('DELETE FROM customer_verifications WHERE token=?').run(digest(token));
 return result;
}

export function verification(token) {
 if (!token) return null;
 return getDb().prepare('SELECT email,booking_id FROM customer_verifications WHERE token=? AND expires_at>?')
  .get(digest(token), Date.now()) || null;
}

export function finishVerification(token, password, signedIn = null) {
 return tx(db => {
  const claim = verification(token);
  if (!claim) return {error:'This verification link has expired or was already used.'};
  let user = db.prepare('SELECT '+publicFields+' FROM customers WHERE email=? AND active=1').get(claim.email);
  if(!user)return {error:'Create an account with this email before linking the reservation.'};
  if (user && signedIn?.id !== user.id) {
   user = authenticateCustomer(claim.email, password);
   if (!user) return {error:'Sign in with the password for this email to finish.'};
  }
  const booking = claim.booking_id ? getBooking(claim.booking_id) : null;
  if (claim.booking_id && (!booking || booking.email.trim().toLowerCase() !== claim.email || (booking.userId && booking.userId !== user?.id))) {
   return {error:'This reservation is no longer available to claim.'};
  }
  if (booking) {
   db.prepare('UPDATE bookings SET user_id=? WHERE group_id=? AND user_id IS NULL').run(user.id,booking.group);
   settleRewards(db,booking.group);
  }
  db.prepare('DELETE FROM customer_verifications WHERE token=?').run(digest(token));
  return {user};
 });
}
