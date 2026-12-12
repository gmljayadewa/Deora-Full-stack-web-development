"use client";
import { useState, useRef } from "react";
type Preview = {
  fingerprint: string;
  added: number;
  updated: number;
  rows: { id: string; sku: string; name: string; price: string }[];
};
export default function ProductCsvImport({
  onComplete,
}: {
  onComplete: () => void;
}) {
  const [open, setOpen] = useState(false),
    [mode, setMode] = useState("both"),
    [csv, setCsv] = useState(""),
    [preview, setPreview] = useState<Preview | null>(null),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const cls =
    "inline-flex min-h-10 items-center rounded-md border border-[#285B40] px-3 py-2 text-sm font-medium text-[#285B40] active:bg-[#285B40] active:text-white disabled:opacity-50";
  async function submit(confirm: boolean) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/products/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          csv,
          mode,
          confirm,
          fingerprint: preview?.fingerprint,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.message);
      if (confirm) {
        setMessage(
          `Imported ${data.added} new and ${data.updated} updated products.`,
        );
        setCsv("");
        setPreview(null);
        onComplete();
      } else setPreview(data);
    } catch (e) {
      setPreview(null);
      setMessage(e instanceof Error ? e.message : "Import failed");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="mb-4">
      <div className="flex flex-wrap gap-2">
        <button
          className={`${cls} ${open ? "bg-[#285B40] !text-white" : ""}`}
          disabled={busy}
          onClick={() => setOpen(!open)}
        >
          Import CSV
        </button>
        <a className={cls} href="/api/admin/reports?type=products">
          Export CSV
        </a>
      </div>
      {open && (
        <section className="mt-3 space-y-3 rounded-lg border border-green-200 bg-white p-4">
          <h2 className="font-semibold text-[#285B40]">Bulk Product Import</h2>
          <a className={cls} href="/api/admin/products/import">
            Download CSV Template
          </a>
          <p className="text-sm text-gray-600">
            Use category IDs from your existing export. For new products, leave
            product ID and SKU blank. SKU is generated automatically; initial
            stock is zero. For updates, keep the original product ID, SKU and
            category ID unchanged. Older exports remain supported; missing
            safety and storage columns preserve existing values. New export
            includes both columns. CSV contains English source details only;
            customers can translate the saved English text using Google
            Translate. Maximum 100 rows.
          </p>
          <label className="block text-sm">
            Import mode
            <select
              disabled={busy}
              className="ml-2 rounded-md border p-2"
              value={mode}
              onChange={(e) => {
                setMode(e.target.value);
                setPreview(null);
              }}
            >
              <option value="both">Add and update</option>
              <option value="add">Add only</option>
              <option value="update">Update only</option>
            </select>
          </label>
          <input
            aria-label="Product CSV file"
            type="file"
            accept=".csv,text/csv"
            disabled={busy}
            onChange={async (e) => {
              setPreview(null);
              setCsv("");
              const f = e.target.files?.[0];
              if (!f) return;
              if (f.size > 500000) {
                setMessage("Maximum file size 500 KB");
                return;
              }
              try {
                setCsv(await f.text());
                setMessage("");
              } catch {
                setMessage("Unable to read file");
              }
            }}
          />
          {preview && (
            <div className="rounded-md bg-green-50 p-3 text-sm">
              <p>
                {preview.added} new · {preview.updated} updates
              </p>
              <div className="max-h-48 overflow-auto">
                {preview.rows.map((r, i) => (
                  <p key={i}>
                    {r.id ? "Update" : "Add"}: {r.sku} · {r.name} — Rs.{" "}
                    {r.price}
                  </p>
                ))}
              </div>
            </div>
          )}
          {message && (
            <p role="status" className="text-sm">
              {message}
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-2">
            <button
              className={cls}
              disabled={busy}
              onClick={() => {
                setOpen(false);
                setPreview(null);
                setCsv("");
              }}
            >
              Cancel
            </button>
            <button
              className={cls}
              disabled={busy || !csv}
              onClick={() => void submit(false)}
            >
              Preview Import
            </button>
            <button
              className={cls}
              disabled={busy || !preview}
              onClick={() => void submit(true)}
            >
              Confirm Import
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
