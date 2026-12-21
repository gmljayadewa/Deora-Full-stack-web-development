export const TRACKING_EDITABLE_STATUSES = ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERY_FAILED", "RETURNING"] as const;
export const TRACKING_COMPLETED_STATUSES = ["DELIVERED", "RETURNED"] as const;

export function canEditTracking(status: string) {
  return (TRACKING_EDITABLE_STATUSES as readonly string[]).includes(status);
}
export function canClearTracking(status: string) {
  return status === "CONFIRMED" || status === "PROCESSING";
}
export function trackingDateInput(value: string | Date | null | undefined): string {
  if (!value) return "";
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString().slice(0, 10) : "";
}

// Links are navigated to by the customer; the server never fetches them.
// Only HTTPS public-looking DNS names, no credentials or alternate ports.
export function safeTrackingUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 1000 || /[\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const url = new URL(value.trim());
    const hostname = url.hostname.toLowerCase();
    const labels = hostname.split(".");
    if (
      url.protocol !== "https:" || url.username || url.password || url.port ||
      labels.length < 2 ||
      !labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) ||
      !/^[a-z][a-z0-9-]*$/.test(labels[labels.length - 1]) ||
      /\.(?:localhost|local|internal|lan|home|test|invalid|example)$/.test(hostname)
    ) return null;
    return url.href.length <= 1000 ? url.href : null;
  } catch {
    return null;
  }
}

export type TrackingUpdate = {
  orderId: string;
  expectedUpdatedAt: Date;
  courierName: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  estimatedDelivery: Date | null;
};
type TrackingResult = { ok: true; update: TrackingUpdate } | { ok: false; message: string };

function boundedText(value: unknown, max: number) {
  if (typeof value !== "string" || value.length > max || /[\u0000-\u001f\u007f]/.test(value)) return undefined;
  return value.trim();
}

export function validateTrackingUpdate(body: unknown): TrackingResult {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, message: "Invalid tracking request." };
  const value = body as Record<string, unknown>;
  if (typeof value.orderId !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(value.orderId) ||
      typeof value.expectedUpdatedAt !== "string") return { ok: false, message: "Invalid order reference or version." };
  const expectedUpdatedAt = new Date(value.expectedUpdatedAt);
  if (!Number.isFinite(expectedUpdatedAt.getTime()) || expectedUpdatedAt.toISOString() !== value.expectedUpdatedAt) {
    return { ok: false, message: "Refresh the order before editing its tracking details." };
  }
  const courierName = boundedText(value.courierName, 80);
  const trackingNumber = boundedText(value.trackingNumber, 80);
  const urlText = boundedText(value.trackingUrl, 1000);
  const etaText = boundedText(value.estimatedDelivery, 10);
  if (courierName === undefined || trackingNumber === undefined || urlText === undefined || etaText === undefined) {
    return { ok: false, message: "Invalid tracking fields." };
  }
  if (Boolean(courierName) !== Boolean(trackingNumber) ||
      (!courierName && (urlText || etaText))) {
    return { ok: false, message: "Enter both courier name and tracking number, or clear all fields before dispatch." };
  }
  if (trackingNumber && !/^[a-zA-Z0-9][a-zA-Z0-9 ./_-]{0,79}$/.test(trackingNumber)) {
    return { ok: false, message: "Enter a valid courier tracking number." };
  }
  const trackingUrl = urlText ? safeTrackingUrl(urlText) : null;
  if (urlText && !trackingUrl) return { ok: false, message: "Enter an HTTPS courier tracking link without credentials." };
  let estimatedDelivery: Date | null = null;
  if (etaText) {
    if (!/^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(etaText)) return { ok: false, message: "Enter a valid delivery date." };
    estimatedDelivery = new Date(`${etaText}T00:00:00.000Z`);
    if (!Number.isFinite(estimatedDelivery.getTime()) || trackingDateInput(estimatedDelivery) !== etaText) {
      return { ok: false, message: "Enter a valid delivery date." };
    }
  }
  return { ok: true, update: {
    orderId: value.orderId, expectedUpdatedAt, courierName: courierName || null,
    trackingNumber: trackingNumber || null, trackingUrl, estimatedDelivery,
  } };
}
