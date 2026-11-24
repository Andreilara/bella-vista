import {redirect} from 'next/navigation';
import {currentCustomer} from '../../lib/customer-auth.js';
import CustomerReservations from '../../components/CustomerReservations';

export const metadata = {title:'My Reservations',robots:{index:false,follow:false}};

export default async function ReservationsPage() {
 if (!await currentCustomer()) redirect('/sign-in');
 return <CustomerReservations/>;
}
