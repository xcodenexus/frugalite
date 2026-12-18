const AMOUNT_PATTERN = /^(-?)(0|[1-9]\d{0,15})(?:\.(\d{1,2}))?$/;

export function toMinorUnits(value: string): bigint | null {
  const match = AMOUNT_PATTERN.exec(value.trim());
  if (!match) return null;
  const [, sign, whole, fractional = ""] = match;
  const minor = BigInt(whole) * 100n + BigInt(fractional.padEnd(2, "0"));
  return sign === "-" ? -minor : minor;
}

export function fromMinorUnits(value: bigint): string {
  const sign = value < 0n ? "-" : "";
  const absolute = value < 0n ? -value : value;
  return `${sign}${absolute / 100n}.${String(absolute % 100n).padStart(2, "0")}`;
}

export function normalizeAmount(value: string): string | null {
  const minor = toMinorUnits(value);
  return minor !== null && minor > 0n ? fromMinorUnits(minor) : null;
}

export function formatCurrency(value: string, currency = "NGN"): string {
  const minor = toMinorUnits(value);
  if (minor === null) return "—";
  const negative = minor < 0n;
  const absolute = negative ? -minor : minor;
  const major = absolute / 100n;
  const cents = absolute % 100n;
  const majorLabel = new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(major);
  const sign = negative ? "-" : "";
  return `${sign}${majorLabel}${cents === 0n ? "" : `.${String(cents).padStart(2, "0")}`}`;
}

export function formatPercentage(numerator: bigint, denominator: bigint): string {
  if (denominator <= 0n) return "0%";
  const roundedPercent = (numerator * 100n + denominator / 2n) / denominator;
  return `${roundedPercent.toString()}%`;
}

export function amountChange(current: string, previous: string): { amount: bigint; percent: number | null } {
  const currentValue = toMinorUnits(current) ?? 0n;
  const previousValue = toMinorUnits(previous) ?? 0n;
  if (previousValue <= 0n) return { amount: currentValue - previousValue, percent: null };
  const signed = currentValue - previousValue;
  const absolutePercent = Number((signed < 0n ? -signed : signed) * 10000n / previousValue) / 100;
  return { amount: signed, percent: signed < 0n ? -absolutePercent : absolutePercent };
}
