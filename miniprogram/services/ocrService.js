const defaultConfig = require("../config/ocr");
const {
  recognizeWithOcrSpace,
  testOcrSpaceCredentials,
} = require("./ocr/providers/ocrSpaceProvider");
const {
  interpretTreatmentWithGemini,
  listGeminiModels,
  recognizeWithGemini,
  testGeminiCredentials,
} = require("./ocr/providers/geminiOcrProvider");
const { recognizeWithBaidu, testBaiduCredentials } = require("./ocr/providers/baiduOcrProvider");
const { manualFallback } = require("./ocr/providers/manualFallbackProvider");

function resolveConfig(configOrResolver, overrideConfig) {
  const base =
    typeof configOrResolver === "function"
      ? configOrResolver()
      : configOrResolver || defaultConfig;

  const merged = {
    ocrSpace: {
      ...(base.ocrSpace || {}),
      ...((overrideConfig && overrideConfig.ocrSpace) || {}),
    },
    gemini: {
      ...(base.gemini || {}),
      ...((overrideConfig && overrideConfig.gemini) || {}),
    },
    baidu: {
      ...(base.baidu || {}),
      ...((overrideConfig && overrideConfig.baidu) || {}),
    },
  };

  return merged;
}

function scoreTextQuality(text) {
  const content = String(text || "");
  const compact = content.replace(/\s+/g, "");
  const length = compact.length;
  const cjkCount = (compact.match(/[\u4e00-\u9fff]/g) || []).length;
  const alnumCount = (compact.match(/[A-Za-z0-9]/g) || []).length;
  const lineCount = Math.max(1, content.split(/\n+/).filter(Boolean).length);
  const replacementCount = (compact.match(/�/g) || []).length;

  let score = 0;
  score += Math.min(length / 120, 1) * 0.35;
  score += Math.min(cjkCount / 35, 1) * 0.35;
  score += Math.min(alnumCount / 50, 1) * 0.2;
  score += Math.min(lineCount / 8, 1) * 0.1;
  if (replacementCount > 0) {
    score -= Math.min(replacementCount / 10, 0.25);
  }
  score = Math.max(0, Math.min(1, score));

  let quality = "low";
  if (score >= 0.58) {
    quality = "high";
  } else if (score >= 0.38) {
    quality = "medium";
  }

  return {
    score,
    quality,
    length,
  };
}

function createOcrService(configOrResolver = defaultConfig) {
  async function recognizeText(imagePath) {
    if (!imagePath) {
      throw new Error("Image path is required for OCR");
    }

    const errors = [];
    const candidates = [];
    let attempted = 0;

    const config = resolveConfig(configOrResolver);

    if (config.gemini && config.gemini.enabled) {
      attempted += 1;
      try {
        const result = await recognizeWithGemini(imagePath, config.gemini);
        const quality = scoreTextQuality(result.text);
        const enriched = { ...result, quality };
        if (quality.quality === "high") {
          return enriched;
        }
        candidates.push(enriched);
      } catch (error) {
        errors.push({ provider: "gemini", message: error.message });
      }
    }

    if (config.ocrSpace && config.ocrSpace.enabled) {
      attempted += 1;
      try {
        const result = await recognizeWithOcrSpace(imagePath, config.ocrSpace);
        const quality = scoreTextQuality(result.text);
        const enriched = { ...result, quality };
        if (quality.quality === "high") {
          return enriched;
        }
        candidates.push(enriched);
      } catch (error) {
        errors.push({ provider: "ocr_space", message: error.message });
      }
    }

    if (config.baidu && config.baidu.enabled) {
      attempted += 1;
      try {
        const result = await recognizeWithBaidu(imagePath, config.baidu);
        const quality = scoreTextQuality(result.text);
        const enriched = { ...result, quality };
        if (quality.quality === "high") {
          return enriched;
        }
        candidates.push(enriched);
      } catch (error) {
        errors.push({ provider: "baidu", message: error.message });
      }
    }

    if (candidates.length > 0) {
      const best = candidates.sort((a, b) => b.quality.score - a.quality.score)[0];
      return {
        ...best,
        degraded: true,
        reason: "low_confidence_result",
        errors,
      };
    }

    return {
      ...manualFallback(),
      reason: attempted === 0 ? "no_provider_enabled" : "all_providers_failed",
      errors,
    };
  }

  async function testProvider(providerName, overrideConfig) {
    const config = resolveConfig(configOrResolver, overrideConfig);

    if (providerName === "ocrSpace") {
      return testOcrSpaceCredentials(config.ocrSpace || {});
    }

    if (providerName === "baidu") {
      return testBaiduCredentials(config.baidu || {});
    }

    if (providerName === "gemini") {
      return testGeminiCredentials(config.gemini || {});
    }

    throw new Error(`Unknown OCR provider: ${providerName}`);
  }

  async function fetchGeminiModels(overrideConfig) {
    const config = resolveConfig(configOrResolver, overrideConfig);
    return listGeminiModels(config.gemini || {});
  }

  async function interpretTreatment(input, overrideConfig) {
    const config = resolveConfig(configOrResolver, overrideConfig);
    if (!config.gemini || !config.gemini.enabled) {
      return {
        ok: false,
        reason: "gemini_not_enabled",
        message: "Gemini 未启用，无法生成AI解读",
      };
    }

    try {
      return await interpretTreatmentWithGemini(config.gemini, input || {});
    } catch (error) {
      return {
        ok: false,
        reason: "gemini_interpret_failed",
        message: error.message || "AI解读失败",
      };
    }
  }

  return {
    fetchGeminiModels,
    interpretTreatment,
    recognizeText,
    testProvider,
  };
}

module.exports = {
  createOcrService,
};
