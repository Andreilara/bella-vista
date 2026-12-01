export const GUEST_REASONS=['Change of plans','Found a better price/another venue','Booked by mistake / wrong date or details','Need to change dates (will rebook)','Emergency / personal reasons','Other'];
export const STAFF_REASONS=['Guest requested cancellation','Guest did not respond/confirm','Payment not received','Room/hall unavailable or under maintenance','Duplicate booking','Other'];

export function cancellationInput(input,role){
 const reasons=role==='guest'?GUEST_REASONS:STAFF_REASONS;
 if(!reasons.includes(input?.reason))return {error:'Select a cancellation reason.',code:400};
 const details=input.reason==='Other'&&typeof input.details==='string'?input.details.trim():'';
 if(input.reason==='Other'&&(details.length<10||details.length>255))return {error:'Enter 10 to 255 characters for Other.',code:400};
 return {reason:input.reason,details};
}
