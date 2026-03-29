const { ensureReadableImagePath } = require("./imagePath");

const API_BASES = [
  "https://generativelanguage.googleapis.com/v1beta",
  "https://generativelanguage.googleapis.com/v1",
];

const PRESCRIPTION_FOCUS_KEYWORDS = [
  "处方",
  "药方",
  "用药",
  "处理措施",
  "处置意见",
  "医嘱",
  "中药",
  "每味",
  "克",
  "g",
  "煎服",
  "日一剂",
];

function request(options) {
  return new Promise((resolve, reject) => {
    wx.request({
      ...options,
      success: resolve,
      fail: reject,
    });
  });
}

function readFileAsBase64(imagePath) {
  const fs = wx.getFileSystemManager();
  return fs.readFileSync(imagePath, "base64");
}

function inferMimeType(path) {
  const value = String(path || "").toLowerCase();
  if (value.endsWith(".png")) {
    return "image/png";
  }
  if (value.endsWith(".webp")) {
    return "image/webp";
  }
  return "image/jpeg";
}

function extractGeminiText(payload) {
  const candidates = (payload && payload.candidates) || [];
  if (!candidates[0] || !candidates[0].content || !Array.isArray(candidates[0].content.parts)) {
    return "";
  }
  return candidates[0].content.parts
    .map((part) => String(part.text || ""))
    .join("\n")
    .trim();
}

function parseStructuredGeminiText(rawText) {
  const source = String(rawText || "").trim();
  if (!source) {
    return {
      plainText: "",
      tableMarkdown: "",
      keyFields: {},
      combinedText: "",
    };
  }

  const codeBlockMatch = source.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const jsonCandidate = codeBlockMatch ? codeBlockMatch[1].trim() : source;

  try {
    const parsed = JSON.parse(jsonCandidate);
    const plainText = String(parsed.plain_text || "").trim();
    const tableMarkdown = String(parsed.table_markdown || "").trim();
    const keyFields = parsed.key_fields && typeof parsed.key_fields === "object" ? parsed.key_fields : {};
    const combinedText = [plainText, tableMarkdown].filter(Boolean).join("\n\n");
    return {
      plainText,
      tableMarkdown,
      keyFields,
      combinedText,
    };
  } catch (error) {
    return {
      plainText: source,
      tableMarkdown: "",
      keyFields: {},
      combinedText: source,
    };
  }
}

function parseJsonFromModelText(rawText) {
  const source = String(rawText || "").trim();
  if (!source) {
    return null;
  }
  const codeBlockMatch = source.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const jsonCandidate = codeBlockMatch ? codeBlockMatch[1].trim() : source;
  const normalized = jsonCandidate
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/,\s*([}\]])/g, "$1");

  const candidates = [normalized];
  const firstBrace = normalized.indexOf("{");
  const lastBrace = normalized.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    candidates.push(normalized.slice(firstBrace, lastBrace + 1));
  }

  try {
    for (const text of candidates) {
      try {
        return JSON.parse(text);
      } catch (error) {
        // try next candidate
      }
    }
    return null;
  } catch (outerError) {
    return null;
  }
}

