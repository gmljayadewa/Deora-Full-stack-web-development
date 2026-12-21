"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import AdminPageHeader from "@/components/AdminPageHeader";
import AdminStatCard from "@/components/AdminStatCard";
import CourierTracking from "./CourierTracking";
import { postalAreasForDistrict } from "@/lib/postal-address";
import {
  DISTRICTS_BY_PROVINCE, SHIPPING_METHODS, provinceForDistrict,
  shippingMethodLabel, MAX_FEE, MAX_WEIGHT_GRAMS, type ShippingRateInput, type ShippingMethod,
} from "@/lib/shipping-policy";

type Product = { id: string; sku: string | null; name: string; weightGrams: number | null };
type Configuration = { rates: ShippingRateInput[]; products: Product[]; zoneMode: boolean };
type RateEditor = {
  district: string; method: ShippingMethod; maxGrams: string; fee: string;
  packagingGrams: string; enabled: boolean; cod: boolean;
};

const emptyRate: RateEditor = {
  district: "", method: "PRIVATE_COURIER", maxGrams: "", fee: "",
  packagingGrams: "0", enabled: false, cod: false,
};
const field = "mt-1 w-full rounded-lg border border-[#D9DFD6] bg-white px-3 py-2 text-sm focus:border-[#367653]";
const primary = "inline-flex min-h-10 items-center justify-center rounded-lg bg-[#173C31] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const outline = "inline-flex min-h-10 items-center justify-center rounded-lg border border-[#285B40] px-4 py-2 text-sm font-semibold text-[#285B40] disabled:opacity-50";
const money = (value: number) => `LKR ${value.toLocaleString("en-LK", { minimumFractionDigits: 2 })}`;

export default function ShippingManagement({ initialOrder }: { initialOrder: string }) {
  const [config, setConfig] = useState<Configuration | null>(null);
  const [rate, setRate] = useState<RateEditor>(emptyRate);
  const [editingRate, setEditingRate] = useState(false);
  const [filter, setFilter] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [weights, setWeights] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/shipping", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load shipping.");
      setConfig(data);
      setWeights(Object.fromEntries((data.products as Product[]).map(p => [p.id, p.weightGrams?.toString() ?? ""])));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load shipping.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => { void reload(); }, 0);
    return () => window.clearTimeout(timer);
  }, [reload]);

  async function save(body: unknown) {
    if (busy) return false;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/shipping", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to save.");
      setMessage(data.message);
      await reload();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveRate(e: FormEvent) {
    e.preventDefault();
    if ([rate.maxGrams, rate.fee, rate.packagingGrams].some(v => !v.trim())) {
      setError("Enter the maximum weight, packaging weight and fee.");
      return;
    }
    if (await save({ action: "saveRate", rate: {
      ...rate, maxGrams: Number(rate.maxGrams), fee: Number(rate.fee),
      packagingGrams: Number(rate.packagingGrams),
    } })) {
      setRate(emptyRate);
      setEditingRate(false);
    }
  }

  function editRate(value: ShippingRateInput) {
    setEditingRate(true);
    setRate({ ...value, maxGrams: String(value.maxGrams), fee: String(value.fee), packagingGrams: String(value.packagingGrams) });
    document.getElementById("rate-editor")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const enabled = config?.rates.filter(r => r.enabled) ?? [];
  const districts = new Set(enabled.map(r => r.district)).size;
  const missing = config?.products.filter(p => !p.weightGrams).length ?? 0;
  const filtered = config?.rates.filter(r => !filter || r.district === filter) ?? [];
  const visibleProducts = config?.products.filter(p => `${p.name} ${p.sku ?? ""}`.toLowerCase().includes(productSearch.toLowerCase())) ?? [];

  return (
    <main className="mx-auto max-w-[1600px] space-y-5 bg-[#F7F8F2] px-4 py-7 sm:px-7 lg:px-9 lg:py-9">
      <AdminPageHeader title="Shipping Zone Management" description="Configure delivery charges by district, method and package weight.">
        <div className="flex flex-wrap gap-2">
          <a href="#courier-tracking" className={outline}>Courier tracking</a>
          <button className={outline} type="button" disabled={loading || busy} onClick={() => { setError(""); void reload(); }}>Refresh</button>
        </div>
      </AdminPageHeader>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard title="Configured districts" value={config ? `${districts} / 25` : "—"} tone={6} />
        <AdminStatCard title="Enabled rates" value={config ? enabled.length : "—"} tone={0} />
        <AdminStatCard title="Products with weight" value={config ? config.products.length - missing : "—"} tone={7} />
        <AdminStatCard title="Missing weights" value={config ? missing : "—"} tone={2} />
      </div>
      {config && (
        <div className="rounded-lg border border-[#C8DFCF] bg-[#E8F1EB] p-4 text-sm text-[#173C31]">
          <strong>{config.zoneMode ? "Zone-based delivery is active." : "Setup mode — current checkout still uses the flat delivery fee."}</strong>
          {!config.zoneMode && <p className="mt-1">Enter actual courier rates and all product weights before activating zone pricing.</p>}
          {config.zoneMode && missing > 0 && <p className="mt-1">Orders containing products without a weight cannot receive a quote.</p>}
        </div>
      )}
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
      {message && <p role="status" className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900">{message}</p>}
      {loading && !config && <p role="status" className="text-sm text-gray-600">Loading configuration…</p>}
      {config && (
        <>
          <section id="rate-editor" className="scroll-mt-24 rounded-xl border border-[#DFE5DC] bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-[#173C31]">{editingRate ? "Edit rate" : "Add rate"}</h2>
            <p className="mt-1 text-xs text-gray-600">The smallest enabled band that covers the total product weight plus packaging is used. Fees are the full delivery fee for that band, in whole LKR.</p>
            {rate.district && (
              <p className="mt-2 text-xs text-[#53675B]">
                {postalAreasForDistrict(rate.district).length} postal areas in the reference directory. This rate applies to the selected district, not an individual postal area.
              </p>
            )}
            <form onSubmit={saveRate} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="text-sm font-medium">District
                <select required disabled={editingRate} className={field} value={rate.district} onChange={e => setRate(r => ({ ...r, district: e.target.value }))}>
                  <option value="">Select district</option>
                  {Object.entries(DISTRICTS_BY_PROVINCE).map(([province, names]) => (
                    <optgroup key={province} label={province}>{names.map(name => <option key={name}>{name}</option>)}</optgroup>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium">Delivery method
                <select disabled={editingRate} className={field} value={rate.method} onChange={e => setRate(r => ({ ...r, method: e.target.value as ShippingMethod }))}>
                  {Object.entries(SHIPPING_METHODS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </label>
              <label className="text-sm font-medium">Maximum package weight (g)
                <input required disabled={editingRate} type="number" min={1} max={MAX_WEIGHT_GRAMS} step={1} className={field} placeholder="e.g. 1000" value={rate.maxGrams} onChange={e => setRate(r => ({ ...r, maxGrams: e.target.value }))} />
              </label>
              <label className="text-sm font-medium">Packaging weight (g per package)
                <input required type="number" min={0} max={MAX_WEIGHT_GRAMS - 1} step={1} className={field} value={rate.packagingGrams} onChange={e => setRate(r => ({ ...r, packagingGrams: e.target.value }))} />
              </label>
              <label className="text-sm font-medium">Delivery fee (LKR)
                <input required type="number" min={0} max={MAX_FEE} step={1} className={field} value={rate.fee} onChange={e => setRate(r => ({ ...r, fee: e.target.value }))} />
              </label>
              <div className="flex flex-col justify-center gap-3 text-sm">
                <label className="flex items-center gap-2"><input type="checkbox" checked={rate.cod} onChange={e => setRate(r => ({ ...r, cod: e.target.checked }))} /> Supports cash on delivery</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={rate.enabled} onChange={e => setRate(r => ({ ...r, enabled: e.target.checked }))} /> Enable this weight band</label>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-3">
                <button className={primary} disabled={busy} type="submit">{editingRate ? "Save changes" : "Save rate"}</button>
                {editingRate && <button className={outline} type="button" onClick={() => { setEditingRate(false); setRate(emptyRate); }}>Cancel</button>}
              </div>
            </form>
          </section>
          <section className="rounded-xl border border-[#DFE5DC] bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-semibold text-[#173C31]">Delivery rates</h2>
              <select aria-label="Filter district" className={field + " sm:w-52"} value={filter} onChange={e => setFilter(e.target.value)}>
                <option value="">All districts</option>
                {Object.values(DISTRICTS_BY_PROVINCE).flat().map(name => <option key={name}>{name}</option>)}
              </select>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full whitespace-nowrap text-left text-sm">
                <thead className="bg-[#E8F1EB] text-[#173C31]"><tr>{["District", "Method", "Max weight", "Packaging", "Fee", "COD", "Status", "Action"].map(h => <th className="p-3" key={h}>{h}</th>)}</tr></thead>
                <tbody>
                  {filtered.map(r => (
                    <tr className="border-b border-gray-100" key={`${r.district}:${r.method}:${r.maxGrams}`}>
                      <td className="p-3">{r.district}<span className="block text-xs text-gray-500">{provinceForDistrict(r.district)}</span></td>
                      <td className="p-3">{shippingMethodLabel(r.method)}</td>
                      <td className="p-3">{r.maxGrams} g</td><td className="p-3">{r.packagingGrams} g</td>
                      <td className="p-3">{money(r.fee)}</td><td className="p-3">{r.cod ? "Yes" : "No"}</td>
                      <td className="p-3">{r.enabled ? "Enabled" : "Disabled"}</td>
                      <td className="p-3"><button type="button" disabled={busy} className={outline} onClick={() => editRate(r)}>Edit</button></td>
                    </tr>
                  ))}
                  {!filtered.length && <tr><td colSpan={8} className="p-6 text-center text-gray-600">No rates configured for this selection.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
          <section className="rounded-xl border border-[#DFE5DC] bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="font-semibold text-[#173C31]">Product shipping weights</h2><p className="text-xs text-gray-600">Enter the actual weight of one sellable unit including its retail packaging.</p></div>
              <input className={field + " sm:w-56"} type="search" aria-label="Search product weights" placeholder="Search products..." value={productSearch} onChange={e => setProductSearch(e.target.value)} />
            </div>
            <div className="mt-4 divide-y divide-gray-100">
              {visibleProducts.map(p => (
                <form key={p.id} className="flex flex-wrap items-center gap-3 py-3" onSubmit={e => {
                  e.preventDefault();
                  void save({ action: "saveWeight", productId: p.id, weightGrams: Number(weights[p.id]) });
                }}>
                  <div className="min-w-0 flex-1"><p className="text-sm font-medium">{p.name}</p><p className="text-xs text-gray-600">{p.sku ?? "No SKU"} · {p.weightGrams ? `${p.weightGrams} g` : "Weight missing"}</p></div>
                  <input aria-label={`Weight of ${p.name} in grams`} type="number" required min={1} max={MAX_WEIGHT_GRAMS} step={1} className="w-28 rounded-lg border border-[#D9DFD6] px-3 py-2 text-sm" placeholder="grams" value={weights[p.id] ?? ""} onChange={e => setWeights(w => ({ ...w, [p.id]: e.target.value }))} />
                  <button className={outline} disabled={busy || !weights[p.id]} type="submit">Save</button>
                </form>
              ))}
              {!visibleProducts.length && <p className="py-4 text-sm text-gray-600">No matching active products.</p>}
            </div>
          </section>
        </>
      )}
      <CourierTracking initialOrder={initialOrder} />
    </main>
  );
}
