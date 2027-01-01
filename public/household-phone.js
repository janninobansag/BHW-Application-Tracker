export const householdPhoneError = "Enter exactly 11 digits, for example 09123456789.";

export function isHouseholdPhoneInput(value) {
  return value.length <= 11 && !/[^0-9]/.test(value);
}

export function normalizeHouseholdPhone(value) {
  if (value === "") return "";
  return typeof value === "string" && value.length === 11 && isHouseholdPhoneInput(value) ? value : null;
}

export function localHouseholdPhone(value) {
  // Convert numbers saved in international format by the earlier form.
  const international = typeof value === "string" && /^\+63\d{10}$/.test(value);
  return normalizeHouseholdPhone(international ? `0${value.slice(3)}` : value);
}
