export const ageClassificationCodes = ["N", "I", "U", "S", "A", "AB", "SC"];
export const automaticClassificationCodes = [...ageClassificationCodes, "WRA"];

export function todayInManila() {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const value = (type) => parts.find((part) => part.type === type)?.value || "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

const validDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false;
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
};

export function ageClassification(birthday, asOf) {
  if (!validDate(birthday) || !validDate(asOf) || birthday > asOf) return "";
  const [year, month, day] = birthday.split("-").map(Number);
  const [endYear, endMonth, endDay] = asOf.split("-").map(Number);
  const days = (Date.UTC(endYear, endMonth - 1, endDay) - Date.UTC(year, month - 1, day)) / 86400000;
  const years = endYear - year - (endMonth < month || endMonth === month && endDay < day ? 1 : 0);
  if (days <= 28) return "N";
  if (years < 1) return "I";
  if (years < 5) return "U";
  if (years < 10) return "S";
  if (years < 20) return "A";
  if (years < 60) return "AB";
  return "SC";
}

export function ageLabel(birthday, asOf) {
  if (!validDate(birthday) || !validDate(asOf) || birthday > asOf) return "";
  const [year, month, day] = birthday.split("-").map(Number);
  const [endYear, endMonth, endDay] = asOf.split("-").map(Number);
  const months = (endYear - year) * 12 + endMonth - month - (endDay < day ? 1 : 0);
  if (months < 1) {
    const days = (Date.UTC(endYear, endMonth - 1, endDay) - Date.UTC(year, month - 1, day)) / 86400000;
    return `${days} ${days === 1 ? "day" : "days"}`;
  }
  if (months < 12) return `${months} ${months === 1 ? "month" : "months"}`;
  const years = Math.floor(months / 12);
  if (years >= 5 || months % 12 === 0) return `${years} ${years === 1 ? "year" : "years"}`;
  return `${years} yr ${months % 12} mo`;
}

export function quarterClassificationDate(visits, quarter, today) {
  const visit = visits?.[quarter] || "";
  if (!validDate(today)) return validDate(visit) ? visit : "";
  const currentQuarter = Math.floor((Number(today.slice(5, 7)) - 1) / 3);
  if (quarter === currentQuarter && (!visit || visit.slice(0, 4) === today.slice(0, 4))) return today;
  return validDate(visit) ? visit : "";
}

export function effectiveClassification(member, stored, asOf) {
  const ageCode = ageClassification(member.birthday, asOf);
  if (!ageCode) return stored || "";
  const manual = (stored || "").split(/\s+/).filter((code) => code && !automaticClassificationCodes.includes(code));
  const years = Number(asOf.slice(0, 4)) - Number(member.birthday.slice(0, 4)) - (asOf.slice(5) < member.birthday.slice(5) ? 1 : 0);
  const wra = member.sex === "F" && years >= 10 && years < 50 && !manual.some((code) => ["P", "AP", "PP"].includes(code));
  return [ageCode, ...manual, ...(wra ? ["WRA"] : [])].join(" ");
}
