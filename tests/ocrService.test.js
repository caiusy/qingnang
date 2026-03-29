const assert = require("assert");
const { createOcrService } = require("../miniprogram/services/ocrService");

async function runOcrServiceTests() {
  const service = createOcrService({
    ocrSpace: { enabled: true, apiKey: "" },
    gemini: { enabled: true, apiKey: "", model: "gemini-1.5-flash" },
    baidu: { enabled: true, apiKey: "", secretKey: "" },
  });

  const result = await service.recognizeText("/tmp/no-image.jpg");
  assert.equal(result.ok, false, "fallback should return manual mode");
  assert.equal(result.provider, "manual", "provider should be manual on full failure");
  assert.ok(Array.isArray(result.errors), "errors should be captured");
  assert.equal(result.errors.length, 3, "three provider errors should be captured");

  const noGeminiService = createOcrService({
    ocrSpace: { enabled: true, apiKey: "" },
    gemini: { enabled: false, apiKey: "", model: "gemini-1.5-flash" },
    baidu: { enabled: true, apiKey: "", secretKey: "" },
  });
  const interpretation = await noGeminiService.interpretTreatment({
    prescription: "阿莫西林",
    treatmentAdvice: "多喝水",
  });
  assert.equal(interpretation.ok, false, "interpretation should fail when gemini disabled");
  assert.equal(interpretation.reason, "gemini_not_enabled", "should provide clear reason");
}

runOcrServiceTests()
  .then(() => {
    console.log("ocrService.test.js passed");
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
