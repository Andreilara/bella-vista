import {NextResponse} from 'next/server';import {revalidatePath} from 'next/cache';import {need} from '../../../../lib/auth';import {getReview,updateReview,audit} from '../../../../lib/db.js';
export const dynamic='force-dynamic';
const err=(error,status)=>NextResponse.json({error},{status});
export async function PATCH(req,{params}){const a=await need('admin');if(a.error)return err(a.error,a.code);
 let s;try{s=(await req.json()).status}catch{}if(!['pending','approved','rejected'].includes(s))return err('Invalid status',400);
 const r=getReview(+(await params).id);if(!r)return err('Not found',404);
 if(r.status===s)return NextResponse.json(r);
 const action=s==='approved'?(r.status==='rejected'?'republished':'published'):s==='rejected'?'unpublished':'pending';
 updateReview(r.id,s);
 audit(a.staff.username,'review.'+action,r.booking,`review #${r.id}`);
 revalidatePath('/');
 return NextResponse.json({...r,status:s})}
