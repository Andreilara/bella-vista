import {NextResponse} from 'next/server';import {need} from '../../../lib/auth';import {listAudit} from '../../../lib/db.js';
export const dynamic='force-dynamic';
export async function GET(req){const a=await need('admin');if(a.error)return NextResponse.json({error:a.error},{status:a.code});
 const p=new URL(req.url).searchParams;
 const filters=Object.fromEntries(['limit','offset','q','action','actor','role','from','to'].map(key=>[key,p.get(key)||undefined]));
 return NextResponse.json({entries:listAudit(filters)});
}
