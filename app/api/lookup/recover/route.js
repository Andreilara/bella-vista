import {after,NextResponse} from 'next/server';import limit from '../../../../lib/limit';import {ip} from '../../../../lib/ip.js';import {mailConfigured} from '../../../../lib/mail.js';import {validEmail} from '../../../../lib/rules.js';import {recoverReferences} from '../../../../lib/bookings.js';
export const dynamic='force-dynamic';
export async function POST(req){
 let b;try{b=await req.json()}catch{b={}}const email=String(b?.email||'').trim().toLowerCase();
 if(!validEmail(email))return NextResponse.json({error:'Enter the email address you booked with.'},{status:400});
 if(!mailConfigured())return NextResponse.json({error:'Booking recovery email is unavailable right now.'},{status:503});
 if(limit('recover-ip:'+ip(req),10,36e5))return NextResponse.json({error:'Too many requests. Please try again later.'},{status:429});
 if(limit('recover-cooldown:'+email,1,60000))return NextResponse.json({error:'Wait one minute between requests before resending.'},{status:429});
 if(limit('recover:'+email,3,36e5))return NextResponse.json({error:'Too many requests. Please try again later.'},{status:429});
 after(()=>recoverReferences(email));
 return NextResponse.json({ok:true,message:'If we find reservations under that email address, we\u2019ll send your booking references there.'})}
