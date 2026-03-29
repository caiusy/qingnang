const baseConfig = {
  ocrSpace: {
    enabled: false,
    apiKey: "",
    language: "chs",
  },
  gemini: {
    enabled: false,
    apiKey: "",
    model: "gemini-2.5-pro",
  },
  baidu: {
    enabled: false,
    apiKey: "",
    secretKey: "",
  },
};

let localConfig = {};
try {
  localConfig = require("./ocr.local");
} catch (error) {
  localConfig = {};
}

module.exports = {
  ocrSpace: {
    ...baseConfig.ocrSpace,
    ...(localConfig.ocrSpace || {}),
  },
  gemini: {
    ...baseConfig.gemini,
    ...(localConfig.gemini || {}),
  },
  baidu: {
    ...baseConfig.baidu,
    ...(localConfig.baidu || {}),
  },
};
