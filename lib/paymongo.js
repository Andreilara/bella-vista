// Dormant adapter. The demo routes use the local mock gateway.
const endpoint='https://api.paymongo.com/v1/checkout_sessions';

async function request(path,method='GET',body){
 const key=process.env.PAYMONGO_SECRET_KEY;
 if(process.env.PAYMENT_MODE!=='paymongo'||!key?.startsWith('sk_test_')){
  throw new Error('PayMongo test integration is disabled.');
 }
 const response=await fetch(endpoint+path,{
  method,
  headers:{Authorization:'Basic '+Buffer.from(key+':').toString('base64'),'Content-Type':'application/json'},
  body:body?JSON.stringify(body):undefined,
  cache:'no-store',signal:AbortSignal.timeout(12000)
 });
 if(!response.ok)throw new Error('PayMongo returned HTTP '+response.status);
 return (await response.json()).data;
}

export function createPaymongoCheckout({bookingId,amount,successUrl,cancelUrl,methods}){
 return request('','POST',{data:{attributes:{
  line_items:[{name:'Bella Vista downpayment '+bookingId,amount,currency:'PHP',quantity:1}],
  payment_method_types:methods,reference_number:bookingId,success_url:successUrl,cancel_url:cancelUrl,
  send_email_receipt:false,show_line_items:true
 }}});
}

export async function readPaymongoPayment(sessionId,bookingId,amount){
 const session=await request('/'+encodeURIComponent(sessionId));
 if(session.id!==sessionId||session.attributes.reference_number!==bookingId)throw new Error('Checkout reference did not match.');
 const payment=session.attributes.payments?.find(item=>item.attributes?.status==='paid');
 if(!payment)return null;
 if(!payment.id||payment.attributes.currency!=='PHP'||payment.attributes.amount!==amount){
  throw new Error('Payment amount or currency did not match.');
 }
 return payment;
}
