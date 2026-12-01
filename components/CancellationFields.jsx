'use client';
import {useState} from 'react';
import {GUEST_REASONS,STAFF_REASONS} from '../lib/cancellation.js';

export default function CancellationFields({staff=false}){
 const [reason,setReason]=useState(''),[details,setDetails]=useState('');
 return <div className="mt-3 space-y-3">
  <label className="field-stack">Why do you want to cancel?
   <select className="fld" name="reason" required value={reason} onChange={event=>setReason(event.target.value)}>
    <option value="">Select a reason</option>
    {(staff?STAFF_REASONS:GUEST_REASONS).map(item=><option key={item}>{item}</option>)}
   </select>
  </label>
  {reason==='Other'&&<label className="field-stack">Cancellation details
   <textarea className="fld" name="details" required minLength={10} maxLength={255} value={details} onChange={event=>setDetails(event.target.value)}/>
   <span className="text-sm text-ash">{details.length} / 255 characters · Minimum 10</span>
  </label>}
 </div>;
}
