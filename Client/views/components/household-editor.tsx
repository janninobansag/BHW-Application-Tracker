"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { AppUser, Barangay, HouseholdInput, HouseholdMember, HouseholdProfile, Purok, Sitio } from "@/Data/entities";
import { prepareWorkerWorkspace, queueWorkerHousehold, readWorkerContents, syncWorkerChanges } from "@/public/worker-offline-store.js";
import { classificationOptions, civilStatusOptions, covidOptions, educationOptions, familyPlanningOptions, incomeOptions, membershipOptions, nipOptions, nutritionOptions, relationshipOptions, religionOptions } from "@/public/household-options.js";
import { ageLabel, automaticClassificationCodes, effectiveClassification, quarterClassificationDate } from "@/public/household-classification.js";
import { cmToFeetInches, feetInchesToCm } from "@/public/height-conversion.js";
import { isAllowedNumericInput } from "@/public/numeric-field.js";
import { kgToLbs, lbsToKg } from "@/public/weight-conversion.js";
import { householdPhoneError, isHouseholdPhoneInput, localHouseholdPhone, normalizeHouseholdPhone } from "@/public/household-phone.js";
import { firstHouseholdValidationIssue, type HouseholdValidationIssue } from "@/backend/src/household-profile";

const blankMember = (): HouseholdMember => ({
  id: crypto.randomUUID(), surname: "", firstName: "", middleName: "", relationship: "", sex: "M", birthday: "",
  heightCm: "", weightKg: "", birthPlace: "", classifications: ["", "", "", ""],
  religion: "", civilStatus: "", education: "", nipStatus: "", covidStatus: "", profileRemarks: "", drinksAlcohol: false, smokes: false, occupation: "",
  philhealthId: "", membershipType: "", nutritionStatus: "", sexuallyActive: "", lastMenstrualPeriod: "",
  familyPlanningMethod: "", cancer: "", mentalHealth: "", hypertension: "", diabetes: "", tbDots: "", healthRemarks: "",
});
const blankProfile = (): HouseholdInput => ({
  barangayId: "", purokId: "", sitioId: "", householdNumber: "", respondent: { surname: "", firstName: "", middleName: "" }, respondentRelationship: "",
  visits: ["", "", "", ""], nhts: "", indigenous: "", tribe: "", headPhilhealth: "", headPhilhealthId: "", headPhilhealthCategory: "",
  income: "", renter: "", renterMonths: "", waterSource: "", waterSourceOther: "", toiletType: "", wasteMethod: "",
  blindDrainage: "", hazards: [], hazardOther: "", interviewedBy: "", reviewedBy: "", encodedBy: "", dateEncoded: "", members: [blankMember()],
});
const yesNo = [["", "Select"], ["yes", "Yes"], ["no", "No"]];
const yesNoNa = [...yesNo, ["na", "N/A"]];
const quarters = ["First quarter", "Second quarter", "Third quarter", "Fourth quarter"];
const todayInManila = () => { const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()); const value = (type: string) => parts.find((part) => part.type === type)?.value ?? ""; return `${value("year")}-${value("month")}-${value("day")}`; };
const MemberIndexContext = createContext<number | null>(null);
const IssueContext = createContext<{ issue: HouseholdValidationIssue | null; clear: () => void }>({ issue: null, clear: () => {} });
const profileFieldNames: Record<string, string> = {
  Barangay: "barangayId", Purok: "purokId", Sitio: "sitioId", "Household number / address": "householdNumber", "Monthly income group": "income",
  "Respondent surname": "respondent.surname", "First name": "respondent.firstName", "Middle name": "respondent.middleName", "Relationship to household head": "respondentRelationship",
  "Household head’s phone number": "headPhone",
  "NHTS household": "nhts", "Indigenous household": "indigenous", Tribe: "tribe", "HH head PhilHealth registered": "headPhilhealth", "PhilHealth ID": "headPhilhealthId", "PhilHealth category": "headPhilhealthCategory",
  Renter: "renter", "Months renting": "renterMonths", "Water source": "waterSource", "Other water source": "waterSourceOther", "Toilet type": "toiletType", "Waste disposal": "wasteMethod", "Blind drainage": "blindDrainage", "Other hazard": "hazardOther",
  "Interviewed by": "interviewedBy", "Reviewed by": "reviewedBy", "Encoded by": "encodedBy", "Date encoded": "dateEncoded",
};
const memberFieldNames: Record<string, string> = {
  Surname: "surname", "First name": "firstName", "Middle name": "middleName", "Relationship to head": "relationship", "Specify relationship": "relationship", Sex: "sex", Birthday: "birthday", "Height (cm)": "heightCm", "Weight (kg)": "weightKg", "Birth place": "birthPlace",
  Religion: "religion", "Specify religion": "religion", "Civil status": "civilStatus", Education: "education", "NIP vaccination": "nipStatus", "COVID vaccination": "covidStatus",
  Alcohol: "drinksAlcohol", Smoking: "smokes", Occupation: "occupation",
  "PhilHealth ID": "philhealthId", "Membership type": "membershipType", "Nutrition status (0-59 months)": "nutritionStatus", "Sexually active": "sexuallyActive", "Last menstrual period": "lastMenstrualPeriod", "Family planning method": "familyPlanningMethod", Cancer: "cancer", "Mental health condition": "mentalHealth", Hypertension: "hypertension", Diabetes: "diabetes", "TB-DOTS": "tbDots", "Health remarks": "healthRemarks",
};
function fieldPath(label: string, memberIndex: number | null): string | null {
  if (memberIndex !== null) {
    const quarter = quarters.findIndex((name) => label === `${name} classification`);
    return quarter >= 0 ? `members.${memberIndex}.classifications.${quarter}` : memberFieldNames[label] ? `members.${memberIndex}.${memberFieldNames[label]}` : null;
  }
  const quarter = quarters.indexOf(label);
  return quarter >= 0 ? `visits.${quarter}` : profileFieldNames[label] ?? (label === "Specify relationship" ? "respondentRelationship" : null);
}

