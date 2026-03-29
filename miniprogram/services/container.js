const { createCaseRepository } = require("./caseRepository");
const { createCategoryRepository } = require("./categoryRepository");
const { createMarkdownExportService } = require("./markdownExportService");
const { createOcrService } = require("./ocrService");
const { createOcrSettingsService } = require("./ocrSettingsService");
const { createSecurityService } = require("./securityService");
const { createWxStorage } = require("./storageAdapter");
const defaultOcrConfig = require("../config/ocr");

function createAppServices() {
  const adapter = createWxStorage();
  const caseRepository = createCaseRepository(adapter);
  const categoryRepository = createCategoryRepository(adapter);
  const markdownExportService = createMarkdownExportService();
  const ocrSettingsService = createOcrSettingsService(adapter, defaultOcrConfig);
  const ocrService = createOcrService(() => ocrSettingsService.getConfig());
  const securityService = createSecurityService(adapter);

  return {
    adapter,
    caseRepository,
    categoryRepository,
    markdownExportService,
    ocrSettingsService,
    ocrService,
    securityService,
  };
}

module.exports = {
  createAppServices,
};
