import {redirect} from 'next/navigation';
import StaffLogin from '../../../../components/StaffLogin';
import {currentStaff} from '../../../../lib/auth.js';

export const metadata={title:'Staff sign in',robots:{index:false,follow:false}};

export default async function AdminLogin(){
 if(await currentStaff())redirect('/admin');
 return <StaffLogin staffPortal/>;
}
