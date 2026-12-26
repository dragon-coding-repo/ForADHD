const F = require("../../utils/family.js");
const store = require("../../utils/store.js");
Page({
  data: {
    presets: F.presets, examples: F.examples, minutes: 5,
    title: "", steps: "", estimate: "", parts: "", splitOpen: false, task: null, recent: []
  },
  onShow() { this.refresh(); },
  onHide() { clearInterval(this.tick); },
  onUnload() { clearInterval(this.tick); },
  refresh() {
    clearInterval(this.tick);
    this.s = store.loadApp();
    const task = F.active(this.s);
    const recent = (this.s.tasks || []).filter(x => x.completed).slice(-5).reverse().map((x, i) => ({
      i, date: F.day(x.completed), title: x.title, count: x.steps.length,
      spent: F.taskTime(x)
    }));
    this.setData({ recent, today: F.day(), task: task ? F.status(task) : null });
    if (task && task.started && this.data.task.mode !== "ready") {
      this.tick = setInterval(() => {
        const v = F.status(task);
        this.setData({ "task.time": v.time, "task.caption": v.caption, "task.button": v.button, "task.detail": v.detail });
        if (v.mode === "ready") clearInterval(this.tick);
      }, 1000);
    }
  },
  fill(e) {
    const example = F.examples[e.currentTarget.dataset.i];
    this.setData({ title: example.title, steps: example.steps });
  },
  input(e) { this.setData({ [e.currentTarget.dataset.key]: e.detail.value }); },
  choose(e) { this.setData({ minutes: Number(e.currentTarget.dataset.m) }); },
  splitBox() { this.setData({ splitOpen: !this.data.splitOpen }); },
  act(e) {
    const action = e.currentTarget.dataset.action;
    if (action === "discard") {
      wx.showModal({ title: "放弃这份任务？", content: "会移除当前进度，已完成的其他任务会保留。",
        success: res => { if (res.confirm) this.apply(action); } });
    } else this.apply(action);
  },
  apply(action) {
    try {
      const data = action === "split" ? this.data.parts : this.data;
      const message = F.taskAction(this.s, action, data);
      if (!store.saveApp(this.s)) { this.refresh(); return; }
      if (action !== "toggle") {
        this.setData({ title: "", steps: "", estimate: "", parts: "", splitOpen: false });
        wx.pageScrollTo({ scrollTop: 0, duration: 0 });
      }
      this.refresh();
      if (message) wx.showToast({ title: message, icon: "none" });
    } catch (e) { wx.showToast({ title: e.message, icon: "none" }); }
  },
  checkin() { wx.switchTab({ url: "/pages/checkin/checkin" }); }
});
