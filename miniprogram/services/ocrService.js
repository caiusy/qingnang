const defaultConfig = require("../config/ocr");
const { recognizeWithOcrSpace } = require("./ocr/providers/ocrSpaceProvider");
const { recognizeWithBaidu } = require("./ocr/providers/baiduOcrProvider");
const { manualFallback } = require("./ocr/providers/manualFallbackProvider");

function createOcrService(config = defaultConfig) {
  async function recognizeText(imagePath) {
    if (!imagePath) {
      throw new Error("Image path is required for OCR");
    }

    const errors = [];

    if (config.ocrSpace && config.ocrSpace.enabled) {
      try {
        return await recognizeWithOcrSpace(imagePath, config.ocrSpace);
      } catch (error) {
        errors.push({ provider: "ocr_space", message: error.message });
      }
    }

    if (config.baidu && config.baidu.enabled) {
      try {
        return await recognizeWithBaidu(imagePath, config.baidu);
      } catch (error) {
        errors.push({ provider: "baidu", message: error.message });
      }
    }

    return {
      ...manualFallback(),
      errors,
    };
  }

  return {
    recognizeText,
  };
}

module.exports = {
  createOcrService,
};
