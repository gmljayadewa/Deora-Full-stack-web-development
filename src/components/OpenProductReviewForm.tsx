"use client";
import { useState, useRef, type FormEvent } from "react";
import FeedbackPopup from "@/components/FeedbackPopup";
import { useRouter } from "next/navigation";
export default function OpenProductReviewForm({
  productId,
  review,
  type = "PRODUCT",
  compact = false,
  formId,
  onReadyChange,
  onBusyChange,
  onSuccess,
}: {
  formId?: string;
  onReadyChange?: (ready: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
  onSuccess?: (message: string) => void;
  compact?: boolean;
  type?: "PRODUCT" | "WEBSITE";
  productId?: string;
  review?: { id: string; rating: number; comment: string };
}) {
  const router = useRouter(),
    lock = useRef(false);
  const [rating, setRating] = useState(review?.rating ?? 5),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [popup, setPopup] = useState(false),
    [ok, setOk] = useState(false);
  function ready(form: HTMLFormElement) {
    const data = new FormData(form);
    return (
      String(data.get("name") ?? "").trim().length >= 2 &&
      String(data.get("comment") ?? "").trim().length >= 10 &&
      data.get("consent") === "on" &&
      form.checkValidity()
    );
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current) return;
    const form = e.currentTarget,
      d = new FormData(form);
    if (formId && !ready(form)) return;
    lock.current = true;
    setBusy(true);
    onBusyChange?.(true);
    setMessage("");
    try {
      const r = await fetch("/api/product-reviews", {
        method: review ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          review
            ? {
                id: review.id,
                action: "edit",
                rating,
                comment: d.get("comment"),
              }
            : {
                type,
                productId,
                rating,
                name: d.get("name"),
                comment: d.get("comment"),
                consent: d.get("consent") === "on",
                website: d.get("website"),
              },
        ),
      });
      const result = await r.json();
      setMessage(result.message);
      setOk(r.ok);
      if (!formId) setPopup(true);
      if (r.ok) {
        if (!review) {
          form.reset();
          setRating(5);
        }
        if (onSuccess) {
          onSuccess(result.message);
          router.refresh();
        }
      }
    } catch {
      setMessage("Please try again.");
      setOk(false);
      if (!formId) setPopup(true);
    } finally {
      lock.current = false;
      setBusy(false);
      onBusyChange?.(false);
    }
  }
  return (
    <>
      <form
        id={formId}
        onChange={
          onReadyChange
            ? (e) => onReadyChange(ready(e.currentTarget))
            : undefined
        }
        onSubmit={submit}
        className={
          formId
            ? "grid gap-3 text-sm"
            : compact
              ? "grid gap-3 rounded-lg border border-[#DFE5DC] bg-white p-3 sm:p-4 text-sm"
              : "grid gap-4 rounded-xl border border-[#DFE5DC] bg-white p-4 sm:p-6"
        }
      >
        {!compact && (
          <h3 className="font-bold text-[#194832]">
            {review
              ? "Edit Review"
              : type === "WEBSITE"
                ? "Share Website Feedback"
                : "Write a Review"}
          </h3>
        )}
        {!review && (
          <p className="text-sm text-gray-600">
            Share your honest experience. No login or purchase required.
          </p>
        )}
        <fieldset disabled={busy}>
          <legend>Your rating</legend>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`${n} stars`}
                aria-pressed={rating === n}
                onClick={() => setRating(n)}
                className="!border-0 !bg-transparent !p-1 text-3xl !text-amber-600"
              >
                {n <= rating ? "★" : "☆"}
              </button>
            ))}
          </div>
        </fieldset>
        {!review && (
          <label>
            Your display name
            <input
              name="name"
              required
              minLength={2}
              maxLength={80}
              className={
                compact
                  ? "mt-1 block w-full rounded-md border border-gray-300 p-2"
                  : "mt-1 block w-full rounded-md border border-gray-300 p-3"
              }
            />
          </label>
        )}
        <label>
          Your review
          <textarea
            name="comment"
            required
            minLength={10}
            maxLength={500}
            rows={compact ? 3 : 4}
            defaultValue={review?.comment}
            className={
              compact
                ? "mt-1 block w-full rounded-md border border-gray-300 p-2"
                : "mt-1 block w-full rounded-md border border-gray-300 p-3"
            }
          />
        </label>
        {!review && (
          <>
            <div hidden>
              <input name="website" tabIndex={-1} autoComplete="off" />
            </div>
            <label className="text-sm">
              <input type="checkbox" name="consent" required /> I agree to
              publish my display name and review publicly.
            </label>
          </>
        )}
        {!formId && (
          <div
            className={compact ? "flex justify-start" : "flex justify-center"}
          >
            <button
              disabled={busy}
              className="min-h-11 rounded-lg bg-[#194832] px-5 py-2 text-white disabled:opacity-50"
            >
              {busy
                ? "Submitting..."
                : review
                  ? "Save Changes"
                  : "Submit Review"}
            </button>
          </div>
        )}
        <p
          role="status"
          className={compact && !message ? "sr-only" : "text-sm"}
        >
          {message}
        </p>
      </form>
      {popup && (
        <FeedbackPopup
          title={
            ok
              ? review
                ? "Review updated"
                : "Thank you for your review!"
              : "Review not submitted"
          }
          message={message}
          onClose={() => {
            setPopup(false);
            if (ok) router.refresh();
          }}
        />
      )}
    </>
  );
}
