import LoadingSkeleton,{SkeletonBlock} from '../../components/LoadingSkeleton';

export default function Loading(){
 return <main className="mx-auto min-h-screen max-w-6xl px-5 py-6 sm:px-8 sm:py-10">
  <div className="flex min-h-12 items-center justify-between gap-3 border-b border-line pb-4" aria-hidden="true">
   <SkeletonBlock className="h-10 w-40"/>
   <SkeletonBlock className="h-11 w-24"/>
  </div>
  <h1 className="font-display h-xl mt-7 sm:mt-10">My Reservations</h1>
  <LoadingSkeleton label="Loading your reservations" variant="account" className="mt-6"/>
 </main>;
}
