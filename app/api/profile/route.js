import {NextResponse} from 'next/server';
import {currentStaff} from '../../../lib/auth.js';
import {currentCustomer} from '../../../lib/customer-auth.js';
import {changeCustomerPassword} from '../../../lib/customers.js';
import {profile,changeName,requestProfileEmail,confirmProfileEmail} from '../../../lib/profile.js';
import limit from '../../../lib/limit.js';

async function identity(request){
 const kind=new URL(request.url).searchParams.get('portal')==='staff'?'staff':'customer';
 return {kind,user:await (kind==='staff'?currentStaff():currentCustomer())};
}
const json=(body,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});

export async function GET(request){
 const {kind,user}=await identity(request);
 return user?json({profile:profile(kind,user)}):json({error:'Sign in to manage your account.'},401);
}

export async function POST(request){
 const {kind,user}=await identity(request);
 if(!user)return json({error:'Sign in to manage your account.'},401);
 const body=await request.json().catch(()=>null);
 if(!body)return json({error:'Invalid request.'},400);
 let result;
 switch(body.action){
  case 'name':result=changeName(kind,user,body);break;
  case 'email':
   if(limit('profile-email:'+kind+':'+user.id,3,15*60000))return json({error:'Too many attempts. Try again in 15 minutes.'},429);
   result=await requestProfileEmail(kind,user,body);break;
  case 'verify-email':result=confirmProfileEmail(kind,user,body.token);break;
  case 'password':
   if(kind!=='customer')return json({error:'Use the staff password form.'},400);
   if(limit('profile-password:'+user.id,5,15*60000))return json({error:'Too many attempts. Try again in 15 minutes.'},429);
   if(typeof body.currentPassword!=='string'||body.currentPassword.length>128)return json({error:'Enter your current password.'},400);
   if(body.password!==body.confirmPassword)return json({error:'Passwords do not match.'},400);
   result=changeCustomerPassword(user,body.currentPassword,body.password);break;
  default:return json({error:'Invalid request.'},400);
 }
 return json(result,result.error?(result.code??400):200);
}
