"use client";

export default function AdminError({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-2xl px-6 py-20">
      <section className="rounded-xl border border-[#DFE7E1] bg-white p-8">
        <h1 className="text-xl font-semibold text-[#173C31]">Admin console temporarily unavailable</h1>
        <p className="mt-3 text-sm text-gray-600">We could not load this page. Please try again.</p>
        <button type="button" onClick={reset} className="mt-5 rounded-lg bg-[#173C31] px-5 py-3 text-sm font-semibold text-white">Try again</button>
      </section>
    </main>
  );
}
