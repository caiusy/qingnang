const { ensureUnlocked } = require("../../utils/auth");

Page({
  data: {
    records: [],
    selectedMap: {},
  },

  onShow() {
    if (!ensureUnlocked()) {
      return;
    }
    const app = getApp();
    const records = app.services.caseRepository.listAll();
    this.setData({
      records,
      selectedMap: {},
    });
  },

  toggleSelect(event) {
    const id = event.currentTarget.dataset.id;
    const selectedMap = {
      ...this.data.selectedMap,
      [id]: !this.data.selectedMap[id],
    };
    this.setData({ selectedMap });
  },

  exportAll() {
    this.doExport(this.data.records);
  },

  exportSelected() {
    const selectedIds = Object.keys(this.data.selectedMap).filter((id) => this.data.selectedMap[id]);
    const selected = this.data.records.filter((record) => selectedIds.includes(record.case_id));
    if (selected.length === 0) {
      wx.showToast({ title: "请先选择病例", icon: "none" });
      return;
    }
    this.doExport(selected);
  },

  doExport(records) {
    const app = getApp();
    const { categoryRepository, markdownExportService } = app.services;
    try {
      const markdown = markdownExportService.generateMarkdown(records, categoryRepository.list());
      const path = markdownExportService.saveMarkdown(markdown);
      wx.setClipboardData({ data: path });
      wx.showModal({
        title: "导出成功",
        content: `文件路径已复制：${path}`,
        showCancel: false,
      });
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    }
  },
});
