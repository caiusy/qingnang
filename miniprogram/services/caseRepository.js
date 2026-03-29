const { buildDedupeKey, createCaseRecord, nowIso } = require("./models");

const CASE_INDEX_KEY = "cases:index";
const CASE_ITEM_PREFIX = "cases:item:";

function sortCasesDescByDateAndUpdate(a, b) {
  if (a.case_date !== b.case_date) {
    return a.case_date < b.case_date ? 1 : -1;
  }
  return a.updated_at < b.updated_at ? 1 : -1;
}

function createCaseRepository(adapter) {
  if (!adapter) {
    throw new Error("Storage adapter is required");
  }

  function itemKey(caseId) {
    return `${CASE_ITEM_PREFIX}${caseId}`;
  }

  function loadIndex() {
    return adapter.get(CASE_INDEX_KEY) || [];
  }

  function saveIndex(index) {
    adapter.set(CASE_INDEX_KEY, index);
  }

  function listAll() {
    const ids = loadIndex();
    const records = ids
      .map((id) => adapter.get(itemKey(id)))
      .filter(Boolean)
      .sort(sortCasesDescByDateAndUpdate);
    return records;
  }

  function getById(caseId) {
    return adapter.get(itemKey(caseId));
  }

  function create(payload) {
    const record = createCaseRecord(payload);
    const ids = loadIndex();

    if (ids.includes(record.case_id)) {
      throw new Error(`Case '${record.case_id}' already exists`);
    }

    adapter.set(itemKey(record.case_id), record);
    saveIndex([...ids, record.case_id]);
    return record;
  }

  function update(caseId, patch) {
    const existing = getById(caseId);
    if (!existing) {
      throw new Error(`Case '${caseId}' not found`);
    }

    const next = {
      ...existing,
      ...patch,
      patient: patch.patient ? String(patch.patient).trim() : String(existing.patient || ""),
      title: patch.title ? String(patch.title).trim() : existing.title,
      case_date: patch.case_date ? String(patch.case_date).trim() : existing.case_date,
      exam_result: Object.prototype.hasOwnProperty.call(patch, "exam_result")
        ? String(patch.exam_result || "").trim()
        : String(existing.exam_result || ""),
      treatment_advice: Object.prototype.hasOwnProperty.call(patch, "treatment_advice")
        ? String(patch.treatment_advice || "").trim()
        : String(existing.treatment_advice || ""),
      ai_interpretation: Object.prototype.hasOwnProperty.call(patch, "ai_interpretation")
        ? String(patch.ai_interpretation || "").trim()
        : String(existing.ai_interpretation || ""),
      ocr_draft: Object.prototype.hasOwnProperty.call(patch, "ocr_draft")
        ? String(patch.ocr_draft || "")
        : String(existing.ocr_draft || ""),
      updated_at: nowIso(),
    };

    if (!next.patient) {
      throw new Error("Patient name is required");
    }

    if (!next.title) {
      throw new Error("Case title is required");
    }
    if (!next.case_date) {
      throw new Error("Case date is required");
    }

    next.dedupe_key = buildDedupeKey(next.patient, next.case_date, next.title);
    adapter.set(itemKey(caseId), next);
    return next;
  }

  function remove(caseId) {
    const existing = getById(caseId);
    if (!existing) {
      return false;
    }

    const ids = loadIndex().filter((id) => id !== caseId);
    adapter.remove(itemKey(caseId));
    saveIndex(ids);
    return true;
  }

  function queryByDate(caseDate) {
    return listAll().filter((record) => record.case_date === caseDate);
  }

  function queryByCategory(categoryId) {
    return listAll().filter((record) => record.category_id === categoryId);
  }

  function search(keyword) {
    const q = String(keyword || "").trim().toLowerCase();
    if (!q) {
      return listAll();
    }

    return listAll().filter((record) => {
      const patient = String(record.patient || "").toLowerCase();
      const title = String(record.title || "").toLowerCase();
      const notes = String(record.notes || "").toLowerCase();
      const examResult = String(record.exam_result || "").toLowerCase();
      const treatmentAdvice = String(record.treatment_advice || "").toLowerCase();
      const interpretation = String(record.ai_interpretation || "").toLowerCase();
      return (
        patient.includes(q) ||
        title.includes(q) ||
        notes.includes(q) ||
        examResult.includes(q) ||
        treatmentAdvice.includes(q) ||
        interpretation.includes(q)
      );
    });
  }

  function findDuplicate(patient, caseDate, title, excludeCaseId) {
    const dedupeKey = buildDedupeKey(patient, caseDate, title);
    return listAll().find((record) => {
      if (excludeCaseId && record.case_id === excludeCaseId) {
        return false;
      }
      return record.dedupe_key === dedupeKey;
    }) || null;
  }

  function reassignCategory(fromCategoryId, toCategoryId) {
    const records = listAll().filter((record) => record.category_id === fromCategoryId);
    records.forEach((record) => {
      update(record.case_id, { category_id: toCategoryId });
    });
    return records.length;
  }

  return {
    create,
    findDuplicate,
    getById,
    listAll,
    queryByCategory,
    queryByDate,
    reassignCategory,
    remove,
    search,
    update,
  };
}

module.exports = {
  createCaseRepository,
};
