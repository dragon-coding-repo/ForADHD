const F = require("../../utils/family.js");
const pdf = require("../../utils/report-pdf.js");
const store = require("../../utils/store.js");
Page({
  data: { sections: F.sections, enabled: { summary: true }, report: null, busy: false },
  onLoad() {
    this.s = store.loadApp();
    this.refresh();
  },
  refresh() {
    this.report = F.report(this.s, this.data.enabled, F.day());
    const blocks = this.report.blocks.map(block => ({
      title: block.title, lines: block.lines.map((value, i) => ({ value, i }))
    }));
    this.setData({ report: Object.assign({}, this.report, { blocks }) });
  },
  toggle(e) {
    if (this.data.busy) return;
    const key = e.currentTarget.dataset.key;
    const enabled = Object.assign({}, this.data.enabled);
    enabled[key] = !enabled[key];
    this.setData({ enabled });
    this.refresh();
  },
  copy() {
    if (this.data.report.blocks.length) wx.setClipboardData({ data: F.asText(this.report) });
  },
  exportPdf() {
    if (this.data.busy || !this.data.report.blocks.length) return;
    this.setData({ busy: true });
    const fail = () => {
      this.setData({ busy: false });
      wx.showToast({ title: "无法打开 PDF，可复制文字版", icon: "none" });
    };
    this.createSelectorQuery().select("#reportSheet").fields({ node: true }).exec(result => {
      try {
        const bytes = pdf.build(this.report, result[0].node, s => wx.base64ToArrayBuffer(s));
        const filePath = wx.env.USER_DATA_PATH + "/家庭复诊报告.pdf";
        const fs = wx.getFileSystemManager();
        fs.writeFileSync(filePath, bytes);
        this.filePath = filePath;
        wx.openDocument({ filePath, fileType: "pdf", showMenu: true, fail,
          success: () => this.setData({ busy: false }) });
      } catch (e) { fail(); }
    });
  },
  onUnload() {
    if (this.filePath) wx.getFileSystemManager().unlink({ filePath: this.filePath, fail: () => {} });
  }
});
