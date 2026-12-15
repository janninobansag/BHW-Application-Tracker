import test from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { strFromU8, unzipSync } from "fflate";
import { firstHouseholdValidationIssue, parseHouseholdProfile } from "../src/household-profile.ts";
import { makeHouseholdProfilePdf } from "../src/household-print.ts";
import { householdProfileReport } from "../src/household-profile-report.ts";
import { makeHouseholdProfileWorkbook } from "../src/household-profile-workbook.ts";
import { isHouseholdPhoneInput, localHouseholdPhone } from "../../public/household-phone.js";

const sampleMember = () => ({
  id: "member-1", surname: "Sample", firstName: "Child", middleName: "A", relationship: "Head", sex: "F", birthday: "2020-02-29",
  heightCm: "120.5", weightKg: "24", birthPlace: "Minglanilla", classifications: ["AB", "AB", "AB", "AB"],
  religion: "", civilStatus: "", education: "", nipStatus: "", covidStatus: "", profileRemarks: "",
  alcoholRemarks: "", smokingRemarks: "",
  drinksAlcohol: false, smokes: false, occupation: "",
  philhealthId: "", membershipType: "", nutritionStatus: "", sexuallyActive: "na", lastMenstrualPeriod: "",
  familyPlanningMethod: "", cancer: "no", mentalHealth: "no", hypertension: "no", diabetes: "no", tbDots: "no", healthRemarks: "",
});
const sample = () => ({
  barangayId: "barangay-1", purokId: "purok-1", sitioId: "", householdNumber: "Block 1 Lot 1",
  respondent: { surname: "Sample", firstName: "Person", middleName: "" }, respondentRelationship: "Head", visits: ["2026-01-10", "", "", ""],
  nhts: "non-nhts", indigenous: "non-ip", tribe: "", headPhilhealth: "yes", headPhilhealthId: "123", headPhilhealthCategory: "V",
  income: "C", renter: "no", renterMonths: "", waterSource: "level-3", waterSourceOther: "", toiletType: "A", wasteMethod: "D",
  blindDrainage: "no", hazards: ["flood"], hazardOther: "", interviewedBy: "Test worker", reviewedBy: "", encodedBy: "", dateEncoded: "",
  members: [sampleMember()],
});

test("household profile validates location, member details, dates, and measurements", () => {
  const input = sample();
  assert.deepEqual(parseHouseholdProfile(input), input);
  assert.equal(parseHouseholdProfile({ ...input, purokId: "" }), null);
  assert.equal(parseHouseholdProfile({ ...input, visits: ["2026-02-30", "", "", ""] }), null);
  assert.equal(parseHouseholdProfile({ ...input, members: [{ ...sampleMember(), birthday: "2021-02-29" }] }), null);
  assert.equal(parseHouseholdProfile({ ...input, members: [{ ...sampleMember(), weightKg: "24kg" }] }), null);
  assert.equal(parseHouseholdProfile({ ...input, members: Array.from({ length: 11 }, (_, index) => ({ ...sampleMember(), id: `member-${index}` })) }), null);
});

test("household validation identifies the field and member that need correction", () => {
  assert.equal(firstHouseholdValidationIssue(sample()), null);
  assert.deepEqual(firstHouseholdValidationIssue({ ...sample(), respondent: { ...sample().respondent, surname: "" } }), { path: "respondent.surname", message: "Enter the respondent's surname." });
  assert.deepEqual(firstHouseholdValidationIssue({ ...sample(), renter: "yes", renterMonths: "10 years" }), { path: "renterMonths", message: "Enter months as a whole number from 0 to 1200." });
  assert.equal(firstHouseholdValidationIssue({ ...sample(), renter: "no", renterMonths: "10 years" }), null);
  assert.equal(firstHouseholdValidationIssue({ ...sample(), renter: "no", renterMonths: "x".repeat(40), waterSourceOther: "x".repeat(120), hazardOther: "x".repeat(120) }), null);
  assert.deepEqual(firstHouseholdValidationIssue({ ...sample(), members: [{ ...sampleMember(), heightCm: "5 ft" }] }), { path: "members.0.heightCm", message: "Enter a number above 0 and up to 300, with at most two decimal places." });
});

test("household head phone is optional and preserves exactly eleven digits", () => {
  const input = sample();
  assert.equal(parseHouseholdProfile(input).headPhone, undefined);
  assert.equal(parseHouseholdProfile({ ...input, headPhone: "" }).headPhone, "");
  assert.equal(parseHouseholdProfile({ ...input, headPhone: "09123456789" }).headPhone, "09123456789");
  assert.equal(isHouseholdPhoneInput("0912"), true);
  assert.equal(isHouseholdPhoneInput("091234567890"), false);
  assert.equal(isHouseholdPhoneInput("0912-345"), false);
  assert.equal(localHouseholdPhone("+639123456789"), "09123456789");
  for (const headPhone of ["   ", "0912345678", "091234567890", "+639123456789", "0912-345-6789", "0912345678a", 9123456789]) {
    assert.equal(firstHouseholdValidationIssue({ ...input, headPhone }).path, "headPhone");
  }
});

