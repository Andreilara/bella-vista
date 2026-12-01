import {NextResponse} from 'next/server';
import {need} from '../../../../lib/auth.js';
import {inventory,saveFacility} from '../../../../lib/inventory.js';
import {revalidatePath} from 'next/cache';
import {facilityPhotoLibrary,facilityPhotos} from '../../../../lib/facility-photos.js';

export async function GET(){
 const auth=await need('admin');
 if(auth.error)return NextResponse.json({error:auth.error},{status:auth.code});
 const facilities=inventory(),{library}=facilityPhotoLibrary();
 return NextResponse.json({facilities,photos:facilityPhotos(facilities,library)});
}

export async function POST(request){
 const auth=await need('admin');
 if(auth.error)return NextResponse.json({error:auth.error},{status:auth.code});
 const input=await request.json().catch(()=>null);
 const result=saveFacility(input,auth.staff.username);
 if(result.facility)revalidatePath('/rooms/[slug]','page');
 return NextResponse.json(result,{status:result.error?400:200});
}
