const assert = require("assert");
const { createOcrService } = require("../miniprogram/services/ocrService");

async function runOcrServiceTests() {
  const service = createOcrService({
    ocrSpace: { enabled: true, apiKey: "" },
    baidu: { enabled: true, apiKey: "", secretKey: "" },
  });

  const result = await service.recognizeText("/tmp/no-image.jpg");
  assert.equal(result.ok, false, "fallback should return manual mode");
  assert.equal(result.provider, "manual", "provider should be manual on full failure");
  assert.ok(Array.isArray(result.errors), "errors should be captured");
  assert.equal(result.errors.length, 2, "two provider errors should be captured");
}

runOcrServiceTests()
  .then(() => {
    console.log("ocrService.test.js passed");
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
