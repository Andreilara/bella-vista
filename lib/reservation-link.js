export function reservationReference(value){
 const reference=typeof value==='string'?value.trim().toUpperCase():'';
 return /^BV-[A-Z0-9]{8}$/.test(reference)?reference:null;
}

export function reservationDashboardHref(reference){
 return '/admin?ref='+encodeURIComponent(reference);
}