function Field({ label, value, onChange, required, attempted = false, hint, type = "text", inputMode, maxLength }: { label: string; value: string; onChange: (value: string) => void; required?: boolean; attempted?: boolean; hint?: string; type?: string; inputMode?: "numeric" | "decimal"; maxLength?: number }) {
  const id = useId();
  const memberIndex = useContext(MemberIndexContext);
  const { issue, clear } = useContext(IssueContext);
  const flagged = issue?.path === fieldPath(label, memberIndex);
  const missing = Boolean(required && attempted && !value.trim());
  const isPhone = type === "tel";
  const updateValue = (next: string) => {
    if (isPhone ? !isHouseholdPhoneInput(next) : !isAllowedNumericInput(next, inputMode)) return;
    if (flagged) clear();
    onChange(next);
  };
  return <div className="household-field"><label htmlFor={id}>{label}{(required || flagged) && <span className={`household-required-mark${missing || flagged ? " is-missing" : ""}`} aria-hidden="true"> *</span>}</label><input id={id} type={type} autoComplete={isPhone ? "off" : undefined} value={value} onChange={(event) => updateValue(event.target.value)} required={required} inputMode={isPhone ? "numeric" : inputMode} maxLength={maxLength ?? (inputMode === "numeric" ? 4 : inputMode === "decimal" ? 6 : undefined)} aria-invalid={missing || flagged} data-required-missing={missing || undefined} data-profile-issue={flagged || undefined} aria-describedby={[hint && `${id}-hint`, (missing || flagged) && `${id}-error`].filter(Boolean).join(" ") || undefined} />{hint && <small id={`${id}-hint`}>{hint}</small>}{(missing || flagged) && <small id={`${id}-error`} className="household-field-error">{flagged ? issue.message : `${label} is required.`}</small>}</div>;
}

function HeightField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const id = useId();
  const memberIndex = useContext(MemberIndexContext);
  const { issue, clear } = useContext(IssueContext);
  const flagged = issue?.path === fieldPath("Height (cm)", memberIndex);
  const [unit, setUnit] = useState<"cm" | "feet">("cm");
  const [feet, setFeet] = useState("");
  const [inches, setInches] = useState("");
  const changeUnit = (next: "cm" | "feet") => {
    if (next === "feet") { const parts = cmToFeetInches(value); setFeet(parts.feet); setInches(parts.inches); }
    setUnit(next);
  };
  const updateFeet = (nextFeet: string, nextInches: string) => {
    setFeet(nextFeet); setInches(nextInches);
    if (flagged) clear();
    onChange(feetInchesToCm(nextFeet, nextInches));
  };
  return <div className="household-field household-height-field">
    <label htmlFor={`${id}-unit`}>Height unit{flagged && <span className="household-required-mark is-missing" aria-hidden="true"> *</span>}</label>
    <select id={`${id}-unit`} value={unit} onChange={(event) => changeUnit(event.target.value as "cm" | "feet")}><option value="cm">Centimeters (cm)</option><option value="feet">Feet and inches</option></select>
    {unit === "cm" ? <label htmlFor={`${id}-cm`}>Height (cm)<input id={`${id}-cm`} type="text" inputMode="decimal" maxLength={6} value={value} onChange={(event) => { if (!isAllowedNumericInput(event.target.value, "decimal")) return; if (flagged) clear(); onChange(event.target.value); }} aria-invalid={flagged} data-profile-issue={flagged || undefined} aria-describedby={flagged ? `${id}-error` : undefined} /></label> : <><div className="household-height-parts"><label htmlFor={`${id}-feet`}>Feet<input id={`${id}-feet`} type="text" inputMode="numeric" maxLength={1} value={feet} onChange={(event) => { if (/^\d?$/.test(event.target.value)) updateFeet(event.target.value, inches); }} aria-invalid={flagged} data-profile-issue={flagged || undefined} aria-describedby={flagged ? `${id}-error` : undefined} /></label><label htmlFor={`${id}-inches`}>Inches<input id={`${id}-inches`} type="text" inputMode="decimal" maxLength={5} value={inches} onChange={(event) => { const next = event.target.value; if (/^(?:\d{0,2}(?:\.\d{0,2})?)?$/.test(next) && (next === "" || Number(next) < 12)) updateFeet(feet, next); }} /></label></div><small aria-live="polite">{value ? `Saved as ${value} cm` : "Enter feet and inches to convert to cm."}</small></>}
    {flagged && <small id={`${id}-error`} className="household-field-error">{issue?.message}</small>}
  </div>;
}

