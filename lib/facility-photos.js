import {randomUUID} from 'node:crypto';
import {audit,getDb,getSetting,setSetting,tx} from './db.js';
import {galleryPhotos} from './gallery.js';
import {inventory} from './inventory.js';
import {pickPhotos,roomPhotos} from './photos.js';

const KEY='facility.photos';
const PREFIX='facility.photo.';
export const FACILITY_PHOTO_ID=/^[a-f0-9-]{36}$/;
const photoKey=id=>PREFIX+id;

export function facilityPhotoLibrary(){
 const gallery=galleryPhotos(),original=pickPhotos(gallery);
 const protectedSources=new Set([original.hero?.src,original.house?.src]);
 const library=gallery.filter(photo=>!protectedSources.has(photo.src));
 return {original,library};
}

export function facilityPhotos(rows=inventory(),library=facilityPhotoLibrary().library){
 const saved=getSetting(KEY);
 if(saved)return JSON.parse(saved);
 const mapped=Object.fromEntries(rows.map(row=>[row.unit,row.photo?[{src:row.photo,title:row.name}]:[]]));
 for(const type of ['std','fam','hall']){
  const units=rows.filter(row=>row.type===type);
  if(!units.length)continue;
  const photos=roomPhotos(library,type);
  photos.forEach((photo,index)=>{
   const list=mapped[units[index%units.length].unit];
   if(!list.some(item=>item.src===photo.src))list.push(photo);
  });
 }
 return mapped;
}

export function changeFacilityPhoto({unit,src,content,remove},actor){
 return tx(db=>{
  const rows=inventory(),facility=rows.find(row=>row.unit===unit);
  if(!facility)return {error:'Save the facility before adding photos.',code:404};
  const {library}=facilityPhotoLibrary(),all=facilityPhotos(rows,library);
  const photos=Object.hasOwn(all,unit)?all[unit]:[];
  if(remove){
   if(!photos.some(photo=>photo.src===src))return {error:'That photo was not found.',code:404};
   const id=src.startsWith('/api/facility-photo/')?src.split('/').at(-1):'';
   if(FACILITY_PHOTO_ID.test(id))db.prepare('DELETE FROM settings WHERE key=?').run(photoKey(id));
   Object.defineProperty(all,unit,{value:photos.filter(photo=>photo.src!==src),enumerable:true,configurable:true});
  }else{
   if(photos.length>=24)return {error:'A facility can have up to 24 photos.',code:400};
   let photo=library.find(item=>item.src===src);
   if(content){
    const id=randomUUID();
    setSetting(photoKey(id),content.toString('base64'));
    photo={src:'/api/facility-photo/'+id,title:facility.name};
   }
   if(!photo)return {error:'Choose a valid photo.',code:400};
   if(photos.some(item=>item.src===photo.src))return {photos};
   Object.defineProperty(all,unit,{value:[...photos,photo],enumerable:true,configurable:true});
  }
  setSetting(KEY,JSON.stringify(all));
  audit(actor,remove?'facility.photo_removed':'facility.photo_added',unit);
  return {photos:all[unit]};
 });
}

export function facilityPhotoContent(id){
 if(!FACILITY_PHOTO_ID.test(id))return null;
 const value=getSetting(photoKey(id));
 return value?Buffer.from(value,'base64'):null;
}
