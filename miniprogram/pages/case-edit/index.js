const { ensureUnlocked } = require("../../utils/auth");

Page({
  data: {
    caseId: "",
    case_date: "",
    title: "",
    notes: "",
    category_id: "uncategorized",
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
    this.setData({ categories });

    if (this.data.caseId) {
      const record = caseRepository.getById(this.data.caseId);
      if (record) {
        this.setData({
          ...record,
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
    this.setData({ category_id: category.category_id });
  },

  chooseImage() {
    wx.chooseMedia({
      count: 9,
      mediaType: ["image"],
      sourceType: ["album", "camera"],
      success: (res) => {
        const files = res.tempFiles || [];
        const next = [...this.data.image_paths, ...files.map((f) => f.tempFilePath)];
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

  async runOcr() {
    const app = getApp();
    const { ocrService } = app.services;
    const firstImage = this.data.image_paths[0];

    if (!firstImage) {
      wx.showToast({ title: "请先添加图片", icon: "none" });
      return;
    }

    wx.showLoading({ title: "识别中..." });
    try {
      const result = await ocrService.recognizeText(firstImage);
      wx.hideLoading();

      if (!result.ok) {
        wx.showToast({ title: "OCR不可用，请手动录入", icon: "none" });
        return;
      }

      const nextNotes = this.data.notes
        ? `${this.data.notes}\n\n[OCR ${result.provider}]\n${result.text}`
        : `[OCR ${result.provider}]\n${result.text}`;
      this.setData({ notes: nextNotes });
      wx.showToast({ title: "识别完成", icon: "success" });
    } catch (error) {
      wx.hideLoading();
      wx.showToast({ title: error.message, icon: "none" });
    }
  },

  saveCase() {
    const app = getApp();
    const { caseRepository } = app.services;
    const payload = {
      case_date: this.data.case_date,
      title: this.data.title,
      notes: this.data.notes,
      category_id: this.data.category_id,
      image_paths: this.data.image_paths,
    };

    try {
      const duplicate = caseRepository.findDuplicate(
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
