"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
export default function BankSlipForm({
  orderId,
  admin = false,
  onSaved,
}: {
  orderId: string;
  admin?: boolean;
  onSaved?: () => void;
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
      className="grid gap-3 mt-3 rounded-lg border border-green-800/20 p-4"
    >
      {admin ? (
        <>
          <a
            href={`/api/orders/${encodeURIComponent(orderId)}/slip`}
            className="underline"
          >
            Download private slip
          </a>
          <label className="grid gap-1">
            Decision
            <select name="status" className="border rounded p-2">
              <option value="APPROVED">
                Approve after checking bank statement
              </option>
              <option value="REJECTED">Reject</option>
            </select>
          </label>
          <input
            name="reference"
            required
            maxLength={200}
            placeholder="Bank transaction reference or rejection reason"
            className="border rounded p-2"
          />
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
      <button
        disabled={busy}
        className="bg-green-900 text-white rounded p-2 disabled:opacity-50"
      >
        {busy ? "Saving..." : admin ? "Save verification" : "Upload slip"}
      </button>
      <p role="status">{message}</p>
    </form>
  );
}