test("household printout has two landscape long-bond pages", async () => {
  const profile = { ...sample(), id: "sample-id", created_by: "worker-id", created_at: "2026-01-10T00:00:00Z", updated_at: "2026-01-10T00:00:00Z", barangay_name: "Sample Barangay", purok_name: "Sample Purok", sitio_name: "" };
  const bytes = await makeHouseholdProfilePdf(profile);
  const document = await PDFDocument.load(bytes);
  assert.equal(document.getPageCount(), 2);
  assert.equal(document.getTitle(), "Household Profile");
  for (const page of document.getPages()) assert.deepEqual(page.getSize(), { width: 1008, height: 612 });
});

test("household checkboxes and typed occupations validate older and newer records", () => {
  const legacyMember = sampleMember();
  for (const key of ["drinksAlcohol", "smokes", "occupation"]) delete legacyMember[key];
  const legacy = parseHouseholdProfile({ ...sample(), members: [{ ...legacyMember, hasOccupation: true, smokingRemarks: "Former smoker" }] });
  assert.equal(legacy.members[0].drinksAlcohol, false);
  assert.equal(legacy.members[0].smokes, false);
  assert.equal(legacy.members[0].occupation, "");
  assert.equal(legacy.members[0].hasOccupation, true);
  assert.equal(legacy.members[0].smokingRemarks, "Former smoker");
  const input = { ...sample(), members: [{ ...legacyMember, drinksAlcohol: false, smokes: true, occupation: "  Day care teacher  " }] };
  const parsed = parseHouseholdProfile(input);
  assert.equal(parsed.members[0].drinksAlcohol, false);
  assert.equal(parsed.members[0].smokes, true);
  assert.equal(parsed.members[0].occupation, "Day care teacher");
  assert.equal(parsed.members[0].hasOccupation, undefined);
  assert.deepEqual(firstHouseholdValidationIssue({ ...input, members: [{ ...input.members[0], smokes: "true" }] }), {
    path: "members.0.smokes", message: "Use a checked or unchecked value.",
  });
  assert.deepEqual(firstHouseholdValidationIssue({ ...input, members: [{ ...input.members[0], occupation: "x".repeat(81) }] }), {
    path: "members.0.occupation", message: "Enter up to 80 characters.",
  });
});

test("household exports show typed occupation and omit the Other Remarks column", async () => {
  const profile = {
    ...sample(),
    members: [
      { ...sampleMember(), smokes: true, occupation: "=1+1 & sample", profileRemarks: "Private sample note" },
      { ...sampleMember(), id: "member-2", drinksAlcohol: true, hasOccupation: true },
    ],
  };
  const [page, otherPage] = householdProfileReport(profile);
  assert.equal(page.remarksHeader, "REMARKS");
  assert.deepEqual(page.columns.slice(-2).map(([label]) => label), ["Alcohol", "Smoking"]);
  assert.deepEqual(page.rows[0].slice(-2), [false, true]);
  assert.deepEqual(page.rows[1].slice(-2), [true, false]);
  assert.equal(otherPage.rows[0].at(-1), "=1+1 & sample");
  assert.equal(otherPage.rows[1].at(-1), "");
  assert.equal(otherPage.columns.at(-1)[0], "OCCUPATION");
  for (const report of [page, otherPage]) assert.equal(report.columns.reduce((sum, [, width]) => sum + width, 0), 960);
  const workbook = unzipSync(makeHouseholdProfileWorkbook(profile));
  const first = strFromU8(workbook["xl/worksheets/sheet1.xml"]);
  const second = strFromU8(workbook["xl/worksheets/sheet2.xml"]);
  assert.match(first, /<mergeCell ref="S11:T11"\/>/);
  assert.match(first, /r="S12"[^>]*><is><t[^>]*>Alcohol</);
  assert.match(first, /r="T12"[^>]*><is><t[^>]*>Smoking</);
  assert.match(first, /<c r="S13" s="6"\/>/);
  assert.match(first, /r="T13" t="inlineStr"[^>]*><is><t[^>]*>✓</);
  assert.match(first, /r="S14" t="inlineStr"[^>]*><is><t[^>]*>✓</);
  assert.match(first, /<c r="T14" s="6"\/>/);
  assert.match(second, /r="O10" t="inlineStr"[^>]*><is><t[^>]*>=1\+1 &amp; sample</);
  assert.match(second, /<c r="O11" s="6"\/>/);
  assert.doesNotMatch(second, /OTHER REMARKS|Private sample note/);
  assert.equal((await PDFDocument.load(await makeHouseholdProfilePdf(profile))).getPageCount(), 2);
});
