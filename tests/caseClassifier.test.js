const assert = require("assert");
const { extractKeywords, pickCategoryByKeywords } = require("../miniprogram/services/caseClassifier");

function runCaseClassifierTests() {
  const keywords = extractKeywords({
    examResult: "上呼吸道感染，咽痛，咳嗽",
    prescription: "阿莫西林 3 天",
  });
  assert.ok(keywords.includes("respiratory"), "should detect respiratory keywords");
  assert.ok(keywords.includes("infection"), "should detect infection keywords");

  const categories = [
    { category_id: "uncategorized", name: "未分类" },
    { category_id: "cat_a", name: "呼吸科" },
    { category_id: "cat_b", name: "消化科" },
  ];

  const matched = pickCategoryByKeywords(categories, keywords);
  assert.equal(matched.category_id, "cat_a", "should match respiratory category");
}

runCaseClassifierTests();
console.log("caseClassifier.test.js passed");