function parseInterpretationFromLooseText(rawText) {
  const source = String(rawText || "").trim();
  if (!source) {
    return null;
  }

  const pick = (patterns) => {
    for (const pattern of patterns) {
      const matched = source.match(pattern);
      if (matched && matched[1]) {
        return String(matched[1]).trim();
      }
    }
    return "";
  };

  const summary = pick([/核心说明[：:]\s*([^\n]+)/i, /summary["'\s:：]+([^\n]+)/i]);
  const medicationPlan = pick([/用药要点[：:]\s*([^\n]+)/i, /medication_plan["'\s:：]+([^\n]+)/i]);
  const careAdvice = pick([/护理建议[：:]\s*([^\n]+)/i, /care_advice["'\s:：]+([^\n]+)/i]);
  const followUp = pick([/复诊提示[：:]\s*([^\n]+)/i, /follow_up["'\s:：]+([^\n]+)/i]);
  const riskFlags = pick([/风险提醒[：:]\s*([^\n]+)/i, /risk_flags["'\s:：]+([^\n]+)/i]);

  const fallbackLines = source
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => !/^(```|\{\s*"|\})/.test(line));

  const fallbackSummary = fallbackLines.slice(0, 3).join("；");

  if (!summary && !medicationPlan && !careAdvice && !followUp && !riskFlags && !fallbackSummary) {
    return null;
  }

  return {
    summary: summary || fallbackSummary,
    medication_plan: medicationPlan,
    care_advice: careAdvice,
    follow_up: followUp,
    risk_flags: riskFlags,
  };
}

function normalizeUsefulText(value) {
  const text = String(value || "").trim();
  if (!text || text === "未明确" || /^n\/?a$/i.test(text)) {
    return "";
  }
  return text;
}

function buildGeminiOcrPrompt() {
  return [
    "You are an OCR extraction engine for medical records.",
    "Input includes one image.",
    "Ignore phone UI overlays (status bar, gallery UI, black bars) and focus on the paper document region.",
    "The image may be rotated, skewed, perspective-distorted, or shadowed.",
    "First, mentally correct orientation and perspective.",
    "Then extract text accurately.",
    "If table-like content exists, convert it to complete Markdown tables with headers and all visible rows.",
    "Prescription/medication table must be extracted completely if visible.",
    "Pay extra attention to sections titled 处理/处理措施/处置意见/医嘱/处方/药方/用药.",
    "Output STRICT JSON only, no explanations, no extra text.",
    "JSON schema:",
    '{"plain_text":"string","table_markdown":"string","key_fields":{"patient":"string","visit_date":"string","title":"string","diagnosis":"string","prescription":"string","treatment_advice":"string"}}',
    "If no table is found, return table_markdown as empty string.",
  ].join(" ");
}

function hasDoseUnit(text) {
  const source = String(text || "");
  return /(\d+(?:\.\d+)?)\s*(g|克|mg|ml|片|粒|袋|支|剂|丸)/i.test(source);
}

async function extractPrescriptionAdviceWithGemini(model, apiKey, mimeType, imageBase64, keywords = []) {
  const keywordLine = Array.isArray(keywords) && keywords.length > 0 ? keywords.join("、") : "处方、药方、用药、处理措施";
  const payload = {
    contents: [
      {
        role: "user",
        parts: [
          {
            text: [
              "Focus only on prescription and treatment instruction in this medical image.",
              "Capture medicine names, dose/frequency, and disposal/doctor advice.",
              "Do NOT omit any medicine item.",
              "For traditional Chinese medicine, each herb dosage must be kept in detail (e.g. xx 10g/10克).",
              "If there is dosage unit in the image, keep unit verbatim.",
              `Key hints to scan carefully: ${keywordLine}.`,
              "Return STRICT JSON only:",
              '{"prescription":"string","treatment_advice":"string"}',
              "If a field is not visible, return empty string.",
            ].join(" "),
          },
          {
            inlineData: {
              mimeType,
              data: imageBase64,
            },
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0,
      maxOutputTokens: 768,
    },
  };

  const extracted = await callGeminiGenerate(model, apiKey, payload);
  const parsed = parseJsonFromModelText(extractGeminiText(extracted));
  if (!parsed || typeof parsed !== "object") {
    return {
      prescription: "",
      treatmentAdvice: "",
    };
  }

  return {
    prescription: String(parsed.prescription || "").trim(),
    treatmentAdvice: String(parsed.treatment_advice || "").trim(),
  };
}

function isRetryableModelError(message) {
  return /not found|not supported|unsupported|invalid model|permission|not available/i.test(
    String(message || "")
  );
}

function isExcludedModel(name) {
  const n = String(name || "").toLowerCase();
  return ["tts", "audio", "live", "computer-use", "embedding", "gemma", "veo", "lyria"].some((x) =>
    n.includes(x)
  );
}

function normalizeSelectableModels(models) {
  return models
    .filter((model) => {
      const methods = Array.isArray(model.supportedGenerationMethods)
        ? model.supportedGenerationMethods
        : [];
      const name = String(model.name || "");
      return methods.includes("generateContent") && /gemini/i.test(name) && !isExcludedModel(name);
    })
    .map((model) => ({
      name: String(model.name || "").replace(/^models\//, ""),
      displayName: model.displayName || String(model.name || "").replace(/^models\//, ""),
      inputTokenLimit: model.inputTokenLimit || 0,
      outputTokenLimit: model.outputTokenLimit || 0,
    }));
}

function rankModel(name) {
  const n = String(name || "").toLowerCase();
  if (n === "gemini-2.5-pro") {
    return 800;
  }
  if (n.includes("gemini-pro-latest")) {
    return 790;
  }
  if (n.includes("gemini-2.5-pro")) {
    return 780;
  }
  if (n.includes("gemini-3") && n.includes("pro")) {
    return 770;
  }
  if (n.includes("pro")) {
    return 760;
  }
  if (n.includes("gemini-2.5-flash")) {
    return 740;
  }
  if (n.includes("flash")) {
    return 720;
  }
  return 700;
}

function pickPreferredModel(models, preferred) {
  if (!Array.isArray(models) || models.length === 0) {
    return null;
  }
  if (preferred && models.some((m) => m.name === preferred)) {
    return preferred;
  }

  const ranked = [...models].sort((a, b) => {
    const aScore = rankModel(a.name);
    const bScore = rankModel(b.name);
    if (aScore !== bScore) {
      return bScore - aScore;
    }
    return (b.inputTokenLimit || 0) - (a.inputTokenLimit || 0);
  });

  return ranked[0].name;
}

async function callGeminiApi(path, apiKey, method, payload, timeout = 90000) {
  let lastError = null;

  for (const base of API_BASES) {
    try {
      const response = await request({
        url: `${base}${path}`,
        method,
        timeout,
        header: {
          "content-type": "application/json",
          "x-goog-api-key": apiKey,
        },
        data: payload,
      });

      const body = response.data || {};
      if (body.error) {
        throw new Error(body.error.message || "Gemini request failed");
      }
      return body;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error("Gemini API request failed");
}

async function listRawModels(apiKey) {
  const payload = await callGeminiApi("/models", apiKey, "GET", undefined, 30000);
  return Array.isArray(payload.models) ? payload.models : [];
}

async function callGeminiGenerate(model, apiKey, payload) {
  return callGeminiApi(`/models/${encodeURIComponent(model)}:generateContent`, apiKey, "POST", payload, 180000);
}

function clampOrientation(value) {
  const n = Number(value);
  if ([0, 90, 180, 270].includes(n)) {
    return n;
  }
  return 0;
}

function parseOrientationFromText(text) {
  const raw = String(text || "").trim();
  if (!raw) {
    return 0;
  }
  const codeBlockMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const jsonCandidate = codeBlockMatch ? codeBlockMatch[1].trim() : raw;

  try {
    const parsed = JSON.parse(jsonCandidate);
    if (parsed && typeof parsed.angle !== "undefined") {
      return clampOrientation(parsed.angle);
    }
  } catch (error) {
    // fallback to regex
  }

  const matched = raw.match(/\b(0|90|180|270)\b/);
  return matched ? clampOrientation(matched[1]) : 0;
}

async function detectImageOrientation(model, apiKey, mimeType, imageBase64) {
  const payload = {
    contents: [
      {
        role: "user",
        parts: [
          {
            text: [
              "Detect orientation of this document image.",
              "Return ONLY JSON in one line:",
              '{"angle":0}',
              "angle is clockwise rotation from upright.",
              "Allowed: 0, 90, 180, 270.",
            ].join(" "),
          },
          {
            inlineData: {
              mimeType,
              data: imageBase64,
            },
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0,
      maxOutputTokens: 32,
    },
  };

  const orientationPayload = await callGeminiGenerate(model, apiKey, payload);
  return parseOrientationFromText(extractGeminiText(orientationPayload));
}

async function recognizeWithGemini(imagePath, config) {
  if (!config || !config.apiKey) {
    throw new Error("Gemini API key is not configured");
  }

  let model = config.model || "gemini-2.5-pro";
  const localPath = await ensureReadableImagePath(imagePath);
  const imageBase64 = readFileAsBase64(localPath);
  const mimeType = inferMimeType(localPath);

  const requestPayload = {
    contents: [
      {
        role: "user",
        parts: [
          { text: buildGeminiOcrPrompt() },
          {
            inlineData: {
              mimeType,
              data: imageBase64,
            },
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0,
    },
  };

  let orientation = 0;
  try {
    orientation = await detectImageOrientation(model, config.apiKey, mimeType, imageBase64);
  } catch (error) {
    orientation = 0;
  }

  if (orientation) {
    requestPayload.contents[0].parts[0].text += ` The image appears rotated ${orientation} degrees clockwise from upright. Virtually rotate it back before OCR.`;
  }

  let payload;
  try {
    payload = await callGeminiGenerate(model, config.apiKey, requestPayload);
  } catch (error) {
    if (!isRetryableModelError(error.message)) {
      throw error;
    }
    const models = normalizeSelectableModels(await listRawModels(config.apiKey));
    const fallbackModel = pickPreferredModel(models, null);
    if (!fallbackModel) {
      throw new Error("Gemini key is valid but no usable model found for generateContent");
    }
    model = fallbackModel;
    payload = await callGeminiGenerate(model, config.apiKey, requestPayload);
  }

  const rawText = extractGeminiText(payload);
  const structured = parseStructuredGeminiText(rawText);

  const keyFields = {
    patient: String((structured.keyFields && structured.keyFields.patient) || "").trim(),
    visit_date: String((structured.keyFields && structured.keyFields.visit_date) || "").trim(),
    title: String((structured.keyFields && structured.keyFields.title) || "").trim(),
    diagnosis: String((structured.keyFields && structured.keyFields.diagnosis) || "").trim(),
    prescription: String((structured.keyFields && structured.keyFields.prescription) || "").trim(),
    treatment_advice: String((structured.keyFields && structured.keyFields.treatment_advice) || "").trim(),
  };

  const needsFocusedExtraction = !keyFields.prescription || !keyFields.treatment_advice;
  const prescriptionNeedsDetail =
    Boolean(keyFields.prescription) && /中药|方剂|煎服|日一剂/.test(keyFields.prescription) && !hasDoseUnit(keyFields.prescription);

  if (needsFocusedExtraction || prescriptionNeedsDetail) {
    const keywordTries = [
      PRESCRIPTION_FOCUS_KEYWORDS,
      [...PRESCRIPTION_FOCUS_KEYWORDS, "方药", "剂量", "规格", "每次", "每日", "bid", "tid", "qid"],
    ];

    for (const hints of keywordTries) {
      try {
        const focused = await extractPrescriptionAdviceWithGemini(
          model,
          config.apiKey,
          mimeType,
          imageBase64,
          hints
        );
        if (focused.prescription) {
          keyFields.prescription = focused.prescription;
        }
        if (focused.treatmentAdvice) {
          keyFields.treatment_advice = focused.treatmentAdvice;
        }

        if (keyFields.prescription && keyFields.treatment_advice) {
          break;
        }
        if (keyFields.prescription && !/中药|方剂|煎服|日一剂/.test(keyFields.prescription)) {
          break;
        }
        if (keyFields.prescription && hasDoseUnit(keyFields.prescription)) {
          break;
        }
      } catch (error) {
        // try next hint set
      }
    }
  }

  structured.keyFields = keyFields;
  const text = structured.combinedText;
  if (!text) {
    throw new Error("Gemini returned empty text");
  }

  return {
    ok: true,
    provider: "gemini",
    model,
    orientation,
    structured,
    text,
  };
}

async function testGeminiCredentials(config) {
  if (!config || !config.apiKey) {
    throw new Error("Gemini API key is not configured");
  }

  const models = normalizeSelectableModels(await listRawModels(config.apiKey));
  if (models.length === 0) {
    throw new Error("Gemini key is valid but no usable models available");
  }

  const selected = pickPreferredModel(models, config.model || "gemini-2.5-pro");
  return {
    ok: true,
    provider: "gemini",
    message: `Gemini key is valid. Recommended model: ${selected}`,
  };
}

async function listGeminiModels(config) {
  if (!config || !config.apiKey) {
    throw new Error("Gemini API key is not configured");
  }
  const selectable = normalizeSelectableModels(await listRawModels(config.apiKey));
  if (selectable.length === 0) {
    throw new Error("No usable Gemini models found for this key");
  }
  return selectable;
}

async function interpretTreatmentWithGemini(config, input) {
  if (!config || !config.apiKey) {
    throw new Error("Gemini API key is not configured");
  }
  const model = config.model || "gemini-2.5-pro";
  const prescription = String((input && input.prescription) || "").trim();
  const advice = String((input && input.treatmentAdvice) || "").trim();
  const examResult = String((input && input.examResult) || "").trim();
  const stylePrompt = String((input && input.stylePrompt) || "").trim();
  if (!prescription && !advice) {
    throw new Error("Prescription or treatment advice is required");
  }

  const prompt = [
    "You are a clinical note assistant for a personal medical record app.",
    "Explain the doctor's prescription and treatment advice in plain Chinese.",
    "Use a professional but easy-to-understand tone.",
    "If this is Chinese herbal prescription, keep each herb and dosage details exactly (e.g. 10g/10克) and DO NOT omit any item.",
    "For western medicine, include frequency, dose and key precautions when present.",
    "Return STRICT JSON only, no markdown, no extra text.",
    'Schema: {"summary":"string","medication_plan":"string","care_advice":"string","follow_up":"string","risk_flags":"string"}',
    "Keep each field concise and patient-friendly.",
    "Do not provide diagnosis. If info is missing, write '未明确'.",
    stylePrompt ? `Style preference: ${stylePrompt}` : "",
    `Exam result: ${examResult || "未提供"}`,
    `Prescription: ${prescription || "未提供"}`,
    `Treatment advice: ${advice || "未提供"}`,
  ].filter(Boolean).join(" ");

  const payload = await callGeminiGenerate(model, config.apiKey, {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 512,
    },
  });

  const rawText = extractGeminiText(payload);
  const parsed = parseJsonFromModelText(rawText) || parseInterpretationFromLooseText(rawText);
  const safeParsed = parsed && typeof parsed === "object" ? parsed : { summary: String(rawText || "").trim() };

  const summary = normalizeUsefulText(safeParsed.summary);
  const medicationPlan = normalizeUsefulText(safeParsed.medication_plan);
  const careAdvice = normalizeUsefulText(safeParsed.care_advice);
  const followUp = normalizeUsefulText(safeParsed.follow_up);
  const riskFlags = normalizeUsefulText(safeParsed.risk_flags);

  const lines = [
    "### AI解读（药方/处置意见）",
  ];
  if (summary) {
    lines.push(`- 核心说明：${summary}`);
  }
  if (medicationPlan) {
    lines.push(`- 用药要点：${medicationPlan}`);
  }
  if (careAdvice) {
    lines.push(`- 护理建议：${careAdvice}`);
  }
  if (followUp) {
    lines.push(`- 复诊提示：${followUp}`);
  }
  if (riskFlags) {
    lines.push(`- 风险提醒：${riskFlags}`);
  }
  if (lines.length === 1) {
    lines.push("- 暂无可用解读，请检查药方文本后重试。");
  }

  const markdown = lines.join("\n");

  return {
    ok: true,
    provider: "gemini",
    model,
    markdown,
    structured: {
      summary,
      medicationPlan,
      careAdvice,
      followUp,
      riskFlags,
    },
  };
}

module.exports = {
  interpretTreatmentWithGemini,
  listGeminiModels,
  recognizeWithGemini,
  testGeminiCredentials,
};
