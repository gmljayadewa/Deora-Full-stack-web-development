"use client";

import {
  Suspense,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import { useShippingConfig } from "@/hooks/useShippingConfig";
import {
  DISTRICTS_BY_PROVINCE, SHIPPING_METHODS, provinceForDistrict,
  type QuoteResponse, type ShippingMethod,
} from "@/lib/shipping-policy";
import {
  formatDeliveryAddress, MANUAL_POSTAL_AREA, postalAreaKey,
  postalAreasForDistrict, validateDeliveryAddress,
} from "@/lib/postal-address";
import type { Product } from "@/lib/products";
import { CARD_PAYMENTS_ENABLED } from "@/lib/features";
import {
  loadBuyNow,
  clearBuyNow,
  PAY_LABELS,
  PAY_DESCRIPTIONS,
  type PayMethod,
} from "@/lib/buyNow";

function formatPrice(value: number): string {
  return `Rs. ${value.toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

type CheckoutItem = { product: Product; quantity: number };

function subscribe() {
  return () => {};
}

function getClientSnapshot() {
  return true;
}

function getServerSnapshot() {
  return false;
}

function CheckoutContent() {
  const { items, ready, clearCart } = useCart();
  const router = useRouter();
  const { user, ready: authReady } = useAuth();

  const searchParams = useSearchParams();
  const m = searchParams.get("method");

  const initialMethod =
    m &&
    Object.prototype.hasOwnProperty.call(PAY_LABELS, m) &&
    (m !== "CARD" || CARD_PAYMENTS_ENABLED)
      ? (m as PayMethod)
      : null;

  const [method, setMethod] = useState<PayMethod | null>(initialMethod);

  const [methodError, setMethodError] = useState("");

  const buyNowChecked = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot,
  );

  const buyNow = buyNowChecked && initialMethod ? loadBuyNow() : null;

  useEffect(() => {
    if (!initialMethod) {
      clearBuyNow();
    }
  }, [initialMethod]);

  // Buy Now nam ekama product eka, nathnam cart eka
  const checkoutItems: CheckoutItem[] = buyNow ? [buyNow] : items;
  const subtotal = checkoutItems.reduce(
    (sum, i) => sum + i.product.price * i.quantity,
    0,
  );

  const [formData, setFormData] = useState({
    fullName: "",
    phone: "",
    address: "",
    city: "",
    postalCode: "",
    postalArea: "",
    province: "",
    district: "",
    note: "",
  });

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({
      ...prev, [field]: value,
      ...(field === "province" ? { district: "" } : {}),
      ...(["province", "district"].includes(field) ? { city: "", postalCode: "", postalArea: "" } : {}),
    }));
  };

  const { config, error: configError } = useShippingConfig();
  const zoneMode = config?.mode === "zones";
  const [deliveryMethod, setDeliveryMethod] = useState<ShippingMethod | "">("");
  const [quoteResult, setQuoteResult] = useState<{ key: string; quote?: QuoteResponse; error?: string } | null>(null);
  const [reloadQuote, setReloadQuote] = useState(0);
  const quoteBody = zoneMode && formData.district && method && checkoutItems.length
    ? JSON.stringify({
        district: formData.district, paymentMethod: method,
        items: checkoutItems.map(({ product, quantity }) => ({ productId: product.id, quantity })),
      })
    : "";
  const quoteKey = quoteBody ? `${quoteBody}:${reloadQuote}` : "";
  const currentQuote = quoteResult?.key === quoteKey ? quoteResult.quote : undefined;
  const quoteError = quoteResult?.key === quoteKey ? quoteResult.error : undefined;
  const selectedDelivery = currentQuote?.options.find(option => option.method === deliveryMethod);
  const fee = zoneMode ? selectedDelivery?.fee : config?.mode === "flat" ? config.flatFee : undefined;
  const shownSubtotal = currentQuote ? currentQuote.subtotalCents / 100 : subtotal;
  const districts = DISTRICTS_BY_PROVINCE[formData.province as keyof typeof DISTRICTS_BY_PROVINCE] ?? [];
  const postalAreas = postalAreasForDistrict(formData.district);
  const manualPostalArea = formData.postalArea === MANUAL_POSTAL_AREA;

  function selectPostalArea(key: string) {
    const area = postalAreas.find(item => postalAreaKey(item) === key);
    setFormData(prev => ({
      ...prev, postalArea: key,
      city: area?.[0] ?? "", postalCode: area?.[1] ?? "",
    }));
  }

  useEffect(() => {
    if (!quoteBody || !quoteKey || !user || !authReady) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch("/api/shipping/quote", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: quoteBody, cache: "no-store", signal: controller.signal,
      }).then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Delivery options unavailable.");
        if (!controller.signal.aborted) setQuoteResult({ key: quoteKey, quote: data });
      }).catch(error => {
        if (!controller.signal.aborted) setQuoteResult({
          key: quoteKey, error: error instanceof Error ? error.message : "Delivery options unavailable.",
        });
      });
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [quoteBody, quoteKey, user, authReady]);

  const [loading, setLoading] = useState(false);
  const paymentRef = useRef<HTMLDivElement>(null);
  const deliveryMethodRef = useRef<HTMLFieldSetElement>(null);
  const addressAutoScrolled = useRef(false);

  const addressReady = zoneMode
    ? Boolean(formData.postalArea) && validateDeliveryAddress({
        street: formData.address, province: formData.province, district: formData.district,
        city: formData.city, postalCode: formData.postalCode, manual: manualPostalArea,
      }, formData.district).ok
    : [formData.address, formData.city, formData.postalCode, formData.province].every(value => value.trim());

  function scrollToSection(section: HTMLElement | null) {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    section?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  }

  function scrollToDeliveryMethod() {
    scrollToSection(deliveryMethodRef.current);
  }

  function continueFromAddress() {
    if (!addressReady) return;
    addressAutoScrolled.current = true;
    scrollToSection(zoneMode && method ? deliveryMethodRef.current : paymentRef.current);
  }

  const submittingRef = useRef(false);

  const checkoutAttemptRef = useRef<{
    fingerprint: string;
    key: string;
  } | null>(null);
  // Order eka dapu passe cart eka hisa wenakota shop ekata redirect wena eka nawaththanna
  const orderPlaced = useRef(false);

 useEffect(() => {
  if (!authReady || orderPlaced.current) return;

  if (!user) {
    const next = window.location.pathname + window.location.search;
    router.replace(`/login?next=${encodeURIComponent(next)}`);
    return;
  }

  if (buyNowChecked && ready && checkoutItems.length === 0) {
    router.replace("/shop");
  }
}, [
  authReady,
  user,
  buyNowChecked,
  ready,
  checkoutItems.length,
  router,
]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      router.push("/login?next=/checkout");
      return;
    }
    if (submittingRef.current || loading) return; // guard against double-click

    if (!method) {
      setMethodError("Please choose a payment method");
      // ගෙවීම් ක්‍රම තියෙන තැනට scroll කරනවා
      paymentRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      return;
    }
    if (!config || (zoneMode && (!selectedDelivery || !currentQuote))) {
      alert("Select an available delivery method before placing your order.");
      return;
    }
    const deliveryAddress = zoneMode ? {
      street: formData.address, province: formData.province, district: formData.district,
      city: formData.city, postalCode: formData.postalCode, manual: manualPostalArea,
    } : undefined;
    const addressResult = deliveryAddress
      ? validateDeliveryAddress(deliveryAddress, formData.district)
      : null;
    if (addressResult && !addressResult.ok) {
      alert(addressResult.message);
      return;
    }
    if (zoneMode && (!formData.postalArea || provinceForDistrict(formData.district) !== formData.province)) {
      alert("Select the correct province, district and postal area.");
      return;
    }
    const shippingSelection = zoneMode && selectedDelivery ? {
      district: formData.district, method: selectedDelivery.method,
      expectedFee: selectedDelivery.fee, expectedWeightGrams: selectedDelivery.weightGrams,
      expectedTotalCents: selectedDelivery.totalCents,
    } : undefined;
    submittingRef.current = true;

    setLoading(true);

    const shippingAddress = addressResult?.ok
      ? formatDeliveryAddress(addressResult.address)
      : `${formData.address},${formData.city},${formData.postalCode},${formData.province}`;
    const lineItems = checkoutItems.map(({ product, quantity }) => ({
      productId: product.id,
      quantity,
    }));

    try {
      // ===== COD / Bank Transfer / WhatsApp =====
      if (method !== "CARD") {
        const orderPayload = {
          paymentMethod: method,
          customerName: formData.fullName,
          phone: formData.phone,
          note: formData.note,
          shippingAddress,
          items: lineItems,
          ...(shippingSelection ? { shippingSelection, deliveryAddress } : {}),
        };

        const payloadFingerprint = JSON.stringify(orderPayload);

        if (
          !checkoutAttemptRef.current ||
          checkoutAttemptRef.current.fingerprint !== payloadFingerprint
        ) {
          checkoutAttemptRef.current = {
            fingerprint: payloadFingerprint,
            key: crypto.randomUUID(),
          };
        }

        const idempotencyKey = checkoutAttemptRef.current.key;
        const res = await fetch("/api/orders", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": idempotencyKey,
          },
          credentials: "include",
          body: JSON.stringify(orderPayload),
        });

        if (res.status === 401) {
          setLoading(false);
          alert("Please log in to continue.");
          router.push(
            `/login?next=${encodeURIComponent(`/checkout?method=${method}`)}`,
          );
          return;
        }

        if (!res.ok) {
          let message = "Failed to place order";
          try {
            const err = await res.json();
            if (err?.message) message = err.message;
          } catch {
            // response was not JSON
          }
          if (res.status === 409 && zoneMode) setReloadQuote(n => n + 1);
          throw new Error(message);
        }

        const data = await res.json();

        // Mulin salakuna danawa, passe cart eka hisa karanawa
        // (nathnam cart eka hisa unama useEffect eka shop ekata yawanawa)
        orderPlaced.current = true;
        if (buyNow) clearBuyNow();
        else clearCart();

        if (method === "WHATSAPP") {
          const lines = checkoutItems
            .map(({ product, quantity }) => `${quantity} x ${product.name}`)
            .join("\n");
          const text =
            `New order #${data.orderId}\n${lines}\n` +
            `Total: ${formatPrice(data.total)}\n` +
            `Name: ${formData.fullName}\nPhone: ${formData.phone}\n` +
            `Address: ${shippingAddress}`;
          window.location.href = `https://wa.me/${process.env.NEXT_PUBLIC_WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
          return;
        }

        router.push(
          `/checkout/success?order_id=${data.orderId}&method=${method}`,
        );
        return;
      }

      // ===== Card Payment (PayHere) =====
      const res = await fetch("/api/payment/initiate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          shippingAddress,
          items: lineItems,
          ...(shippingSelection ? { shippingSelection, deliveryAddress } : {}),
        }),
      });

      // Not logged in: go to login, then come back here
      if (res.status === 401) {
        setLoading(false);
        alert("Please log in to continue.");
        router.push(
          `/login?next=${encodeURIComponent(`/checkout?method=${method}`)}`,
        );
        return;
      }

      if (!res.ok) {
        let message = "Failed to create order";
        try {
          const err = await res.json();
          if (err?.message) message = err.message;
        } catch {
          // response was not JSON
        }
        if (res.status === 409 && zoneMode) setReloadQuote(n => n + 1);
        console.error("initiate failed:", res.status, message);
        throw new Error(message);
      }

      const data = await res.json();

      if (!data.hash || !data.orderId || !data.merchantId) {
        throw new Error("Invalid response from server");
      }

      // PayHere must reach this URL from the internet (ngrok or your live site).
      const publicUrl =
        process.env.NEXT_PUBLIC_APP_URL || window.location.origin;

      const form = document.createElement("form");
      form.method = "POST";
      form.action = "https://sandbox.payhere.lk/pay/checkout";

      const [firstName, ...rest] = formData.fullName.trim().split(/\s+/);
      const lastName = rest.join(" ") || firstName;

      const fields: Record<string, string> = {
        merchant_id: data.merchantId,
        return_url: `${window.location.origin}/checkout/success?order_id=${data.orderId}`,
        cancel_url: `${window.location.origin}/checkout/cancel`,
        notify_url: `${publicUrl}/api/payment/notify`,
        order_id: data.orderId,
        items: checkoutItems.map(({ product }) => product.name).join(","),
        currency: data.currency,
        amount: data.amount,
        first_name: firstName,
        last_name: lastName,
        email: user.email,
        phone: formData.phone,
        address: formData.address,
        city: formData.city,
        country: "Sri Lanka",
        hash: data.hash,
      };

      Object.entries(fields).forEach(([key, value]) => {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = key;
        input.value = value;
        form.appendChild(input);
      });

      document.body.appendChild(form);
      form.submit();
      // No setLoading(false) here on purpose: the page is navigating away to PayHere
    } catch (error) {
      console.error("Checkout error:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.",
      );
      setLoading(false);
    } finally {
      submittingRef.current = false;
    }
  };

  // Wait for the saved cart to load; the effect above redirects when it is empty
  if (!authReady) return null;
  if (!user)
    return (
      <p className="p-8">
        Please <a href="/login?next=/checkout">log in</a> to place an order.
      </p>
    );
  if (!ready || !buyNowChecked || checkoutItems.length === 0) return null;

  // ක්‍රමයක් තෝරලා නැත්නම් button එකෙන්ම කියනවා
  const buttonText = loading
    ? "Processing..."
    : method
      ? `Continue to ${PAY_LABELS[method]}`
      : "Choose a payment method";

  const methods = (Object.keys(PAY_LABELS) as PayMethod[]).filter(
    (m) => m !== "CARD" || CARD_PAYMENTS_ENABLED,
  );

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <h1
        className="font-display text-2xl font-bold"
        style={{ color: "var(--color-ink)" }}
      >
        Checkout
      </h1>

      <form
        onSubmit={handleSubmit}
        className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_360px]"
      >
        {/* Left: Customer details + Address + Payment method */}
        <div className="flex flex-col gap-8">
          <div>
            <h2
              className="font-display text-lg font-bold"
              style={{ color: "var(--color-ink)" }}
            >
              Customer Details
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  className="text-sm font-medium"
                  style={{ color: "var(--color-ink)" }}
                >
                  Full Name
                </label>
                <input
                  required
                  type="text"
                  value={formData.fullName}
                  onChange={(e) => handleChange("fullName", e.target.value)}
                  className="mt-1 w-full rounded-md border px-4 py-2 text-sm outline-none"
                  style={{
                    borderColor: "var(--color-line)",
                    color: "var(--color-ink)",
                  }}
                />
              </div>
              <div>
                <label
                  className="text-sm font-medium"
                  style={{ color: "var(--color-ink)" }}
                >
                  Email
                </label>
                <input
                  required
                  type="email"
                  value={user?.email ?? ""}
                  readOnly
                  className="mt-1 w-full rounded-md border px-4 py-2 text-sm outline-none"
                  style={{
                    borderColor: "var(--color-line)",
                    color: "var(--color-ink)",
                  }}
                />
              </div>
              <div>
                <label
                  className="text-sm font-medium"
                  style={{ color: "var(--color-ink)" }}
                >
                  Phone Number
                </label>
                <input
                  required
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => handleChange("phone", e.target.value)}
                  className="mt-1 w-full rounded-md border px-4 py-2 text-sm outline-none"
                  style={{
                    borderColor: "var(--color-line)",
                    color: "var(--color-ink)",
                  }}
                />
              </div>
            </div>
          </div>

          <div onBlur={event => {
            // Advance only after leaving the completed address section, never during typing.
            if (!addressAutoScrolled.current && addressReady && !event.currentTarget.contains(event.relatedTarget)) {
              continueFromAddress();
            }
          }}>
            <h2
              className="font-display text-lg font-bold"
              style={{ color: "var(--color-ink)" }}
            >
              Delivery Address
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {zoneMode ? (
                <>
                  <label className="text-sm font-medium sm:col-span-2">
                    Country
                    <input value="Sri Lanka" readOnly className="mt-1 w-full rounded-md border border-gray-300 bg-gray-50 px-3 py-2 text-sm" />
                  </label>
                  <label className="text-sm font-medium">
                    Province
                    <select required value={formData.province} onChange={e => handleChange("province", e.target.value)}
                      className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm">
                      <option value="">Select province</option>
                      {Object.keys(DISTRICTS_BY_PROVINCE).map(province => <option key={province}>{province}</option>)}
                    </select>
                  </label>
                  <label className="text-sm font-medium">
                    District
                    <select required value={formData.district} disabled={!formData.province}
                      onChange={e => handleChange("district", e.target.value)}
                      className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm">
                      <option value="">Select district</option>
                      {districts.map(district => <option key={district}>{district}</option>)}
                    </select>
                  </label>
                  <label className="text-sm font-medium sm:col-span-2">
                    City / postal area
                    <select required disabled={!formData.district} value={formData.postalArea}
                      onChange={e => selectPostalArea(e.target.value)}
                      className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm">
                      <option value="">Select your postal area</option>
                      {postalAreas.map(area => (
                        <option key={postalAreaKey(area)} value={postalAreaKey(area)}>
                          {area[0]} — {area[1]}
                        </option>
                      ))}
                      <option value={MANUAL_POSTAL_AREA}>My city is not listed</option>
                    </select>
                  </label>
                  {manualPostalArea && (
                    <label className="text-sm font-medium">
                      City / postal town
                      <input required type="text" maxLength={120} value={formData.city}
                        onChange={e => handleChange("city", e.target.value)}
                        className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
                    </label>
                  )}
                  <label className="text-sm font-medium">
                    Postal code
                    <input required type="text" inputMode="numeric" pattern="[0-9]{5}" maxLength={5}
                      readOnly={!manualPostalArea} value={formData.postalCode}
                      onChange={e => handleChange("postalCode", e.target.value)}
                      className={`mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm ${manualPostalArea ? "bg-white" : "bg-gray-50"}`} />
                  </label>
                  {manualPostalArea && (
                    <p className="text-xs text-gray-600 sm:col-span-2">Enter your actual five-digit postal code. Deora may need to confirm a manually entered address before dispatch.</p>
                  )}
                  <label className="text-sm font-medium sm:col-span-2">
                    Street address
                    <input required type="text" maxLength={1000} value={formData.address}
                      onChange={e => handleChange("address", e.target.value)}
                      className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm" />
                  </label>
                </>
              ) : (
                <>
                  <div className="sm:col-span-2">
                    <label
                      className="text-sm font-medium"
                      style={{ color: "var(--color-ink)" }}
                    >
                      Street Address
                    </label>
                    <input
                      required
                      type="text"
                      value={formData.address}
                      onChange={(e) => handleChange("address", e.target.value)}
                      className="mt-1 w-full rounded-md border px-4 py-2 text-sm outline-none"
                      style={{
                        borderColor: "var(--color-line)",
                        color: "var(--color-ink)",
                      }}
                    />
                  </div>
                  <div>
                    <label
                      className="text-sm font-medium"
                      style={{ color: "var(--color-ink)" }}
                    >
                      City
                    </label>
                    <input
                      required
                      type="text"
                      value={formData.city}
                      onChange={(e) => handleChange("city", e.target.value)}
                      className="mt-1 w-full rounded-md border px-4 py-2 text-sm outline-none"
                      style={{
                        borderColor: "var(--color-line)",
                        color: "var(--color-ink)",
                      }}
                    />
                  </div>
                  <div>
                    <label
                      className="text-sm font-medium"
                      style={{ color: "var(--color-ink)" }}
                    >
                      Postal Code
                    </label>
                    <input
                      required
                      type="text"
                      value={formData.postalCode}
                      onChange={(e) => handleChange("postalCode", e.target.value)}
                      className="mt-1 w-full rounded-md border px-4 py-2 text-sm outline-none"
                      style={{
                        borderColor: "var(--color-line)",
                        color: "var(--color-ink)",
                      }}
                    />
                  </div>
                  <div>
                    <label
                      className="text-sm font-medium"
                      style={{ color: "var(--color-ink)" }}
                    >
                      Province
                    </label>
                      <input
                        required type="text" value={formData.province}
                        onChange={e => handleChange("province", e.target.value)}
                        className="mt-1 w-full rounded-md border px-4 py-2 text-sm outline-none"
                        style={{ borderColor: "var(--color-line)", color: "var(--color-ink)" }}
                      />

                  </div>
                </>
              )}
              <div className="sm:col-span-2">
                <label
                  className="text-sm font-medium"
                  style={{ color: "var(--color-ink)" }}
                >
                  Special Note (optional)
                </label>
                <textarea
                  value={formData.note}
                  onChange={(e) => handleChange("note", e.target.value)}
                  className="mt-1 w-full rounded-md border px-4 py-2 text-sm outline-none"
                  style={{
                    borderColor: "var(--color-line)",
                    color: "var(--color-ink)",
                  }}
                />
              </div>
            </div>
            <button
              type="button"
              disabled={!addressReady}
              onClick={continueFromAddress}
              className="mt-4 inline-flex items-center gap-2 rounded-md border border-[#1B4332] px-3 py-2 text-sm font-semibold text-[#1B4332] disabled:opacity-40"
            >
              {zoneMode && method ? "Continue to delivery method" : "Continue to payment"}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>

          {/* ===== ගෙවීම් ක්‍රමය තෝරන කොටස ===== */}
          {/* ref={paymentRef}: ක්‍රමයක් නොතෝරා submit කළාම මෙතැනට scroll වෙනවා */}
          <div ref={paymentRef} className="scroll-mt-40">
            <h2
              className="font-display text-lg font-bold"
              style={{ color: "var(--color-ink)" }}
            >
              Payment Method
            </h2>
            <div className="mt-4 flex flex-col gap-3">
              {methods.map((m) => (
                <label
                  key={m}
                  className="flex cursor-pointer items-start gap-3 rounded-lg border p-4"
                  style={{
                    borderColor:
                      method === m ? "var(--color-brand)" : "var(--color-line)",
                    background:
                      method === m ? "rgba(27, 67, 50, 0.05)" : "transparent",
                  }}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value={m}
                    checked={method === m}
                    onChange={() => {
                      setMethod(m);
                      setMethodError("");
                      if (zoneMode && formData.district) scrollToDeliveryMethod();
                    }}
                    className="mt-1"
                  />
                  <span>
                    <span
                      className="block text-sm font-semibold"
                      style={{ color: "var(--color-ink)" }}
                    >
                      {PAY_LABELS[m]}
                    </span>
                    <span
                      className="block text-xs"
                      style={{ color: "var(--color-muted)" }}
                    >
                      {PAY_DESCRIPTIONS[m]}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            {zoneMode && formData.district && method && !selectedDelivery && (
              <button
                type="button"
                onClick={scrollToDeliveryMethod}
                className="mt-3 text-sm font-semibold text-[#1B4332] underline underline-offset-4"
              >
                Choose delivery method
              </button>
            )}
            {methodError && (
              <p className="mt-2 text-sm" style={{ color: "#b91c1c" }}>
                {methodError}
              </p>
            )}
          </div>
          {zoneMode && (
            <fieldset ref={deliveryMethodRef} className="scroll-mt-40 space-y-3 rounded-lg border border-gray-200 p-4">
              <legend className="px-2 font-semibold text-[#1B4332]">Delivery method</legend>
              {!formData.district || !method ? (
                <p className="text-sm text-gray-600">Select a district and payment method to see available delivery options.</p>
              ) : quoteError ? (
                <div role="alert" className="text-sm text-red-800">
                  {quoteError} <button type="button" onClick={() => setReloadQuote(n => n + 1)} className="underline">Retry</button>
                </div>
              ) : !currentQuote ? (
                <p role="status" className="text-sm text-gray-600">Calculating delivery charges…</p>
              ) : currentQuote.options.length === 0 ? (
                <p role="status" className="text-sm text-gray-600">No delivery service supports this district, package weight and payment method. Choose another payment method or contact us.</p>
              ) : (
                currentQuote.options.map(option => (
                  <label key={option.method} className="flex cursor-pointer items-center gap-3 rounded-lg border border-gray-200 p-3 text-sm">
                    <input type="radio" name="shippingMethod" value={option.method}
                      checked={deliveryMethod === option.method} onChange={() => setDeliveryMethod(option.method)} required />
                    <span className="flex-1">
                      <span className="block font-semibold">{SHIPPING_METHODS[option.method]}</span>
                      <span className="block text-xs text-gray-600">Package: {(option.weightGrams / 1000).toFixed(3)} kg</span>
                    </span>
                    <span className="font-medium">{formatPrice(option.fee)}</span>
                  </label>
                ))
              )}
            </fieldset>
          )}
          {configError && <p role="alert" className="text-sm text-red-800">{configError}</p>}
        </div>

        {/* Right: Order Summary */}
        <div
          className="h-fit rounded-lg border p-6"
          style={{ borderColor: "var(--color-line)" }}
        >
          <h2
            className="font-display text-lg font-bold"
            style={{ color: "var(--color-ink)" }}
          >
            Order Summary
          </h2>

          {method && (
            <p className="mt-1 text-xs" style={{ color: "var(--color-muted)" }}>
              Payment: {PAY_LABELS[method]}
            </p>
          )}

          <div className="mt-4 flex flex-col gap-3">
            {checkoutItems.map(({ product, quantity }) => (
              <div
                key={product.id}
                className="flex items-center justify-between text-sm"
              >
                <span style={{ color: "var(--color-muted)" }}>
                  {product.name} × {quantity}
                </span>
                <span style={{ color: "var(--color-ink)" }}>
                  {formatPrice((currentQuote ? (currentQuote.unitPricesCents[product.id] ?? 0) / 100 : product.price) * quantity)}
                </span>
              </div>
            ))}
          </div>

          <div
            className="mt-4 flex items-center justify-between border-t pt-4 text-sm"
            style={{ borderColor: "var(--color-line)" }}
          >
            <span style={{ color: "var(--color-muted)" }}>Delivery</span>
            <span style={{ color: "var(--color-ink)" }}>
              {fee !== undefined ? formatPrice(fee) : "Select delivery"}
            </span>
          </div>
          <div
            className="mt-2 flex items-center justify-between border-t pt-4 text-base font-bold"
            style={{
              borderColor: "var(--color-line)",
              color: "var(--color-ink)",
            }}
          >
            <span>Total</span>
            <span>{fee !== undefined ? formatPrice(shownSubtotal + fee) : "Pending delivery"}</span>
          </div>

          {/* ක්‍රමයක් තෝරලා නැත්නම් button එක උඩම රතු පණිවිඩය */}
          {methodError && (
            <p className="mt-4 text-sm" style={{ color: "#b91c1c" }}>
              {methodError}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !config || (zoneMode && !selectedDelivery)}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-md py-3 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed"
            style={{ background: "var(--color-brand)" }}
          >
            {buttonText} <ArrowRight size={16} />
          </button>
        </div>
      </form>
    </div>
  );
}

function CheckoutRoute() {
  const searchParams = useSearchParams();

  return <CheckoutContent key={searchParams.toString()} />;
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<p>Loading checkout...</p>}>
      <CheckoutRoute />
    </Suspense>
  );
}
