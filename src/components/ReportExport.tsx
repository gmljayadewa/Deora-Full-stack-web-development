"use client";
import { useState } from "react";
export default function ReportExport({
  type,
}: {
  type: "orders" | "products" | "inventory";
}) {
  const [month, setMonth] = useState(() =>
    new Date(Date.now() + 19800000).toISOString().slice(0, 7),
  );
  const cls =
    "inline-flex rounded-md border border-green-200 bg-white px-3 py-2 text-sm font-medium text-green-900";
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-green-100 bg-white p-3">
      {type === "orders" ? (
        <>
          <label className="text-sm">
            Order month{" "}
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="rounded-md border border-gray-300 p-2"
            />
          </label>
          <a
            className={cls}
            href={`/api/admin/reports?type=orders&month=${encodeURIComponent(month)}`}
          >
            Export Orders CSV
          </a>
          <a
            className={cls}
            href={`/api/admin/reports?type=items&month=${encodeURIComponent(month)}`}
          >
            Export Order Items CSV
          </a>
          <p className="w-full text-xs text-gray-600">
            Orders created in the selected month; statuses reflect current
            records.
          </p>
        </>
      ) : (
        <a className={cls} href={`/api/admin/reports?type=${type}`}>
          {type === "inventory"
            ? "Export Current Stock CSV"
            : "Export Products CSV"}
        </a>
      )}
    </div>
  );
}
