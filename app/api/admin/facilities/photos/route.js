import sharp from 'sharp';
import {NextResponse} from 'next/server';
import {revalidatePath} from 'next/cache';
import {need} from '../../../../../lib/auth.js';
import {changeFacilityPhoto} from '../../../../../lib/facility-photos.js';

export async function POST(request){
 const auth=await need('admin');
 if(auth.error)return NextResponse.json({error:auth.error},{status:auth.code});
 const fields=await request.formData().catch(()=>null);
 if(!fields)return NextResponse.json({error:'Invalid photo request.'},{status:400});
 const unit=fields.get('unit'),src=fields.get('src'),file=fields.get('file'),remove=fields.get('remove')==='true';
 if(typeof unit!=='string'||(remove&&typeof src!=='string'))return NextResponse.json({error:'Choose a facility and photo.'},{status:400});
 let content;
 if(file&&typeof file!=='string'&&file.size){
  if(file.size>4*1024*1024)return NextResponse.json({error:'Choose a photo under 4 MB.'},{status:400});
  try{
   const image=sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:24000000,failOn:'error'});
   const {format}=await image.metadata();
   if(!['jpeg','png','webp','heif'].includes(format))throw Error();
   content=await image.rotate().resize({width:1280,height:1280,fit:'inside',withoutEnlargement:true}).webp({quality:72}).toBuffer();
   if(content.length>500000)return NextResponse.json({error:'This image is too detailed. Upload a smaller version.'},{status:400});
  }catch{return NextResponse.json({error:'Choose a valid JPEG, PNG, WebP, or AVIF image.'},{status:400})}
 }
 if(!remove&&!content)return NextResponse.json({error:'Choose a photo to upload.'},{status:400});
 const result=changeFacilityPhoto({unit,src,content,remove},auth.staff.username);
 if(!result.error){revalidatePath('/');revalidatePath('/rooms/[slug]','page')}
 return NextResponse.json(result,{status:result.code??200});
}
