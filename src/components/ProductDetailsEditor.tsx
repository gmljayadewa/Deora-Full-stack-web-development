"use client";
import { useState } from "react";
import { productDetailLimits } from "@/lib/product-details";
import { detailKeys, fieldLabels, type DetailKey, type DetailFields } from "@/lib/product-translation-fields";

export default function ProductDetailsEditor({ source, onSourceChange, disabled }: {
  source: DetailFields;
  onSourceChange: (key: DetailKey, value: string) => void;
  disabled: boolean;
}) {
  const [field, setField] = useState<DetailKey>("description");
  return (
    <section className="space-y-4 rounded-lg border border-[#C9D8C3] bg-white p-4 shadow-sm sm:p-5">
      <div>
        <h3 className="font-semibold text-[#285B40]">Product information</h3>
        <p className="mt-1 text-xs text-gray-600">Enter verified English text once. Google Translate is available to customers; no translation approval is needed.</p>
      </div>
      <div className="flex gap-1 overflow-x-auto border-b border-[#DCE5D9]" aria-label="Product content section">
        {detailKeys.map(key => <button key={key} type="button" disabled={disabled} aria-pressed={field === key}
          onClick={() => setField(key)} className={`min-h-11 shrink-0 whitespace-nowrap border-b-2 px-3 text-sm font-medium ${field === key ? "border-[#285B40] text-[#285B40]" : "border-transparent text-gray-600 hover:bg-[#EDF3E7]"}`}>
          {fieldLabels.en[key]}
        </button>)}
      </div>
      <label className="block text-sm font-medium text-gray-700">
        {fieldLabels.en[field]} (English)
        <textarea value={source[field]} onChange={event => onSourceChange(field, event.target.value)} disabled={disabled}
          maxLength={productDetailLimits[field]} rows={field === "description" ? 10 : 6} lang="en"
          placeholder="Enter verified English product information. Markdown headings, bold and lists are supported."
          className="mt-2 w-full resize-y rounded-md border border-[#A4B99B] bg-white px-3 py-3 text-sm leading-7 outline-none focus:border-[#285B40] focus:ring-1 focus:ring-[#285B40]" />
      </label>
      <p className="text-right text-xs text-gray-600">{source[field].length.toLocaleString()} / {productDetailLimits[field].toLocaleString()} characters</p>
    </section>
  );
}
