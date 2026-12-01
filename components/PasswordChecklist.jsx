import {passwordChecks} from '../lib/password-rules.js';

export default function PasswordChecklist({id,password}){
 return <div id={id} className="mt-2 text-sm">
  <p className="font-semibold text-ink">Your password must contain</p>
  <ul className="mt-1.5 space-y-0.5 text-ash">
   {passwordChecks(password).map(([label,valid])=><li key={label} className="flex items-baseline gap-2">
    <span aria-hidden="true" className={'w-3 shrink-0 text-center '+(valid?'text-tile':'')}>{valid?'✓':'○'}</span>
    <span>{label}<span className="sr-only">{valid?' (met)':' (required)'}</span></span>
   </li>)}
  </ul>
 </div>;
}
