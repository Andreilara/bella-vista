import {createHash,randomBytes} from 'node:crypto';
import {audit,getDb,getSetting,setSetting,tx} from './db.js';
import {authenticateCustomer} from './customers.js';
import {verifyStaffPassword} from './staff.js';
import {bookingName,validEmail} from './rules.js';
import {mailConfigured,sendMail} from './mail.js';
import {SITE} from './site.js';

const digest=value=>createHash('sha256').update(value).digest('hex');
const pendingKey=(kind,id)=>'profile.email.pending.'+kind+'.'+id;
const staffEmailKey=id=>'profile.email.staff.'+id;

export function profile(kind,user){
 return {name:user.name,firstName:user.firstName,lastName:user.lastName,email:kind==='staff'?(getSetting(staffEmailKey(user.id))??''):user.email};
}

export function changeName(kind,user,input){
 const parsed=kind==='customer'?bookingName(input):{name:typeof input.name==='string'?input.name.trim():''};
 if(parsed.error||!parsed.name||parsed.name.length>80)return {error:parsed.error||'Enter a name of up to 80 characters.'};
 return tx(db=>{
  if(kind==='customer')db.prepare('UPDATE customers SET name=?,first_name=?,last_name=? WHERE id=? AND active=1').run(parsed.name,input.firstName.trim(),input.lastName.trim(),user.id);
  else db.prepare('UPDATE staff SET name=? WHERE id=? AND active=1').run(parsed.name,user.id);
  audit(kind==='staff'?user.username:'guest',kind+'.name_changed',String(user.id));
  return {ok:true};
 });
}

export async function requestProfileEmail(kind,user,input){
 const email=typeof input.email==='string'?input.email.trim().toLowerCase():'';
 if(!validEmail(email))return {error:'Enter a valid email address.'};
 if(email===profile(kind,user).email?.toLowerCase())return {error:'Enter a different email address.'};
 const password=input.currentPassword;
 if(typeof password!=='string'||password.length>128)return {error:'Enter your current password.'};
 const verified=kind==='staff'?verifyStaffPassword(user.id,password):authenticateCustomer(user.email,password)?.id===user.id;
 if(!verified)return {error:'Your current password is incorrect.'};
 if(!mailConfigured())return {error:'Email verification is unavailable right now.',code:503};
 const token=randomBytes(32).toString('base64url'),key=pendingKey(kind,user.id);
 const pending=JSON.stringify({hash:digest(token),email,expires:Date.now()+30*60000});
 setSetting(key,pending);
 const url=new URL(kind==='staff'?'/admin/account':'/reservations',SITE);
 url.searchParams.set('verifyEmailChange',token);
 const sent=await sendMail({to:email,subject:'Verify your new Bella Vista email',text:'Open this link within 30 minutes, sign in to the same account if needed, and confirm your new email address.\n\n'+url.href});
 if(!sent.ok){
  getDb().prepare('DELETE FROM settings WHERE key=? AND value=?').run(key,pending);
  return {error:'Could not send the verification email. Check the address and try again.',code:502};
 }
 return {ok:true};
}

export function confirmProfileEmail(kind,user,token){
 if(typeof token!=='string'||!/^[-\w]{43}$/.test(token))return {error:'This verification link is invalid.'};
 return tx(db=>{
  const key=pendingKey(kind,user.id),value=getSetting(key),pending=value&&JSON.parse(value);
  if(!pending||pending.expires<=Date.now()||pending.hash!==digest(token))return {error:'This verification link is invalid, expired, or already used.'};
  if(kind==='customer'){
   const duplicate=db.prepare('SELECT 1 FROM customers WHERE email=? AND id<>?').get(pending.email,user.id);
   if(duplicate)return {error:'That email cannot be used for this account.'};
   db.prepare('UPDATE customers SET email=? WHERE id=? AND active=1').run(pending.email,user.id);
   db.prepare('DELETE FROM customer_password_resets WHERE user_id=?').run(user.id);
  }else setSetting(staffEmailKey(user.id),pending.email);
  db.prepare('DELETE FROM settings WHERE key=?').run(key);
  audit(kind==='staff'?user.username:'guest',kind+'.email_changed',String(user.id));
  return {ok:true};
 });
}
