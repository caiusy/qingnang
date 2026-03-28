function ensureUnlocked() {
  const app = getApp();
  if (!app || !app.globalData || !app.globalData.unlocked) {
    wx.reLaunch({ url: "/pages/unlock/index" });
    return false;
  }
  return true;
}

module.exports = {
  ensureUnlocked,
};
