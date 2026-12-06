export function feetInchesToCm(feet, inches) {
  if (!/^\d$/.test(feet) || (inches !== "" && !/^(?:\d{1,2}(?:\.\d{1,2})?|\.\d{1,2})$/.test(inches))) return "";
  const inchValue = Number(inches || 0);
  const totalInches = Number(feet) * 12 + inchValue;
  if (inchValue >= 12 || totalInches <= 0 || totalInches * 2.54 > 300) return "";
  return String(Math.round(totalInches * 2.54 * 100) / 100);
}

export function cmToFeetInches(value) {
  const centimeters = Number(value);
  if (!Number.isFinite(centimeters) || centimeters <= 0 || centimeters > 300) return { feet: "", inches: "" };
  const totalInches = Math.round((centimeters / 2.54) * 100) / 100;
  let feet = Math.floor(totalInches / 12);
  let inches = Math.round((totalInches - feet * 12) * 100) / 100;
  if (inches >= 12) { feet += 1; inches = 0; }
  return { feet: String(feet), inches: String(inches) };
}
