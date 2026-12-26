const F = require("../../utils/family.js");
Page({
  data: { tips: F.tips, emergency: F.emergency, tip: null, index: -1 },
  choose(e) {
    const index = Number(e.currentTarget.dataset.i);
    this.setData({ index, tip: F.tips[index] || null });
    wx.pageScrollTo({ scrollTop: 0, duration: 0 });
  },
  task() { wx.navigateTo({ url: "/pages/task/task" }); },
  log() { wx.switchTab({ url: "/pages/log/log" }); },
  call(e) { wx.makePhoneCall({ phoneNumber: String(e.currentTarget.dataset.phone) }); }
});
