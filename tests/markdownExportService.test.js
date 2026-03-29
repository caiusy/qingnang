const assert = require("assert");
const { createMarkdownExportService } = require("../miniprogram/services/markdownExportService");

function runMarkdownExportTests() {
  const service = createMarkdownExportService();

  const records = [
    {
      case_id: "case_1",
      case_date: "2026-03-28",
      patient: "张三",
      title: "Blood Test",
      exam_result: "WBC elevated",
      treatment_advice: "Amoxicillin 3 days",
      ai_interpretation: "AI 提示：按时服药",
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
  assert.ok(markdown.includes("Patient: 张三"), "patient should be included");
  assert.ok(markdown.includes("Category: Lab"), "category should resolve to name");
  assert.ok(markdown.includes("### Exam Result"), "exam result section should be included");
  assert.ok(markdown.includes("### Treatment Advice"), "treatment advice section should be included");
  assert.ok(markdown.includes("### AI Interpretation"), "ai interpretation section should be included");
  assert.ok(markdown.includes("[Image 1]"), "image link should be included");
}

runMarkdownExportTests();
console.log("markdownExportService.test.js passed");
