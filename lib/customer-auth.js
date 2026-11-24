import {cookies} from 'next/headers';
import {CUSTOMER_COOKIE, customerForSession} from './customers.js';

export async function currentCustomer() {
 return customerForSession((await cookies()).get(CUSTOMER_COOKIE)?.value);
}
