function normalizeKey(rawKey) {
  const key = String(rawKey || "").trim().toLowerCase();
  const aliasMap = {
    "患者": "patient",
    "姓名": "patient",
    "患者姓名": "patient",
    "patient": "patient",
    "日期": "date",
    "检查日期": "date",
    "就诊日期": "date",
    "就诊时间": "date",
    "时间": "date",
    "date": "date",
    "标题": "title",
    "病例标题": "title",
    "主标题": "title",
    "医院": "hospital",
    "科室": "department",
    "医生": "doctor",
    "诊断": "diagnosis",
    "初步诊断": "diagnosis",
    "临床诊断": "diagnosis",
    "检查结果": "exam_result",
    "检验结果": "exam_result",
    "化验结果": "exam_result",
    "结果": "exam_result",
    "主诉": "complaint",
    "医嘱": "treatment_advice",
    "处理": "treatment_advice",
    "处理措施": "treatment_advice",
    "处置意见": "treatment_advice",
    "治疗建议": "treatment_advice",
    "用药": "prescription",
    "药方": "prescription",
    "处方": "prescription",
    "prescription": "prescription",
  };
  return aliasMap[key] || key;
}

function pickFromTableByAliases(tables, aliases) {
  if (!Array.isArray(tables) || tables.length === 0) {
    return "";
  }
  const aliasSet = aliases.map((item) => normalizeKey(item));

  for (const table of tables) {
    const headers = Array.isArray(table.headers) ? table.headers.map((h) => normalizeKey(h)) : [];
    if (headers.length === 0) {
      continue;
    }

    for (let i = 0; i < headers.length; i += 1) {
      const header = headers[i];
      if (!aliasSet.includes(header)) {
        continue;
      }
      for (const row of table.rows || []) {
        const value = String((row && row[i]) || "").trim();
        if (value) {
          return value;
        }
      }
    }
  }

  return "";
}

function normalizeHeaderList(headers) {
  return (headers || []).map((h) => normalizeKey(h));
}

function isMedicationTable(headers) {
  const list = normalizeHeaderList(headers);
  const hasName = list.some((h) => ["药品名称", "药名", "药物", "prescription"].includes(h));
  const hasUsage = list.some((h) => ["用法", "用量", "频次", "数量", "规格"].includes(h));
  return hasName && hasUsage;
}

function buildPrescriptionFromTables(tables) {
  if (!Array.isArray(tables) || tables.length === 0) {
    return "";
  }

  for (const table of tables) {
    const headers = Array.isArray(table.headers) ? table.headers : [];
    if (!isMedicationTable(headers)) {
      continue;
    }

    const rows = Array.isArray(table.rows) ? table.rows : [];
    const merged = rows
      .map((row) => {
        const cols = Array.isArray(row) ? row.map((c) => String(c || "").trim()).filter(Boolean) : [];
        if (cols.length === 0) {
          return "";
        }
        return cols.join(" / ");
      })
      .filter(Boolean);

    if (merged.length > 0) {
      return merged.join("\n");
    }
  }

  return "";
}

function parseKeyValueLines(text) {
  const fields = {};
  const lines = String(text || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  for (const line of lines) {
    const match = line.match(/^([^:：]{1,40})[:：]\s*(.+)$/);
    if (!match) {
      continue;
    }
    const key = normalizeKey(match[1]);
    const value = String(match[2] || "").trim();
    if (!value) {
      continue;
    }
    fields[key] = value;
  }

  return fields;
}

function parseMarkdownTables(markdown) {
  const lines = String(markdown || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const tables = [];
  let i = 0;
  while (i < lines.length) {
    const headerLine = lines[i];
    const separatorLine = lines[i + 1] || "";
    if (!/^\|.*\|$/.test(headerLine) || !/^\|?\s*[-:]+/.test(separatorLine)) {
      i += 1;
      continue;
    }

    const headers = headerLine
      .split("|")
      .map((item) => item.trim())
      .filter(Boolean);

    const rows = [];
    i += 2;
    while (i < lines.length && /^\|.*\|$/.test(lines[i])) {
      const row = lines[i]
        .split("|")
        .map((item) => item.trim())
        .filter(Boolean);
      if (row.length > 0) {
        rows.push(row);
      }
      i += 1;
    }

    tables.push({ headers, rows });
  }

  return tables;
}

function extractMedicalRecord(plainText, tableMarkdown) {
  const fields = parseKeyValueLines(plainText);
  const tables = parseMarkdownTables(tableMarkdown);

  if (!fields.patient) {
    fields.patient = pickFromTableByAliases(tables, ["患者", "姓名", "患者姓名"]);
  }
  if (!fields.date) {
    fields.date = pickFromTableByAliases(tables, ["日期", "就诊日期", "就诊时间", "时间", "检查日期"]);
  }
  if (!fields.title) {
    fields.title = pickFromTableByAliases(tables, ["标题", "病例标题"]);
  }
  if (!fields.exam_result) {
    fields.exam_result = pickFromTableByAliases(tables, ["检查结果", "检验结果", "化验结果", "结果", "诊断"]);
  }
  if (!fields.exam_result && fields.diagnosis) {
    fields.exam_result = fields.diagnosis;
  }
  if (!fields.treatment_advice) {
    fields.treatment_advice = pickFromTableByAliases(tables, ["处置意见", "医嘱", "治疗建议"]);
  }
  if (!fields.prescription) {
    fields.prescription = pickFromTableByAliases(tables, ["处方", "药方", "用药"]);
  }
  if (!fields.prescription) {
    fields.prescription = buildPrescriptionFromTables(tables);
  }

  return {
    fields,
    tables,
    fieldCount: Object.keys(fields).length,
    tableCount: tables.length,
  };
}

module.exports = {
  extractMedicalRecord,
  parseKeyValueLines,
  parseMarkdownTables,
};
