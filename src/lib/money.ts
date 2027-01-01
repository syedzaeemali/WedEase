export function formatMoney(amount: number): string {
  return `${amount < 0 ? "-" : ""}Rs. ${Math.abs(amount).toLocaleString("en-PK")}`;
}
