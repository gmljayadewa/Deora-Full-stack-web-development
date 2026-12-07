// Startup inventory policy for manual stock entry; sales and returns remain accurate.
export const MAX_MANUAL_STOCK = 1_000_000;
export const LOW_STOCK_THRESHOLD = 5;
export function isValidManualStock(quantity: number): boolean {
  return Number.isSafeInteger(quantity) && quantity >= 0 && quantity <= MAX_MANUAL_STOCK;
}
export function isLowStock(quantity: number): boolean {
  return quantity > 0 && quantity < LOW_STOCK_THRESHOLD;
}
