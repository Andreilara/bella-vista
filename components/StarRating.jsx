export default function StarRating({name,value,onChange,required=false}){
 return <fieldset className="min-w-0">
  <legend className="field-label">Rating</legend>
  <div className="mt-1 flex gap-1">
   {[1,2,3,4,5].map(star=><label key={star} className="cursor-pointer">
    <input type="radio" className="peer sr-only" name={name} value={star} checked={star===value}
     onChange={()=>onChange(star)} required={required} aria-label={star+(star===1?' star':' stars')}/>
    <span aria-hidden="true" className={'grid h-12 w-12 place-items-center rounded text-3xl transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-tile '+(star<=value?'text-tile':'text-ink/55 hover:text-tile')}>★</span>
   </label>)}
  </div>
 </fieldset>;
}
