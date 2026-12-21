import { POSTAL_AREAS, type PostalArea } from "./postal-directory";
import { provinceForDistrict, record } from "./shipping-policy";

export const MANUAL_POSTAL_AREA = "__manual__";
export const MANUAL_POSTAL_REVIEW = "Postal area entered manually — confirm address before dispatch.";

export type DeliveryAddress = {
  street: string;
  province: string;
  district: string;
  city: string;
  postalCode: string;
  source: "directory" | "manual";
};
type AddressResult = { ok: true; address: DeliveryAddress } | { ok: false; message: string };

export function postalAreasForDistrict(district: string): readonly PostalArea[] {
  return Object.prototype.hasOwnProperty.call(POSTAL_AREAS, district)
    ? POSTAL_AREAS[district]
    : [];
}

export function postalAreaKey(area: PostalArea): string {
  return JSON.stringify(area);
}

export function isPostalCode(value: unknown): value is string {
  // Keep codes as text, including leading zeroes (e.g. Colombo).
  return typeof value === "string" && /^[0-9]{5}$/.test(value) && value !== "00000";
}

function addressText(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim().normalize("NFC");
  return text.length > 0 && text.length <= max && !/[\u0000-\u001f\u007f]/.test(text)
    ? text : undefined;
}

function comparableTown(value: string) {
  return value.trim().normalize("NFC").toLowerCase().replace(/\s+/g, " ");
}

export function validateDeliveryAddress(value: unknown, expectedDistrict: string): AddressResult {
  if (!record(value)) return { ok: false, message: "Select a complete delivery address." };
  const street = addressText(value.street, 1000);
  const city = addressText(value.city, 120);
  const { province, district, postalCode, manual } = value;
  if (
    typeof province !== "string" || typeof district !== "string" ||
    !provinceForDistrict(district) || provinceForDistrict(district) !== province ||
    district !== expectedDistrict
  ) {
    return { ok: false, message: "Delivery address must match the selected shipping province and district." };
  }
  if (!street || !city || !isPostalCode(postalCode) || typeof manual !== "boolean") {
    return { ok: false, message: "Enter a street address, city and valid five-digit postal code." };
  }

  const areas = postalAreasForDistrict(district);
  const cityMatches = areas.filter(area => comparableTown(area[0]) === comparableTown(city));
  const exact = cityMatches.find(area => area[1] === postalCode);
  if (exact) {
    return { ok: true, address: { street, province, district, city: exact[0], postalCode, source: "directory" } };
  }
  if (!manual || cityMatches.length > 0) {
    return { ok: false, message: "The selected city and postal code do not match. Select the correct postal area or contact Deora." };
  }

  // The directory is community maintained; it is a reference, not national
  // address verification. A previously unseen town can be entered manually.
  // Prevent using a known postal code that points only to other districts.
  const knownDistricts = Object.keys(POSTAL_AREAS).filter(name =>
    postalAreasForDistrict(name).some(area => area[1] === postalCode),
  );
  if (knownDistricts.length > 0 && !knownDistricts.includes(district)) {
    return { ok: false, message: "This postal code is listed under another district. Review the address or contact Deora." };
  }
  return { ok: true, address: { street, province, district, city, postalCode, source: "manual" } };
}

export function formatDeliveryAddress(address: DeliveryAddress) {
  return [
    address.street,
    `${address.city} ${address.postalCode}`,
    `District: ${address.district}`,
    `Province: ${address.province}`,
    "Sri Lanka",
    ...(address.source === "manual" ? [MANUAL_POSTAL_REVIEW] : []),
  ].join("\n");
}
