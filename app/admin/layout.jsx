import AdminShell from '../../components/AdminShell';
import {redirect} from 'next/navigation';
import {currentStaff} from '../../lib/auth';
export const metadata={title:'Staff dashboard',robots:{index:false,follow:false}};
export default async function AdminLayout({children}){
 const staff=await currentStaff();
 if(!staff)redirect('/admin/login');
 return <AdminShell>{children}</AdminShell>
}