function WeightField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const id = useId();
  const memberIndex = useContext(MemberIndexContext);
  const { issue, clear } = useContext(IssueContext);
  const flagged = issue?.path === fieldPath("Weight (kg)", memberIndex);
  const [unit, setUnit] = useState<"kg" | "lbs">("kg");
  const [draft, setDraft] = useState(value);

  const changeUnit = (next: "kg" | "lbs") => {
    setDraft(next === "lbs" ? kgToLbs(value) : value);
    setUnit(next);
  };

  const updateWeight = (next: string) => {
    if (!isAllowedNumericInput(next, "decimal")) return;
    if (next && Number(next) > (unit === "kg" ? 300 : 661.38)) return;
    setDraft(next);
    if (flagged) clear();
    onChange(unit === "kg" ? next : lbsToKg(next) || (next && Number(next) === 0 ? "0" : ""));
  };

  return <div className="household-field household-measurement-field">
    <label htmlFor={`${id}-unit`}>Weight unit{flagged && <span className="household-required-mark is-missing" aria-hidden="true"> *</span>}</label>
    <select id={`${id}-unit`} value={unit} onChange={(event) => changeUnit(event.target.value as "kg" | "lbs")}><option value="kg">Kilograms (kg)</option><option value="lbs">Pounds (lbs)</option></select>
    <label className="household-measurement-value" htmlFor={`${id}-value`}>Weight ({unit})<input id={`${id}-value`} type="text" inputMode="decimal" maxLength={6} value={draft} onChange={(event) => updateWeight(event.target.value)} aria-invalid={flagged} data-profile-issue={flagged || undefined} aria-describedby={flagged ? `${id}-error` : undefined} /></label>
    {flagged && <small id={`${id}-error`} className="household-field-error">{issue?.message}</small>}
  </div>;
}

function SelectField({ label, value, onChange, options, required, attempted = false, disabled }: { label: string; value: string; onChange: (value: string) => void; options: string[][]; required?: boolean; attempted?: boolean; disabled?: boolean }) {
  const id = useId();
  const memberIndex = useContext(MemberIndexContext);
  const { issue, clear } = useContext(IssueContext);
  const flagged = issue?.path === fieldPath(label, memberIndex);
  const missing = Boolean(required && attempted && !value);
  const choices = value && !options.some(([key]) => key === value) ? [...options, [value, `Previously entered: ${value}`]] : options;
  return <div className="household-field"><label htmlFor={id}>{label}{(required || flagged) && <span className={`household-required-mark${missing || flagged ? " is-missing" : ""}`} aria-hidden="true"> *</span>}</label><select id={id} value={value} onChange={(event) => { if (flagged) clear(); onChange(event.target.value); }} required={required} disabled={disabled} aria-invalid={missing || flagged} data-required-missing={missing || undefined} data-profile-issue={flagged || undefined} aria-describedby={missing || flagged ? `${id}-error` : undefined}>{choices.map(([key, caption]) => <option key={key} value={key}>{caption}</option>)}</select>{(missing || flagged) && <small id={`${id}-error`} className="household-field-error">{flagged ? issue.message : `Select a ${label.toLowerCase()}.`}</small>}</div>;
}

function RelationshipField({ label, value, onChange, required, attempted }: { label: string; value: string; onChange: (value: string) => void; required?: boolean; attempted?: boolean }) {
  const known = relationshipOptions.slice(1, -1).some(([key]) => key === value);
  const other = value.startsWith("Other:") || Boolean(value && !known);
  const specified = value.startsWith("Other:") ? value.slice(6).trimStart() : other ? value : "";
  return <><SelectField label={label} value={other ? "other" : value} onChange={(next) => onChange(next === "other" ? "Other: " : next)} options={relationshipOptions} required={required} attempted={attempted} />{other && <Field label="Specify relationship" value={specified} onChange={(next) => onChange(`Other: ${next}`)} required attempted={attempted} maxLength={53} />}</>;
}

function ReligionField({ value, onChange, attempted }: { value: string; onChange: (value: string) => void; attempted: boolean }) {
  const other = value === "6" || value.startsWith("6:");
  return <><SelectField label="Religion" value={other ? "6" : value} onChange={(next) => onChange(next === "6" ? "6: " : next)} options={religionOptions} /><>{other && <Field label="Specify religion" value={value.startsWith("6:") ? value.slice(2).trimStart() : ""} onChange={(next) => onChange(`6: ${next}`)} required attempted={attempted} maxLength={77} />}</></>;
}

