"use client";

import { useEffect, useState, type FormEvent } from "react";
import { canClearTracking, canEditTracking, safeTrackingUrl, trackingDateInput } from "@/lib/courier-tracking";
import { shippingMethodLabel } from "@/lib/shipping-policy";

type TrackingOrder = {
  id: string; status: string; updatedAt: string;
  shippingDistrict: string | null; shippingMethod: string | null;
  courierName: string | null; trackingNumber: string | null;
  trackingUrl: string | null; estimatedDelivery: string | null;
};
type Draft = {
  courierName: string; trackingNumber: string; trackingUrl: string; estimatedDelivery: string;
};
type Listing = { key: string; orders: TrackingOrder[]; hasMore: boolean };
const inputClass = "mt-1 w-full rounded-lg border border-[#D9DFD6] bg-white px-3 py-2 text-sm";
const primary = "inline-flex min-h-10 items-center justify-center rounded-lg bg-[#173C31] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const outline = "inline-flex min-h-10 items-center justify-center rounded-lg border border-[#285B40] px-4 py-2 text-sm font-semibold text-[#285B40] disabled:opacity-50";
const label = (status: string) => status.toLowerCase().replaceAll("_", " ").replace(/^./, c => c.toUpperCase());
const emptyDraft: Draft = { courierName: "", trackingNumber: "", trackingUrl: "", estimatedDelivery: "" };

export default function CourierTracking({ initialOrder }: { initialOrder: string }) {
  const [search, setSearch] = useState(initialOrder);
  const [query, setQuery] = useState(initialOrder);
  const [filter, setFilter] = useState(initialOrder ? "all" : "active");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [listing, setListing] = useState<Listing | null>(null);
  const [loadError, setLoadError] = useState<{ key: string; message: string } | null>(null);
  const [editing, setEditing] = useState<TrackingOrder | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const params = new URLSearchParams({ q: query, filter, page: String(page) }).toString();
  const key = `${params}:${refresh}`;
  const currentListing = listing?.key === key ? listing : null;
  const currentError = loadError?.key === key ? loadError.message : "";
  const loading = !currentListing && !currentError;

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/admin/shipping/tracking?${params}`, { cache: "no-store", signal: controller.signal })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Unable to load tracking.");
        if (!controller.signal.aborted) setListing({ key, orders: data.orders, hasMore: data.hasMore });
      })
      .catch(error => {
        if (!controller.signal.aborted) setLoadError({
          key, message: error instanceof Error ? error.message : "Unable to load tracking.",
        });
      });
    return () => controller.abort();
  }, [key, params]);

  function resetEditor() {
    setEditing(null);
    setDraft(emptyDraft);
    setSaveError("");
  }
  function edit(order: TrackingOrder) {
    setMessage("");
    setSaveError("");
    setEditing(order);
    setDraft({
      courierName: order.courierName ?? "",
      trackingNumber: order.trackingNumber ?? "",
      trackingUrl: order.trackingUrl ?? "",
      estimatedDelivery: trackingDateInput(order.estimatedDelivery),
    });
  }
  function reload() {
    resetEditor();
    setRefresh(n => n + 1);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing || saving) return;
    setSaving(true);
    setSaveError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/shipping/tracking", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: editing.id, expectedUpdatedAt: editing.updatedAt, ...draft }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to save tracking.");
      setMessage(data.message || "Courier tracking saved.");
      reload();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Unable to save tracking.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section id="courier-tracking" className="scroll-mt-24 rounded-xl border border-[#DFE5DC] bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-[#173C31]">Courier tracking</h2>
          <p className="mt-1 text-xs text-gray-600">Enter the actual courier booking details. Saving tracking does not change order or payment status.</p>
        </div>
        <button type="button" className={outline} disabled={saving} onClick={reload}>Refresh</button>
      </div>

      <form className="mt-4 flex flex-wrap items-end gap-2" onSubmit={e => {
        e.preventDefault(); resetEditor(); setQuery(search.trim()); setPage(1); setRefresh(n => n + 1);
      }}>
        <label className="min-w-[12rem] flex-1 text-xs font-medium">Order reference or tracking number
          <input className={inputClass} type="search" maxLength={128} value={search} onChange={e => setSearch(e.target.value)} placeholder="Search shipments" />
        </label>
        <label className="text-xs font-medium">Shipment status
          <select value={filter} disabled={saving} className={inputClass} onChange={e => {
            resetEditor(); setFilter(e.target.value); setPage(1);
          }}>
            <option value="active">Active dispatch orders</option>
            <option value="completed">Delivered / returned</option>
            <option value="all">All dispatch orders</option>
          </select>
        </label>
        <button type="submit" className={primary} disabled={saving}>Search</button>
      </form>
      {message && <p role="status" className="mt-3 rounded-md bg-[#E8F1EB] p-3 text-sm text-[#173C31]">{message}</p>}
      {currentError && <p role="alert" className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-900">{currentError}</p>}
      {loading && <p role="status" className="py-5 text-sm text-gray-600">Loading shipments…</p>}
      {currentListing && (
        <>
          <div className="mt-4 divide-y divide-[#E5E6DD]">
            {currentListing.orders.map(order => (
              <article key={order.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="break-all font-mono text-sm font-semibold text-[#173C31]">#{order.id}</p>
                    <p className="mt-1 text-xs text-gray-600">{label(order.status)} · {order.shippingDistrict ?? "District not recorded"} · {order.shippingMethod ? shippingMethodLabel(order.shippingMethod) : "Standard delivery"}</p>
                    <p className="mt-1 break-words text-sm">{order.courierName && order.trackingNumber ? `${order.courierName} · ${order.trackingNumber}` : "Tracking not recorded"}</p>
                    {order.estimatedDelivery && <p className="text-xs text-gray-600">Estimated delivery: {trackingDateInput(order.estimatedDelivery)}</p>}
                    {safeTrackingUrl(order.trackingUrl) && <a href={safeTrackingUrl(order.trackingUrl)!} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs font-medium text-[#285B40] underline">Open tracking link</a>}
                  </div>
                  {canEditTracking(order.status) ? (
                    <button type="button" className={outline} disabled={saving} aria-expanded={editing?.id === order.id} onClick={() => {
                      if (editing?.id === order.id) resetEditor(); else edit(order);
                    }}>{editing?.id === order.id ? "Close edit" : "Edit tracking"}</button>
                  ) : <span className="rounded-md bg-gray-100 px-3 py-1 text-xs text-gray-600">Read-only</span>}
                </div>
                {editing?.id === order.id && (
                  <form onSubmit={save} className="mt-3 grid gap-3 rounded-lg border border-[#DFE5DC] bg-[#F7F8F2] p-3 sm:grid-cols-2">
                    <label className="text-xs font-medium">Courier name
                      <input className={inputClass} maxLength={80} required={!canClearTracking(order.status)} value={draft.courierName} onChange={e => setDraft(d => ({ ...d, courierName: e.target.value }))} placeholder="Actual dispatch provider" />
                    </label>
                    <label className="text-xs font-medium">Tracking number
                      <input className={inputClass} maxLength={80} required={!canClearTracking(order.status)} value={draft.trackingNumber} onChange={e => setDraft(d => ({ ...d, trackingNumber: e.target.value }))} />
                    </label>
                    <label className="text-xs font-medium">Courier tracking URL (optional)
                      <input className={inputClass} type="url" maxLength={1000} value={draft.trackingUrl} onChange={e => setDraft(d => ({ ...d, trackingUrl: e.target.value }))} placeholder="https://…" />
                    </label>
                    <label className="text-xs font-medium">Estimated delivery (optional)
                      <input className={inputClass} type="date" min="2000-01-01" max="2099-12-31" value={draft.estimatedDelivery} onChange={e => setDraft(d => ({ ...d, estimatedDelivery: e.target.value }))} />
                    </label>
                    {saveError && <p role="alert" className="text-sm text-red-800 sm:col-span-2">{saveError}</p>}
                    <div className="flex flex-wrap gap-2 sm:col-span-2">
                      <button className={primary} disabled={saving} type="submit">{saving ? "Saving…" : "Save tracking"}</button>
                      <button className={outline} disabled={saving} type="button" onClick={resetEditor}>Cancel</button>
                      {canClearTracking(order.status) && <button className={outline} disabled={saving} type="button" onClick={() => setDraft(emptyDraft)}>Clear fields</button>}
                    </div>
                  </form>
                )}
              </article>
            ))}
            {!currentListing.orders.length && <p className="py-6 text-center text-sm text-gray-600">No matching dispatch orders.</p>}
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <button className={outline} type="button" disabled={page === 1 || saving} onClick={() => { resetEditor(); setPage(n => n - 1); }}>Previous</button>
            <span className="text-xs text-gray-600">Page {page}</span>
            <button className={outline} type="button" disabled={!currentListing.hasMore || saving} onClick={() => { resetEditor(); setPage(n => n + 1); }}>Next</button>
          </div>
        </>
      )}
    </section>
  );
}
