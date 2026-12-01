import nodemailer from 'nodemailer';
const gmailReady=()=>Boolean(process.env.GMAIL_CLIENT_ID&&process.env.GMAIL_CLIENT_SECRET&&process.env.GMAIL_REFRESH_TOKEN&&!process.env.GMAIL_REFRESH_TOKEN.startsWith('ya29.')&&process.env.GMAIL_SENDER);
async function gmail(message){
 const response=await fetch('https://oauth2.googleapis.com/token',{
  method:'POST',body:new URLSearchParams({client_id:process.env.GMAIL_CLIENT_ID,client_secret:process.env.GMAIL_CLIENT_SECRET,
   refresh_token:process.env.GMAIL_REFRESH_TOKEN,grant_type:'refresh_token'}),signal:AbortSignal.timeout(10000)});
 if(!response.ok){console.error('Gmail authorization failed',response.status);return {ok:false};}
 const {access_token}=await response.json();
 if(typeof access_token!=='string'||!access_token)return {ok:false};
 const mime=await nodemailer.createTransport({streamTransport:true,buffer:true,newline:'windows'})
  .sendMail({...message,from:{name:'Bella Vista',address:process.env.GMAIL_SENDER}});
 const result=await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{
  method:'POST',headers:{Authorization:'Bearer '+access_token,'Content-Type':'application/json'},
  body:JSON.stringify({raw:mime.message.toString('base64url')}),signal:AbortSignal.timeout(10000)});
 if(!result.ok)console.error('Gmail delivery failed',result.status);
 return {ok:result.ok};
}

const sent=[];
const testMode=()=>process.env.NODE_ENV!=='production'&&process.env.MAIL_MODE==='json';
const smtpMode=()=>process.env.NODE_ENV==='development'&&process.env.MAIL_MODE==='gmail-smtp';
const smtpReady=()=>Boolean(process.env.GMAIL_SENDER?.trim()&&process.env.GMAIL_APP_PASSWORD?.replace(/\s/g,''));

export const mailConfigured=()=>smtpMode()?smtpReady():testMode()||gmailReady();

export async function sendMail(message){
 if(!mailConfigured())return {ok:false,skipped:true};
 try{
  if(smtpMode()){
   const address=process.env.GMAIL_SENDER.trim();
   const transport=nodemailer.createTransport({
    host:'smtp.gmail.com',port:465,secure:true,
    auth:{user:address,pass:process.env.GMAIL_APP_PASSWORD.replace(/\s/g,'')},
    connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000
   });
   const result=await transport.sendMail({
    from:{name:'Bella Vista',address},
    to:address,subject:message.subject,text:message.text,html:message.html,attachments:message.attachments
   });
   return {ok:result.accepted.length>0};
  }
  if(!testMode())return await gmail(message);
  const result=await nodemailer.createTransport({jsonTransport:true})
   .sendMail({...message,from:'Bella Vista <no-reply@localhost>'});
  sent.push(JSON.parse(result.message));
  return {ok:true};
 }catch{
  return {ok:false};
 }
}

export const sentMessages=()=>sent;
