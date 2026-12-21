import { describe, expect, it } from "vitest";
import {
  formatDeliveryAddress, isPostalCode, MANUAL_POSTAL_REVIEW,
  postalAreasForDistrict, validateDeliveryAddress,
} from "./postal-address";
import { DISTRICTS_BY_PROVINCE } from "./shipping-policy";
import { POSTAL_AREAS } from "./postal-directory";

const address = {
  street: "Test street", province: "North Western", district: "Kurunegala",
  city: "Kuliyapitiya", postalCode: "60200", manual: false,
};

describe("Postal directory address validation", () => {
  it("has reference entries in all 25 districts, with string codes", () => {
    const districts = Object.values(DISTRICTS_BY_PROVINCE).flat();
    expect(Object.keys(POSTAL_AREAS).sort()).toEqual([...districts].sort());
    expect(Object.values(POSTAL_AREAS).flat().length).toBe(2054);
    for (const district of districts) {
      expect(postalAreasForDistrict(district).length).toBeGreaterThan(0);
      expect(postalAreasForDistrict(district).every(([name, code]) => !!name && isPostalCode(code))).toBe(true);
    }
    expect(postalAreasForDistrict("constructor")).toEqual([]);
  });

  it("preserves leading zeroes and rejects numeric or malformed postcode values", () => {
    expect(isPostalCode("00800")).toBe(true);
    for (const value of [800, "800", "123456", "1234x", "00000", " 00800"]) {
      expect(isPostalCode(value)).toBe(false);
    }
  });

  it("validates district, town and postal-code consistency", () => {
    const result = validateDeliveryAddress(address, "Kurunegala");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.address.source).toBe("directory");
      expect(formatDeliveryAddress(result.address)).toBe("Test street\nKuliyapitiya 60200\nDistrict: Kurunegala\nProvince: North Western\nSri Lanka");
    }
    expect(validateDeliveryAddress({ ...address, province: "Western" }, "Kurunegala").ok).toBe(false);
    expect(validateDeliveryAddress(address, "Colombo").ok).toBe(false);
    expect(validateDeliveryAddress({ ...address, postalCode: "60000" }, "Kurunegala").ok).toBe(false);
  });

  it("validates a Colombo postal area with a leading zero", () => {
    const match = postalAreasForDistrict("Colombo").find(([, code]) => code === "00800");
    expect(match).toBeDefined();
    expect(validateDeliveryAddress({
      ...address, district: "Colombo", province: "Western", city: match![0], postalCode: "00800",
    }, "Colombo").ok).toBe(true);
  });

  it("marks manually entered areas for review instead of claiming verification", () => {
    const result = validateDeliveryAddress({
      ...address, city: "Example unlisted village", postalCode: "60200", manual: true,
    }, "Kurunegala");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.address.source).toBe("manual");
      expect(formatDeliveryAddress(result.address)).toContain(MANUAL_POSTAL_REVIEW);
    }
    expect(validateDeliveryAddress({ ...address, city: "Unknown village", manual: false }, "Kurunegala").ok).toBe(false);
  });

  it("does not let manual mode bypass known conflicting postal codes or city-code mismatches", () => {
    expect(validateDeliveryAddress({ ...address, city: "Unlisted town", postalCode: "00800", manual: true }, "Kurunegala").ok).toBe(false);
    expect(validateDeliveryAddress({ ...address, postalCode: "60000", manual: true }, "Kurunegala").ok).toBe(false);
  });

  it("rejects missing address fields and embedded control characters", () => {
    expect(validateDeliveryAddress(null, "Kurunegala").ok).toBe(false);
    expect(validateDeliveryAddress({ ...address, street: "" }, "Kurunegala").ok).toBe(false);
    expect(validateDeliveryAddress({ ...address, street: "Road\nDistrict: Colombo" }, "Kurunegala").ok).toBe(false);
    expect(validateDeliveryAddress({ ...address, postalCode: 60200 }, "Kurunegala").ok).toBe(false);
  });
});
