import {redirect} from 'next/navigation';
import CustomerAccounts from '../../../components/CustomerAccounts';
import {currentStaff} from '../../../lib/auth';

export const metadata={title:'Customer accounts'};

export default async function CustomersPage(){
 const staff=await currentStaff();
 if(staff?.role!=='admin')redirect('/admin');
 return <CustomerAccounts/>;
}
