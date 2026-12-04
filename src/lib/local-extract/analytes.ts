// Common lab tests: names they appear under on reports, a LOINC code, the unit
// values are stored in, and conversions from other units labs print.

export type Analyte = {
  name: string;
  loinc: string;
  unit: string;
  aliases: string[];
  /** printed unit (normalized by normUnit) -> multiply-by factor or converter into `unit` */
  convert?: Record<string, number | ((v: number) => number)>;
};

const CHOL = { "mmol/l": 38.67 };
const COUNT_K = { "/ul": 0.001, "/cumm": 0.001, "cells/ul": 0.001, "/mm3": 0.001, "10^9/l": 1, "thou/ul": 1, "k/ul": 1, "10^3/ul": 1, "thousand/cumm": 1 };

export const ANALYTES: Analyte[] = [
  // Diabetes
  { name: "Hemoglobin A1c", loinc: "4548-4", unit: "%", aliases: ["hba1c", "hbalc", "a1c", "glycatedhemoglobin", "glycosylatedhemoglobin", "hemoglobina1c", "glycatedhaemoglobin", "glycosylatedhaemoglobin"], convert: { "mmol/mol": (v) => v / 10.929 + 2.15 } },
  { name: "Glucose (fasting)", loinc: "1558-6", unit: "mg/dL", aliases: ["fastingbloodsugar", "fbs", "glucosefasting", "fastingglucose", "fastingplasmaglucose", "bloodsugarfasting", "fastingbloodglucose", "plasmaglucosefasting", "fbg"], convert: { "mmol/l": 18.016 } },
  { name: "Glucose (post-meal)", loinc: "1521-4", unit: "mg/dL", aliases: ["ppbs", "postprandialbloodsugar", "glucosepp", "postprandialglucose", "bloodsugarpp", "plasmaglucosepp", "glucosepostprandial", "ppbg"], convert: { "mmol/l": 18.016 } },
  { name: "Glucose (random)", loinc: "2345-7", unit: "mg/dL", aliases: ["glucose", "randombloodsugar", "rbs", "bloodglucose", "glucoserandom", "randomglucose", "bloodsugar", "plasmaglucose"], convert: { "mmol/l": 18.016 } },
  // Lipids
  { name: "Total cholesterol", loinc: "2093-3", unit: "mg/dL", aliases: ["cholesterol", "totalcholesterol", "cholesteroltotal", "serumcholesterol", "tc"], convert: CHOL },
  { name: "LDL cholesterol", loinc: "13457-7", unit: "mg/dL", aliases: ["ldl", "ldlcholesterol", "ldlc", "ldlcholesteroldirect", "ldlcholesterolcalculated", "ldldirect", "ldlcalculated"], convert: CHOL },
  { name: "HDL cholesterol", loinc: "2085-9", unit: "mg/dL", aliases: ["hdl", "hdlcholesterol", "hdlc", "hdlcholesteroldirect", "hdldirect"], convert: CHOL },
  { name: "VLDL cholesterol", loinc: "13458-5", unit: "mg/dL", aliases: ["vldl", "vldlcholesterol", "vldlc"], convert: CHOL },
  { name: "Triglycerides", loinc: "2571-8", unit: "mg/dL", aliases: ["triglycerides", "triglyceride", "tg", "serumtriglycerides"], convert: { "mmol/l": 88.57 } },
  // Kidney
  { name: "Creatinine", loinc: "2160-0", unit: "mg/dL", aliases: ["creatinine", "serumcreatinine", "screatinine", "creatinineserum"], convert: { "umol/l": 1 / 88.42 } },
  { name: "Urea", loinc: "3091-6", unit: "mg/dL", aliases: ["urea", "bloodurea", "serumurea", "ureaserum"] },
  { name: "Blood urea nitrogen", loinc: "3094-0", unit: "mg/dL", aliases: ["bun", "bloodureanitrogen", "ureanitrogen"], convert: { "mmol/l": 2.801 } },
  { name: "Uric acid", loinc: "3084-1", unit: "mg/dL", aliases: ["uricacid", "serumuricacid", "uricacidserum"], convert: { "umol/l": 1 / 59.48 } },
  { name: "eGFR", loinc: "62238-1", unit: "mL/min/1.73m²", aliases: ["egfr", "estimatedgfr", "gfr", "egfrckdepi"] },
  { name: "Sodium", loinc: "2951-2", unit: "mmol/L", aliases: ["sodium", "na", "serumsodium", "sodiumna"], convert: { "meq/l": 1 } },
  { name: "Potassium", loinc: "2823-3", unit: "mmol/L", aliases: ["potassium", "k", "serumpotassium", "potassiumk"], convert: { "meq/l": 1 } },
  { name: "Chloride", loinc: "2075-0", unit: "mmol/L", aliases: ["chloride", "cl", "serumchloride", "chloridecl"], convert: { "meq/l": 1 } },
  { name: "Calcium", loinc: "17861-6", unit: "mg/dL", aliases: ["calcium", "serumcalcium", "calciumtotal", "totalcalcium", "ca"], convert: { "mmol/l": 4.008 } },
  // Liver
  { name: "ALT (SGPT)", loinc: "1742-6", unit: "U/L", aliases: ["alt", "sgpt", "alanineaminotransferase", "altsgpt", "sgptalt"], convert: { "iu/l": 1 } },
  { name: "AST (SGOT)", loinc: "1920-8", unit: "U/L", aliases: ["ast", "sgot", "aspartateaminotransferase", "astsgot", "sgotast"], convert: { "iu/l": 1 } },
  { name: "Alkaline phosphatase", loinc: "6768-6", unit: "U/L", aliases: ["alkalinephosphatase", "alp", "alkphosphatase"], convert: { "iu/l": 1 } },
  { name: "GGT", loinc: "2324-2", unit: "U/L", aliases: ["ggt", "gammagt", "gammaglutamyltransferase", "ggtp"], convert: { "iu/l": 1 } },
  { name: "Bilirubin (total)", loinc: "1975-2", unit: "mg/dL", aliases: ["bilirubintotal", "totalbilirubin", "bilirubin", "serumbilirubintotal"], convert: { "umol/l": 1 / 17.1 } },
  { name: "Bilirubin (direct)", loinc: "1968-7", unit: "mg/dL", aliases: ["bilirubindirect", "directbilirubin", "conjugatedbilirubin"], convert: { "umol/l": 1 / 17.1 } },
  { name: "Albumin", loinc: "1751-7", unit: "g/dL", aliases: ["albumin", "serumalbumin"], convert: { "g/l": 0.1 } },
  { name: "Total protein", loinc: "2885-2", unit: "g/dL", aliases: ["totalprotein", "proteintotal", "serumprotein"], convert: { "g/l": 0.1 } },
  // Thyroid
  { name: "TSH", loinc: "3016-3", unit: "µIU/mL", aliases: ["tsh", "thyroidstimulatinghormone", "tshultrasensitive", "ultrasensitivetsh", "tsh3rdgeneration"], convert: { "miu/l": 1, "uiu/ml": 1 } },
  { name: "Free T4", loinc: "3024-7", unit: "ng/dL", aliases: ["freet4", "ft4", "freethyroxine"], convert: { "pmol/l": 1 / 12.87 } },
  { name: "Free T3", loinc: "3051-0", unit: "pg/mL", aliases: ["freet3", "ft3", "freetriiodothyronine"], convert: { "pmol/l": 1 / 1.536 } },
  { name: "T4 (total)", loinc: "3026-2", unit: "µg/dL", aliases: ["t4", "totalt4", "thyroxine", "t4total", "thyroxinet4"], convert: { "nmol/l": 1 / 12.87 } },
  { name: "T3 (total)", loinc: "3053-6", unit: "ng/dL", aliases: ["t3", "totalt3", "triiodothyronine", "t3total", "triiodothyroninet3"], convert: { "ng/ml": 100, "nmol/l": 65.1 } },
  // Vitamins & iron
  { name: "Vitamin D (25-OH)", loinc: "1989-3", unit: "ng/mL", aliases: ["vitamind", "25ohvitamind", "vitamind25hydroxy", "25hydroxyvitamind", "vitd", "vitamind3", "25ohd", "vitamind25oh"], convert: { "nmol/l": 1 / 2.496 } },
  { name: "Vitamin B12", loinc: "2132-9", unit: "pg/mL", aliases: ["vitaminb12", "b12", "cyanocobalamin", "vitb12", "cobalamin"], convert: { "pmol/l": 1 / 0.7378 } },
  { name: "Ferritin", loinc: "2276-4", unit: "ng/mL", aliases: ["ferritin", "serumferritin"], convert: { "ug/l": 1 } },
  { name: "Iron", loinc: "2498-4", unit: "µg/dL", aliases: ["iron", "serumiron", "ironserum"], convert: { "umol/l": 5.585 } },
  // Blood count
  { name: "Hemoglobin", loinc: "718-7", unit: "g/dL", aliases: ["hemoglobin", "haemoglobin", "hb", "hgb"], convert: { "g/l": 0.1 } },
  { name: "White blood cells", loinc: "6690-2", unit: "10³/µL", aliases: ["wbc", "totalleucocytecount", "tlc", "totalwbccount", "whitebloodcells", "totalleukocytecount", "wbccount", "leucocytes", "leukocytes", "totalcount"], convert: COUNT_K },
  { name: "Red blood cells", loinc: "789-8", unit: "10⁶/µL", aliases: ["rbc", "rbccount", "redbloodcells", "totalrbccount", "erythrocytes", "redbloodcellcount"], convert: { "mill/cumm": 1, "million/ul": 1, "10^12/l": 1, "m/ul": 1, "mill/ul": 1, "10^6/ul": 1 } },
  { name: "Platelets", loinc: "777-3", unit: "10³/µL", aliases: ["platelets", "plateletcount", "plt", "totalplateletcount"], convert: { ...COUNT_K, "lakhs/cumm": 100, "lakh/cumm": 100, "lakhs/ul": 100 } },
  { name: "Hematocrit", loinc: "4544-3", unit: "%", aliases: ["hematocrit", "haematocrit", "hct", "pcv", "packedcellvolume"] },
  { name: "MCV", loinc: "787-2", unit: "fL", aliases: ["mcv", "meancorpuscularvolume"] },
  { name: "MCH", loinc: "785-6", unit: "pg", aliases: ["mch", "meancorpuscularhemoglobin", "meancorpuscularhaemoglobin"] },
  { name: "MCHC", loinc: "786-4", unit: "g/dL", aliases: ["mchc"], convert: { "g/l": 0.1 } },
  { name: "RDW", loinc: "788-0", unit: "%", aliases: ["rdw", "rdwcv"] },
  { name: "Neutrophils", loinc: "770-8", unit: "%", aliases: ["neutrophils", "neutrophil", "polymorphs", "segmentedneutrophils"] },
  { name: "Lymphocytes", loinc: "736-9", unit: "%", aliases: ["lymphocytes", "lymphocyte"] },
  { name: "Monocytes", loinc: "5905-5", unit: "%", aliases: ["monocytes", "monocyte"] },
  { name: "Eosinophils", loinc: "713-8", unit: "%", aliases: ["eosinophils", "eosinophil"] },
  { name: "Basophils", loinc: "706-2", unit: "%", aliases: ["basophils", "basophil"] },
  // Inflammation
  { name: "ESR", loinc: "4537-7", unit: "mm/h", aliases: ["esr", "erythrocytesedimentationrate", "sedrate"], convert: { "mm/hr": 1, "mm/1sthr": 1, "mm/1st hr": 1 } },
  { name: "CRP", loinc: "1988-5", unit: "mg/L", aliases: ["crp", "creactiveprotein", "hscrp", "highsensitivitycrp"], convert: { "mg/dl": 10 } },
];

