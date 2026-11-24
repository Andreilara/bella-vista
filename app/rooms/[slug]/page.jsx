import Link from 'next/link';
import {notFound} from 'next/navigation';
import BackLink from '../../../components/BackLink';
import Photo from '../../../components/Photo';
import {galleryPhotos} from '../../../lib/gallery.js';
import {roomPhotos} from '../../../lib/photos.js';
import {extraFee,fmt,TYPES} from '../../../lib/rules';
import {PAGES} from '../../../lib/site';

const find=slug=>PAGES.find(page=>page.slug===slug);
const DETAILS={
 std:{cta:'Reserve a standard room',heading:'Your stay',description:'Choose Room A, B, or C when you check your dates. Each room is priced for two guests, with room for one more for an additional nightly fee.',guests:[2,3]},
 fam:{cta:'Reserve a family room',heading:'Your stay',description:'Choose from three family rooms. The nightly rate covers the whole room for either four or five guests.',guests:[4,5]},
 hall:{cta:'Reserve the event hall',heading:'Plan your event',description:'Choose an occasion and add standard or family rooms if guests are staying overnight. The hall and any added rooms share the same dates and booking reference.',guests:[30,35,40]},
};

export const generateStaticParams=()=>PAGES.map(page=>({slug:page.slug}));

export async function generateMetadata({params}){
 const page=find((await params).slug);
 return page?{title:page.title,description:page.desc,alternates:{canonical:'/rooms/'+page.slug}}:{};
}

export default async function Room({params}){
 const room=find((await params).slug);
 if(!room)notFound();

 const photos=galleryPhotos();
 const [lead,...more]=roomPhotos(photos,room.type);
 const details=DETAILS[room.type];
 const {rate}=TYPES[room.type];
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
     <p>{room.extra}</p>
     <dl className="detail-price-list">{details.guests.map(guests=><div key={guests}>
      <dt>{isHall&&guests===30?'Up to 30':guests} guests</dt><dd>{fmt(rate+extraFee(room.type,guests))}</dd>
     </div>)}</dl>
     <p className="detail-payment">A 50% downpayment confirms your reservation. The remaining balance is due at check-in.</p>
     <Link href="/terms" className="lnk tap text-sm">Booking and cancellation terms</Link>
    </aside>
   </div>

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
     const [image]=roomPhotos(photos,item.type);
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
