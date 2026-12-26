// 两个目录均可独立发布。网页端为共享源码，小程序目录保留可直接导入的副本。
const fs = require("node:fs");
const path = require("node:path");
for (const file of ["family.js", "report-pdf.js"]) {
  const source = path.resolve(__dirname, "../ADHD家庭助手", file);
  const target = path.resolve(__dirname, "../微信小程序/utils", file);
  const content = fs.readFileSync(source);
  if (process.argv.includes("--check")) {
    if (!fs.existsSync(target) || !content.equals(fs.readFileSync(target))) {
      throw new Error(file + " 两端不同步，请运行 npm run sync");
    }
  } else fs.writeFileSync(target, content);
}
