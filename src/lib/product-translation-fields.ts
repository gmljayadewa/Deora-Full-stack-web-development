export const detailKeys = ["description", "ingredients", "usage", "safetyInformation", "storageInstructions"] as const;
export type DetailKey = typeof detailKeys[number];
export type DetailFields = Record<DetailKey, string>;
export type TranslationLanguage = "si" | "ta";
export type ProductLanguage = "en" | TranslationLanguage;

export const fieldLabels: Record<ProductLanguage, Record<DetailKey, string>> = {
  en: { description: "Description", ingredients: "Ingredients", usage: "Usage", safetyInformation: "Safety", storageInstructions: "Storage" },
  si: { description: "විස්තරය", ingredients: "අමුද්‍රව්‍ය", usage: "භාවිතය", safetyInformation: "ආරක්ෂාව", storageInstructions: "ගබඩා කිරීම" },
  ta: { description: "விளக்கம்", ingredients: "உட்பொருட்கள்", usage: "பயன்பாடு", safetyInformation: "பாதுகாப்பு", storageInstructions: "சேமிப்பு" },
};

export function isDetailKey(value: unknown): value is DetailKey {
  return typeof value === "string" && detailKeys.includes(value as DetailKey);
}
export function isTranslationLanguage(value: unknown): value is TranslationLanguage {
  return value === "si" || value === "ta";
}
