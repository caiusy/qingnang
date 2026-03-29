const RULES = [
  {
    key: "respiratory",
    keywordPatterns: [/咳嗽/, /咳痰/, /咽痛/, /呼吸道/, /肺部?/, /鼻塞/, /流涕/],
    categoryNamePatterns: [/呼吸/, /肺/],
  },
  {
    key: "cardio",
    keywordPatterns: [/胸闷/, /胸痛/, /心悸/, /高血压/, /心电图/, /冠心/],
    categoryNamePatterns: [/心/, /血压/, /循环/],
  },
  {
    key: "gastro",
    keywordPatterns: [/腹痛/, /腹泻/, /恶心/, /呕吐/, /胃炎/, /肠/],
    categoryNamePatterns: [/消化/, /胃肠/, /肠胃/],
  },
  {
    key: "infection",
    keywordPatterns: [/感染/, /炎症/, /发热/, /抗生素/, /阿莫西林/, /头孢/],
    categoryNamePatterns: [/感染/, /发热/],
  },
];

function normalizeText(value) {
  return String(value || "").toLowerCase();
}

function extractKeywords(input = {}) {
  const text = normalizeText([
    input.examResult,
    input.treatmentAdvice,
    input.prescription,
    input.notes,
    input.rawText,
  ].filter(Boolean).join("\n"));

  const keywords = [];
  for (const rule of RULES) {
    if (rule.keywordPatterns.some((pattern) => pattern.test(text))) {
      keywords.push(rule.key);
    }
  }

  return Array.from(new Set(keywords));
}

function pickCategoryByKeywords(categories, keywords) {
  const list = Array.isArray(categories) ? categories : [];
  const keys = Array.isArray(keywords) ? keywords : [];
  if (list.length === 0 || keys.length === 0) {
    return null;
  }

  for (const key of keys) {
    const rule = RULES.find((item) => item.key === key);
    if (!rule) {
      continue;
    }

    const matched = list.find((category) => {
      const name = normalizeText(category.name);
      return rule.categoryNamePatterns.some((pattern) => pattern.test(name));
    });
    if (matched) {
      return matched;
    }
  }

  return null;
}

module.exports = {
  extractKeywords,
  pickCategoryByKeywords,
};
