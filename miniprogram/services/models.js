function nowIso() {
  return new Date().toISOString();
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function normalizeText(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function makeCaseId() {
  return `case_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function makeCategoryId() {
  return `cat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function buildDedupeKey(patient, caseDate, title) {
  return `${normalizeText(patient)}::${String(caseDate || "").trim()}::${normalizeText(title)}`;
}

function createCaseRecord(input) {
  const title = String(input.title || "").trim();
  const caseDate = String(input.case_date || "").trim();
  const patient = String(input.patient || "").trim();

  if (!isNonEmptyString(title)) {
    throw new Error("Case title is required");
  }
  if (!isNonEmptyString(caseDate)) {
    throw new Error("Case date is required");
  }
  if (!isNonEmptyString(patient)) {
    throw new Error("Patient name is required");
  }

  const createdAt = nowIso();
  return {
    case_id: input.case_id || makeCaseId(),
    case_date: caseDate,
    patient,
    title,
    notes: String(input.notes || ""),
    exam_result: String(input.exam_result || ""),
    treatment_advice: String(input.treatment_advice || ""),
    ai_interpretation: String(input.ai_interpretation || ""),
    category_id: input.category_id || "uncategorized",
    image_paths: Array.isArray(input.image_paths) ? input.image_paths : [],
    dedupe_key: buildDedupeKey(patient, caseDate, title),
    created_at: input.created_at || createdAt,
    updated_at: createdAt,
    ocr_draft: String(input.ocr_draft || ""),
  };
}

function createCategoryRecord(name) {
  const normalizedName = String(name || "").trim();
  if (!isNonEmptyString(normalizedName)) {
    throw new Error("Category name is required");
  }

  const createdAt = nowIso();
  return {
    category_id: makeCategoryId(),
    name: normalizedName,
    created_at: createdAt,
    updated_at: createdAt,
  };
}

module.exports = {
  buildDedupeKey,
  createCaseRecord,
  createCategoryRecord,
  isNonEmptyString,
  normalizeText,
  nowIso,
};
