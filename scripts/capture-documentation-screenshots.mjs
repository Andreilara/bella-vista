import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {createHash, randomBytes, scryptSync} from 'node:crypto';

const require=createRequire(import.meta.url);
const {chromium}=require('C:/Users/JEEM/AppData/Local/Temp/codex-playwright/node_modules/playwright-core');

const root=path.resolve(import.meta.dirname,'..');
const envFile=path.join(root,'.env.local');
if(fs.existsSync(envFile)){
 for(const line of fs.readFileSync(envFile,'utf8').split(/\r?\n/)){
  const match=line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if(match&&!process.env[match[1]])process.env[match[1]]=match[2].replace(/^(["'])(.*)\1$/,'$2');
 }
}

const [{getDb},{addDays,today}]=await Promise.all([import('../lib/db.js'),import('../lib/rules.js')]);
const db=getDb();
const base='http://localhost:3000';
const outDir=path.join(root,'docs','screenshots');
fs.mkdirSync(outDir,{recursive:true});

const email=`documentation-${Date.now()}@example.com`;
const customerPassword=randomBytes(18).toString('base64url');
const salt=randomBytes(16).toString('hex');
const passwordHash=salt+':'+scryptSync(customerPassword,salt,32).toString('hex');
const inserted=db.prepare("INSERT INTO customers(email,password,name,first_name,last_name,address,age,gender,phone,active) VALUES (?,?,?,?,?,?,?,?,?,1)")
 .run(email,passwordHash,'Documentation Guest','Documentation','Guest','Bella Vista documentation fixture',25,'prefer-not-to-say','+63 9123456789');
const customerId=Number(inserted.lastInsertRowid);

const browser=await chromium.launch({
 executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
 headless:true,
 args:['--disable-dev-shm-usage','--hide-scrollbars']
});

const manifest=[];
let booking=null;

async function screenshot(context,route,file,label){
 const page=await context.newPage();
 await page.goto(base+route,{waitUntil:'domcontentloaded',timeout:45000});
 await page.waitForTimeout(900);
 await page.waitForFunction(()=>!document.querySelector('[aria-busy="true"],.animate-pulse'),{timeout:7000}).catch(()=>{});
 if(!route.startsWith('/admin')){
  await page.evaluate(async()=>{
   const bottom=document.documentElement.scrollHeight-window.innerHeight;
   for(let y=0;y<bottom;y+=700){window.scrollTo(0,y);await new Promise(resolve=>setTimeout(resolve,100))}
   window.scrollTo(0,bottom);await new Promise(resolve=>setTimeout(resolve,500));window.scrollTo(0,0);
  });
  await page.waitForTimeout(700);
 }
 await page.evaluate(async()=>{if(document.fonts?.ready)await document.fonts.ready});
 await page.addStyleTag({content:'nextjs-portal{display:none!important} *,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important} html{scroll-behavior:auto!important}'});
 await page.evaluate(()=>document.querySelectorAll('nextjs-portal').forEach(node=>node.remove()));
 const target=path.join(outDir,file);
 await page.screenshot({path:target,fullPage:true,animations:'disabled'});
 manifest.push({file,route,label,url:page.url()});
 await page.close();
 console.log(`${String(manifest.length).padStart(2,'0')} ${file}`);
}

const contextOptions={viewport:{width:1440,height:1000},deviceScaleFactor:1,colorScheme:'light',locale:'en-PH',timezoneId:'Asia/Manila'};
const publicContext=await browser.newContext(contextOptions);
const customerContext=await browser.newContext(contextOptions);
const adminContext=await browser.newContext(contextOptions);
const admin=db.prepare("SELECT id FROM staff WHERE username='admin' AND role='admin' AND active=1").get();
if(!admin)throw new Error('An active local administrator account is required.');
const adminToken=randomBytes(32).toString('hex');
const adminTokenHash=createHash('sha256').update(adminToken).digest('hex');
db.prepare('INSERT INTO sessions(token,staff_id,expires_at) VALUES (?,?,?)').run(adminTokenHash,admin.id,Date.now()+3600000);
await adminContext.addCookies([{name:'bv_admin',value:adminToken,url:base,httpOnly:true,sameSite:'Lax'}]);

try{
 const customerLogin=await customerContext.request.post(base+'/api/customer',{data:{action:'login',email,password:customerPassword}});
 if(!customerLogin.ok())throw new Error('Could not create the temporary customer session.');

 const busyResponse=await customerContext.request.get(base+'/api/bookings');
 const busyData=await busyResponse.json();
 const checkIn=addDays(today(),90),checkOut=addDays(checkIn,2);
 const units=['Room A','Room B','Room C'];
 const unit=units.find(candidate=>!(busyData.busy||[]).some(row=>row.unit===candidate&&row.in<checkOut&&checkIn<row.out));
 if(!unit)throw new Error('No standard room was available for the documentation fixture.');
 const bookingResponse=await customerContext.request.post(base+'/api/bookings',{data:{
  firstName:'Documentation',lastName:'Guest',email,phone:'9123456789',type:'std',unit,
  in:checkIn,out:checkOut,guests:2,event:'',notes:'Documentation preview reservation.',rooms:[],
  acceptedTerms:true,accountBooking:true,createAccount:false
 }});
 if(!bookingResponse.ok())throw new Error('Could not create the documentation reservation: '+await bookingResponse.text());
 booking=await bookingResponse.json();

 await screenshot(publicContext,'/','01-home.png','Home');
 await screenshot(publicContext,'/rooms/standard-rooms','02-standard-rooms.png','Standard Rooms');
 await screenshot(publicContext,'/rooms/family-rooms','03-family-rooms.png','Family Rooms');
 await screenshot(publicContext,'/rooms/event-hall','04-event-hall.png','Event Hall');
 await screenshot(publicContext,'/my-booking','05-my-booking.png','Find My Booking');
 await screenshot(publicContext,'/sign-in','06-sign-in.png','Sign in');
 await screenshot(publicContext,'/admin/login','24-staff-sign-in.png','Staff sign in');
 await screenshot(publicContext,'/sign-up','07-sign-up.png','Create an account');
 await screenshot(publicContext,'/privacy','08-privacy.png','Privacy Policy');
 await screenshot(publicContext,'/terms','09-terms.png','Terms and Conditions');
 await screenshot(publicContext,'/documentation-page-not-found','10-not-found.png','Not Found');

 const checkoutRoute=`/checkout/${booking.id}?t=${encodeURIComponent(booking.token)}`;
 await screenshot(customerContext,checkoutRoute,'11-checkout.png','Reservation payment');
 const payment=await customerContext.request.post(base+'/api/checkout',{data:{id:booking.id,token:booking.token,action:'pay',method:'gcash'}});
 if(!payment.ok())throw new Error('Could not confirm the documentation reservation: '+await payment.text());
 await screenshot(customerContext,'/reservations','12-my-reservations.png','My Reservations');
 await screenshot(customerContext,`/voucher/${booking.id}?t=${encodeURIComponent(booking.token)}`,'13-voucher.png','Booking Voucher');

 const adminPages=[
  ['/admin','14-admin-dashboard.png','Admin Dashboard'],
  ['/admin/new','15-admin-new-reservation.png','Admin New Reservation'],
  ['/admin/timeline','16-admin-timeline.png','Admin Timeline'],
  ['/admin/customers','17-admin-customers.png','Admin Customers'],
  ['/admin/reports','18-admin-reports.png','Admin Reports'],
  ['/admin/reviews','19-admin-reviews.png','Admin Reviews'],
  ['/admin/staff','20-admin-staff.png','Admin Staff'],
  ['/admin/settings','21-admin-settings.png','Admin Settings'],
  ['/admin/account','22-admin-account.png','Admin Account'],
  ['/admin/audit','23-admin-audit.png','Admin Audit Log']
 ];
 for(const [route,file,label] of adminPages)await screenshot(adminContext,route,file,label);

 fs.writeFileSync(path.join(outDir,'manifest.json'),JSON.stringify({createdAt:new Date().toISOString(),viewport:'1440x1000',screenshots:manifest},null,2)+'\n');
} finally {
 await Promise.allSettled([publicContext.close(),customerContext.close(),adminContext.close()]);
 await browser.close();
 db.prepare('DELETE FROM sessions WHERE token=?').run(adminTokenHash);
 if(booking?.id){
  db.prepare('DELETE FROM loyalty_history WHERE booking_id=?').run(booking.id);
  db.prepare('DELETE FROM hosted_checkouts WHERE booking_id=?').run(booking.id);
  db.prepare('DELETE FROM ledger WHERE group_id=?').run(booking.id);
  db.prepare('DELETE FROM reviews WHERE booking_id=?').run(booking.id);
  db.prepare('DELETE FROM bookings WHERE group_id=?').run(booking.id);
  db.prepare('DELETE FROM audit_log WHERE ref=?').run(booking.id);
 }
 db.prepare('DELETE FROM customer_sessions WHERE user_id=?').run(customerId);
 db.prepare('DELETE FROM customer_password_resets WHERE user_id=?').run(customerId);
 db.prepare('DELETE FROM customers WHERE id=?').run(customerId);
}
