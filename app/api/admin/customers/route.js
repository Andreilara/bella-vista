import {NextResponse} from 'next/server';
import {need} from '../../../../lib/auth';
import limit from '../../../../lib/limit.js';
import {listCustomerAccounts,sendCustomerReset,setCustomerActive} from '../../../../lib/customers.js';

export const dynamic='force-dynamic';
const fail=(error,status)=>NextResponse.json({error},{status});

export async function GET(request){
 const access=await need('admin');
 if(access.error)return fail(access.error,access.code);
 const params=new URL(request.url).searchParams;
 const before=params.get('before');
 const cursor=before===null?null:Number(before);
 if(cursor!==null&&(!Number.isSafeInteger(cursor)||cursor<1))return fail('Invalid page.',400);
 return NextResponse.json(listCustomerAccounts({query:params.get('q')||'',before:cursor}));
}

export async function PATCH(request){
 const access=await need('admin');
 if(access.error)return fail(access.error,access.code);
 const body=await request.json().catch(()=>null);
 if(!Number.isSafeInteger(body?.id)||body.id<1)return fail('Choose a customer account.',400);
 if(body.action==='reset'){
  if(limit('admin-customer-reset:'+body.id,1,60000))return fail('Please wait before sending another reset link.',429);
  const result=await sendCustomerReset(body.id,access.staff.username);
  return result.ok?NextResponse.json({ok:true}):fail(result.error,result.code);
 }
 if(typeof body.active!=='boolean')return fail('Choose an account status.',400);
 const customer=setCustomerActive(body.id,body.active,access.staff.username);
 return customer?NextResponse.json({customer}):fail('Customer account not found.',404);
}
