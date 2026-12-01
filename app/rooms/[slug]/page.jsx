import Link from 'next/link';
import {notFound} from 'next/navigation';
import BackLink from '../../../components/BackLink';
import Photo from '../../../components/Photo';
import {facilityPhotos} from '../../../lib/facility-photos.js';
import {extraFee,fmt,TYPES} from '../../../lib/rules';
import {PAGES} from '../../../lib/site';
import {inventory} from '../../../lib/inventory.js';

const find=slug=>PAGES.find(page=>page.slug===slug);
const DETAILS={
 std:{cta:'Reserve a standard room',heading:'Your stay',description:'Choose Room A, B, or C when you check your dates.'},
 fam:{cta:'Reserve a family room',heading:'Your stay',description:'Choose from three family rooms when you check your dates.'},
 hall:{cta:'Reserve the event hall',heading:'Plan your event',description:'Choose an occasion and add standard or family rooms if guests are staying overnight. The hall and any added rooms share the same dates and booking reference.'},
};

export const generateStaticParams=()=>PAGES.map(page=>({slug:page.slug}));

export async function generateMetadata({params}){
 const page=find((await params).slug);
 return page?{title:page.title,description:page.desc,alternates:{canonical:'/rooms/'+page.slug}}:{};
}

export default async function Room({params}){
 const room=find((await params).slug);
 if(!room)notFound();

 const details=DETAILS[room.type];
 const rows=inventory(),albums=facilityPhotos(rows);
 const facilities=rows.filter(row=>row.type===room.type&&row.status==='available');
 const album=unit=>Object.hasOwn(albums,unit)?albums[unit]:[];
 const [lead,...more]=[...new Map(facilities.flatMap(row=>album(row.unit)).map(photo=>[photo.src,photo])).values()];
 const {rate,min,max}=TYPES[room.type];
 const reserve='/?stay='+room.type+'&reserve=1#reserve';
 const isHall=room.type==='hall';

 return <main className="room-detail">
  <div className="wrap">
   <BackLink href="/#rooms">Back to Rooms &amp; Hall</BackLink>
   <header className="detail-hero">
    <div className="detail-intro">
     <h1 className="h-sec">{room.h1}</h1>
     <p>{room.body}</p>
     <dl className="detail-intro-facts">
      <div><dt>Capacity</dt><dd>{room.cap}</dd></div>
      <div><dt>Nightly rate</dt><dd>{fmt(rate)}{room.type!=='fam'?' base rate':''}</dd></div>
     </dl>
     <Link href={reserve} scroll={false} className="btn">{details.cta}</Link>
    </div>
    {lead&&<Photo p={lead} priority quality={86} sizes="(min-width:1280px) 710px, (min-width:900px) 57vw, 100vw" className="detail-lead"/>}
   </header>

   <div className="detail-body">
    <section className="detail-stay" aria-labelledby="stay-details">
     <h2 id="stay-details" className="font-display h-lg">{details.heading}</h2>
     <p>{details.description}</p>
     <dl className="detail-facts">
      <div><dt>{isHall?'Venue':'Rooms'}</dt><dd>{room.units}</dd></div>
      <div><dt>Check-in</dt><dd>2:00 PM</dd></div>
      <div><dt>Check-out</dt><dd>12:00 noon</dd></div>
      <div><dt>Open</dt><dd>Every day</dd></div>
     </dl>
    </section>
    <aside className="detail-booking on-dark" aria-labelledby="nightly-prices">
     <h2 id="nightly-prices" className="font-display h-md">Nightly prices</h2>
     <dl className="detail-price-list">
      <div><dt>{min}–{isHall?30:room.type==='std'?2:max} guests</dt><dd>{fmt(rate)}</dd></div>
      {room.type==='std'&&<div><dt>{max} guests</dt><dd>{fmt(rate+extraFee(room.type,max))}</dd></div>}
      {isHall&&<div><dt>31–{max} guests</dt><dd>+{fmt(extraFee(room.type,31))} per guest over 30</dd></div>}
     </dl>
     <p className="detail-payment">A 50% downpayment confirms your reservation. The remaining balance is due at check-in.</p>
     <Link href="/terms" className="lnk tap text-sm">Booking and cancellation terms</Link>
    </aside>
   </div>

   <section className="detail-more" aria-labelledby="facility-options">
    <h2 id="facility-options" className="font-display h-lg">{isHall?'Halls':'Rooms'}</h2>
    {facilities.length?<ul className="mt-4 grid gap-4 sm:grid-cols-2">{facilities.map(row=><li key={row.unit} className="card p-5">
     {album(row.unit)[0]&&<img src={album(row.unit)[0].src} alt={row.name} loading="lazy" className="mb-3 aspect-video w-full rounded-lg object-cover"/>}
     <h3 className="font-display h-md">{row.name}</h3>
     <p>{fmt(row.rate)} base rate per night · Up to {row.capacity} guests</p>
     {row.description&&<p className="mt-2">{row.description}</p>}
     {row.amenities&&<p className="mt-2 whitespace-pre-line text-sm text-ash">{row.amenities}</p>}
    </li>)}</ul>:<p className="mt-3">No facilities in this category are currently available to book.</p>}
   </section>
   {more.length>0&&<section className="detail-more" aria-labelledby="more-photos">
    <h2 id="more-photos" className="font-display h-lg">{isHall?'Around the venue':'More room photos'}</h2>
    <div className="detail-photo-grid">{more.map(photo=><figure key={photo.src}>
     <Photo p={photo} quality={86} sizes="(min-width:1280px) 480px, (min-width:640px) 48vw, 92vw" className="detail-inset"/>
     <figcaption>{photo.title}</figcaption>
    </figure>)}</div>
   </section>}

   <section className="detail-related" aria-labelledby="other-spaces">
    <h2 id="other-spaces" className="font-display h-lg">Explore other spaces</h2>
    <ul>{PAGES.filter(item=>item.slug!==room.slug).map(item=>{
     const [image]=rows.filter(row=>row.type===item.type&&row.status==='available').flatMap(row=>album(row.unit));
     return <li key={item.slug}><Link href={'/rooms/'+item.slug} className="detail-related-link group">
      {image&&<Photo p={image} sizes="(min-width:1280px) 580px, (min-width:640px) 46vw, 92vw" className="detail-related-photo"/>}
      <div className="detail-related-caption">
       <div><h3 className="font-display h-sm">{item.h1}</h3><p>{item.cap} · {fmt(TYPES[item.type].rate)} per night</p></div>
       <span aria-hidden="true" className="go-arrow">→</span>
      </div>
     </Link></li>;
    })}</ul>
   </section>
  </div>
 </main>;
}
