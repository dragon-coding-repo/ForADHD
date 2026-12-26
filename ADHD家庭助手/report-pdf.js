// 使用系统画布字体绘制中文，离线生成 A4 PDF，无需下载或内嵌字体。
const ReportPDF = (() => {
  const width = 1190, height = 1684;
  const ascii = s => Uint8Array.from(s.split("").map(c => c.charCodeAt(0)));
  function pack(images) {
    const chunks = [], offsets = [0];
    let length = 0;
    const put = value => {
      const bytes = typeof value === "string" ? ascii(value) : value;
      chunks.push(bytes);
      length += bytes.length;
    };
    function object(...parts) {
      offsets.push(length);
      put((offsets.length - 1) + " 0 obj\n");
      parts.forEach(put);
      put("\nendobj\n");
    }
    put("%PDF-1.4\n");
    object("<< /Type /Catalog /Pages 2 0 R >>");
    const kids = images.map((_, i) => (3 * i + 3) + " 0 R").join(" ");
    object("<< /Type /Pages /Count " + images.length + " /Kids [" + kids + "] >>");
    images.forEach((image, i) => {
      const id = i * 3 + 3;
      object("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /PageImage " +
        (id + 2) + " 0 R >> >> /Contents " + (id + 1) + " 0 R >>");
      const draw = "q\n595 0 0 842 0 0 cm\n/PageImage Do\nQ\n";
      object("<< /Length " + draw.length + " >>\nstream\n" + draw + "endstream");
      object("<< /Type /XObject /Subtype /Image /Width " + width + " /Height " + height +
        " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + image.length +
        " >>\nstream\n", image, "\nendstream");
    });
    const xref = length;
    put("xref\n0 " + offsets.length + "\n0000000000 65535 f \n");
    offsets.slice(1).forEach(n => put(String(n).padStart(10, "0") + " 00000 n \n"));
    put("trailer\n<< /Size " + offsets.length + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n");
    const out = new Uint8Array(length);
    let pos = 0;
    chunks.forEach(chunk => { out.set(chunk, pos); pos += chunk.length; });
    return out.buffer;
  }

  function build(report, canvas, decode) {
    if (!report.blocks.length) throw new Error("请选择报告内容");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    const images = [];
    let y;
    function text(value, top, size, color, bold) {
      ctx.fillStyle = color;
      ctx.font = (bold ? "bold " : "") + size + "px sans-serif";
      ctx.fillText(value, 80, top);
    }
    function begin() {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "#177e6a";
      ctx.fillRect(80, 70, 64, 8);
      text(report.title, 145, 48, "#0e332e", true);
      text(report.range, 199, 26, "#536961");
      y = 240;
    }
    function finish() {
      text("家庭记录  /  仅供复诊沟通", 1615, 24, "#536961");
      ctx.textAlign = "right";
      ctx.fillText("第 " + (images.length + 1) + " 页", width - 80, 1615);
      ctx.textAlign = "left";
      const data = canvas.toDataURL("image/jpeg", 0.92);
      if (!data.startsWith("data:image/jpeg;base64,")) throw new Error("无法导出画布");
      images.push(new Uint8Array(decode(data.split(",")[1])));
    }
    function wrap(value) {
      ctx.font = "28px sans-serif";
      const lines = [];
      let row = "";
      for (const ch of value) {
        if (ch === "\n" || ctx.measureText(row + ch).width > width - 160) {
          lines.push(row);
          row = "";
        }
        if (ch !== "\n") row += ch;
      }
      if (row) lines.push(row);
      return lines;
    }
    function heading(label) {
      y += 55;
      text(label, y, 32, "#177e6a", true);
      y += 10;
    }
    begin();
    for (const block of [...report.blocks, { title: "阅读提示", lines: [report.disclaimer] }]) {
      let first = true;
      for (const value of block.lines) {
        const lines = wrap(value);
        // 同一条观察尽量留在同一页，换页后标明所属栏目。
        if (y + (first ? 65 : 0) + Math.min(29, lines.length) * 42 > 1540) {
          finish(); begin();
          if (!first) heading(block.title + "（续）");
        }
        if (first) { heading(block.title); first = false; }
        for (const row of lines) {
          if (y + 42 > 1540) { finish(); begin(); heading(block.title + "（续）"); }
          y += 42;
          text(row, y, 28, "#22312c");
        }
        y += 9;
      }
    }
    finish();
    return pack(images);
  }
  return { build };
})();
if (typeof module !== "undefined") module.exports = ReportPDF;
