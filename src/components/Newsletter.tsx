"use client";

import FeedbackPopup from "@/components/FeedbackPopup";
import { useState, type FormEvent } from "react";
import { Mail } from "lucide-react";

export default function Newsletter() {
  const [message, setMessage] = useState("");
  const [popup, setPopup] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (busy) return;

    const form = e.currentTarget;
    const data = new FormData(form);

    setBusy(true);
    setMessage("");

    try {
      const response = await fetch("/api/newsletter", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: data.get("email"),
          consent: data.get("consent") === "on",
        }),
      });

      const result = await response.json();

      if (response.ok) {
        setPopup(result.message || "Successfully subscribed!");
        form.reset();
      } else {
        setMessage(result.message || "Please try again.");
      }
    } catch {
      setMessage("Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section style={{ background: "var(--color-bg)" }}>
      {popup && (
        <FeedbackPopup
          title="Newsletter"
          message={popup}
          onClose={() => setPopup("")}
        />
      )}

      <div className="mx-auto max-w-6xl px-6 py-8">
        <div
          className="flex flex-col items-center justify-between gap-5 rounded-lg border border-[#A4B99B] px-6 py-6 lg:flex-row lg:px-8"
          style={{
            background: "#DCE9D5",
            boxShadow: "0 5px 14px #B9D0AF",
          }}
        >
          <div className="flex items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#D5E3CF]">
              <Mail size={18} color="#36583B" />
            </span>

            <div>
              <p className="text-sm font-semibold text-[#284B32]">
                Stay Updated with our Latest Offers!
              </p>

              <p className="mt-1 text-xs text-[#52654D]">
                Get special offers, health tips and new product updates.
              </p>
            </div>
          </div>

          <form onSubmit={submit} className="w-full max-w-xl space-y-2">
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="email"
                name="email"
                required
                maxLength={254}
                placeholder="Enter your email address"
                aria-label="Email address"
                className="h-11 min-w-0 flex-1 rounded-md border border-[#A4B99B] bg-white px-4 text-sm text-[#284B32] outline-none focus:border-[#285B40] focus:ring-1 focus:ring-[#285B40]"
              />

              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-11 w-full shrink-0 items-center justify-center rounded-md border border-[#285B40] px-4 text-sm font-medium text-[#285B40] transition-colors hover:bg-[#CFE0C8] active:bg-[#285B40] active:text-white disabled:opacity-50 sm:w-32"
              >
                {busy ? "Subscribing..." : "Subscribe"}
              </button>
            </div>

            <label className="flex items-start gap-2 text-xs text-[#284B32]">
              <input
                type="checkbox"
                name="consent"
                required
                className="mt-0.5 accent-[#285B40]"
              />

              <span>
                I agree to receive updates. Contact us to unsubscribe.
              </span>
            </label>

            {message && (
              <p className="text-xs text-red-700" role="status">
                {message}
              </p>
            )}
          </form>
        </div>
      </div>
    </section>
  );
}
