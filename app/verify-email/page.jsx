import VerifyEmailStatus from '../../components/VerifyEmailStatus';

export const metadata={title:'Confirm email address',robots:{index:false,follow:false},referrer:'no-referrer'};

export default async function VerifyEmail({searchParams}){
 const {token}=await searchParams;
 return <VerifyEmailStatus token={typeof token==='string'?token:''}/>;
}
