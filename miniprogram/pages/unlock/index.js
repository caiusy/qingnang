Page({
  data: {
    mode: "unlock",
    pin: "",
    confirmPin: "",
    hint: "",
  },

  onShow() {
    const app = getApp();
    const { securityService } = app.services;
    const isPinSet = securityService.isPinSet();
    this.setData({
      mode: isPinSet ? "unlock" : "setup",
      hint: isPinSet ? "请输入PIN解锁" : "首次使用，请设置PIN",
      pin: "",
      confirmPin: "",
    });
  },

  onPinInput(event) {
    this.setData({ pin: event.detail.value });
  },

  onConfirmInput(event) {
    this.setData({ confirmPin: event.detail.value });
  },

  submit() {
    const app = getApp();
    const { securityService } = app.services;
    const { mode, pin, confirmPin } = this.data;

    try {
      if (mode === "setup") {
        if (pin !== confirmPin) {
          wx.showToast({ title: "两次PIN不一致", icon: "none" });
          return;
        }
        securityService.setupPin(pin);
        app.globalData.unlocked = true;
        wx.reLaunch({ url: "/pages/cases/index" });
        return;
      }

      const result = securityService.verifyPin(pin);
      if (!result.ok) {
        const title = result.reason === "locked" ? "尝试过多，请稍后" : "PIN错误";
        wx.showToast({ title, icon: "none" });
        return;
      }

      app.globalData.unlocked = true;
      wx.reLaunch({ url: "/pages/cases/index" });
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    }
  },
});
