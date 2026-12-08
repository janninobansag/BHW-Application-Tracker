import test from "node:test";
import assert from "node:assert/strict";
import { ageClassification, ageLabel, effectiveClassification, quarterClassificationDate } from "../public/household-classification.js";
import { buildHouseholdSummary } from "../public/household-summary.js";

test("age classifications change on the correct birthdays", () => {
  assert.equal(ageClassification("2026-01-01", "2026-01-29"), "N");
  assert.equal(ageClassification("2026-01-01", "2026-01-30"), "I");
  assert.equal(ageClassification("2025-01-01", "2026-01-01"), "U");
  assert.equal(ageClassification("2016-12-09", "2026-12-08"), "S");
  assert.equal(ageClassification("2016-12-09", "2026-12-09"), "A");
  assert.equal(ageClassification("1966-12-09", "2026-12-08"), "AB");
  assert.equal(ageClassification("1966-12-09", "2026-12-09"), "SC");
  assert.equal(ageClassification("2026-12-09", "2026-12-08"), "");
});

test("birthday age readout uses days, months, and years", () => {
  assert.equal(ageLabel("1978-05-07", "2026-12-08"), "48 years");
  assert.equal(ageLabel("2026-12-07", "2026-12-08"), "1 day");
  assert.equal(ageLabel("2026-11-08", "2026-12-08"), "1 month");
  assert.equal(ageLabel("2022-01-08", "2026-12-08"), "4 yr 11 mo");
  assert.equal(ageLabel("2026-12-09", "2026-12-08"), "");
});

test("current quarter advances automatically while past visits keep their age", () => {
  const visits = ["2026-02-01", "", "", "2026-11-20"];
  const member = { birthday: "1966-12-09", sex: "M" };
  assert.equal(quarterClassificationDate(visits, 0, "2026-12-09"), "2026-02-01");
  assert.equal(quarterClassificationDate(visits, 3, "2026-12-08"), "2026-12-08");
  assert.equal(quarterClassificationDate(visits, 3, "2026-12-09"), "2026-12-09");
  assert.equal(effectiveClassification(member, "AB PWD", "2026-12-08"), "AB PWD");
  assert.equal(effectiveClassification(member, "AB PWD", "2026-12-09"), "SC PWD");
  assert.equal(effectiveClassification(member, "AB", visits[0]), "AB");
});

test("WRA follows the 10–49 range and keeps health classifications editable", () => {
  const member = { birthday: "2016-12-09", sex: "F" };
  assert.equal(effectiveClassification(member, "S", "2026-12-08"), "S");
  assert.equal(effectiveClassification(member, "S", "2026-12-09"), "A WRA");
  assert.equal(effectiveClassification(member, "A PP", "2026-12-09"), "A PP");
  assert.equal(effectiveClassification({ ...member, sex: "M" }, "A WRA", "2026-12-09"), "A");
  assert.equal(effectiveClassification({ birthday: "1976-12-09", sex: "F" }, "AB WRA", "2026-12-09"), "AB");
});

test("summary classification changes without rewriting saved household data", () => {
  const member = { id: "one", surname: "Sample", firstName: "Person", birthday: "1966-12-09", sex: "M", classifications: ["AB", "", "", "AB"] };
  const profile = { id: "one", barangayId: "b", purokId: "p", sitioId: "", visits: ["2026-02-01", "", "", "2026-11-20"], members: [member] };
  const value = (today, quarter) => buildHouseholdSummary([profile], { barangayId: "b", year: "2026", quarter, today }).sections.find((section) => section.title === "10. Age and risk classification").items.find((item) => item.label.startsWith("SC")).value;
  assert.equal(value("2026-12-08", "3"), 0);
  assert.equal(value("2026-12-09", "3"), 1);
  assert.equal(value("2026-12-09", "0"), 0);
  const fourthQuarter = buildHouseholdSummary([profile], { barangayId: "b", year: "2026", quarter: "3", today: "2026-12-09" });
  assert.equal(fourthQuarter.sections.find((section) => section.title === "15. Age").items.find((item) => item.label === "60 years and above · Male").value, 1);
  assert.equal(member.classifications[3], "AB");
});
