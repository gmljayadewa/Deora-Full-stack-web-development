import { describe, expect, it } from "vitest";
import { canClearTracking, canEditTracking, safeTrackingUrl, trackingDateInput, validateTrackingUpdate } from "./courier-tracking";

const valid = {
  orderId: "order-1", expectedUpdatedAt: "2026-12-18T08:30:00.000Z",
  courierName: "Test courier", trackingNumber: "LK-123456",
  trackingUrl: "https://courier.example.com/track?id=LK-123456",
  estimatedDelivery: "2026-12-22",
};
describe("Courier tracking policy", () => {
  it("accepts and normalizes the actual editable fields", () => {
    const result = validateTrackingUpdate({ ...valid, courierName: " Test courier ", status: "DELIVERED" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.update.courierName).toBe("Test courier");
      expect(result.update.estimatedDelivery?.toISOString()).toBe("2026-12-22T00:00:00.000Z");
      expect(result.update).not.toHaveProperty("status");
    }
  });
  it("rejects unsafe tracking links", () => {
    for (const value of [
      "javascript:alert(1)", "http://courier.example.com", "https://127.0.0.1/a",
      "https://[::1]/", "https://user:pass@courier.example.com/a",
      "https://localhost", "https://courier.internal", "https://courier.example.com:444",
    ]) expect(safeTrackingUrl(value)).toBeNull();
    expect(safeTrackingUrl(valid.trackingUrl)).toBe(valid.trackingUrl);
  });
  it("requires the name and tracking number together", () => {
    expect(validateTrackingUpdate({ ...valid, courierName: "" }).ok).toBe(false);
    expect(validateTrackingUpdate({ ...valid, trackingNumber: "" }).ok).toBe(false);
    expect(validateTrackingUpdate({ ...valid, courierName: "", trackingNumber: "" }).ok).toBe(false);
    expect(validateTrackingUpdate({ ...valid, courierName: "", trackingNumber: "", trackingUrl: "", estimatedDelivery: "" }).ok).toBe(true);
  });
  it("rejects invalid dates, order versions and control characters", () => {
    expect(validateTrackingUpdate({ ...valid, estimatedDelivery: "2026-02-30" }).ok).toBe(false);
    expect(validateTrackingUpdate({ ...valid, expectedUpdatedAt: "bad" }).ok).toBe(false);
    expect(validateTrackingUpdate({ ...valid, courierName: "Fake\nname" }).ok).toBe(false);
    expect(validateTrackingUpdate({ ...valid, orderId: "a/b" }).ok).toBe(false);
    expect(trackingDateInput("2026-12-22T00:00:00.000Z")).toBe("2026-12-22");
  });
  it("allows active dispatch updates but not pending or completed ones", () => {
    for (const status of ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERY_FAILED", "RETURNING"]) expect(canEditTracking(status)).toBe(true);
    for (const status of ["PENDING", "DELIVERED", "CANCELLED", "RETURNED"]) expect(canEditTracking(status)).toBe(false);
    expect(canClearTracking("PROCESSING")).toBe(true);
    expect(canClearTracking("SHIPPED")).toBe(false);
  });
});
