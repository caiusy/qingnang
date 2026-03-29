const { ensureUnlocked } = require("../../utils/auth");
const { extractKeywords, pickCategoryByKeywords } = require("../../services/caseClassifier");
const { extractMedicalRecord } = require("../../services/ocr/recordExtractor");
const { extractBestDate, normalizeDateFromText } = require("../../services/ocr/dateExtractor");

function buildTitleFromOcr(patient, examResult, treatmentAdvice, caseDate) {
  const p = String(patient || "").trim();
  const exam = String(examResult || "").trim();
  const advice = String(treatmentAdvice || "").trim();
  const date = String(caseDate || "").trim();

  const keyword = exam || advice;
  const shortKeyword = keyword ? keyword.slice(0, 18) : "就诊记录";
  if (p && date) {
    return `${p}-${date}-${shortKeyword}`;
  }
  if (p) {
    return `${p}-${shortKeyword}`;
  }
  if (date) {
    return `${date}-${shortKeyword}`;
  }
  return shortKeyword;
}

function compactText(value, maxLen = 22) {
  const text = String(value || "").trim();
  if (!text) {
    return "未识别";
  }
  return text.length > maxLen ? `${text.slice(0, maxLen)}...` : text;
}

function mergeTreatmentDetail(prescription, treatmentAdvice) {
  const rx = String(prescription || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join("， ");
  const advice = String(treatmentAdvice || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join("， ");

  if (rx && advice) {
    if (rx === advice) {
      return rx;
    }
    return `【药方】 ${rx}；【处置意见】 ${advice}`;
  }
  return rx || advice;
}

function splitTreatmentDetail(value) {
  const text = String(value || "");
  const rxMatch = text.match(/【药方】\s*([\s\S]*?)(?:【处置意见】|$)/);
  const adviceMatch = text.match(/【处置意见】\s*([\s\S]*)$/);
  if (rxMatch || adviceMatch) {
    return {
      prescription: String((rxMatch && rxMatch[1]) || "").trim(),
      treatmentAdvice: String((adviceMatch && adviceMatch[1]) || "").trim(),
    };
  }
  return {
    prescription: text.trim(),
    treatmentAdvice: "",
  };
}

function normalizeDenseLines(text) {
  const seen = new Set();
  return String(text || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => {
      if (!line) {
        return false;
      }
      if (seen.has(line)) {
        return false;
      }
      seen.add(line);
      return true;
    });
}

function buildRefinedNotes(plainText, extracted, keyFields) {
  const allLines = normalizeDenseLines(plainText);
  const blockers = [
    extracted.fields.patient,
    extracted.fields.date,
    extracted.fields.title,
    extracted.fields.exam_result,
    extracted.fields.treatment_advice,
    extracted.fields.prescription,
    keyFields.patient,
    keyFields.visit_date,
    keyFields.title,
    keyFields.diagnosis,
    keyFields.treatment_advice,
    keyFields.prescription,
  ]
    .map((item) => String(item || "").trim())
    .filter(Boolean);

  const preferredPatterns = [/主诉/, /现病史/, /既往史/, /过敏史/, /体格检查/, /门诊号/, /科室/, /复诊/, /注意事项/];
  const selected = allLines.filter((line) => {
    if (blockers.some((item) => item && line.includes(item))) {
      return false;
    }
    if (line.length < 5) {
      return false;
    }
    return preferredPatterns.some((pattern) => pattern.test(line));
  });

  const shortlist = selected.slice(0, 6);
  return shortlist.join("\n");
}

function appendRefinedNotes(currentNotes, refined) {
  const base = String(currentNotes || "").trim();
  const next = String(refined || "").trim();
  if (!next) {
    return base;
  }
  if (!base) {
    return next;
  }
  if (base.includes(next)) {
    return base;
  }
  return `${base}\n\n${next}`;
}

function buildOcrDraft(providerLabel, structured, extracted, keywords) {
  const payload = {
    provider: providerLabel,
    at: new Date().toISOString(),
    keyFields: extracted.fields,
    keywords: Array.isArray(keywords) ? keywords : [],
    plainText: String(structured.plainText || ""),
    tableMarkdown: String(structured.tableMarkdown || ""),
  };
  return JSON.stringify(payload, null, 2);
}

function confirmOcrFill(nextData, currentData) {
  const patient = nextData.patient || currentData.patient;
  const caseDate = nextData.case_date || currentData.case_date;
  const title = nextData.title || currentData.title;
  const examResult = nextData.exam_result || currentData.exam_result;
  const treatmentAdvice = nextData.treatment_advice || currentData.treatment_advice;

  const content = [
    `患者: ${compactText(patient, 18)}`,
    `日期: ${compactText(caseDate, 18)}`,
    `标题: ${compactText(title, 26)}`,
    `检查结果: ${compactText(examResult, 20)}`,
    `处置/药方: ${compactText(treatmentAdvice, 20)}`,
    "确认后将回填到病例表单。",
  ].join("\n");

  return new Promise((resolve) => {
    wx.showModal({
      title: "确认识别结果",
      content,
      confirmText: "应用",
      cancelText: "取消",
      success: (res) => {
        resolve(Boolean(res.confirm));
      },
      fail: () => {
        resolve(false);
      },
    });
  });
}

function getExtName(path) {
  const match = String(path || "").toLowerCase().match(/\.(jpg|jpeg|png|webp)$/);
  return match ? match[0] : ".jpg";
}

function getImageInfoAsync(src) {
  return new Promise((resolve, reject) => {
    wx.getImageInfo({
      src,
      success: resolve,
      fail: reject,
    });
  });
}

function downloadFileAsync(url) {
  return new Promise((resolve, reject) => {
    wx.downloadFile({
      url,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300 && res.tempFilePath) {
          resolve(res.tempFilePath);
          return;
        }
        reject(new Error(`download failed: ${res.statusCode}`));
      },
      fail: reject,
    });
  });
}

