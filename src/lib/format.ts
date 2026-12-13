// Prices are KM with two decimals and a comma, e.g. "20,00 KM".
export function formatKm(amount: number): string {
  return `${amount.toFixed(2).replace('.', ',')} KM`;
}
