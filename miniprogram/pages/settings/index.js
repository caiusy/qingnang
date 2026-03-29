const { ensureUnlocked } = require("../../utils/auth");

Page({
  data: {
    categories: [],
    newCategoryName: "",
    renameCategoryId: "",
    renameValue: "",
    oldPin: "",
    newPin: "",
    ocrSpaceEnabled: false,
    ocrSpaceApiKey: "",
    ocrSpaceLanguage: "chs",
    geminiEnabled: false,
    geminiApiKey: "",
    geminiModel: "gemini-2.5-pro",
    geminiModels: [{ name: "gemini-2.5-pro", displayName: "gemini-2.5-pro" }],
    geminiModelIndex: 0,
    baiduEnabled: false,
    baiduApiKey: "",
    baiduSecretKey: "",
  },

  onShow() {
    if (!ensureUnlocked()) {
      return;
    }
    this.reload();
  },

  reload() {
    const app = getApp();
    const { categoryRepository, ocrSettingsService } = app.services;
    const ocr = ocrSettingsService.getConfig();
    const geminiModel = (ocr.gemini && ocr.gemini.model) || "gemini-2.5-pro";
    const geminiModels = [{ name: geminiModel, displayName: geminiModel }];

    this.setData({
      categories: categoryRepository.list(),
      ocrSpaceEnabled: Boolean(ocr.ocrSpace && ocr.ocrSpace.enabled),
      ocrSpaceApiKey: (ocr.ocrSpace && ocr.ocrSpace.apiKey) || "",
      ocrSpaceLanguage: (ocr.ocrSpace && ocr.ocrSpace.language) || "chs",
      geminiEnabled: Boolean(ocr.gemini && ocr.gemini.enabled),
      geminiApiKey: (ocr.gemini && ocr.gemini.apiKey) || "",
      geminiModel,
      geminiModels,
      geminiModelIndex: 0,
      baiduEnabled: Boolean(ocr.baidu && ocr.baidu.enabled),
      baiduApiKey: (ocr.baidu && ocr.baidu.apiKey) || "",
      baiduSecretKey: (ocr.baidu && ocr.baidu.secretKey) || "",
    });
  },

  onSwitchChange(event) {
    const key = event.currentTarget.dataset.field;
    this.setData({ [key]: Boolean(event.detail.value) });
  },

  buildOcrConfigFromForm() {
    return {
      ocrSpace: {
        enabled: this.data.ocrSpaceEnabled,
        apiKey: String(this.data.ocrSpaceApiKey || "").trim(),
        language: String(this.data.ocrSpaceLanguage || "chs").trim() || "chs",
      },
      gemini: {
        enabled: this.data.geminiEnabled,
        apiKey: String(this.data.geminiApiKey || "").trim(),
        model: String(this.data.geminiModel || "gemini-2.5-pro").trim(),
      },
      baidu: {
        enabled: this.data.baiduEnabled,
        apiKey: String(this.data.baiduApiKey || "").trim(),
        secretKey: String(this.data.baiduSecretKey || "").trim(),
      },
    };
  },

  async loadGeminiModels() {
    const app = getApp();
    const { ocrService } = app.services;
    const config = this.buildOcrConfigFromForm();

    wx.showLoading({ title: "加载模型中..." });
    try {
      const models = await ocrService.fetchGeminiModels(config);
      const current = this.data.geminiModel;
      let index = models.findIndex((item) => item.name === current);
      if (index < 0) {
        index = 0;
      }

      this.setData({
        geminiModels: models,
        geminiModelIndex: index,
        geminiModel: models[index].name,
      });

      wx.hideLoading();
      wx.showToast({ title: `已加载${models.length}个模型`, icon: "success" });
    } catch (error) {
      wx.hideLoading();
      wx.showModal({
        title: "加载模型失败",
        content: error.message || "请检查 Gemini Key",
        showCancel: false,
      });
    }
  },

  onGeminiModelChange(event) {
    const index = Number(event.detail.value);
    const selected = this.data.geminiModels[index];
    if (!selected) {
      return;
    }
    this.setData({
      geminiModelIndex: index,
      geminiModel: selected.name,
    });
  },

  saveOcrSettings() {
    const app = getApp();
    const { ocrSettingsService } = app.services;
    const config = this.buildOcrConfigFromForm();
    ocrSettingsService.setConfig(config);
    wx.showToast({ title: "OCR配置已保存", icon: "success" });
  },

  async testOcrProvider(event) {
    const provider = event.currentTarget.dataset.provider;
    const app = getApp();
    const { ocrService } = app.services;
    const config = this.buildOcrConfigFromForm();

    wx.showLoading({ title: "测试中..." });
    try {
      const result = await ocrService.testProvider(provider, config);
      wx.hideLoading();
      wx.showModal({
        title: "测试通过",
        content: result.message || "接口可用",
        showCancel: false,
      });
    } catch (error) {
      wx.hideLoading();
      wx.showModal({
        title: "测试失败",
        content: error.message || "接口不可用或Key错误",
        showCancel: false,
      });
    }
  },

  onInput(event) {
    const key = event.currentTarget.dataset.field;
    this.setData({ [key]: event.detail.value });
  },

  addCategory() {
    const app = getApp();
    const { categoryRepository } = app.services;
    try {
      categoryRepository.create(this.data.newCategoryName);
      this.setData({ newCategoryName: "" });
      this.reload();
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    }
  },

  startRename(event) {
    const id = event.currentTarget.dataset.id;
    const current = this.data.categories.find((item) => item.category_id === id);
    if (!current) {
      return;
    }
    this.setData({ renameCategoryId: id, renameValue: current.name });
  },

  confirmRename() {
    const app = getApp();
    const { categoryRepository } = app.services;
    try {
      categoryRepository.rename(this.data.renameCategoryId, this.data.renameValue);
      this.setData({ renameCategoryId: "", renameValue: "" });
      this.reload();
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    }
  },

  removeCategory(event) {
    const id = event.currentTarget.dataset.id;
    const app = getApp();
    const { categoryRepository, caseRepository } = app.services;

    wx.showModal({
      title: "删除分类",
      content: "删除后会迁移到默认分类，确认继续？",
      success: (res) => {
        if (!res.confirm) {
          return;
        }
        try {
          categoryRepository.remove(id, caseRepository);
          this.reload();
        } catch (error) {
          wx.showToast({ title: error.message, icon: "none" });
        }
      },
    });
  },

  updatePin() {
    const app = getApp();
    const { securityService } = app.services;
    const result = securityService.updatePin(this.data.oldPin, this.data.newPin);
    if (!result.ok) {
      wx.showToast({ title: "旧PIN不正确", icon: "none" });
      return;
    }
    this.setData({ oldPin: "", newPin: "" });
    wx.showToast({ title: "PIN已更新", icon: "success" });
  },

  lockNow() {
    const app = getApp();
    app.globalData.unlocked = false;
    wx.reLaunch({ url: "/pages/unlock/index" });
  },
});
