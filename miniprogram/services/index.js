const { createCaseRepository } = require("./caseRepository");
const { createCategoryRepository } = require("./categoryRepository");
const { createMarkdownExportService } = require("./markdownExportService");
const { createOcrService } = require("./ocrService");
const { createSecurityService } = require("./securityService");
const { createMemoryStorage, createWxStorage } = require("./storageAdapter");

module.exports = {
  createCaseRepository,
  createCategoryRepository,
  createMarkdownExportService,
  createOcrService,
  createMemoryStorage,
  createSecurityService,
  createWxStorage,
};
