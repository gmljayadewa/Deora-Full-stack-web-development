"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

const button =
  "inline-flex min-h-11 w-[180px] max-w-full items-center justify-center rounded-md !border !border-[#285B40] bg-white px-3 py-2 text-sm font-medium text-[#285B40] transition-colors hover:bg-[#EDF3E7] active:bg-[#285B40] active:text-white disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#285B40]";

const dangerButton =
  "inline-flex min-h-11 w-[180px] max-w-full items-center justify-center rounded-md !border !border-[#A34444] bg-white px-3 py-2 text-sm font-medium text-[#A34444] transition-colors hover:bg-[#FBE9E7] active:bg-[#A34444] active:text-white disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A34444]";

const field =
  "mt-1 block w-full rounded-md border border-[#A4B99B] bg-white px-3 py-2 text-sm outline-none focus:border-[#285B40] focus:ring-1 focus:ring-[#285B40]";

export default function AccountEdit({
  review,
  profile,
}: {
  review?: {
    itemId: string;
    rating: number;
    comment: string;
    status: string;
  };
  profile?: {
    name: string;
    phone: string | null;
    address: string | null;
  };
}) {
  const router = useRouter();

  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  const [rating, setRating] = useState(review?.rating ?? 5);

  async function save(body: object) {
    if (busy) return;

    setBusy(true);
    setMessage("");
    setSuccess(false);

    try {
      const response = await fetch(
        review ? "/api/reviews" : "/api/account/profile",
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        },
      );

      const result = await response.json();

      setMessage(
        result.message ||
          (response.ok
            ? "Changes saved successfully."
            : "Unable to save changes."),
      );

      setSuccess(response.ok);

      if (response.ok) {
        setEditing(false);
        router.refresh();
      }
    } catch {
      setMessage("Request failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const form = new FormData(e.currentTarget);

    void save(
      review
        ? {
            action: "edit",
            orderItemId: review.itemId,
            rating,
            comment: form.get("comment"),
          }
        : {
            name: form.get("name"),
            phone: form.get("phone"),
            address: form.get("address"),
          },
    );
  }

  function startEditing() {
    setMessage("");
    setRating(review?.rating ?? 5);
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
    setMessage("");
  }

  return (
    <div className="space-y-4">
      {/* Normal action buttons */}

      {!editing && (
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            className={button}
            disabled={busy}
            onClick={startEditing}
          >
            {review ? "Edit Review" : "Edit Profile"}
          </button>
        </div>
      )}

      {/* Edit form */}

      {editing && (
        <form
          onSubmit={submit}
          className="space-y-4 rounded-lg border border-[#D5DFD0] bg-[#F6F7F2] p-4"
        >
          <h3 className="font-semibold text-[#285B40]">
            {review ? "Edit Review" : "Edit Profile"}
          </h3>

          {review ? (
            <>
              <fieldset disabled={busy}>
                <legend className="text-sm font-medium text-[#285B40]">
                  Your rating
                </legend>

                <div className="mt-2 flex justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-label={`${n} stars`}
                      aria-pressed={rating === n}
                      onClick={() => setRating(n)}
                      className={`!border-0 !bg-transparent !p-1 text-3xl transition-transform hover:scale-110 ${
                        n <= rating ? "!text-amber-500" : "!text-gray-400"
                      }`}
                    >
                      {n <= rating ? "★" : "☆"}
                    </button>
                  ))}
                </div>

                <p className="mt-1 text-center text-xs text-gray-600">
                  {rating} out of 5 stars
                </p>
              </fieldset>

              <label className="block text-sm font-medium text-[#285B40]">
                Your review
                <textarea
                  name="comment"
                  required
                  minLength={10}
                  maxLength={500}
                  rows={4}
                  disabled={busy}
                  defaultValue={review.comment}
                  className={field}
                />
              </label>

              <p className="text-xs text-gray-600">
                Changes to rejected or withdrawn reviews do not restore public
                visibility.
              </p>
            </>
          ) : (
            <>
              <label className="block text-sm font-medium text-[#285B40]">
                Name
                <input
                  name="name"
                  required
                  minLength={2}
                  maxLength={100}
                  disabled={busy}
                  defaultValue={profile?.name}
                  className={field}
                />
              </label>

              <label className="block text-sm font-medium text-[#285B40]">
                Phone
                <input
                  name="phone"
                  type="tel"
                  maxLength={30}
                  disabled={busy}
                  defaultValue={profile?.phone ?? ""}
                  className={field}
                />
              </label>

              <label className="block text-sm font-medium text-[#285B40]">
                Address
                <textarea
                  name="address"
                  maxLength={500}
                  rows={3}
                  disabled={busy}
                  defaultValue={profile?.address ?? ""}
                  className={field}
                />
              </label>

              <p className="text-xs text-gray-600">
                Your registered email address cannot be changed here.
              </p>
            </>
          )}

          {/* Equal-size centered form actions */}

          <div className="flex flex-wrap justify-center gap-2">
            <button type="submit" disabled={busy} className={button}>
              {busy ? "Saving..." : "Save Changes"}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={cancelEditing}
              className={dangerButton}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Feedback */}

      {message && (
        <p
          role="status"
          className={`rounded-md border p-3 text-center text-sm ${
            success
              ? "border-[#A4B99B] bg-[#E0F0E2] text-[#285B40]"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {message}
        </p>
      )}
    </div>
  );
}
