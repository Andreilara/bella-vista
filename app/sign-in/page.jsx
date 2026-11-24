import {redirect} from 'next/navigation';
import StaffLogin from '../../components/StaffLogin';
import {verification} from '../../lib/customers.js';
import {getDb} from '../../lib/db.js';

export const metadata = {title:'Sign in',robots:{index:false,follow:false},referrer:'no-referrer'};

export default async function SignIn({searchParams}) {
 const params = await searchParams;
 const verify = typeof params.verify==='string' ? params.verify : '';
 if(params.mode==='register'&&!verify)redirect('/sign-up');
 const claim = verification(verify);
 const existing = !!(claim && getDb().prepare('SELECT id FROM customers WHERE email=?').get(claim.email));
 const returnTo = params.next==='reserve' ? '/?reserve=1#reserve' : '/reservations';
 const bookingId=typeof params.booking==='string'&&/^BV-[A-F0-9]{8}$/.test(params.booking)?params.booking:'';
 return <StaffLogin returnTo={returnTo} bookingId={bookingId} fromBooking={params.next==='reserve'} verification={claim && {email:claim.email}} reset={typeof params.reset==='string'?params.reset:''} verify={verify} existing={existing}/>;
}