function canRead(path) {
  try {
    const fs = wx.getFileSystemManager();
    fs.accessSync(path);
    return true;
  } catch (error) {
    return false;
  }
}

function copyToUserDataPath(sourcePath) {
  const fs = wx.getFileSystemManager();
  const ext = getExtName(sourcePath);
  const target = `${wx.env.USER_DATA_PATH}/case-image-${Date.now()}-${Math.random().toString(36).slice(2, 7)}${ext}`;
  fs.copyFileSync(sourcePath, target);
  return target;
}

async function ensureStableImagePath(rawPath) {
  const source = String(rawPath || "").trim();
  if (!source) {
    throw new Error("empty image path");
  }

  if (source.startsWith(wx.env.USER_DATA_PATH)) {
    return source;
  }

  let readablePath = source;
  if (!canRead(readablePath)) {
    try {
      const info = await getImageInfoAsync(source);
      if (info && info.path) {
        readablePath = info.path;
      }
    } catch (error) {
      if (/^https?:\/\//i.test(source)) {
        readablePath = await downloadFileAsync(source);
      }
    }
  }

  if (!canRead(readablePath)) {
    throw new Error(`Image path is not readable: ${source}`);
  }

  return copyToUserDataPath(readablePath);
}

Page({
  data: {
    caseId: "",
    case_date: "",
    patient: "",
    title: "",
    exam_result: "",
    treatment_advice: "",
    ai_interpretation: "",
    notes: "",
    ocr_draft: "",
    ocr_provider: "",
    ocr_keywords_text: "",
    ocr_raw_text: "",
    ocr_table_markdown: "",
    show_ocr_raw: false,
    category_id: "uncategorized",
    category_name: "未分类",
    image_paths: [],
    categories: [],
  },

  onLoad(query) {
    this.setData({ caseId: query.caseId || "" });
  },

  onShow() {
    if (!ensureUnlocked()) {
      return;
    }

    const app = getApp();
    const { categoryRepository, caseRepository } = app.services;
    const categories = categoryRepository.list();
    const currentCategory = categories.find((item) => item.category_id === this.data.category_id);
    this.setData({
      categories,
      category_name: currentCategory ? currentCategory.name : "未分类",
    });

    if (this.data.caseId) {
      const record = caseRepository.getById(this.data.caseId);
      if (record) {
        const found = categories.find((item) => item.category_id === record.category_id);
        this.setData({
          ...record,
          category_name: found ? found.name : "未分类",
        });
      }
    }
  },

  setField(event) {
    const field = event.currentTarget.dataset.field;
    this.setData({ [field]: event.detail.value });
  },

  onCategoryChange(event) {
    const index = Number(event.detail.value);
    const category = this.data.categories[index];
    if (!category) {
      return;
    }
    this.setData({
      category_id: category.category_id,
      category_name: category.name,
    });
  },

  setToday() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    this.setData({ case_date: `${year}-${month}-${day}` });
  },

  chooseImage() {
    wx.chooseImage({
      count: 9,
      sizeType: ["compressed"],
      sourceType: ["album", "camera"],
      success: async (res) => {
        const paths = res.tempFilePaths || [];
        if (paths.length === 0) {
          return;
        }

        wx.showLoading({ title: "处理中..." });
        const stable = [];
        let skipped = 0;
        for (const path of paths) {
          try {
            const fixed = await ensureStableImagePath(path);
            stable.push(fixed);
          } catch (error) {
            if (canRead(path)) {
              stable.push(path);
            } else {
              skipped += 1;
            }
          }
        }
        wx.hideLoading();

        if (skipped > 0) {
          wx.showToast({ title: `${skipped}张图片不可读，已跳过`, icon: "none" });
        }

        const next = [...this.data.image_paths, ...stable];
        this.setData({ image_paths: next });
      },
      fail: () => {
        wx.showToast({ title: "选择图片失败", icon: "none" });
      },
    });
  },

  removeImage(event) {
    const index = Number(event.currentTarget.dataset.index);
    const next = this.data.image_paths.filter((_, i) => i !== index);
    this.setData({ image_paths: next });
  },

  clearTreatmentAdvice() {
    this.setData({ treatment_advice: "" });
    wx.showToast({ title: "已清空药方/处置意见", icon: "none" });
  },

  copyTreatmentAdvice() {
    const value = String(this.data.treatment_advice || "").trim();
    if (!value) {
      wx.showToast({ title: "暂无可复制药方", icon: "none" });
      return;
    }
    wx.setClipboardData({
      data: value,
      success: () => wx.showToast({ title: "药方已复制", icon: "success" }),
      fail: () => wx.showToast({ title: "复制失败", icon: "none" }),
    });
  },

  copyRawOcr() {
    const combined = [
      String(this.data.ocr_raw_text || "").trim(),
      String(this.data.ocr_table_markdown || "").trim(),
    ]
      .filter(Boolean)
      .join("\n\n");

    if (!combined) {
      wx.showToast({ title: "暂无可复制内容", icon: "none" });
      return;
    }

    wx.setClipboardData({
      data: combined,
      success: () => {
        wx.showToast({ title: "已复制原文", icon: "success" });
      },
      fail: () => {
        wx.showToast({ title: "复制失败", icon: "none" });
      },
    });
  },

  toggleRawOcr() {
    this.setData({ show_ocr_raw: !this.data.show_ocr_raw });
  },

  async runOcr() {
    const app = getApp();
    const { ocrService } = app.services;
    const firstImage = this.data.image_paths[0];

    if (!firstImage) {
      wx.showToast({ title: "请先添加图片", icon: "none" });
      return;
    }

    let imagePathForOcr = firstImage;
    try {
      imagePathForOcr = await ensureStableImagePath(firstImage);
      if (imagePathForOcr !== firstImage) {
        const next = [...this.data.image_paths];
        next[0] = imagePathForOcr;
        this.setData({ image_paths: next });
      }
    } catch (error) {
      wx.showModal({
        title: "图片需重新选择",
        content: "当前图片临时路径不可读，请删除后重新拍照/选图再识别。",
        showCancel: false,
      });
      return;
    }

    wx.showLoading({ title: "识别中..." });
    try {
      const result = await ocrService.recognizeText(imagePathForOcr);
      wx.hideLoading();

      if (!result.ok) {
        if (result.reason === "no_provider_enabled") {
          wx.showModal({
            title: "OCR 未启用",
            content: "请先到设置页开启 OCR 接口开关并保存配置。",
            confirmText: "去设置",
            success: (res) => {
              if (res.confirm) {
                wx.navigateTo({ url: "/pages/settings/index" });
              }
            },
          });
          return;
        }

        const firstError = (result.errors && result.errors[0]) || null;
        let detail = firstError ? `${firstError.provider}: ${firstError.message}` : "OCR不可用，请手动录入";
        if (firstError && /Image path is not readable|no such file or directory|readFileSync:fail/i.test(firstError.message || "")) {
          detail = "当前图片临时路径已失效，请先删除这张图片并重新拍照/选图，再执行识别。";
        }
        wx.showModal({
          title: "OCR 不可用",
          content: detail,
          showCancel: false,
        });
        return;
      }

      if (result.degraded) {
        wx.showModal({
          title: "识别完成（质量一般）",
          content: "已尽量输出可读结果。建议检查文本并手动修正关键字段。",
          showCancel: false,
        });
      }

      const providerLabel = result.model ? `${result.provider}:${result.model}` : result.provider;
      const structured = result.structured || { plainText: result.text, tableMarkdown: "" };
      const extracted = extractMedicalRecord(structured.plainText || result.text, structured.tableMarkdown || "");
      const keyFields = (structured && structured.keyFields) || {};
      const patientDetected = extracted.fields.patient || "";
      const dateDetectedByField = normalizeDateFromText(extracted.fields.date || "");
      const examResultDetected =
        extracted.fields.exam_result || extracted.fields.diagnosis || extracted.fields.result || keyFields.diagnosis || "";
      const treatmentAdviceDetected = mergeTreatmentDetail(
        extracted.fields.prescription || keyFields.prescription || "",
        extracted.fields.treatment_advice || keyFields.treatment_advice || ""
      );
      const keywords = extractKeywords({
        examResult: examResultDetected,
        treatmentAdvice: extracted.fields.treatment_advice || "",
        prescription: extracted.fields.prescription || "",
        rawText: structured.plainText || result.text,
      });

      const fieldLines = Object.keys(extracted.fields).map((key) => `- ${key}: ${extracted.fields[key]}`);
      if (keyFields.prescription) {
        fieldLines.push(`- key_fields.prescription: ${keyFields.prescription}`);
      }
      if (keyFields.treatment_advice) {
        fieldLines.push(`- key_fields.treatment_advice: ${keyFields.treatment_advice}`);
      }
      const refinedNotes = buildRefinedNotes(structured.plainText || result.text, extracted, keyFields);
      const nextData = {
        notes: appendRefinedNotes(this.data.notes, refinedNotes),
        ocr_provider: providerLabel,
        ocr_keywords_text: keywords.join(" / "),
        ocr_raw_text: structured.plainText || result.text,
        ocr_table_markdown: structured.tableMarkdown || "",
        ocr_draft: buildOcrDraft(providerLabel, structured, extracted, keywords),
      };

      if (!this.data.patient && (patientDetected || keyFields.patient)) {
        nextData.patient = patientDetected || keyFields.patient;
      }

      if (!this.data.exam_result && examResultDetected) {
        nextData.exam_result = examResultDetected;
      }

      if (!this.data.treatment_advice && treatmentAdviceDetected) {
        nextData.treatment_advice = treatmentAdviceDetected;
      }

      if (!this.data.case_date) {
        const detectedDate =
          dateDetectedByField || normalizeDateFromText(keyFields.visit_date || "") || extractBestDate(structured.plainText || result.text);
        if (detectedDate) {
          nextData.case_date = detectedDate;
        }
      }

      if (!this.data.title) {
        const builtTitle = extracted.fields.title || keyFields.title || buildTitleFromOcr(
          nextData.patient || this.data.patient,
          nextData.exam_result || this.data.exam_result || examResultDetected,
          nextData.treatment_advice || this.data.treatment_advice || treatmentAdviceDetected,
          nextData.case_date || this.data.case_date
        );
        if (builtTitle) {
          nextData.title = builtTitle;
        }
      }

      if ((!this.data.category_id || this.data.category_id === "uncategorized") && keywords.length > 0) {
        const matchedCategory = pickCategoryByKeywords(this.data.categories, keywords);
        if (matchedCategory) {
          nextData.category_id = matchedCategory.category_id;
          nextData.category_name = matchedCategory.name;
        }
      }

      const shouldApply = await confirmOcrFill(nextData, this.data);
      if (!shouldApply) {
        wx.showToast({ title: "已取消回填", icon: "none" });
        return;
      }

      const dateDetectedNow = nextData.case_date && !this.data.case_date;
      this.setData(nextData);
      wx.showToast({
        title: dateDetectedNow ? `识别完成，日期:${nextData.case_date}` : "识别完成",
        icon: "success",
      });
    } catch (error) {
      wx.hideLoading();
      wx.showToast({ title: error.message, icon: "none" });
    }
  },

  async runAiInterpretation() {
    const app = getApp();
    const { ocrService } = app.services;
    const mergedTreatment = String(this.data.treatment_advice || "").trim();
    const split = splitTreatmentDetail(mergedTreatment);
    const prescription = split.prescription || mergedTreatment;
    const treatmentAdvice = split.treatmentAdvice;
    const examResult = String(this.data.exam_result || "").trim();

    if (!prescription) {
      wx.showToast({ title: "请先填写药方/处置意见", icon: "none" });
      return;
    }

    const confirmed = await new Promise((resolve) => {
      wx.showModal({
        title: "开始 AI 专业解读",
        content: "将基于当前药方/处置意见生成专业解读，你可在生成后继续编辑。",
        confirmText: "开始",
        success: (res) => resolve(Boolean(res.confirm)),
        fail: () => resolve(false),
      });
    });
    if (!confirmed) {
      return;
    }

    wx.showLoading({ title: "AI解读中..." });
    const result = await ocrService.interpretTreatment({
      examResult,
      prescription,
      treatmentAdvice,
      stylePrompt:
        "以资深中医临床专家的表达风格解读，强调方药配伍思路、剂量要点、服用与复诊注意事项，用语严谨、清晰、可执行。",
    });
    wx.hideLoading();

    if (!result.ok) {
      wx.showModal({
        title: "AI解读失败",
        content: result.message || "请检查 Gemini 配置后重试",
        showCancel: false,
      });
      return;
    }

    const apply = await new Promise((resolve) => {
      wx.showModal({
        title: "AI解读已生成",
        content: "是否应用到“AI解读”文本框？",
        confirmText: "应用",
        cancelText: "稍后",
        success: (res) => resolve(Boolean(res.confirm)),
        fail: () => resolve(false),
      });
    });

    if (!apply) {
      return;
    }

    this.setData({ ai_interpretation: result.markdown || "" });
    wx.showToast({ title: "AI解读已更新", icon: "success" });
  },

  saveCase() {
    const app = getApp();
    const { caseRepository } = app.services;
    const payload = {
      case_date: this.data.case_date,
      patient: this.data.patient,
      title: this.data.title,
      exam_result: this.data.exam_result,
      treatment_advice: this.data.treatment_advice,
      ai_interpretation: this.data.ai_interpretation,
      notes: this.data.notes,
      ocr_draft: this.data.ocr_draft,
      category_id: this.data.category_id,
      image_paths: this.data.image_paths,
    };

    if (!String(payload.patient || "").trim()) {
      wx.showToast({ title: "请填写患者姓名", icon: "none" });
      return;
    }

    if (!String(payload.title || "").trim()) {
      payload.title = buildTitleFromOcr(
        payload.patient,
        payload.exam_result,
        payload.treatment_advice,
        payload.case_date
      );
    }

    try {
      const duplicate = caseRepository.findDuplicate(
        payload.patient,
        payload.case_date,
        payload.title,
        this.data.caseId || undefined
      );

      if (duplicate) {
        wx.showModal({
          title: "疑似重复病例",
          content: `已存在同日期同标题病例：${duplicate.title}，是否继续保存？`,
          success: (res) => {
            if (!res.confirm) {
              return;
            }
            this.persistCase(caseRepository, payload);
          },
        });
        return;
      }

      this.persistCase(caseRepository, payload);
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    }
  },

  persistCase(caseRepository, payload) {
    try {
      if (this.data.caseId) {
        caseRepository.update(this.data.caseId, payload);
      } else {
        caseRepository.create(payload);
      }
      wx.showToast({ title: "保存成功", icon: "success" });
      setTimeout(() => wx.navigateBack(), 400);
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    }
  },
});
