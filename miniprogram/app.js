const { createAppServices } = require("./services/container");

App({
  onLaunch() {
    this.services = createAppServices();
    this.globalData = {
      unlocked: false,
    };
  },
});