function ClassificationField({ label, value, asOf, onChange }: { label: string; value: string; asOf: string; onChange: (value: string) => void }) {
  const memberIndex = useContext(MemberIndexContext);
  const { issue, clear } = useContext(IssueContext);
  const flagged = issue?.path === fieldPath(label, memberIndex);
  const selected = value.split(/\s+/).filter(Boolean);
  const choices = [...classificationOptions, ...selected.filter((code) => !classificationOptions.some(([key]) => key === code)).map((code) => [code, `Previously entered: ${code}`])];
  return <div className="household-field household-classification"><span className="household-code-label">{label}{flagged && <span className="household-required-mark is-missing" aria-hidden="true"> *</span>}</span><details className="household-code-picker" data-profile-issue={flagged || undefined}><summary>{selected.length ? selected.join(" · ") : "Choose classifications"}</summary><div className="household-code-options">{choices.map(([code, caption]) => <label key={code}><input type="checkbox" checked={selected.includes(code)} disabled={automaticClassificationCodes.includes(code)} onChange={(event) => { if (flagged) clear(); onChange(event.target.checked ? [...selected, code].join(" ") : selected.filter((item) => item !== code).join(" ")); }} />{caption}</label>)}</div></details><small className={flagged ? "household-field-error" : undefined}>{flagged ? issue?.message : asOf ? `Age and WRA update automatically as of ${asOf}. Choose health and risk classifications here.` : "Add a visit date for this quarter to calculate age classifications. Health and risk classifications remain editable."}</small></div>;
}

function DateField({ label, value, onChange, required, attempted = false, ageAsOf }: { label: string; value: string; onChange: (value: string) => void; required?: boolean; attempted?: boolean; ageAsOf?: string }) {
  const id = useId();
  const memberIndex = useContext(MemberIndexContext);
  const { issue, clear } = useContext(IssueContext);
  const flagged = issue?.path === fieldPath(label, memberIndex);
  const calendarId = `${id}-calendar`;
  const isoToDisplay = (date: string) => date ? `${date.slice(5, 7)}/${date.slice(8, 10)}/${date.slice(0, 4)}` : "";
  const [draft, setDraft] = useState(isoToDisplay(value));
  const [blurred, setBlurred] = useState(false);
  const emitted = useRef(value);
  useEffect(() => { if (value !== emitted.current) { setDraft(isoToDisplay(value)); emitted.current = value; } }, [value]);
  function change(raw: string) {
    if (flagged) clear();
    const digits = raw.replace(/\D/g, "").slice(0, 8);
    const display = digits.length > 4 ? `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}` : digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
    setDraft(display);
    const iso = digits.length === 8 ? `${digits.slice(4)}-${digits.slice(0, 2)}-${digits.slice(2, 4)}` : "";
    const test = iso ? new Date(`${iso}T00:00:00Z`) : null;
    const next = test && !Number.isNaN(test.getTime()) && test.toISOString().slice(0, 10) === iso && iso <= todayInManila() ? iso : "";
    emitted.current = next;
    onChange(next);
  }
  const missing = Boolean(required && attempted && !value);
  const invalid = draft.length > 0 && !value;
  const showInvalid = invalid && (attempted || blurred);
  const title = <label htmlFor={id}>{label}{(required || flagged) && <span className={`household-required-mark${missing || flagged ? " is-missing" : ""}`} aria-hidden="true"> *</span>}</label>;
  const age = ageAsOf ? ageLabel(value, ageAsOf) : "";
  return <div className="household-field">{ageAsOf ? <div className="household-birthday-heading">{title}<output className="household-age" aria-live="polite">{age ? `Age: ${age}` : ""}</output></div> : title}<div className="household-date"><input id={id} type="text" inputMode="numeric" autoComplete="off" placeholder="MM/DD/YYYY" value={draft} onChange={(event) => change(event.target.value)} onBlur={() => setBlurred(true)} aria-invalid={missing || showInvalid || flagged} data-date-invalid={invalid || undefined} data-required-missing={missing || undefined} data-profile-issue={flagged || undefined} aria-describedby={`${id}-hint${missing || showInvalid || flagged ? ` ${id}-error` : ""}`} required={required} /><input id={calendarId} type="date" value={value} max={todayInManila()} onChange={(event) => { if (flagged) clear(); emitted.current = event.target.value; setDraft(isoToDisplay(event.target.value)); onChange(event.target.value); }} aria-label={`Choose ${label.toLowerCase()} from calendar`} /></div><small id={`${id}-hint`}>Type MM/DD/YYYY or use the calendar.</small>{(missing || showInvalid || flagged) && <small id={`${id}-error`} className="household-field-error">{flagged ? issue?.message : invalid ? "Enter a valid date as MM/DD/YYYY." : `${label} is required.`}</small>}</div>;
}

