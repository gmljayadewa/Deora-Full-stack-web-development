export default function Loading() {
  return (
    <div role="status" className="mx-auto max-w-7xl space-y-5 p-6 sm:p-9">
      <p className="text-sm font-medium text-[#52665A]">Loading admin console…</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-hidden="true">
        {Array.from({ length: 4 }, (_, i) => <div key={i} className="h-32 animate-pulse rounded-xl border border-[#E0E7E2] bg-white" />)}
      </div>
      <div className="h-64 animate-pulse rounded-xl border border-[#E0E7E2] bg-white" aria-hidden="true" />
    </div>
  );
}
