export const ageClassificationCodes: string[];
export const automaticClassificationCodes: string[];
export function todayInManila(): string;
export function ageClassification(birthday: string, asOf: string): string;
export function ageLabel(birthday: string, asOf: string): string;
export function quarterClassificationDate(visits: string[], quarter: number, today: string): string;
export function effectiveClassification(member: { birthday: string; sex: string }, stored: string, asOf: string): string;