export function HouseholdEditor({ user, barangays, puroks, sitios, existing }: { user: AppUser; barangays: Barangay[]; puroks: Purok[]; sitios: Sitio[]; existing?: HouseholdProfile }) {
  const router = useRouter();
  const [profile, setProfile] = useState<HouseholdInput>(() => existing ? {
    ...existing,
    headPhone: localHouseholdPhone(existing.headPhone) ?? existing.headPhone,
    members: existing.members.map((member) => ({ ...member })),
  } : blankProfile());
  const [today, setToday] = useState(todayInManila);
  useEffect(() => { const timer = window.setInterval(() => setToday(todayInManila()), 60_000); return () => window.clearInterval(timer); }, []);
  const [step, setStep] = useState<1 | 2>(1);
  const [saving, setSaving] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [error, setError] = useState("");
  const [issue, setIssue] = useState<HouseholdValidationIssue | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const update = <K extends keyof HouseholdInput>(key: K, value: HouseholdInput[K]) => setProfile((current) => ({ ...current, [key]: value }));
  const updateMember = <K extends keyof HouseholdMember>(id: string, key: K, value: HouseholdMember[K]) => setProfile((current) => ({ ...current, members: current.members.map((member) => member.id === id ? { ...member, [key]: value } : member) }));
  const updateRespondent = (key: keyof HouseholdInput["respondent"], value: string) => update("respondent", { ...profile.respondent, [key]: value });
  const locationPuroks = puroks.filter((item) => item.barangay_id === profile.barangayId);
  const locationSitios = sitios.filter((item) => item.barangay_id === profile.barangayId);
  const memberValid = (member: HouseholdMember) => member.surname.trim() && member.firstName.trim() && member.relationship.trim() && member.relationship.trim() !== "Other:" && member.birthday;
  const firstStepIncomplete = () => !profile.barangayId || !profile.purokId || !profile.householdNumber.trim() || !profile.respondent.surname.trim() || !profile.respondent.firstName.trim() || profile.respondentRelationship.trim() === "Other:" || profile.members.some((member) => !memberValid(member) || member.religion.trim() === "6" || member.religion.trim() === "6:");

  function focusFirstIssue() {
    requestAnimationFrame(() => {
      const first = document.querySelector<HTMLElement>('.household-editor [data-required-missing="true"], .household-editor [data-date-invalid="true"]');
      if (!first) return;
      const section = first.closest("details");
      if (section) section.open = true;
      first.focus();
      first.scrollIntoView({ block: "center" });
    });
  }

  function showIssue(next: HouseholdValidationIssue) {
    const secondPageFields = /\.(?:philhealthId|membershipType|nutritionStatus|sexuallyActive|lastMenstrualPeriod|familyPlanningMethod|cancer|mentalHealth|hypertension|diabetes|tbDots|healthRemarks)$/.test(next.path);
    const page = next.path.startsWith("members.") ? (secondPageFields ? 2 : 1) : /^(?:renter|renterMonths|waterSource|waterSourceOther|toiletType|wasteMethod|blindDrainage|hazards|hazardOther|interviewedBy|reviewedBy|encodedBy|dateEncoded)$/.test(next.path) ? 2 : 1;
    setStep(page); setIssue(next); setAttempted(true); setError("");
    requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>('.household-editor [data-profile-issue="true"]');
      if (!target) return;
      const section = target.closest<HTMLDetailsElement>("details.household-member");
      if (section) section.open = true;
      const focusTarget = target.matches("details") ? target.querySelector<HTMLElement>("summary") : target;
      focusTarget?.focus();
      focusTarget?.scrollIntoView({ block: "center" });
    });
  }

  function goToStep(next: 1 | 2) {
    if (next === 2 && (document.querySelector('.household-editor [data-date-invalid="true"]') || firstStepIncomplete())) {
      setAttempted(true);
      setError("");
      focusFirstIssue();
      return;
    }
    if (next === 2 && normalizeHouseholdPhone(profile.headPhone ?? "") === null) {
      showIssue({ path: "headPhone", message: householdPhoneError });
      return;
    }
    setError(""); setAttempted(false); setStep(next);
    requestAnimationFrame(() => { headingRef.current?.focus(); headingRef.current?.scrollIntoView({ block: "start" }); });
  }

  async function save() {
    if (saving) return;
    if (firstStepIncomplete()) { setStep(1); setAttempted(true); setError(""); focusFirstIssue(); return; }
    if (document.querySelector('.household-editor [data-date-invalid="true"]')) { setAttempted(true); setError(""); focusFirstIssue(); return; }
    const validationIssue = firstHouseholdValidationIssue(profile);
    if (validationIssue) { showIssue(validationIssue); return; }
    setSaving(true); setError("");
    try {
      const householdId = existing?.id || crypto.randomUUID();
      const saveDirect = async () => {
        const response = await fetch("/api/backend/households", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...profile, id: householdId, expectedUpdatedAt: existing?.updated_at ?? null }) });
        const result = await response.json() as { message?: string; household?: HouseholdProfile; issue?: HouseholdValidationIssue };
        if (!response.ok) { if (result.issue) { showIssue(result.issue); return; } throw new Error(result.message || "Could not save the household."); }
        router.push("/worker-portfolio"); router.refresh();
      };
      if (user.role === "bhw") {
        try {
          if (navigator.onLine && !(await readWorkerContents("households"))) await prepareWorkerWorkspace(user.id);
          await queueWorkerHousehold(profile, householdId, existing?.updated_at);
        } catch (storageError) {
          if (!navigator.onLine) throw storageError;
          await saveDirect();
          return;
        }
        if (!navigator.onLine) { location.assign("/offline.html?view=portfolio"); return; }
        try {
          const copy = await syncWorkerChanges("households");
          if (copy?.pending.length) { location.assign("/offline.html?view=portfolio"); return; }
          router.push("/worker-portfolio"); router.refresh(); return;
        } catch { location.assign("/offline.html?view=portfolio"); return; }
      }
      await saveDirect();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save the household."); }
    finally { setSaving(false); }
  }

  return <IssueContext.Provider value={{ issue, clear: () => setIssue(null) }}><section className="panel household-editor" aria-labelledby="household-editor-heading">
    <nav className="household-steps" aria-label="Profile pages"><button type="button" onClick={() => goToStep(1)} aria-current={step === 1 ? "step" : undefined}><span>1</span> Household and members</button><button type="button" onClick={() => goToStep(2)} aria-current={step === 2 ? "step" : undefined}><span>2</span> Health and environment</button></nav>
    <h2 id="household-editor-heading" ref={headingRef} tabIndex={-1}>{step === 1 ? "Household details" : "Health and environment"}</h2>
    <p className="household-intro">{step === 1 ? "Record the visit dates, respondent, and up to ten household members." : "Complete the home conditions and health information for the same members."} <span className="household-required-note">Fields marked * are required.</span></p>
    {error && <p role="alert" className="household-error">{error}</p>}
    {step === 1 ? <div className="household-step-body">
      <fieldset className="household-section"><legend>Location and household</legend><div className="household-grid three">
        <SelectField label="Barangay" value={profile.barangayId} required attempted={attempted} onChange={(value) => setProfile((current) => ({ ...current, barangayId: value, purokId: "", sitioId: "" }))} options={[["", "Select a Barangay"], ...barangays.map((item) => [item.id, item.name])]} />
        <SelectField label="Purok" value={profile.purokId} required attempted={attempted} disabled={!profile.barangayId} onChange={(value) => update("purokId", value)} options={[["", "Select a Purok"], ...locationPuroks.map((item) => [item.id, item.name])]} />
        <SelectField label="Sitio" value={profile.sitioId} onChange={(value) => update("sitioId", value)} options={[["", "Not specified"], ...locationSitios.map((item) => [item.id, item.name])]} />
        <Field label="Household number / address" value={profile.householdNumber} onChange={(value) => update("householdNumber", value)} required attempted={attempted} maxLength={80} />
        <SelectField label="Monthly income group" value={profile.income} onChange={(value) => update("income", value)} options={incomeOptions} />
      </div></fieldset>
      <fieldset className="household-section"><legend>Quarterly visits</legend><div className="household-grid four">{quarters.map((label, index) => <DateField key={label} label={label} value={profile.visits[index]} onChange={(value) => update("visits", profile.visits.map((date, position) => position === index ? value : date) as HouseholdInput["visits"])} attempted={attempted} />)}</div></fieldset>
      <fieldset className="household-section"><legend>Respondent and household status</legend><div className="household-grid three">
        <Field label="Respondent surname" value={profile.respondent.surname} onChange={(value) => updateRespondent("surname", value)} required attempted={attempted} maxLength={100} />
        <Field label="First name" value={profile.respondent.firstName} onChange={(value) => updateRespondent("firstName", value)} required attempted={attempted} maxLength={100} />
        <Field label="Middle name" value={profile.respondent.middleName} onChange={(value) => updateRespondent("middleName", value)} maxLength={100} />
        <RelationshipField label="Relationship to household head" value={profile.respondentRelationship} onChange={(value) => update("respondentRelationship", value)} attempted={attempted} />
        <Field label="Household head’s phone number" value={profile.headPhone ?? ""} onChange={(value) => update("headPhone", value)} type="tel" hint="Optional. Enter 11 digits, for example 09123456789." />
        <SelectField label="NHTS household" value={profile.nhts} onChange={(value) => update("nhts", value)} options={[["", "Select"], ["nhts-4ps", "NHTS 4Ps"], ["nhts-non4ps", "NHTS non-4Ps"], ["non-nhts", "Non-NHTS"]]} />
        <SelectField label="Indigenous household" value={profile.indigenous} onChange={(value) => update("indigenous", value)} options={[["", "Select"], ["ip", "IP"], ["non-ip", "Non-IP"]]} />
        {profile.indigenous === "ip" && <Field label="Tribe" value={profile.tribe} onChange={(value) => update("tribe", value)} maxLength={100} />}
        <SelectField label="HH head PhilHealth registered" value={profile.headPhilhealth} onChange={(value) => update("headPhilhealth", value)} options={yesNo} />
        {profile.headPhilhealth === "yes" && <><Field label="PhilHealth ID" value={profile.headPhilhealthId} onChange={(value) => update("headPhilhealthId", value)} maxLength={60} /><SelectField label="PhilHealth category" value={profile.headPhilhealthCategory} onChange={(value) => update("headPhilhealthCategory", value)} options={membershipOptions} /></>}
      </div></fieldset>
      <fieldset className="household-section"><legend>Household members</legend><p className="household-fieldset-note">Start with the household head. Add members in the order shown on the paper form.</p>
        {profile.members.map((member, index) => <MemberIndexContext.Provider value={index} key={member.id}><details className="household-member" open={index === 0}><summary><strong>{index + 1}. {member.surname || member.firstName ? `${member.surname}, ${member.firstName}` : "New member"}</strong><span>{member.relationship || "Member details"}</span></summary><div className="household-member-body"><div className="household-grid three">
          <Field label="Surname" value={member.surname} onChange={(value) => updateMember(member.id, "surname", value)} required attempted={attempted} maxLength={100} /><Field label="First name" value={member.firstName} onChange={(value) => updateMember(member.id, "firstName", value)} required attempted={attempted} maxLength={100} /><Field label="Middle name" value={member.middleName} onChange={(value) => updateMember(member.id, "middleName", value)} maxLength={100} />
          <RelationshipField label="Relationship to head" value={member.relationship} onChange={(value) => updateMember(member.id, "relationship", value)} required attempted={attempted} /><SelectField label="Sex" value={member.sex} onChange={(value) => updateMember(member.id, "sex", value as "M" | "F")} options={[["M", "Male"], ["F", "Female"]]} /><DateField label="Birthday" value={member.birthday} onChange={(value) => updateMember(member.id, "birthday", value)} required attempted={attempted} ageAsOf={today} />
          <HeightField value={member.heightCm} onChange={(value) => updateMember(member.id, "heightCm", value)} /><WeightField value={member.weightKg} onChange={(value) => updateMember(member.id, "weightKg", value)} /><Field label="Birth place" value={member.birthPlace} onChange={(value) => updateMember(member.id, "birthPlace", value)} maxLength={120} />
          {quarters.map((quarter, position) => { const asOf = quarterClassificationDate(profile.visits, position, today); return <ClassificationField key={quarter} label={`${quarter} classification`} asOf={asOf} value={effectiveClassification(member, member.classifications[position], asOf)} onChange={(value) => updateMember(member.id, "classifications", member.classifications.map((entry, place) => place === position ? value : entry) as HouseholdMember["classifications"])} />; })}
          <ReligionField value={member.religion} onChange={(value) => updateMember(member.id, "religion", value)} attempted={attempted} /><SelectField label="Civil status" value={member.civilStatus} onChange={(value) => updateMember(member.id, "civilStatus", value)} options={civilStatusOptions} /><SelectField label="Education" value={member.education} onChange={(value) => updateMember(member.id, "education", value)} options={educationOptions} /><SelectField label="NIP vaccination" value={member.nipStatus} onChange={(value) => updateMember(member.id, "nipStatus", value)} options={nipOptions} /><SelectField label="COVID vaccination" value={member.covidStatus} onChange={(value) => updateMember(member.id, "covidStatus", value)} options={covidOptions} />
          <fieldset className="household-section household-member-remarks"><legend>Remarks</legend>
            <div className="household-remark-options">
              <label><input type="checkbox" checked={member.drinksAlcohol === true} onChange={(event) => updateMember(member.id, "drinksAlcohol", event.target.checked)} /><span>Alcohol</span></label>
              <label><input type="checkbox" checked={member.smokes === true} onChange={(event) => updateMember(member.id, "smokes", event.target.checked)} /><span>Smoking</span></label>
            </div>
            <Field label="Occupation" value={member.occupation ?? ""} onChange={(value) => updateMember(member.id, "occupation", value)} maxLength={80} />
            {(member.alcoholRemarks || member.smokingRemarks) && <div className="household-previous-remarks">
              {member.alcoholRemarks && <p>Previous alcohol note: {member.alcoholRemarks}</p>}
              {member.smokingRemarks && <p>Previous smoking note: {member.smokingRemarks}</p>}
            </div>}
          </fieldset>
        </div>{profile.members.length > 1 && <button type="button" className="household-remove" onClick={() => update("members", profile.members.filter((item) => item.id !== member.id))}><Trash2 aria-hidden="true" />Remove member</button>}</div></details></MemberIndexContext.Provider>)}
        {profile.members.length < 10 && <button type="button" className="secondary-button household-add" onClick={() => update("members", [...profile.members, blankMember()])}><Plus aria-hidden="true" />Add member</button>}
      </fieldset>
    </div> : <div className="household-step-body">
      <fieldset className="household-section"><legend>Home and surroundings</legend><div className="household-grid three">
        <SelectField label="Renter" value={profile.renter} onChange={(value) => setProfile((current) => ({ ...current, renter: value, renterMonths: value === "yes" ? current.renterMonths : "" }))} options={yesNo} />{profile.renter === "yes" && <Field label="Months renting" value={profile.renterMonths} onChange={(value) => update("renterMonths", value)} inputMode="numeric" />}
        <SelectField label="Water source" value={profile.waterSource} onChange={(value) => update("waterSource", value)} options={[["", "Select"], ["level-1", "Level I - point source"], ["level-2", "Level II - communal faucet"], ["level-3", "Level III - individual connection"], ["other", "Other"]]} />{profile.waterSource === "other" && <Field label="Other water source" value={profile.waterSourceOther} onChange={(value) => update("waterSourceOther", value)} maxLength={100} />}
        <SelectField label="Toilet type" value={profile.toiletType} onChange={(value) => update("toiletType", value)} options={[["", "Select"], ["A", "A - Flush, septic tank"], ["B", "B - Flush, sewerage"], ["C", "C - Ventilated pit latrine"], ["D", "D - Water-sealed toilet"], ["E", "E - Overhung latrine"], ["F", "F - Open pit latrine"], ["G", "G - No toilet"]]} />
        <SelectField label="Waste disposal" value={profile.wasteMethod} onChange={(value) => update("wasteMethod", value)} options={[["", "Select"], ["A", "A - Segregation"], ["B", "B - Composting"], ["C", "C - Recycling"], ["D", "D - Municipal collection"], ["E", "E - Other"]]} /><SelectField label="Blind drainage" value={profile.blindDrainage} onChange={(value) => update("blindDrainage", value)} options={yesNo} />
      </div><fieldset className="household-hazards"><legend>Hazardous area</legend>{[["storm-surge", "Storm surge"], ["flood", "Flood"], ["landslide", "Landslide"], ["other", "Other"]].map(([value, label]) => <label key={value}><input type="checkbox" checked={profile.hazards.includes(value)} onChange={(event) => update("hazards", event.target.checked ? [...profile.hazards, value] : profile.hazards.filter((entry) => entry !== value))} />{label}</label>)}{profile.hazards.includes("other") && <Field label="Other hazard" value={profile.hazardOther} onChange={(value) => update("hazardOther", value)} maxLength={100} />}</fieldset></fieldset>
      <fieldset className="household-section"><legend>Member health details</legend>{profile.members.map((member, index) => <MemberIndexContext.Provider value={index} key={member.id}><details className="household-member"><summary><strong>{index + 1}. {member.surname}, {member.firstName}</strong><span>PhilHealth, nutrition, and health</span></summary><div className="household-member-body household-grid three">
        <Field label="PhilHealth ID" value={member.philhealthId} onChange={(value) => updateMember(member.id, "philhealthId", value)} maxLength={60} /><SelectField label="Membership type" value={member.membershipType} onChange={(value) => updateMember(member.id, "membershipType", value)} options={membershipOptions} /><SelectField label="Nutrition status (0-59 months)" value={member.nutritionStatus} onChange={(value) => updateMember(member.id, "nutritionStatus", value)} options={nutritionOptions} />
        <SelectField label="Sexually active" value={member.sexuallyActive} onChange={(value) => updateMember(member.id, "sexuallyActive", value)} options={yesNoNa} /><DateField label="Last menstrual period" value={member.lastMenstrualPeriod} onChange={(value) => updateMember(member.id, "lastMenstrualPeriod", value)} attempted={attempted} /><SelectField label="Family planning method" value={member.familyPlanningMethod} onChange={(value) => updateMember(member.id, "familyPlanningMethod", value)} options={familyPlanningOptions} />
        {([["cancer", "Cancer"], ["mentalHealth", "Mental health condition"], ["hypertension", "Hypertension"], ["diabetes", "Diabetes"], ["tbDots", "TB-DOTS"]] as [keyof HouseholdMember, string][]).map(([key, label]) => <SelectField key={key} label={label} value={String(member[key])} onChange={(value) => updateMember(member.id, key, value)} options={yesNoNa} />)}
        <Field label="Health remarks" value={member.healthRemarks} onChange={(value) => updateMember(member.id, "healthRemarks", value)} maxLength={240} />
      </div></details></MemberIndexContext.Provider>)}</fieldset>
      <fieldset className="household-section"><legend>Interview and review</legend><div className="household-grid four"><Field label="Interviewed by" value={profile.interviewedBy} onChange={(value) => update("interviewedBy", value)} maxLength={120} /><Field label="Reviewed by" value={profile.reviewedBy} onChange={(value) => update("reviewedBy", value)} maxLength={120} /><Field label="Encoded by" value={profile.encodedBy} onChange={(value) => update("encodedBy", value)} maxLength={120} /><DateField label="Date encoded" value={profile.dateEncoded} onChange={(value) => update("dateEncoded", value)} attempted={attempted} /></div></fieldset>
    </div>}
    <div className="household-editor-actions"><Link href="/worker-portfolio" className="secondary-button">Cancel</Link>{step === 2 && <button type="button" className="secondary-button" onClick={() => goToStep(1)}>Previous page</button>}{step === 1 ? <button type="button" className="primary-button" onClick={() => goToStep(2)}>Continue to page 2</button> : <button type="button" className="primary-button" onClick={save} disabled={saving}>{saving ? "Saving..." : existing ? "Save changes" : "Save household"}</button>}</div>
  </section></IssueContext.Provider>;
}
