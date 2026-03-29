const { createCaseRepository } = require("./caseRepository");
const { createCategoryRepository } = require("./categoryRepository");
const { createMarkdownExportService } = require("./markdownExportService");
const { createOcrService } = require("./ocrService");
const { createOcrSettingsService } = require("./ocrSettingsService");
const { createSecurityService } = require("./securityService");
const { createMemoryStorage, createWxStorage } = require("./storageAdapter");

module.exports = {
  createCaseRepository,
  createCategoryRepository,
  createMarkdownExportService,
  createOcrService,
  createOcrSettingsService,
  createMemoryStorage,
  createSecurityService,
  createWxStorage,
};
