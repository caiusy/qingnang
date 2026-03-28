const { createCategoryRecord, nowIso } = require("./models");

const CATEGORY_LIST_KEY = "categories:list";
const DEFAULT_CATEGORY = {
  category_id: "uncategorized",
  name: "Uncategorized",
  created_at: "1970-01-01T00:00:00.000Z",
  updated_at: "1970-01-01T00:00:00.000Z",
};

function createCategoryRepository(adapter) {
  if (!adapter) {
    throw new Error("Storage adapter is required");
  }

  function ensureList() {
    const current = adapter.get(CATEGORY_LIST_KEY);
    if (Array.isArray(current) && current.length > 0) {
      return current;
    }
    adapter.set(CATEGORY_LIST_KEY, [DEFAULT_CATEGORY]);
    return [DEFAULT_CATEGORY];
  }

  function list() {
    return ensureList();
  }

  function create(name) {
    const categories = ensureList();
    const nextName = String(name || "").trim();
    const hasDuplicate = categories.some((item) => item.name.toLowerCase() === nextName.toLowerCase());
    if (hasDuplicate) {
      throw new Error(`Category '${nextName}' already exists`);
    }

    const created = createCategoryRecord(nextName);
    adapter.set(CATEGORY_LIST_KEY, [...categories, created]);
    return created;
  }

  function rename(categoryId, nextName) {
    if (categoryId === DEFAULT_CATEGORY.category_id) {
      throw new Error("Default category cannot be renamed");
    }

    const categories = ensureList();
    const normalized = String(nextName || "").trim();
    if (!normalized) {
      throw new Error("Category name is required");
    }

    const hasDuplicate = categories.some(
      (item) => item.category_id !== categoryId && item.name.toLowerCase() === normalized.toLowerCase()
    );
    if (hasDuplicate) {
      throw new Error(`Category '${normalized}' already exists`);
    }

    const next = categories.map((item) => {
      if (item.category_id !== categoryId) {
        return item;
      }
      return {
        ...item,
        name: normalized,
        updated_at: nowIso(),
      };
    });

    if (!next.some((item) => item.category_id === categoryId)) {
      throw new Error(`Category '${categoryId}' not found`);
    }

    adapter.set(CATEGORY_LIST_KEY, next);
    return next.find((item) => item.category_id === categoryId);
  }

  function remove(categoryId, caseRepository, fallbackCategoryId = DEFAULT_CATEGORY.category_id) {
    if (categoryId === DEFAULT_CATEGORY.category_id) {
      throw new Error("Default category cannot be removed");
    }

    const categories = ensureList();
    if (!categories.some((item) => item.category_id === categoryId)) {
      throw new Error(`Category '${categoryId}' not found`);
    }

    if (caseRepository && typeof caseRepository.reassignCategory === "function") {
      caseRepository.reassignCategory(categoryId, fallbackCategoryId);
    }

    const next = categories.filter((item) => item.category_id !== categoryId);
    adapter.set(CATEGORY_LIST_KEY, next);
    return true;
  }

  return {
    create,
    list,
    remove,
    rename,
  };
}

module.exports = {
  DEFAULT_CATEGORY,
  createCategoryRepository,
};
