const assert = require("assert");
const { extractMedicalRecord, parseKeyValueLines } = require("../miniprogram/services/ocr/recordExtractor");

function runRecordExtractorTests() {
  const fields = parseKeyValueLines([
    "检查结果: 白细胞升高",
    "药方: 阿莫西林 3 天",
    "处理措施: 多饮水，三日复查",
  ].join("\n"));

  assert.equal(fields.exam_result, "白细胞升高", "should map exam result aliases");
  assert.equal(fields.treatment_advice, "多饮水，三日复查", "should map treatment advice aliases");
  assert.equal(fields.prescription, "阿莫西林 3 天", "should preserve prescription field");

  const parsed = extractMedicalRecord(
    "就诊时间: 2026年03月28日\n患者姓名: 李四",
    [
      "| 患者 | 检查结果 | 处方 | 处置意见 |",
      "| --- | --- | --- | --- |",
      "| 李四 | 肺部炎症轻度 | 头孢 3 天 | 多休息并复查 |",
    ].join("\n")
  );

  assert.equal(parsed.fields.patient, "李四", "should parse patient field");
  assert.equal(parsed.fields.date, "2026年03月28日", "should parse date field alias");
  assert.equal(parsed.fields.exam_result, "肺部炎症轻度", "should parse exam result from table");
  assert.equal(parsed.fields.prescription, "头孢 3 天", "should parse prescription from table");
  assert.equal(parsed.fields.treatment_advice, "多休息并复查", "should parse treatment advice from table");

  const parsedMedicationTable = extractMedicalRecord(
    "姓名: 王五\n就诊日期: 2020-03-21 11:25\n初步诊断: 上呼吸道感染",
    [
      "| 药品名称 | 规格 | 数量 | 用法 |",
      "| --- | --- | --- | --- |",
      "| 蒲地蓝消炎口服液 | 10ml*10支/盒 | 1盒 | 10ml po tid |",
      "| 连花清瘟胶囊 | 0.35g*24粒/盒 | 1盒 | 4粒 po tid |",
    ].join("\n")
  );
  assert.equal(parsedMedicationTable.fields.patient, "王五", "should parse patient from plain text");
  assert.equal(parsedMedicationTable.fields.date, "2020-03-21 11:25", "should parse visit time field");
  assert.equal(parsedMedicationTable.fields.exam_result, "上呼吸道感染", "should fallback exam result from diagnosis");
  assert.ok(
    parsedMedicationTable.fields.prescription.includes("蒲地蓝消炎口服液"),
    "should build prescription from medication table"
  );
}

runRecordExtractorTests();
console.log("recordExtractor.test.js passed");
