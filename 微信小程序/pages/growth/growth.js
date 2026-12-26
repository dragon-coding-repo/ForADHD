const F = require("../../utils/family.js");
const store = require("../../utils/store.js");
Page({
  data: { days: 7, ranges: [7, 30, 90], fields: F.fields, draft: {}, disclaimer: F.disclaimer },
  onShow() {
    const today = F.day();
    this.s = store.loadApp();
    if (today !== this.date || this.created !== this.s.created) {
      this.date = today;
      this.created = this.s.created;
      this.setData({ draft: Object.assign({}, (this.s.notes || {})[today]) });
    }
    this.refresh();
  },
  refresh() { this.setData({ stats: F.growth(this.s, this.data.days, this.date) }); },
  period(e) { this.setData({ days: Number(e.currentTarget.dataset.days) }); this.refresh(); },
  note(e) {
    const draft = Object.assign({}, this.data.draft, { [e.currentTarget.dataset.key]: e.detail.value });
    this.setData({ draft });
  },
  save() {
    F.saveNotes(this.s, this.data.draft, this.date);
    if (!store.saveApp(this.s)) { this.s = store.loadApp(); return; }
    this.refresh();
    wx.showToast({ title: "已保存家庭回顾", icon: "none" });
  },
  visit() { wx.navigateTo({ url: "/pages/visit/visit" }); }
});
