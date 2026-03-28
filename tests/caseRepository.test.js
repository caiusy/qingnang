const assert = require("assert");
const { createCaseRepository } = require("../miniprogram/services/caseRepository");
const { createCategoryRepository } = require("../miniprogram/services/categoryRepository");
const { createMemoryStorage } = require("../miniprogram/services/storageAdapter");

function runCaseRepositoryTests() {
  const adapter = createMemoryStorage("test:repo");
  const cases = createCaseRepository(adapter);
  const categories = createCategoryRepository(adapter);

  const lab = categories.create("Lab");
  const created = cases.create({
    case_date: "2026-03-28",
    title: "Blood Test",
    notes: "CBC and glucose",
    category_id: lab.category_id,
    image_paths: ["/tmp/a.jpg"],
  });

  assert.ok(created.case_id, "case id should be generated");
  assert.equal(cases.listAll().length, 1, "case should be saved");

  const duplicate = cases.findDuplicate("2026-03-28", "Blood Test");
  assert.ok(duplicate, "duplicate should be detected");

  const duplicateIgnoringSelf = cases.findDuplicate("2026-03-28", "Blood Test", created.case_id);
  assert.equal(duplicateIgnoringSelf, null, "self should be ignored for duplicate check");

  const updated = cases.update(created.case_id, { title: "Blood Test Follow-up" });
  assert.equal(updated.title, "Blood Test Follow-up", "title should be updated");

  const foundBySearch = cases.search("follow-up");
  assert.equal(foundBySearch.length, 1, "search should find updated record");

  categories.remove(lab.category_id, cases);
  const reassigned = cases.getById(created.case_id);
  assert.equal(reassigned.category_id, "uncategorized", "removed category should reassign case");

  const removed = cases.remove(created.case_id);
  assert.equal(removed, true, "remove should return true");
  assert.equal(cases.listAll().length, 0, "repo should be empty after remove");
}

runCaseRepositoryTests();
console.log("caseRepository.test.js passed");
