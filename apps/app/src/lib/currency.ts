/** Formats an amount in Singapore dollars, matching the checkout currency. */
export function formatCurrency(amount: number, digits = 2, currency = "SGD"): string {
  return new Intl.NumberFormat("en-SG", {
    currency: currency.toUpperCase(),
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
    style: "currency",
  }).format(amount);
}
