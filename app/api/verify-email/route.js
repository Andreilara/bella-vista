import {NextResponse} from 'next/server';
import {confirmSignupEmail} from '../../../lib/customers.js';

export async function POST(request){
 const headers={'Cache-Control':'no-store'};
 const body=await request.json().catch(()=>null);
 try{
  const {status}=confirmSignupEmail(body?.token);
  return NextResponse.json({status},{headers});
 }catch{
  return NextResponse.json({status:'error'},{status:500,headers});
 }
}
