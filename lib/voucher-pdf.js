import {qrMatrix} from './qr.js';
import {fmtDate} from './format.js';
import {SITE} from './site.js';
import {reservationDashboardHref} from './reservation-link.js';

const pdfText=value=>String(value??'').normalize('NFKD').replace(/\p{M}/gu,'').replace(/[^ -~]/g,'?').replace(/[\\()]/g,'\\$&');
const pesos=amount=>'PHP '+Number(amount).toLocaleString('en-PH');

export function voucherPdf(booking){
 const commands=[];
 const text=(value,x,y,size=12)=>commands.push(`BT /F1 ${size} Tf ${x} ${y} Td (${pdfText(value)}) Tj ET`);
 commands.push('0.14 0.30 0.23 rg');
 text('Bella Vista Hotel & Events Place',48,785,22);
 text('CONFIRMED BOOKING VOUCHER',48,753,14);
 commands.push('0.15 0.18 0.16 rg');
 text(booking.id,48,718,18);
 let y=685;
 const line=value=>{
  const words=String(value).match(/.{1,75}(?:\s|$)|.{1,75}/g)??[''];
  for(const part of words){text(part.trim(),48,y);y-=19}
 };
 line('Guest: '+booking.name);
 line('Check-in: '+fmtDate(booking.in)+' from 2:00 PM');
 line('Check-out: '+fmtDate(booking.out)+' by 12:00 noon');
 for(const unit of booking.units)line(unit.unit+` (${unit.guests} guests)`);
 y-=12;
 line('Booking total: '+pesos(booking.total));
 line('Amount paid: '+pesos(booking.paid));
 line('Balance due at check-in: '+pesos(Math.max(0,booking.balance)));
 y-=12;
 line('Present this voucher at the front desk.');
 const modules=qrMatrix(SITE+reservationDashboardHref(booking.id));
 if(modules){
  const size=3,startY=y-12-modules.length*size;
  modules.forEach((row,r)=>row.forEach((dark,c)=>{
   if(dark)commands.push(`${60+c*size} ${startY+(modules.length-1-r)*size} ${size} ${size} re`);
  }));
  commands.push('f');
  text('Front-desk verification',48,startY-16,10);
 }
 const stream=commands.join('\n')+'\n';
 const objects=[
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}endstream`
 ];
 let pdf='%PDF-1.4\n';
 const offsets=objects.map((object,index)=>{
  const offset=Buffer.byteLength(pdf);
  pdf+=`${index+1} 0 obj\n${object}\nendobj\n`;
  return offset;
 });
 const xref=Buffer.byteLength(pdf);
 pdf+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`;
 for(const offset of offsets)pdf+=String(offset).padStart(10,'0')+' 00000 n \n';
 return Buffer.from(pdf+`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
}
