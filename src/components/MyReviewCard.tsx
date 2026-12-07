"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

type Review = {
  id: string;
  productId: string | null;
  title: string;
  image: string | null;
  rating: number;
  comment: string;
  status: string;
  date: string;
};

const secondary = "rounded-md border border-gray-300 bg-white min-h-11 sm:min-h-9 px-3 py-2 text-sm font-medium text-[#285B40] hover:bg-gray-50 disabled:opacity-50";
const statuses: Record<string, string> = {
  APPROVED: "Published", PENDING: "Pending moderation",
  REJECTED: "Not published", WITHDRAWN: "Removed",
};

export default function MyReviewCard({ review }: { review: Review }) {
  const router = useRouter();
  const lock = useRef(false);
  const [editing, setEditing] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [rating, setRating] = useState(review.rating);
  const [comment, setComment] = useState(review.comment);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState<{rating:number; comment:string; status:string} | null>(null);
  const current = saved ?? review;
  const image = review.image && ((review.image.startsWith("/") && !review.image.startsWith("//")) || review.image.startsWith("https://")) ? review.image : null;

  async function update(action: "edit" | "withdraw") {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    setFailed(false);
    try {
      const response = await fetch("/api/product-reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action === "edit" ? { id: review.id, action, rating, comment } : { id: review.id, action }),
      });
      const result = await response.json();
      setMessage(typeof result.message === "string" ? result.message : "Please try again.");
      setFailed(!response.ok);
      if (response.ok) {
        setSaved({ rating: action === "edit" ? rating : current.rating,
          comment: action === "edit" ? comment.trim() : current.comment,
          status: typeof result.status === "string" ? result.status : current.status });
        setEditing(false);
        setConfirmRemove(false);
        router.refresh();
      }
    } catch {
      setFailed(true);
      setMessage("Unable to update your review. Please try again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void update("edit");
  }

  return (
    <article className="rounded-lg border border-[#DFE5DC] bg-white p-4 sm:p-5">
      <div className="flex items-start gap-3">
        {image ? <Image src={image} alt="" width={72} height={72} unoptimized className="size-[72px] shrink-0 rounded-md bg-white object-contain" /> :
          <div aria-hidden="true" className="grid size-[72px] shrink-0 place-items-center rounded-md bg-gray-100 text-xs text-[#285B40]">DEORA</div>}
        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="break-words font-semibold text-[#194832]">{review.title}</h3>
          <p aria-label={String(current.rating) + " out of 5 stars"} className="text-amber-600">{"★".repeat(current.rating)}{"☆".repeat(5-current.rating)}</p>
          <p className="whitespace-pre-wrap break-words text-sm text-gray-700">{current.comment}</p>
          <p className="text-xs text-gray-500">{review.date}</p>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded px-2 py-1 text-xs font-medium ${current.status === "APPROVED" ? "bg-[#E0F0E2] text-[#20583B]" : "bg-gray-100 text-gray-700"}`}>{statuses[current.status] ?? current.status}</span>
            {review.productId && <Link className="text-xs font-medium text-[#285B40] underline" href={`/products/${encodeURIComponent(review.productId)}`}>View product →</Link>}
          </div>
        </div>
      </div>
      {!editing && !confirmRemove && <div className="mt-3 flex flex-wrap justify-end gap-2">
        <button type="button" className={secondary} disabled={busy} onClick={() => {setRating(current.rating); setComment(current.comment); setMessage(""); setEditing(true);}}>{current.status === "WITHDRAWN" ? "Edit & resubmit" : "Edit"}</button>
        {current.status !== "WITHDRAWN" && <button type="button" className="rounded-md border border-gray-300 min-h-11 sm:min-h-9 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50" disabled={busy} onClick={() => {setMessage(""); setConfirmRemove(true);}}>Remove</button>}
      </div>}
      {editing && <form onSubmit={submit} className="mt-4 space-y-3 border-t border-[#DFE5DC] pt-3">
        <fieldset disabled={busy}><legend className="text-sm font-medium">Your rating</legend>
          <div className="flex gap-1">{[1,2,3,4,5].map(n => <button type="button" key={n} aria-label={`${n} stars`} aria-pressed={rating === n} className="!border-0 !bg-transparent !p-1 text-2xl !text-amber-600" onClick={() => setRating(n)}>{n <= rating ? "★" : "☆"}</button>)}</div>
        </fieldset>
        <label className="block text-sm font-medium">Your review<textarea className="mt-1 block w-full rounded-md border border-gray-300 p-2 text-sm" value={comment} onChange={e => setComment(e.target.value)} required minLength={10} maxLength={500} rows={3} disabled={busy}/></label>
        <div className="flex flex-wrap justify-end gap-2"><button type="button" className={secondary} disabled={busy} onClick={() => {setEditing(false); setMessage("");}}>Cancel</button><button type="submit" className="rounded-md bg-[#194832] min-h-11 sm:min-h-9 px-4 py-2 text-sm text-white disabled:opacity-50" disabled={busy || comment.trim().length < 10}>{busy ? "Saving..." : "Save changes"}</button></div>
      </form>}
      {confirmRemove && <div className="mt-4 rounded-md border border-red-200 bg-white p-3">
        <p className="text-sm text-red-900">Remove this review from the public website? You can edit and resubmit it later.</p>
        <div className="mt-2 flex flex-wrap justify-end gap-2"><button type="button" disabled={busy} className={secondary} onClick={() => {setConfirmRemove(false); setMessage("");}}>Cancel</button><button type="button" disabled={busy} className="rounded-md bg-red-700 px-3 py-2 text-sm text-white disabled:opacity-50" onClick={() => void update("withdraw")}>{busy ? "Removing..." : "Remove review"}</button></div>
      </div>}
      {message && <p role={failed ? "alert" : "status"} className={`mt-3 text-sm ${failed ? "text-red-700" : "text-[#285B40]"}`}>{message}</p>}
    </article>
  );
}
