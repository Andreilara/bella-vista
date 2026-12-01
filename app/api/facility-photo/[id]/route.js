import {facilityPhotoContent} from '../../../../lib/facility-photos.js';

export async function GET(_,context){
 const photo=facilityPhotoContent((await context.params).id);
 if(!photo)return new Response(null,{status:404});
 return new Response(new Uint8Array(photo),{headers:{'Content-Type':'image/webp','Cache-Control':'public, max-age=60','X-Content-Type-Options':'nosniff'}});
}
