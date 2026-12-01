import sharp from 'sharp';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {create} from 'fontkit';
import {qrSvg} from './qr.js';
import {fmt} from './rules.js';
import {fmtDate} from './format.js';
import {SITE} from './site.js';
import {reservationDashboardHref} from './reservation-link.js';

const wrap=value=>String(value).match(/.{1,25}(?:\s|$)|.{1,25}/gu)??[''];
let voucherFonts;
function fonts(){
 return voucherFonts??=[
  create(readFileSync(join(process.cwd(),'public','fonts','manrope-latin-wght-normal.woff2'))),
  create(readFileSync(join(process.cwd(),'public','fonts','manrope-latin-ext-wght-normal.woff2')))
 ];
}

// Render outlines so the server's system fonts never affect the emailed PNG.
function drawText(value,x,y,size,color){
 const [latin,extended]=fonts(),runs=[];
 for(const char of String(value??'').normalize('NFC').replace(/[\u0000-\u001f]/g,' ')){
  const code=char.codePointAt(0);
  const font=latin.hasGlyphForCodePoint(code)?latin:extended.hasGlyphForCodePoint(code)?extended:null;
  const previous=runs.at(-1),resolved=font??latin;
  const text=font?char:'?';
  if(previous?.font===resolved)previous.text+=text;
  else runs.push({font:resolved,text});
 }
 let cursor=x;
 return `<g fill="${color}">${runs.map(({font,text})=>{
  const run=font.layout(text),scale=size/font.unitsPerEm;
  return run.glyphs.map((glyph,index)=>{
   const p=run.positions[index],left=cursor+p.xOffset*scale;
   cursor+=p.xAdvance*scale;
   const path=glyph.path.toSVG();
   return path?`<path transform="translate(${left} ${y-p.yOffset*scale}) scale(${scale} ${-scale})" d="${path}"/>`:'';
  }).join('');
 }).join('')}</g>`;
}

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
  return drawText(label,48,top,21,'#52635a')+
   lines.map((line,i)=>drawText(line.trim(),260,top+i*29,23,'#172a20')).join('');
 }).join('');
 const height=y+250;
 const qr=qrSvg(SITE+reservationDashboardHref(booking.id)).replace('<svg ',`<svg x="48" y="${y+20}" width="160" height="160" `);
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${height}" viewBox="0 0 900 ${height}">
  <rect width="900" height="${height}" fill="#faf8f0"/>
  <path d="M0 0H900V180H0Z" fill="#173b2d"/>
   ${drawText('Bella Vista Hotel & Events Place',48,59,34,'#f5efe2')}
   ${drawText('CONFIRMED BOOKING VOUCHER',48,107,21,'#cee2d2')}
   ${drawText(booking.id,48,150,29,'#ffffff')}
   ${content}
   <path d="M48 ${y}H852" stroke="#c5cec3"/>
   ${qr}
   ${drawText('Present this voucher at check-in.',230,y+84,24,'#172a20')}
   ${drawText('Scan the QR code to verify the booking.',230,y+120,21,'#52635a')}
 </svg>`;
 return sharp(Buffer.from(svg)).png().toBuffer();
}
