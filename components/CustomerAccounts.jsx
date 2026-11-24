'use client';

import {useEffect,useState} from 'react';
import {api} from '../lib/adminClient';
import LoadingSkeleton from './LoadingSkeleton';

const endpoint='/api/admin/customers';

export default function CustomerAccounts(){
 const [query,setQuery]=useState('');
 const [search,setSearch]=useState('');
 const [page,setPage]=useState(null);
 const [cursor,setCursor]=useState(null);
 const [previous,setPrevious]=useState([]);
 const [version,refresh]=useState(0);
 const [pending,setPending]=useState(null);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState(null);

 useEffect(()=>{
  const controller=new AbortController();
  const params=new URLSearchParams({q:search});
  if(cursor)params.set('before',String(cursor));
  api(endpoint+'?'+params,{signal:controller.signal,cache:'no-store'}).then(async response=>{
   if(!response.ok)throw Error('Could not load customer accounts.');
   const data=await response.json();
   if(!controller.signal.aborted)setPage(data);
  }).catch(()=>{
   if(!controller.signal.aborted)setPage({error:'Could not load customer accounts.'});
  });
  return ()=>controller.abort();
 },[search,cursor,version]);

 function find(event){
  event.preventDefault();
  setPage(null);
  setPending(null);
  setNotice(null);
  setCursor(null);
  setPrevious([]);
  setSearch(query.trim());
  refresh(value=>value+1);
 }

 async function apply(){
  const {customer,action}=pending;
  setBusy(true);
  setNotice(null);
  try{
   const response=await api(endpoint,{method:'PATCH',body:JSON.stringify(
    action==='reset'?{id:customer.id,action}:{id:customer.id,active:action==='reactivate'}
   )});
   const result=await response.json();
   if(!response.ok)throw Error(result.error||'Could not update the account.');
   if(result.customer)setPage(current=>({...current,customers:current.customers.map(row=>row.id===customer.id?{...row,active:result.customer.active}:row)}));
   setNotice({text:action==='reset'?'Password reset email sent.':action==='suspend'?'Account suspended.':'Account reactivated.'});
   setPending(null);
  }catch(error){
   setNotice({error:true,text:error.message||'Could not update the account.'});
  }finally{
   setBusy(false);
  }
 }

 function changePage(back){
  setPending(null);
  setNotice(null);
  setPage(null);
  setCursor(back?previous.at(-1):page.next);
  setPrevious(back?previous.slice(0,-1):[...previous,cursor]);
 }

 return <main className="staff-page">
  <h1 className="font-display h-lg">Customer accounts</h1>
  <form onSubmit={find} className="mt-5 flex flex-wrap items-end gap-3">
   <div className="w-full sm:max-w-sm">
    <label htmlFor="customer-search" className="field-label">Name or email</label>
    <input id="customer-search" type="search" className="fld mt-1" value={query} maxLength={120} onChange={event=>setQuery(event.target.value)}/>
   </div>
   <button className="btn" disabled={busy}>Search</button>
  </form>
  {notice&&<p role={notice.error?'alert':'status'} className={'mt-4 text-sm '+(notice.error?'text-red-800':'text-tilehi')}>{notice.text}</p>}
  {pending&&<section className="staff-panel mt-5 p-4" aria-labelledby="customer-confirmation">
   <h2 id="customer-confirmation" className="font-semibold">
    {pending.action==='reset'?'Send a password reset link':pending.action==='suspend'?'Suspend account':'Reactivate account'}
   </h2>
   <p className="mt-1 break-all text-sm">{pending.customer.email}</p>
   {pending.action==='suspend'&&<p className="mt-2 text-sm text-ash">This signs the customer out and blocks access until the account is reactivated.</p>}
   <div className="mt-3 flex flex-wrap gap-2">
    <button type="button" className="btn" disabled={busy} onClick={apply}>{busy?'Working...':'Confirm'}</button>
    <button type="button" className="pill" disabled={busy} onClick={()=>setPending(null)}>Cancel</button>
   </div>
  </section>}
  {!page?<LoadingSkeleton label="Loading customer accounts" className="mt-5"/>:page.error?
   <p role="alert" className="mt-5 text-red-800">{page.error} <button className="lnk" onClick={()=>{setPage(null);refresh(value=>value+1)}}>Retry</button></p>
  :!page.customers.length?<p className="mt-5 text-ash">{search?'No matching customer accounts.':'No customer accounts yet.'}</p>
  :<ul className="staff-table mt-5 divide-y divide-line">
   {page.customers.map(customer=><li key={customer.id} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 p-4">
    <div className="min-w-0">
     <p className="break-words font-semibold">{customer.name||customer.email}</p>
     {customer.name&&<p className="break-all text-sm text-ash">{customer.email}</p>}
     <p className="mt-1 text-sm text-ash">{customer.active?'Active':'Suspended'}</p>
    </div>
    <div className="flex flex-wrap gap-2">
     {customer.active?<><button className="pill" disabled={busy} onClick={()=>setPending({customer,action:'reset'})}>Send reset link</button>
      <button className="pill" disabled={busy} onClick={()=>setPending({customer,action:'suspend'})}>Suspend</button></>
     :<button className="pill" disabled={busy} onClick={()=>setPending({customer,action:'reactivate'})}>Reactivate</button>}
    </div>
   </li>)}
  </ul>}
  {page&&!page.error&&(previous.length>0||page.next)&&<nav className="mt-5 flex gap-2" aria-label="Customer account pages">
   <button className="pill" disabled={busy||!previous.length} onClick={()=>changePage(true)}>Previous</button>
   <button className="pill" disabled={busy||!page.next} onClick={()=>changePage(false)}>Next</button>
  </nav>}
 </main>;
}
