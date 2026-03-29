function escapeMarkdown(text) {
  return String(text || "").replace(/[\\`*_{}\[\]()#+\-.!|]/g, "\\$&");
}

function buildCaseMarkdown(record, categoryName) {
  const lines = [];
  lines.push(`## ${escapeMarkdown(record.title)} (${record.case_date})`);
  lines.push("");
  lines.push(`- Case ID: ${record.case_id}`);
  lines.push(`- Patient: ${escapeMarkdown(record.patient || "")}`);
  lines.push(`- Category: ${escapeMarkdown(categoryName || record.category_id || "")}`);
  lines.push(`- Updated At: ${record.updated_at}`);
  lines.push("");
  if (record.exam_result) {
    lines.push("### Exam Result");
    lines.push(escapeMarkdown(record.exam_result));
    lines.push("");
  }
  if (record.treatment_advice) {
    lines.push("### Treatment Advice");
    lines.push(escapeMarkdown(record.treatment_advice));
    lines.push("");
  }
  if (record.ai_interpretation) {
    lines.push("### AI Interpretation");
    lines.push(escapeMarkdown(record.ai_interpretation));
    lines.push("");
  }
  if (record.notes) {
    lines.push("### Notes");
    lines.push(escapeMarkdown(record.notes));
    lines.push("");
  }
  if (Array.isArray(record.image_paths) && record.image_paths.length > 0) {
    lines.push("### Images");
    record.image_paths.forEach((img, index) => {
      lines.push(`- [Image ${index + 1}](${img})`);
    });
    lines.push("");
  }
  return lines.join("\n");
}

function createMarkdownExportService() {
  function generateMarkdown(records, categories) {
    const list = Array.isArray(records) ? records : [];
    const categoryMap = Array.isArray(categories)
      ? categories.reduce((acc, c) => {
          acc[c.category_id] = c.name;
          return acc;
        }, {})
      : {};

    const lines = [
      "# Medical Case Export",
      "",
      `Generated At: ${new Date().toISOString()}`,
      `Total Cases: ${list.length}`,
      "",
      "---",
      "",
    ];

    list.forEach((record) => {
      lines.push(buildCaseMarkdown(record, categoryMap[record.category_id]));
      lines.push("---");
      lines.push("");
    });

    return lines.join("\n");
  }

  function saveMarkdown(content) {
    if (typeof wx === "undefined") {
      throw new Error("wx runtime is not available");
    }
    const fs = wx.getFileSystemManager();
    const base = wx.env.USER_DATA_PATH;
    const stamp = Date.now();
    const mdPath = `${base}/cases-export-${stamp}.md`;
    const txtPath = `${base}/cases-export-${stamp}.txt`;
    fs.writeFileSync(mdPath, content, "utf8");
    fs.writeFileSync(txtPath, content, "utf8");
    return {
      mdPath,
      txtPath,
    };
  }

  return {
    generateMarkdown,
    saveMarkdown,
  };
}

module.exports = {
  createMarkdownExportService,
};
