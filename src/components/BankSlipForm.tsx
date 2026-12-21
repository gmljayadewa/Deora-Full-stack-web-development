"use client";
import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
export default function BankSlipForm({
  orderId,
  admin = false,
  onSaved,
  adminAction,
}: {
  orderId: string;
  admin?: boolean;
  onSaved?: () => void;
  adminAction?: ReactNode;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setMessage("");
    const data = new FormData(e.currentTarget);
    if (!admin) {
      const file = data.get("slip");
      if (!(file instanceof File) || !file.name) {
        setMessage("Please select a payment slip.");
        return;
      }
      if (!file.size) {
        setMessage("The selected file is empty. Please choose another file.");
        return;
      }
      if (file.size > 2000000) {
        setMessage("Your file exceeds 2 MB. Please upload a smaller image.");
        return;
      }
      if (!["image/png", "image/jpeg"].includes(file.type)) {
        setMessage("Only JPG and PNG images are supported.");
        return;
      }
    }
    setBusy(true);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(orderId)}/slip`,
        admin
          ? {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                status: data.get("status"),
                reference: data.get("reference"),
              }),
            }
          : { method: "POST", body: data },
      );
      const result = await res.json().catch(() => null);
      setMessage(result?.message ?? `Request failed (${res.status}).`);
      if (res.ok) {
        onSaved?.();
        router.refresh();
      }
    } catch {
      setMessage("Network request failed. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      onSubmit={submit}
      className={
        admin
          ? "mt-3 grid max-w-xl gap-2 rounded-lg border border-[#173C31]/15 bg-white p-3 text-sm"
          : "grid gap-3 mt-3 rounded-lg border border-green-800/20 p-4"
      }
    >
      {admin ? (
        <>
          <a
            href={`/api/orders/${encodeURIComponent(orderId)}/slip`}
            className="w-fit font-medium text-[#285B40] underline underline-offset-2"
          >
            Download private slip
          </a>
          <label className="grid min-w-0 gap-1 text-xs font-medium text-[#26382D]">
            Decision
            <select
              name="status"
              className="min-h-10 w-full min-w-0 rounded-md border border-[#D9DFD6] bg-white px-2 text-sm focus:border-[#367653]"
            >
              <option value="APPROVED">
                Approve after checking bank statement
              </option>
              <option value="REJECTED">Reject</option>
            </select>
          </label>
          <label className="grid min-w-0 gap-1 text-xs font-medium text-[#26382D]">
            Bank reference / rejection reason
            <input
              name="reference"
              required
              maxLength={200}
              placeholder="Enter reference or reason"
              className="min-h-10 w-full min-w-0 rounded-md border border-[#D9DFD6] bg-white px-2 text-sm focus:border-[#367653]"
            />
          </label>
        </>
      ) : (
        <label className="grid gap-2">
          Payment slip (JPG/PNG, max 2 MB)
          <input
            name="slip"
            type="file"
            accept="image/jpeg,image/png"
            className="border border-dashed rounded p-3 w-full"
          />
        </label>
      )}
      {admin ? (
        <div className={`mt-1 grid w-full max-w-[22rem] gap-2 ${adminAction ? "grid-cols-2" : "grid-cols-1"}`}>
          {adminAction}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[#1B4332] px-2 py-2 text-center text-sm font-semibold text-white transition hover:bg-[#24563F] focus-visible:ring-2 focus-visible:ring-[#367653] focus-visible:ring-offset-2 disabled:opacity-50 sm:min-h-10"
          >
            {busy ? "Saving..." : "Save verification"}
          </button>
        </div>
      ) : (
        <button
          type="submit"
          disabled={busy}
          className="bg-green-900 text-white rounded p-2 disabled:opacity-50"
        >
          {busy ? "Saving..." : "Upload slip"}
        </button>
      )}
      <p role="status" className={admin ? "text-xs text-[#53675B]" : undefined}>
        {message}
      </p>
    </form>
  );
}
