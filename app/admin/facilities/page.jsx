'use client';
import {useEffect,useState} from 'react';
import {api} from '../../../lib/adminClient.js';
import {fmt,TYPES} from '../../../lib/rules.js';
import ActionDialog from '../../../components/ActionDialog';
import LoadingSkeleton from '../../../components/LoadingSkeleton';

const STATUS={available:'Available',maintenance:'Under maintenance',inactive:'Inactive'};
const STATUS_TONE={available:'bg-emerald-50 text-emerald-900',maintenance:'bg-amber-50 text-amber-900',inactive:'bg-fog text-ash'};
const empty={name:'',type:'std',rate:'',capacity:'',status:'available',description:'',amenities:'',photo:''};
const MAX_UPLOAD=4*1024*1024;

async function preparePhoto(file){
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();
  image.src=url;
  await image.decode();
  const scale=Math.min(1,1280/Math.max(image.naturalWidth,image.naturalHeight));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
  canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',0.78));
  if(blob&&blob.size<=MAX_UPLOAD)return blob;
 }catch{
  // Let the server decode small files the browser cannot open.
 }finally{URL.revokeObjectURL(url)}
 if(file.size<=MAX_UPLOAD)return file;
 throw Error('This photo is too large and could not be resized. Try a smaller JPEG, PNG, WebP, or AVIF image.');
}

