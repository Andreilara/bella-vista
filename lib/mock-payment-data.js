const number=max=>{
 const value=crypto.getRandomValues(new Uint32Array(1))[0];
 return value%max;
};
const digits=count=>Array.from({length:count},()=>number(10)).join('');

export function mockPaymentData(method) {
 if(method!=='card')return [
  ['Mobile number','+63 000 '+digits(3)+' '+digits(4)],
  ['OTP (6-digit code)',digits(6)]
 ];
 const prefix='4'+digits(14);
 const checksum=[...prefix].reduce((sum,digit,index)=>{
  const value=Number(digit)*(index%2===0?2:1);
  return sum+(value>9?value-9:value);
 },0);
 const card=(prefix+((11-checksum%10)%10)).match(/.{4}/g).join(' ');
 const expiry=new Date();
 expiry.setMonth(expiry.getMonth()+1+number(60));
 const names=['Arlo Finch','Mira Tempest','Nilo Quartz','Tessa Moon'];
 return [
  ['Card number',card],
  ['Expiry date',String(expiry.getMonth()+1).padStart(2,'0')+'/'+expiry.getFullYear()],
  ['CVV',digits(3)],
  ['Name on card',names[number(names.length)]]
 ];
}
