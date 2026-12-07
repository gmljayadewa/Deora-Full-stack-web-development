"use client";

import { useId, useRef, useState } from "react";
import OpenProductReviewForm from "@/components/OpenProductReviewForm";

export default function ProductReviewPanel({ productId, count, average }: { productId: string; count: number; average: number }) {
  const formId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  function close() {
    setOpen(false);
    setReady(false);
    trigger.current?.focus();
  }
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="customer-reviews-heading" className="text-lg font-bold text-[#194832]">Customer Reviews</h2>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            {count > 0 ? <>
              <span aria-hidden="true" className="text-amber-600">{"★".repeat(Math.round(average))}{"☆".repeat(5-Math.round(average))}</span>
              <span className="font-semibold text-[#194832]">{average.toFixed(1)} / 5</span>
              <span className="text-gray-600">{count} {count === 1 ? "review" : "reviews"}</span>
            </> : <span className="text-gray-600">No reviews yet. Be the first to share your experience.</span>}
          </div>
        </div>
        {open ? (
          <button ref={trigger} type="submit" form={formId} disabled={!ready || busy} className="min-h-11 rounded-lg bg-[#194832] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Submitting..." : "Submit Review"}</button>
        ) : (
          <button ref={trigger} type="button" aria-expanded={false} onClick={() => { setMessage(""); setOpen(true); }} className="min-h-11 rounded-lg bg-[#194832] px-4 py-2 text-sm font-semibold text-white hover:bg-[#24583E]">Write a Review</button>
        )}
      </div>
      {message && <p role="status" className="mt-3 text-sm font-medium text-[#194832]">{message}</p>}
      {open && <div className="mt-4 rounded-lg border border-gray-200 p-3 sm:p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="font-semibold text-[#194832]">Write a Review</h3>
          <button type="button" aria-label="Close review form" disabled={busy} onClick={close} className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-md text-xl text-gray-700 hover:bg-gray-100 disabled:opacity-50">×</button>
        </div>
        <OpenProductReviewForm productId={productId} compact formId={formId} onReadyChange={setReady} onBusyChange={setBusy} onSuccess={(result) => { setMessage(result); close(); }} />
        {!ready && <p className="mt-2 text-xs text-gray-500">Enter your name, at least 10 characters for your review, and tick the consent box to enable Submit Review.</p>}
      </div>}
    </>
  );
}
