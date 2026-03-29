const assert = require("assert");
const {
  extractAllDateCandidates,
  extractBestDate,
  normalizeDateFromText,
} = require("../miniprogram/services/ocr/dateExtractor");

function runDateExtractorTests() {
  const text = [
    "姓名: 张三",
    "出生日期: 1995-10-08",
    "就诊日期: 2020-03-03 11:25",
    "复诊日期: 2020/03/21",
  ].join("\n");

  const all = extractAllDateCandidates(text);
  assert.equal(all.length, 3, "should extract all date candidates");

  const best = extractBestDate(text);
  assert.equal(best, "2020-03-03", "should prioritize visit date context");

  const chineseDate = extractBestDate("门诊日期：2026年3月9日");
  assert.equal(chineseDate, "2026-03-09", "should normalize chinese date format");

  const withTime = normalizeDateFromText("2020-03-21 11:25");
  assert.equal(withTime, "2020-03-21", "should normalize datetime to date");
}

runDateExtractorTests();
console.log("dateExtractor.test.js passed");
