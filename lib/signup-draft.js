const key = id => 'bv-signup:'+id;

export function saveSignupDraft(id, draft) {
 try {sessionStorage.setItem(key(id),JSON.stringify(draft));} catch {}
}

export function signupDraft(id) {
 if(!id)return null;
 try {return JSON.parse(sessionStorage.getItem(key(id)));} catch {return null;}
}

export function clearSignupDraft(id) {
 if(!id)return;
 try {sessionStorage.removeItem(key(id));} catch {}
}
