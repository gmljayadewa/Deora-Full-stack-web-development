import { describe, expect, it } from "vitest";
import { codPaymentTarget, validReturnQuantity } from "./cod-flow";
describe("COD rules", () => {
  it.each([ ["PENDING","PENDING"], ["CONFIRMED","PENDING"], ["PROCESSING","PENDING"], ["SHIPPED","PENDING"], ["DELIVERED","PAID"], ["DELIVERY_FAILED","FAILED"], ["RETURNING","FAILED"], ["RETURNED","FAILED"], ["CANCELLED","FAILED"] ])("maps %s to %s", (status, expected) => expect(codPaymentTarget(status,"PENDING")).toBe(expected));
  it.each([0,1,2])("accepts sellable quantity %s", value => expect(validReturnQuantity(value,2)).toBe(true));
  it.each([-1,3,1.5,"1",null])("rejects invalid quantity %s", value => expect(validReturnQuantity(value,2)).toBe(false));
});
