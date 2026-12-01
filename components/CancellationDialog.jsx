'use client';
import ActionDialog from './ActionDialog';
import CancellationFields from './CancellationFields';

export default function CancellationDialog({staff=false,policy,busy,error,onClose,onConfirm}){
 return <ActionDialog title="Cancel reservation?" busy={busy} onClose={onClose}>
  <p className="mt-2 text-sm text-ash">{policy}</p>
  <form onSubmit={event=>{
   event.preventDefault();
   const {reason,details}=Object.fromEntries(new FormData(event.currentTarget));
   onConfirm({reason,details});
  }}>
   <fieldset disabled={busy}><CancellationFields staff={staff}/></fieldset>
   {error&&<p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
   <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-line pt-4">
    <button autoFocus type="button" className="pill" disabled={busy} onClick={onClose}>Keep reservation</button>
    <button className="btn !bg-red-800" disabled={busy}>{busy?'Cancelling…':'Confirm cancellation'}</button>
   </div>
  </form>
 </ActionDialog>;
}
