import { prisma } from "@/lib/prisma";
export const defaults = {
  lotus: {
    title: "Nature’s Comfort for Your Health",
    description:
      "Enjoy a cup of herbal lotus tea as part of your daily tea routine.",
    conditions: "Subject to stock availability.",
  },
  bundle: {
    title: "Wellness Bundle — Coming Soon",
    description:
      "Discover our Beetroot and Carrot capsule bundle, a convenient combination for your daily wellness routine.",
    conditions:
      "Coming soon. Not available for purchase yet. Future offers are subject to stock, the stated promotional period and delivery charges. Offers cannot be combined unless stated.",
  },
};
export async function promotion(id: keyof typeof defaults) {
  return (
    (await prisma.storePromotion.findUnique({ where: { id } })) ?? defaults[id]
  );
}
