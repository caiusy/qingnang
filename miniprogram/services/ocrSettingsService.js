const OCR_SETTINGS_KEY = "ocr:settings";

const DEFAULT_OCR_SETTINGS = {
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

function createOcrSettingsService(adapter, initialConfig = {}) {
  if (!adapter) {
    throw new Error("Storage adapter is required");
  }

  function normalize(config = {}) {
    return {
      ocrSpace: {
        ...DEFAULT_OCR_SETTINGS.ocrSpace,
        ...(initialConfig.ocrSpace || {}),
        ...(config.ocrSpace || {}),
      },
      gemini: {
        ...DEFAULT_OCR_SETTINGS.gemini,
        ...(initialConfig.gemini || {}),
        ...(config.gemini || {}),
      },
      baidu: {
        ...DEFAULT_OCR_SETTINGS.baidu,
        ...(initialConfig.baidu || {}),
        ...(config.baidu || {}),
      },
    };
  }

  function getConfig() {
    const stored = adapter.get(OCR_SETTINGS_KEY) || {};
    return normalize(stored);
  }

  function setConfig(nextConfig) {
    const normalized = normalize(nextConfig || {});
    adapter.set(OCR_SETTINGS_KEY, normalized);
    return normalized;
  }

  function updateProvider(provider, patch) {
    const current = getConfig();
    if (!current[provider]) {
      throw new Error(`Unknown OCR provider: ${provider}`);
    }
    const next = {
      ...current,
      [provider]: {
        ...current[provider],
        ...patch,
      },
    };
    return setConfig(next);
  }

  return {
    getConfig,
    setConfig,
    updateProvider,
  };
}

module.exports = {
  DEFAULT_OCR_SETTINGS,
  OCR_SETTINGS_KEY,
  createOcrSettingsService,
};
