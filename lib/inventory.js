import {TYPES} from './rules.js';
import {audit,getSetting,setSetting,tx} from './db.js';

const KEY='reservation.inventory';
export const INVENTORY_STATUSES=['available','maintenance','inactive'];
export function inventory(){
 const saved=getSetting(KEY);
 if(saved)return JSON.parse(saved);
 return Object.entries(TYPES).flatMap(([type,group])=>group.units.map(unit=>({
  unit,type,name:unit,rate:group.rate,capacity:group.max,status:'available',description:'',amenities:'',photo:''
 })));
}

export function saveFacility(input,actor){
 const name=typeof input?.name==='string'?input.name.trim():'';
 const type=input?.type,rate=Number(input?.rate),capacity=Number(input?.capacity),status=input?.status;
 if(!name||name.length>80||!Object.hasOwn(TYPES,type)||!INVENTORY_STATUSES.includes(status))return {error:'Enter a name, category, and status.'};
 if(!Number.isInteger(rate)||rate<1||rate>10000000||!Number.isInteger(capacity)||capacity<1||capacity>1000)return {error:'Enter a valid nightly rate and maximum capacity.'};
 const description=String(input.description??'').trim().slice(0,2000);
 const amenities=String(input.amenities??'').trim().slice(0,1000);
 const photo=String(input.photo??'').trim();
 if(photo&&(photo.length>500||!/^\/(?!\/)[a-z0-9/_.,%-]+\.(?:png|jpe?g|webp|avif)$/i.test(photo)))return {error:'Use a local photo path such as /experience/photo.webp.'};
 return tx(()=>{
  const rows=inventory(),existing=rows.find(row=>row.unit===input.unit);
  if(input.unit&&!existing)return {error:'Facility not found.'};
  if(existing&&existing.type!==type)return {error:'The category is fixed after creation to preserve booking history.'};
  if(rows.some(row=>row.unit!==existing?.unit&&(row.name.toLowerCase()===name.toLowerCase()||row.unit.toLowerCase()===name.toLowerCase())))return {error:'That facility name is already in use.'};
  const facility={unit:existing?.unit??name,name,type,rate,capacity,status,description,amenities,photo:input.photo===undefined?(existing?.photo??''):photo};
  setSetting(KEY,JSON.stringify(existing?rows.map(row=>row.unit===existing.unit?facility:row):[...rows,facility]));
  audit(actor,existing?(status==='inactive'&&existing.status!==status?'facility.archived':'facility.updated'):'facility.created',facility.unit,name);
  return {facility};
 });
}
