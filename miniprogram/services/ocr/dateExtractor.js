function pad2(value) {
  return String(value).padStart(2, "0");
}

function toIsoDate(year, month, day) {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) {
    return null;
  }
  if (y < 1900 || y > 2099) {
    return null;
  }
  if (m < 1 || m > 12 || d < 1 || d > 31) {
    return null;
  }
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

function extractAllDateCandidates(text) {
  const source = String(text || "");
  const pattern = /(20\d{2}|19\d{2})[\-\/.年]\s*(1[0-2]|0?[1-9])[\-\/.月]\s*(3[01]|[12]\d|0?[1-9])(?:日)?/g;
  const list = [];
  let match;

  while ((match = pattern.exec(source)) !== null) {
    const iso = toIsoDate(match[1], match[2], match[3]);
    if (iso) {
      list.push({
        value: iso,
        index: match.index,
      });
    }
  }

  return list;
}

function scoreContext(source, index) {
  const left = source.slice(Math.max(0, index - 16), index).toLowerCase();
  let score = 0;
  if (/就诊|日期|时间|门诊|病历/.test(left)) {
    score += 2;
  }
  if (/出生|生产|有效期/.test(left)) {
    score -= 1;
  }
  return score;
}

function extractBestDate(text) {
  const source = String(text || "");
  const candidates = extractAllDateCandidates(source);
  if (candidates.length === 0) {
    return null;
  }

  const ranked = candidates
    .map((item) => ({
      ...item,
      contextScore: scoreContext(source, item.index),
    }))
    .sort((a, b) => {
      if (a.contextScore !== b.contextScore) {
        return b.contextScore - a.contextScore;
      }
      return a.index - b.index;
    });

  return ranked[0].value;
}

function normalizeDateFromText(text) {
  return extractBestDate(text);
}

module.exports = {
  extractBestDate,
  extractAllDateCandidates,
  normalizeDateFromText,
};
