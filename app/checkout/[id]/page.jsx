import {notFound} from 'next/navigation';
import CheckoutResult from '../../../components/CheckoutResult';
import {voucher} from '../../../lib/bookings.js';
import {getBooking} from '../../../lib/db.js';
import {currentCustomer} from '../../../lib/customer-auth.js';
import {hostedCheckout,isMockCheckout,mockEnabled} from '../../../lib/checkout.js';

export const metadata={title:'Reservation payment',robots:{index:false,follow:false},referrer:'no-referrer'};

export default async function CheckoutPage({params,searchParams}) {
 const {id}=await params;
 const {t}=await searchParams;
 const booking=voucher(id,t);
 if(!booking)notFound();
 const checkout=hostedCheckout(booking.id);
 const mock=isMockCheckout(checkout);
 return <CheckoutResult booking={booking} mock={mock} enabled={mockEnabled()} customer={!!await currentCustomer()} claimable={!getBooking(booking.id).userId}/>;
}
