const assert = require("assert");
const { createOcrSettingsService } = require("../miniprogram/services/ocrSettingsService");
const { createMemoryStorage } = require("../miniprogram/services/storageAdapter");

function runOcrSettingsServiceTests() {
  const adapter = createMemoryStorage("test:ocr-settings");
  const service = createOcrSettingsService(adapter, {
    ocrSpace: { enabled: false, language: "chs" },
    gemini: { enabled: false, model: "gemini-1.5-flash" },
    baidu: { enabled: false },
  });

  const initial = service.getConfig();
  assert.equal(initial.ocrSpace.enabled, false, "ocrSpace should default to disabled");
  assert.equal(initial.gemini.enabled, false, "gemini should default to disabled");
  assert.equal(initial.baidu.enabled, false, "baidu should default to disabled");

  service.setConfig({
    ocrSpace: { enabled: true, apiKey: "space-key" },
    gemini: { enabled: true, apiKey: "gemini-key", model: "gemini-1.5-flash" },
    baidu: { enabled: true, apiKey: "baidu-key", secretKey: "baidu-secret" },
  });

  const saved = service.getConfig();
  assert.equal(saved.ocrSpace.enabled, true, "ocrSpace should be enabled after save");
  assert.equal(saved.ocrSpace.apiKey, "space-key", "ocrSpace key should persist");
  assert.equal(saved.gemini.apiKey, "gemini-key", "gemini key should persist");
  assert.equal(saved.gemini.model, "gemini-1.5-flash", "gemini model should persist");
  assert.equal(saved.baidu.secretKey, "baidu-secret", "baidu secret should persist");
}

runOcrSettingsServiceTests();
console.log("ocrSettingsService.test.js passed");
