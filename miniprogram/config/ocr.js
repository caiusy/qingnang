const baseConfig = {
  ocrSpace: {
    enabled: true,
    apiKey: "",
    language: "chs",
  },
  baidu: {
    enabled: true,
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
  baidu: {
    ...baseConfig.baidu,
    ...(localConfig.baidu || {}),
  },
};