export const normName = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/(serum|plasma|blood)$/, "") || s.toLowerCase();

export const normUnit = (u: string) =>
  u
    .toLowerCase()
    .replace(/µ|μ/g, "u")
    .replace(/³/g, "^3")
    .replace(/⁶/g, "^6")
    .replace(/\s+/g, "")
    .replace(/^x/, "")
    .replace(/\*/g, "^")
    .replace(/cu\.?mm|c\.mm/, "cumm")
    .replace(/^(mill|million)s?\/cumm$/, "mill/cumm")
    .replace(/^lacs?\/cumm$/, "lakhs/cumm");

const BY_ALIAS = new Map<string, Analyte>();
for (const a of ANALYTES) for (const al of a.aliases) BY_ALIAS.set(al, a);

/** Finds the analyte for a printed test name, also trying the name without bracketed text and trailing method notes. */
export function findAnalyte(rawName: string): Analyte | undefined {
  const tries = [
    rawName,
    rawName.replace(/\(.*?\)/g, " "),
    rawName.replace(/[,:-].*$/, ""),
    rawName.split(/\s{2,}/)[0],
  ];
  for (const t of tries) {
    const hit = BY_ALIAS.get(normName(t));
    if (hit) return hit;
  }
  return undefined;
}

/** Converts a value from a printed unit into the analyte's unit. Returns null if the unit is unknown. */
export function convert(a: Analyte, value: number, printedUnit: string | null): number | null {
  if (!printedUnit) return value;
  const u = normUnit(printedUnit);
  if (u === normUnit(a.unit)) return value;
  const c = a.convert?.[u];
  if (c == null) return null;
  return typeof c === "number" ? value * c : c(value);
}
