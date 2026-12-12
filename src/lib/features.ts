// Keep PayHere card initiation disabled unless explicitly configured.
export const CARD_PAYMENTS_ENABLED =
  process.env.NEXT_PUBLIC_CARD_PAYMENTS_ENABLED === "true";
