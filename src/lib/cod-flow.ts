export function codPaymentTarget(status: string, current: string): string {
  if (status === "DELIVERED") return "PAID";
  if (["DELIVERY_FAILED", "RETURNING", "RETURNED", "CANCELLED"].includes(status)) return "FAILED";
  if (["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED"].includes(status)) return "PENDING";
  return current;
}
export function validReturnQuantity(value: unknown, ordered: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= ordered;
}
