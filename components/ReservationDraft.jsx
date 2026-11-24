'use client';

import {createContext,useContext,useRef,useState} from 'react';

const ReservationDraftContext=createContext(null);

export function ReservationDraftProvider({children}){
 const draft=useRef(null);
 if(typeof window!=='undefined'&&!draft.current&&new URLSearchParams(location.search).get('reserve')==='1'){
  try{
   const saved=sessionStorage.getItem('bv-resume-booking');
   if(saved){draft.current=JSON.parse(saved);sessionStorage.removeItem('bv-resume-booking')}
  }catch{}
 }
 const lookup=useRef(null);
 const [submission,setSubmission]=useState(null);
 const pending=useRef(false);
 return <ReservationDraftContext.Provider value={{draft,lookup,submission,setSubmission,pending}}>{children}</ReservationDraftContext.Provider>;
}

export const useReservationDraft=()=>useContext(ReservationDraftContext);
