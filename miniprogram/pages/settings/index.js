const { ensureUnlocked } = require("../../utils/auth");

Page({
  data: {
    categories: [],
    newCategoryName: "",
    renameCategoryId: "",
    renameValue: "",
    oldPin: "",
    newPin: "",
  },

  onShow() {
    if (!ensureUnlocked()) {
      return;
    }
    this.reload();
  },

  reload() {
    const app = getApp();
    this.setData({ categories: app.services.categoryRepository.list() });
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
