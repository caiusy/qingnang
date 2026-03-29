const { ensureUnlocked } = require("../../utils/auth");

function groupByDate(records) {
  const groups = records.reduce((acc, record) => {
    const key = record.case_date;
    if (!acc[key]) {
      acc[key] = [];
    }
    acc[key].push(record);
    return acc;
  }, {});

  return Object.keys(groups)
    .sort((a, b) => (a < b ? 1 : -1))
    .map((date) => ({ date, items: groups[date] }));
}

Page({
  data: {
    groups: [],
    categories: [],
    totalCount: 0,
    groupCount: 0,
    activeCategoryName: "全部分类",
    activeCategoryId: "",
    searchKeyword: "",
  },

  onShow() {
    if (!ensureUnlocked()) {
      return;
    }
    this.reload();
  },

  reload() {
    const app = getApp();
    const { caseRepository, categoryRepository } = app.services;
    const categories = categoryRepository.list();
    const categoryMap = categories.reduce((acc, item) => {
      acc[item.category_id] = item.name;
      return acc;
    }, {});
    const { activeCategoryId, searchKeyword } = this.data;

    let records = caseRepository.listAll();
    if (activeCategoryId) {
      records = records.filter((item) => item.category_id === activeCategoryId);
    }
    if (searchKeyword.trim()) {
      const q = searchKeyword.trim().toLowerCase();
      records = records.filter((item) => {
        const patient = String(item.patient || "").toLowerCase();
        const title = String(item.title || "").toLowerCase();
        const notes = String(item.notes || "").toLowerCase();
        const examResult = String(item.exam_result || "").toLowerCase();
        const treatmentAdvice = String(item.treatment_advice || "").toLowerCase();
        const interpretation = String(item.ai_interpretation || "").toLowerCase();
        return (
          patient.includes(q) ||
          title.includes(q) ||
          notes.includes(q) ||
          examResult.includes(q) ||
          treatmentAdvice.includes(q) ||
          interpretation.includes(q)
        );
      });
    }

    records = records.map((item) => ({
      ...item,
      category_name: categoryMap[item.category_id] || "未分类",
    }));

    const grouped = groupByDate(records);
    this.setData({
      categories,
      totalCount: records.length,
      groupCount: grouped.length,
      groups: grouped,
    });
  },

  onSearchInput(event) {
    this.setData({ searchKeyword: event.detail.value });
  },

  applySearch() {
    this.reload();
  },

  onCategoryChange(event) {
    const index = Number(event.detail.value);
    const category = this.data.categories[index];
    this.setData({
      activeCategoryId: category ? category.category_id : "",
      activeCategoryName: category ? category.name : "全部分类",
    });
    this.reload();
  },

  clearFilters() {
    this.setData({
      activeCategoryId: "",
      activeCategoryName: "全部分类",
      searchKeyword: "",
    });
    this.reload();
  },

  openCreate() {
    wx.navigateTo({ url: "/pages/case-edit/index" });
  },

  openEdit(event) {
    const caseId = event.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/case-edit/index?caseId=${caseId}` });
  },

  deleteCase(event) {
    const caseId = event.currentTarget.dataset.id;
    const app = getApp();
    const { caseRepository } = app.services;

    wx.showModal({
      title: "删除病例",
      content: "确认删除该病例记录？",
      success: (res) => {
        if (!res.confirm) {
          return;
        }
        caseRepository.remove(caseId);
        this.reload();
      },
    });
  },

  openSettings() {
    wx.navigateTo({ url: "/pages/settings/index" });
  },

  openExport() {
    wx.navigateTo({ url: "/pages/export/index" });
  },
});
