const { createCaseRepository } = require("./caseRepository");
const { createCategoryRepository } = require("./categoryRepository");
const { createMarkdownExportService } = require("./markdownExportService");
const { createOcrService } = require("./ocrService");
const { createSecurityService } = require("./securityService");
const { createWxStorage } = require("./storageAdapter");

function createAppServices() {
  const adapter = createWxStorage();
  const caseRepository = createCaseRepository(adapter);
  const categoryRepository = createCategoryRepository(adapter);
  const markdownExportService = createMarkdownExportService();
  const ocrService = createOcrService();
  const securityService = createSecurityService(adapter);

  return {
    adapter,
    caseRepository,
    categoryRepository,
    markdownExportService,
    ocrService,
    securityService,
  };
}

module.exports = {
  createAppServices,
};
