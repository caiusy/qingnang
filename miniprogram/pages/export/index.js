const { ensureUnlocked } = require("../../utils/auth");

Page({
  data: {
    records: [],
    selectedMap: {},
    selectedCount: 0,
    lastExport: null,
  },

  onShow() {
    if (!ensureUnlocked()) {
      return;
    }
    const app = getApp();
    const { caseRepository, categoryRepository } = app.services;
    const categories = categoryRepository.list();
    const categoryMap = categories.reduce((acc, item) => {
      acc[item.category_id] = item.name;
      return acc;
    }, {});

    const records = caseRepository.listAll().map((record) => ({
      ...record,
      category_name: categoryMap[record.category_id] || "未分类",
    }));

    this.setData({
      records,
      selectedMap: {},
      selectedCount: 0,
    });
  },

  toggleSelect(event) {
    const id = event.currentTarget.dataset.id;
    const selectedMap = {
      ...this.data.selectedMap,
      [id]: !this.data.selectedMap[id],
    };
    const selectedCount = Object.keys(selectedMap).filter((key) => selectedMap[key]).length;
    this.setData({ selectedMap, selectedCount });
  },

  exportAll() {
    this.doExport(this.data.records);
  },

  getSelectedRecords() {
    const selectedIds = Object.keys(this.data.selectedMap).filter((id) => this.data.selectedMap[id]);
    return this.data.records.filter((record) => selectedIds.includes(record.case_id));
  },

  exportSelected() {
    const selected = this.getSelectedRecords();
    if (selected.length === 0) {
      wx.showToast({ title: "请先选择病例", icon: "none" });
      return;
    }
    this.doExport(selected);
  },

  exportAndOpen() {
    const selected = this.getSelectedRecords();
    const target = selected.length > 0 ? selected : this.data.records;
    if (target.length === 0) {
      wx.showToast({ title: "没有可导出的病例", icon: "none" });
      return;
    }
    this.doExport(target, { openAfterExport: true });
  },

  shareExportFile(filePath) {
    if (typeof wx.shareFileMessage !== "function") {
      wx.showModal({
        title: "当前版本不支持直接分享",
        content: "请先打开文件，再使用右上角菜单进行分享或保存。",
        showCancel: false,
      });
      return;
    }

    wx.shareFileMessage({
      filePath,
      fileName: `cases-export-${Date.now()}.md`,
      success: () => {
        wx.showToast({ title: "已发起分享", icon: "success" });
      },
      fail: (error) => {
        wx.showToast({
          title: (error && error.errMsg) || "分享失败",
          icon: "none",
        });
      },
    });
  },

  openExportDocument(payload) {
    const targetPath = payload && payload.txtPath;
    if (!targetPath) {
      wx.showToast({ title: "导出文件不存在", icon: "none" });
      return;
    }

    wx.openDocument({
      filePath: targetPath,
      showMenu: true,
      success: () => {
        wx.showToast({ title: "已打开，可在右上角分享/保存", icon: "none" });
      },
      fail: (error) => {
        const message = (error && error.errMsg) || "打开文件失败";
        if (/filetype\s*not\s*supported/i.test(message)) {
          wx.showModal({
            title: "当前设备不支持直接预览",
            content: "可改用“分享 Markdown 文件”或“复制 Markdown 内容”。已为你复制文本。",
            showCancel: false,
            success: () => {
              if (payload && payload.markdown) {
                wx.setClipboardData({ data: payload.markdown });
              }
            },
          });
          return;
        }
        wx.showToast({
          title: message,
          icon: "none",
        });
      },
    });
  },

  showExportActions(payload) {
    wx.showActionSheet({
      itemList: ["打开文件预览", "分享 Markdown 文件", "复制 Markdown 内容"],
      success: (res) => {
        if (res.tapIndex === 0) {
          this.openExportDocument(payload);
          return;
        }
        if (res.tapIndex === 1) {
          this.shareExportFile(payload.mdPath);
          return;
        }
        if (res.tapIndex === 2) {
          wx.setClipboardData({ data: payload.markdown });
        }
      },
    });
  },

  doExport(records, options = {}) {
    const openAfterExport = Boolean(options.openAfterExport);
    const app = getApp();
    const { categoryRepository, markdownExportService } = app.services;
    try {
      const markdown = markdownExportService.generateMarkdown(records, categoryRepository.list());
      const files = markdownExportService.saveMarkdown(markdown);
      const payload = {
        ...files,
        markdown,
      };
      this.setData({ lastExport: payload });

      if (openAfterExport) {
        this.openExportDocument(payload);
        return;
      }

      wx.showModal({
        title: "导出成功",
        content: "已生成 Markdown 文件。你可以立即预览、分享，或复制文本。",
        confirmText: "继续",
        success: () => {
          this.showExportActions(payload);
        },
      });
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    }
  },
});
