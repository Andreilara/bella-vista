import {randomBytes,createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {createInterface} from 'node:readline/promises';
import {stdin,stdout} from 'node:process';
import {parseEnv} from 'node:util';

const envFile=new URL('../.env.local',import.meta.url);
const redirect='https://developers.google.com/oauthplayground';
const scope='https://www.googleapis.com/auth/gmail.send';

function settings(contents){
 const env=parseEnv(contents);
 const {GMAIL_CLIENT_ID:client_id,GMAIL_CLIENT_SECRET:client_secret,GMAIL_SENDER:sender}=env;
 if(!client_id?.endsWith('.apps.googleusercontent.com')||!client_secret||!sender){
  throw new Error('Set GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET and GMAIL_SENDER in .env.local first.');
 }
 return {env,client_id,client_secret,sender};
}

async function tokenRequest(params){
 const response=await fetch('https://oauth2.googleapis.com/token',{
  method:'POST',body:new URLSearchParams(params),signal:AbortSignal.timeout(15000)
 });
 const result=await response.json().catch(()=>({}));
 if(!response.ok){
  const message={
   invalid_client:'Google rejected the OAuth client. Check the Client ID and current Client secret from the same Web application.',
   invalid_grant:'Google rejected this code or token. Restart the setup and approve a fresh authorization.',
   redirect_uri_mismatch:'Add https://developers.google.com/oauthplayground as an authorized redirect URI for this client.'
  }[result.error];
  throw new Error(message||'Google OAuth returned HTTP '+response.status+'.');
 }
 return result;
}

async function checkToken(config,refreshToken){
 if(!refreshToken||refreshToken.startsWith('ya29.'))throw new Error('A Gmail refresh token is missing. Run the setup without --check.');
 const result=await tokenRequest({client_id:config.client_id,client_secret:config.client_secret,
  grant_type:'refresh_token',refresh_token:refreshToken});
 if(!result.access_token||!result.scope?.split(/\s+/).includes(scope)){
  throw new Error('Google did not confirm Gmail send permission. Authorize Gmail again.');
 }
}

async function run(){
 const contents=await readFile(envFile,'utf8');
 const config=settings(contents);
 if(process.argv.includes('--check')){
  await checkToken(config,config.env.GMAIL_REFRESH_TOKEN);
  console.log('Gmail refresh token and send permission verified. No email sent.');
  return;
 }
 const state=randomBytes(24).toString('base64url');
 const verifier=randomBytes(32).toString('base64url');
 const consent=new URL('https://accounts.google.com/o/oauth2/v2/auth');
 consent.search=new URLSearchParams({client_id:config.client_id,redirect_uri:redirect,response_type:'code',
  scope,access_type:'offline',prompt:'consent',login_hint:config.sender,state,
  code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'});
 console.log('Open the authorization URL below and approve access using the Gmail sender account.');
 console.log(consent.href);
 if(process.platform==='win32'){
  const browser=spawn('rundll32.exe',['url.dll,FileProtocolHandler',consent.href],{stdio:'ignore',windowsHide:true});
  browser.on('error',()=>{});
  browser.unref();
 }
 const terminal=createInterface({input:stdin,output:stdout});
 let callback;
 try{
  callback=new URL((await terminal.question('After Google returns to OAuth Playground, paste the browser address here and press Enter: ')).trim());
 }finally{terminal.close()}
 const expected=new URL(redirect);
 if(callback.origin!==expected.origin||callback.pathname.replace(/\/$/,'')!==expected.pathname||callback.searchParams.get('state')!==state){
  throw new Error('This address is not the callback for the current setup. Restart the command.');
 }
 const code=callback.searchParams.get('code');
 if(!code)throw new Error('Google did not return an authorization code. Check that the sender is listed as a test user.');
 const result=await tokenRequest({client_id:config.client_id,client_secret:config.client_secret,
  grant_type:'authorization_code',redirect_uri:redirect,code,code_verifier:verifier});
 await checkToken(config,result.refresh_token);
 const latest=await readFile(envFile,'utf8');
 const current=settings(latest);
 if(current.client_id!==config.client_id||current.client_secret!==config.client_secret||current.sender!==config.sender){
  throw new Error('The Gmail settings changed during setup. Restart the command with the saved settings.');
 }
 const newline=latest.includes('\r\n')?'\r\n':'\n';
 const lines=latest.trimEnd().split(/\r?\n/).filter(line=>!/^\s*(?:export\s+)?GMAIL_REFRESH_TOKEN\s*=/.test(line));
 await writeFile(envFile,[...lines,'GMAIL_REFRESH_TOKEN='+result.refresh_token,''].join(newline));
 console.log('Gmail refresh token verified and saved to .env.local. No email sent.');
}

try{await run()}catch(error){console.error(error.message);process.exitCode=1}
