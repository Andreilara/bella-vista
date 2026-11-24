import Experience from '../components/Experience';import {pickPhotos} from '../lib/photos.js';import {SITE,PAGES} from '../lib/site';import {galleryPhotos} from '../lib/gallery.js';import {approvedReviews,approvedReviewStats} from '../lib/db.js';
import {unstable_cache} from 'next/cache';
import {currentCustomer} from '../lib/customer-auth.js';
const safe=(f,d)=>{try{return f()}catch(e){console.error(e);return d}};
const ld={'@context':'https://schema.org','@type':'Hotel',name:'Bella Vista Hotel & Events Place',url:SITE,logo:SITE+'/brand/logo.svg',description:'Eco-chic boutique hotel and events venue at the scenic foothills of the mountains.',foundingDate:'2021',checkinTime:'14:00',checkoutTime:'12:00',priceRange:'₱3,500–₱15,000',numberOfRooms:6,
 amenityFeature:[{'@type':'LocationFeatureSpecification',name:'Event hall for up to 40 guests',value:true},{'@type':'LocationFeatureSpecification',name:'Open Monday to Sunday',value:true}],
 containsPlace:PAGES.filter(p=>p.type!=='hall').map(p=>({'@type':'HotelRoom',name:p.h1,url:SITE+'/rooms/'+p.slug,description:p.desc}))};
const homeContent=unstable_cache(async()=>({
 photos:pickPhotos(safe(galleryPhotos,[])),
 reviews:safe(()=>approvedReviews(9),[]).map(({id,name,rating,text})=>({id,name,rating,text})),
 reviewStats:safe(approvedReviewStats,{count:0,average:null})
}),['bella-vista-home-content'],{revalidate:60});

export default async function Page(){
 const [content,customer]=await Promise.all([homeContent(),currentCustomer()]);
 return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(ld)}}/><Experience {...content} initiallySignedIn={Boolean(customer)}/></>;
}
