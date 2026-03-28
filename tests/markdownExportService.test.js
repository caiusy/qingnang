const assert = require("assert");
const { createMarkdownExportService } = require("../miniprogram/services/markdownExportService");

function runMarkdownExportTests() {
  const service = createMarkdownExportService();

  const records = [
    {
      case_id: "case_1",
      case_date: "2026-03-28",
      title: "Blood Test",
      notes: "All values stable",
      category_id: "cat_1",
      updated_at: "2026-03-28T00:00:00Z",
      image_paths: ["/tmp/a.jpg"],
    },
  ];
  const categories = [{ category_id: "cat_1", name: "Lab" }];

  const markdown = service.generateMarkdown(records, categories);
  assert.ok(markdown.includes("# Medical Case Export"), "markdown title should exist");
  assert.ok(markdown.includes("Blood Test"), "case title should exist");
  assert.ok(markdown.includes("Category: Lab"), "category should resolve to name");
  assert.ok(markdown.includes("[Image 1]"), "image link should be included");
}

runMarkdownExportTests();
console.log("markdownExportService.test.js passed");
