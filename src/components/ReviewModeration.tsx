"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
export default function ReviewModeration({
  id,
  website = false,
  currentStatus,
  openProduct = false,
}: {
  id: string;
  website?: boolean;
  currentStatus?: string;
  openProduct?: boolean;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {(website
        ? ["APPROVED", "REJECTED", "PENDING"]
        : [
            "APPROVED",
            "REJECTED",
            ...(currentStatus === "APPROVED" ? ["WITHDRAWN"] : []),
          ]
      )
        .filter((status) => status !== currentStatus)
        .map((status) => (
          <button
            key={status}
            disabled={busy}
            className={`min-h-11 sm:min-h-10 rounded-md border px-3 py-2 text-sm font-semibold disabled:opacity-50 ${status === "APPROVED" ? "border-[#285B40] text-[#285B40] active:bg-[#285B40] active:text-white" : status === "REJECTED" ? "border-[#913D35] text-[#913D35] active:bg-[#913D35] active:text-white" : "border-[#80540F] text-[#80540F] active:bg-[#80540F] active:text-white"}`}
            onClick={async () => {
              setBusy(true);
              try {
                const r = await fetch("/api/admin/reviews", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ id, status, website, openProduct }),
                });
                setMessage((await r.json()).message);
                if (r.ok) router.refresh();
              } catch {
                setMessage("Update failed");
              } finally {
                setBusy(false);
              }
            }}
          >
            {status === "APPROVED"
              ? "Approve"
              : status === "REJECTED"
                ? "Hide / Reject"
                : status === "WITHDRAWN"
                  ? "Withdraw"
                  : "Move to Pending"}
          </button>
        ))}
      <p role="status">{message}</p>
    </div>
  );
}
