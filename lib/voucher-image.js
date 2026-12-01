import sharp from 'sharp';
import {qrSvg} from './qr.js';
import {fmt} from './rules.js';
import {fmtDate} from './format.js';
import {SITE} from './site.js';
import {reservationDashboardHref} from './reservation-link.js';

const escapeXml=value=>String(value??'').replace(/[\u0000-\u001f\ufffe\uffff]/g,' ').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[char]));
const wrap=value=>String(value).match(/.{1,25}(?:\s|$)|.{1,25}/gu)??[''];

export async function voucherImage(booking){
 const rows=[
  ['Guest',booking.name],
  ['Check-in',fmtDate(booking.in)+' · from 2:00 PM'],
  ['Check-out',fmtDate(booking.out)+' · by 12:00 noon'],
  ...booking.units.map((unit,index)=>[index?'':'Booked units',unit.unit+' · '+unit.guests+' guests']),
  ['Booking total',fmt(booking.total)],
  ['Amount paid',fmt(booking.paid)],
  ['Balance at check-in',fmt(Math.max(0,booking.balance))]
 ];
 let y=245;
 const content=rows.map(([label,value])=>{
  const lines=wrap(value),top=y;
  y+=Math.max(1,lines.length)*29+15;
  return `<text x="48" y="${top}" fill="#52635a" font-size="21">${escapeXml(label)}</text>
   <text x="260" y="${top}" fill="#172a20" font-size="23">${lines.map((line,i)=>`<tspan x="260" dy="${i?29:0}">${escapeXml(line.trim())}</tspan>`).join('')}</text>`;
 }).join('');
 const height=y+250;
 const qr=qrSvg(SITE+reservationDashboardHref(booking.id)).replace('<svg ',`<svg x="48" y="${y+20}" width="160" height="160" `);
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${height}" viewBox="0 0 900 ${height}">
  <rect width="900" height="${height}" fill="#faf8f0"/>
  <path d="M0 0H900V180H0Z" fill="#173b2d"/>
  <g font-family="sans-serif">
   <text x="48" y="59" fill="#f5efe2" font-size="34">Bella Vista Hotel &amp; Events Place</text>
   <text x="48" y="107" fill="#cee2d2" font-size="21">CONFIRMED BOOKING VOUCHER</text>
   <text x="48" y="150" fill="#ffffff" font-size="29" font-weight="bold">${escapeXml(booking.id)}</text>
   ${content}
   <path d="M48 ${y}H852" stroke="#c5cec3"/>
   ${qr}
   <text x="230" y="${y+84}" fill="#172a20" font-size="24">Present this voucher at check-in.</text>
   <text x="230" y="${y+120}" fill="#52635a" font-size="21">Scan the QR code to verify the booking.</text>
  </g>
 </svg>`;
 return sharp(Buffer.from(svg)).png().toBuffer();
}
