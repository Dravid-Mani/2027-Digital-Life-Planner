export function formatCurrency(
  amount: number | string | null | undefined,
  currencyCode = 'INR',
  locale = 'en-IN',
): string {
  const num = Number(amount ?? 0);
  const safeNum = Number.isFinite(num) ? num : 0;
  try {
    return new Intl.NumberFormat(locale || 'en-IN', {
      style: 'currency',
      currency: currencyCode || 'INR',
      maximumFractionDigits: 2,
    }).format(safeNum);
  } catch {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(safeNum);
  }
}

export function formatCompactNumber(value: number, locale = 'en-IN'): string {
  return new Intl.NumberFormat(locale || 'en-IN').format(value);
}
