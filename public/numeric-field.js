export function isAllowedNumericInput(value, mode = "decimal") {
  return mode === "numeric" ? /^\d{0,3}$/.test(value) : /^(?:\d{0,3}(?:\.\d{0,2})?|\.\d{1,2})$/.test(value);
}
