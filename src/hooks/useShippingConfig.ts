"use client";

import { useEffect, useState } from "react";
import type { ShippingConfig } from "@/lib/shipping-policy";

export function useShippingConfig() {
  const [config, setConfig] = useState<ShippingConfig | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/shipping/quote", { cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error("Delivery settings are unavailable.");
        const data = await response.json();
        if (!["zones", "flat"].includes(data.mode) || typeof data.flatFee !== "number") {
          throw new Error("Delivery settings are unavailable.");
        }
        if (!controller.signal.aborted) setConfig(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Delivery settings are unavailable. Reload the page.");
      });
    return () => controller.abort();
  }, []);
  return { config, error };
}