export default function Facilities(){
 const [rows,setRows]=useState(null),[editor,setEditor]=useState(null),[error,setError]=useState(''),[saving,setSaving]=useState(false);
 const [albums,setAlbums]=useState({}),[photoError,setPhotoError]=useState(''),[photoBusy,setPhotoBusy]=useState(false),[notice,setNotice]=useState('');
 useEffect(()=>{
  api('/api/admin/facilities').then(async response=>{
   if(!response.ok)throw Error();
   const data=await response.json();
   setRows(data.facilities);setAlbums(data.photos);
  }).catch(()=>setError('Could not load rooms and halls. Refresh to try again.'));
 },[]);
 async function save(event){
  event.preventDefault();
  const fields=Object.fromEntries(new FormData(event.currentTarget));
  setSaving(true);setError('');setNotice('');
  try{
   const response=await api('/api/admin/facilities',{method:'POST',body:JSON.stringify({...fields,unit:editor.unit,type:editor.unit?editor.type:fields.type})});
   const result=await response.json();
   if(!response.ok)throw Error(result.error);
   setRows(previous=>editor.unit?previous.map(row=>row.unit===editor.unit?result.facility:row):[...previous,result.facility]);
   setEditor(result.facility);setNotice('Facility saved.');
  }catch(error){setError(error.message||'Could not save the facility.')}
  finally{setSaving(false)}
 }
 async function updatePhoto(fields){
  fields.set('unit',editor.unit);
  setPhotoBusy(true);setPhotoError('');
  try{
   const file=fields.get('file');
   if(file instanceof File&&file.size){
    const upload=await preparePhoto(file);
    fields.set('file',upload,upload===file?file.name:upload.type==='image/webp'?'photo.webp':'photo.png');
   }
   const response=await api('/api/admin/facilities/photos',{method:'POST',body:fields});
   if(response.status===413)throw Error('This photo is too large to upload. Try a smaller image.');
   const result=await response.json().catch(()=>null);
   if(!response.ok||!result?.photos)throw Error(result?.error||'Could not update the photo. Please try again.');
   setAlbums(previous=>({...previous,[editor.unit]:result.photos}));
   return true;
  }catch(error){setPhotoError(error.message||'Could not update the photo.');return false}
  finally{setPhotoBusy(false)}
 }
 const attached=editor?.unit&&Object.hasOwn(albums,editor.unit)?albums[editor.unit]:[];
 return <main className="staff-page">
  <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4"><h1 className="font-display h-lg">Rooms &amp; halls</h1><button type="button" className="btn" disabled={!rows||saving} onClick={()=>{setError('');setEditor(empty)}}>Add facility</button></header>
  {!editor&&error&&<p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
  {editor&&<ActionDialog title={editor.unit?'Edit '+editor.name:'Add facility'} wide explicitClose busy={saving||photoBusy} onClose={()=>{setError('');setPhotoError('');setNotice('');setEditor(null)}}>
  <form key={editor.unit??'new'} className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={save}>
   <label className="field-stack">Name or number<input name="name" className="fld" required maxLength={80} defaultValue={editor.name}/></label>
   <label className="field-stack">Category<select name="type" className="fld" disabled={Boolean(editor.unit)} defaultValue={editor.type}>{Object.entries(TYPES).map(([type,group])=><option key={type} value={type}>{group.name}</option>)}</select></label>
   <label className="field-stack">Base nightly rate (₱)<input name="rate" className="fld" required type="number" min="1" max="10000000" defaultValue={editor.rate}/></label>
   <label className="field-stack">Maximum guests<input name="capacity" className="fld" required type="number" min="1" max="1000" defaultValue={editor.capacity}/></label>
   <label className="field-stack">Status<select name="status" className="fld" defaultValue={editor.status}>{Object.entries(STATUS).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
   <label className="field-stack">Description<textarea name="description" className="fld" maxLength={2000} defaultValue={editor.description}/></label>
   <label className="field-stack">Amenities and inclusions<textarea name="amenities" className="fld" maxLength={1000} defaultValue={editor.amenities}/></label>
   {error&&<p role="alert" className="text-sm text-red-800 sm:col-span-2">{error}</p>}
   <div className="flex items-center justify-end gap-3 border-t border-line pt-4 sm:col-span-2">
    {notice&&<p role="status" className="mr-auto text-sm text-tile">{notice}</p>}
    <button className="btn" disabled={saving||photoBusy}>{saving?'Saving…':'Save facility'}</button>
   </div>
  </form>
  {editor.unit?<section className="mt-6 space-y-3 border-t border-line pt-4" aria-label="Facility photos">
   <h3 className="font-display h-md">Photos</h3>
   {photoError&&<p role="alert" className="text-sm text-red-800">{photoError}</p>}
   {attached.length?<ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">{attached.map(photo=><li key={photo.src} className="overflow-hidden rounded-lg border border-line">
    <img src={photo.src} alt={photo.title} className="aspect-video w-full object-cover"/>
    <button type="button" disabled={photoBusy||saving} className="tap lnk w-full px-3 text-left text-sm text-red-800" onClick={()=>{
     const fields=new FormData();fields.set('src',photo.src);fields.set('remove','true');updatePhoto(fields);
    }}
     aria-label={'Remove '+photo.title}>Remove</button>
   </li>)}</ul>:<p className="text-sm text-ash">No photos attached.</p>}
   <form className="flex flex-wrap items-end gap-2" onSubmit={async event=>{
    event.preventDefault();const form=event.currentTarget;if(await updatePhoto(new FormData(form)))form.reset();
   }}>
    <label className="field-stack min-w-0 flex-1">Upload a photo<input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/avif" className="fld" required/></label>
    <button className="pill" disabled={photoBusy||saving}>{photoBusy?'Please wait…':'Upload'}</button>
   </form>
  </section>:<p className="mt-3 text-sm text-ash">Save the facility to start adding photos.</p>}
  </ActionDialog>}
  {rows?<div className="mt-6 space-y-7">{Object.entries(TYPES).map(([type,group])=>{
   const facilities=rows.filter(row=>row.type===type);
   return <section key={type} aria-labelledby={'facilities-'+type}>
    <div className="mb-3 flex items-baseline gap-2"><h2 id={'facilities-'+type} className="font-display h-md">{group.name}</h2><span className="text-sm text-ash">{facilities.length}</span></div>
    {facilities.length?<ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{facilities.map(row=><li key={row.unit} className="staff-panel flex min-w-0 flex-col gap-3">
     <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="break-words font-semibold">{row.name}</h3><span className={'rounded-full px-2.5 py-1 text-xs font-medium '+STATUS_TONE[row.status]}>{STATUS[row.status]}</span></div>
     <dl className="grid grid-cols-2 gap-3 text-sm"><div><dt className="text-ash">Base nightly rate</dt><dd className="font-medium tabular-nums">{fmt(row.rate)}</dd></div><div><dt className="text-ash">Capacity</dt><dd className="font-medium">{row.capacity} guests</dd></div></dl>
     <div className="mt-auto flex justify-end border-t border-line pt-3"><button type="button" className="pill" onClick={()=>{setError('');setEditor(row)}}>Edit<span className="sr-only"> {row.name}</span></button></div>
    </li>)}</ul>:<p className="text-sm text-ash">No facilities in this category.</p>}
   </section>;
  })}</div>:!error&&<LoadingSkeleton label="Loading facilities" variant="facilities" className="mt-6"/>}
 </main>;
}
