/** Formats an amount in Singapore dollars, matching the checkout currency. */
export function formatCurrency(amount: number, digits = 2): string {
  return new Intl.NumberFormat("en-SG", {
    currency: "SGD",
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
    style: "currency",
  }).format(amount);
}
