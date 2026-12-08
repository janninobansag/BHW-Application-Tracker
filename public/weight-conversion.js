const KILOGRAMS_PER_POUND = 0.45359237;

export function lbsToKg(value) {
  if (!value || !/^(?:\d{0,3}(?:\.\d{0,2})?|\.\d{1,2})$/.test(value)) return "";
  const pounds = Number(value);
  if (!Number.isFinite(pounds)) return "";
  const kilograms = pounds * KILOGRAMS_PER_POUND;
  if (kilograms <= 0 || kilograms > 300) return "";
  return String(Math.round(kilograms * 100) / 100);
}

export function kgToLbs(value) {
  const kilograms = Number(value);
  if (!value || !Number.isFinite(kilograms) || kilograms <= 0 || kilograms > 300) return "";
  return String(Math.round((kilograms / KILOGRAMS_PER_POUND) * 100) / 100);
}
