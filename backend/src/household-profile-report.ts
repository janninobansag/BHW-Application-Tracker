import type { HouseholdProfile } from "./household-profile.js";
import { effectiveClassification, quarterClassificationDate, todayInManila } from "../../public/household-classification.js";

type ProfileField = [label: string, value: string, width: number];
type ProfileColumn = [label: string, width: number];
type ProfileCell = string | boolean;

export type ProfileReportPage = {
  title: string;
  details: ProfileField[][];
  columns: ProfileColumn[];
  rows: ProfileCell[][];
  notes: string[];
  remarksHeader?: string;
};

export const PROFILE_REPORT_LOCATION = "REPUBLIC OF THE PHILIPPINES  |  PROVINCE OF CEBU  |  MUNICIPALITY OF MINGLANILLA";
export const PROFILE_REPORT_MEMBER_ROWS = 10;
export const PROFILE_CHECK_MARK = "✓";

const isoDate = (value: string) => value ? `${value.slice(5, 7)}/${value.slice(8, 10)}/${value.slice(0, 4)}` : "";
const fullName = (member: { surname: string; firstName: string; middleName: string }) => `${member.surname}, ${member.firstName}${member.middleName ? ` ${member.middleName}` : ""}`;

function age(birthday: string, reference: string) {
  if (!birthday) return "";
  const [y, m, d] = reference.split("-").map(Number);
  const [by, bm, bd] = birthday.split("-").map(Number);
  return String(y - by - (m < bm || (m === bm && d < bd) ? 1 : 0));
}

export function householdProfileReport(profile: HouseholdProfile): ProfileReportPage[] {
  const today = todayInManila();
  const quarterDates = profile.visits.map((_, index) => quarterClassificationDate(profile.visits, index, today));
  const location = [profile.barangay_name ?? "", profile.purok_name ?? "", profile.sitio_name ?? ""];
  const community = location.slice(1).filter(Boolean).join(" / ");
  const respondent = fullName(profile.respondent);
  const visits = profile.visits.map(isoDate);
  const interview = `Interviewed by: ${profile.interviewedBy}`;
  return [{
    title: "FORM 1. HOUSEHOLD PROFILE VERSION 2",
    details: [
      [["BARANGAY", location[0], 240], ["PUROK / SITIO", community, 240], ["HOUSEHOLD NUMBER", profile.householdNumber, 240], ["FAMILY MONTHLY INCOME", profile.income, 240]],
      ["FIRST", "SECOND", "THIRD", "FOURTH"].map((label, index) => [`${label} QUARTER - DATE OF VISIT`, visits[index], 240]),
      [
        ["NAME OF RESPONDENT", respondent, 384],
        ["NHTS HOUSEHOLD", profile.nhts, 144],
        ["INDIGENOUS / TRIBE", [profile.indigenous, profile.tribe].filter(Boolean).join(" - "), 120],
        ["HH HEAD PHILHEALTH REGISTERED / ID / CATEGORY", [profile.headPhilhealth, profile.headPhilhealthId, profile.headPhilhealthCategory].filter(Boolean).join("  "), 312],
      ],
    ],
    columns: [
      ["NO.", 25], ["HOUSEHOLD MEMBER", 159], ["RELATION", 53], ["SEX", 27], ["AGE", 27], ["HT cm", 36], ["WT kg", 36], ["BIRTHDAY", 65], ["BIRTH PLACE", 78],
      ["Q1", 29], ["Q2", 29], ["Q3", 29], ["Q4", 29], ["RELIGION", 38], ["CIVIL", 38], ["EDUCATION", 43], ["NIP", 42], ["COVID", 45], ["Alcohol", 66], ["Smoking", 66],
    ],
    rows: profile.members.map((member, index) => [
      `${index + 1}.`, fullName(member), member.relationship, member.sex, age(member.birthday, today), member.heightCm, member.weightKg, isoDate(member.birthday),
      member.birthPlace, ...member.classifications.map((stored, quarter) => effectiveClassification(member, stored, quarterDates[quarter])),
      member.religion, member.civilStatus, member.education, member.nipStatus, member.covidStatus, member.drinksAlcohol === true, member.smokes === true,
    ]),
    notes: [
      "Classification by age / health / risk group: enter the applicable code for each quarter. Relationship: head, spouse, son, daughter, or other.",
      "NHTS: 4Ps, non-4Ps, or non-NHTS. Family income categories A-G or refused. Dates use MM/DD/YYYY.",
      interview,
    ],
    remarksHeader: "REMARKS",
  }, {
    title: "HARMONIZED FAMILY / HOUSEHOLD PROFILE",
    details: [
      [
        ["BARANGAY / PUROK / SITIO", location.filter(Boolean).join(" / "), 240],
        ["HOUSEHOLD NUMBER", profile.householdNumber, 190],
        ["RESPONDENT / RELATION TO HEAD", [respondent, profile.respondentRelationship].filter(Boolean).join(" / "), 300],
        ["QUARTERLY VISITS", visits.filter(Boolean).join(" / "), 230],
      ],
      [
        ["RENTER / MONTHS", `${profile.renter} ${profile.renterMonths}`.trim(), 160],
        ["WATER SOURCE", `${profile.waterSource} ${profile.waterSourceOther}`.trim(), 160],
        ["TOILET TYPE", profile.toiletType, 160],
        ["WASTE METHOD", profile.wasteMethod, 160],
        ["BLIND DRAINAGE", profile.blindDrainage, 160],
        ["HAZARDOUS AREA", `${profile.hazards.join(", ")} ${profile.hazardOther}`.trim(), 160],
      ],
    ],
    columns: [
      ["NO.", 23], ["HOUSEHOLD MEMBER", 155], ["PHILHEALTH ID", 70], ["MEMBERSHIP", 59], ["NUTRITION", 49], ["SEXUALLY ACTIVE", 48], ["LAST MENSES", 56],
      ["FAMILY PLANNING", 63], ["CANCER", 43], ["MENTAL HEALTH", 43], ["HYPERTENSION", 43], ["DIABETES", 43], ["TB-DOTS", 43],
      ["HEALTH REMARKS", 108], ["OCCUPATION", 114],
    ],
    rows: profile.members.map((member, index) => [
      `${index + 1}.`, fullName(member), member.philhealthId, member.membershipType, member.nutritionStatus,
      member.sexuallyActive, isoDate(member.lastMenstrualPeriod), member.familyPlanningMethod,
      member.cancer, member.mentalHealth, member.hypertension, member.diabetes, member.tbDots, member.healthRemarks, member.occupation ?? "",
    ]),
    notes: [
      "PhilHealth membership and nutrition status apply to each listed member. Use yes / no / N/A for health conditions where appropriate.",
      `${interview}     Reviewed by: ${profile.reviewedBy}`,
      `Encoded by: ${profile.encodedBy}     Date encoded: ${isoDate(profile.dateEncoded)}`,
    ],
  }];
}
