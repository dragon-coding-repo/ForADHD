// 两端共用的离线逻辑。修改网页目录中的源文件后运行 npm run sync。
const Family = (() => {
  const pad = n => String(n).padStart(2, "0");
  function day(date) {
    const d = new Date(date === undefined ? Date.now() : date);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function offset(k, delta) {
    const [y, m, d] = k.split("-").map(Number);
    return day(new Date(y, m - 1, d + delta, 12));
  }
  const clock = ms => {
    const sec = Math.ceil(Math.max(0, ms) / 1000);
    return pad(Math.floor(sec / 60)) + ":" + pad(sec % 60);
  };
  const duration = ms => ms < 60000 ? Math.ceil(ms / 1000) + " 秒" : Math.round(ms / 6000) / 10 + " 分钟";
  const presets = [2, 5, 10, 15, 25];
  const examples = [
    { title: "数学练习", steps: "拿出练习本和笔\n读题，圈出关键词\n做第 1 到 3 题\n检查并收好练习本" },
    { title: "语文生词", steps: "翻到今天的生词\n朗读一遍\n每个词写一遍\n盖住课本，自测听写" },
    { title: "整理书包", steps: "打开明天的课表\n按顺序放好课本\n装好文具和水杯" }
  ];
  function lines(text, min, max) {
    const list = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (list.length < min || list.length > max || list.some(s => s.length > 60))
      throw new Error("请填 " + min + " 至 " + max + " 步，每行不超过 60 字");
    return list.map(title => ({ title, done: false }));
  }
  function active(s) {
    return (s.tasks || []).find(t => !t.completed);
  }
  // 用开始时刻和本轮时长计算剩余时间。离开页面也会到时，休息和超时不计入专注用时。
  const rest = 5 * 60000;
  function status(t, now) {
    now = now === undefined ? Date.now() : now;
    const elapsed = t.started ? Math.max(0, now - t.started) : 0;
    const used = Math.min(t.left, elapsed);
    const remaining = t.left - used;
    const resting = t.started && !remaining ? t.started + t.left + rest - now : 0;
    const mode = !t.started ? "idle" : remaining ? "focus" : resting > 0 ? "rest" : "ready";
    const total = t.spent + used;
    const index = t.steps.filter(s => s.done).length;
    return {
      mode, total, remaining, index, step: t.steps[index] ? t.steps[index].title : "",
      title: t.title, steps: t.steps.map((item, i) => ({ ...item, i })), count: t.steps.length,
      pct: Math.round(index * 100 / t.steps.length),
      time: clock(mode === "rest" ? resting : mode === "ready" ? t.minutes * 60000 : remaining),
      caption: { focus: "正在专注", idle: t.left < t.minutes * 60000 ? "已暂停" : "准备出发",
        rest: "休息一下，喝口水、伸伸腰", ready: "休息结束，准备好再继续" }[mode],
      button: { focus: "暂停计时", idle: t.left < t.minutes * 60000 ? "继续计时" : "开始计时",
        rest: "提前结束休息", ready: "再专注一轮" }[mode],
      detail: (t.estimate ? "预计共 " + t.estimate + " 分钟" : "每轮 " + t.minutes + " 分钟") + " · 已计时 " + duration(total)
    };
  }
  function taskTime(t) {
    return (t.estimate ? "预计 " + t.estimate + " 分钟 · " : "") + (t.spent ? "计时 " + duration(t.spent) : "未计时");
  }
  function taskAction(s, action, data, now) {
    now = now === undefined ? Date.now() : now;
    const t = active(s);
    if (action === "create") {
      if (t) throw new Error("还有一份作业正在进行");
      const title = data.title.trim();
      if (!title || title.length > 40) throw new Error("请填写任务名称，最多 40 字");
      const minutes = Number(data.minutes);
      if (!presets.includes(minutes)) throw new Error("请选择每轮时长");
      const estimate = Number(data.estimate || 0);
      if (data.estimate && (!Number.isInteger(estimate) || estimate < 1 || estimate > 600))
        throw new Error("预计用时请填 1 至 600 分钟，或留空");
      const steps = lines(data.steps, 1, 24);
      if (!s.tasks) s.tasks = [];
      s.tasks.push({ title, minutes, estimate, steps, spent: 0, started: 0, left: minutes * 60000, completed: 0 });
      return "准备好了，从第一步开始";
    }
    if (!t) throw new Error("请先创建一份作业");
    if (action === "discard") {
      s.tasks = s.tasks.filter(x => x !== t);
      return "已移除当前任务";
    }
    const v = status(t, now);
    if (action === "toggle") {
      t.spent = v.total;
      t.left = v.remaining || t.minutes * 60000;
      t.started = v.mode === "focus" || v.mode === "rest" ? 0 : now;
      return "";
    }
    if (action === "split") {
      const parts = lines(data, 2, 25 - t.steps.length);
      t.steps.splice(v.index, 1, ...parts);
      return "拆好了，先试试第一小步";
    }
    if (action !== "done") throw new Error("未知操作");
    t.steps[v.index].done = true;
    if (v.index + 1 < t.steps.length) return "第 " + (v.index + 1) + " 步完成了！";
    t.spent = v.total;
    t.started = 0;
    t.completed = now;
    return "每一步都做完了！";
  }

  // 根据《家庭指导手册》第 4 至 6 章整理，短句供家庭按情境选用。
  const tips = [
    { title: "孩子发脾气了", tag: "先保证安全", ref: "4.6",
      steps: ["移开可能伤人的物品，给孩子留出空间，保持看护。", "放低音量，少说几句。等情绪缓下来再讨论规则。", "平静后一起回想刚才的难处，约定下次怎么求助。"],
      say: "我看见你很生气。我会在这里陪你，我们先一起停一停。" },
    { title: "拖着不写作业", tag: "把第一步变小", ref: "4.5",
      steps: ["靠近孩子，先收好桌上不需要的东西。", "只说一个能马上完成的动作，等一等，给孩子开始的时间。", "一开始就说出你看到的努力，再一起决定下一步。"],
      say: "我们一起把数学书翻开。先读第一题，我陪你。" },
    { title: "不肯放下手机", tag: "让结束可以预期", ref: "4.8",
      steps: ["提前约定结束时间，在结束前给一次简短提醒。", "到点陪孩子保存进度，把设备放到约定位置。", "给出两个可行的下一步，让孩子选择。"],
      say: "你还想继续玩，我知道。现在先存好进度，接下来想画画还是散步？" },
    { title: "晚上迟迟不睡", tag: "固定睡前顺序", ref: "4.7",
      steps: ["调暗灯光，收起屏幕和让人兴奋的玩具。", "用同一顺序完成洗漱、故事和熄灯，每次提示一件事。", "如果经常睡不好，记下作息和白天状态，和医生讨论。"],
      say: "现在先去刷牙，回来我们一起挑今晚的故事。" },
    { title: "老师反馈遇到困难", tag: "一起找一个小调整", ref: "5.1",
      steps: ["先谢谢老师，了解事情发生的具体时间、情境和表现。", "问一问孩子的感受，也找出做得顺利的时刻。", "与老师约定一个可观察的小目标和下次交流的日期。"],
      say: "谢谢您告诉我。能说说当时正在做什么、哪种提示对他有帮助吗？" },
    { title: "我快撑不住了", tag: "先照顾自己", ref: "6.1",
      steps: ["先确保孩子在安全的地方，有可靠的大人看护。", "暂停争论，慢慢呼气。需要时请信任的人接手。", "如果反复感到失控或无助，可以拨打 12356 或寻求专业支持。"],
      say: "我现在需要缓一缓。等我平静下来，我们再一起想办法。" }
  ];
  const emergency = "如有自伤、伤人或其他紧迫危险，请立即联系当地急救或警方。在中国大陆可拨 120 或 110。";
  const fields = [
    { key: "win", label: "值得肯定的努力" }, { key: "voice", label: "孩子想说的话" },
    { key: "next", label: "下周想尝试的一件事" }, { key: "school", label: "学校反馈" },
    { key: "ask", label: "想问医生的问题" }
  ];
  function saveNotes(s, values, date) {
    if (!s.notes) s.notes = {};
    const note = {};
    fields.forEach(f => {
      const value = (values[f.key] || "").trim();
      if (value.length > 300) throw new Error("每项最多 300 字");
      if (value) note[f.key] = value;
    });
    if (Object.keys(note).length) s.notes[date] = note;
    else delete s.notes[date];
  }
  const sections = [
    { key: "summary", label: "打卡与作业概览" }, { key: "behavior", label: "行为及回应明细" },
    { key: "meds", label: "用药、食欲与观察" }, { key: "school", label: "学校反馈" },
    { key: "ask", label: "复诊问题" }, { key: "family", label: "家庭回顾与孩子的话" }
  ];
  const disclaimer = "仅汇总家庭主动记录。未记录不代表未完成或没有发生。数据不能用于诊断、判断药效或自行调药。";
  function summarize(s, days, end) {
    const daily = {};
    for (let i = days - 1; i >= 0; i--) daily[offset(end, -i)] = { stars: 0, routine: 0, logs: 0, tasks: 0 };
    const goals = {};
    Object.keys(s.checks).forEach(week => {
      if (week > end || offset(week, 6) < offset(end, 1 - days)) return;
      Object.keys(s.checks[week]).forEach(id => s.checks[week][id].forEach((on, i) => {
        const d = daily[offset(week, i)];
        if (on && d) { d.stars++; goals[id] = (goals[id] || 0) + 1; }
      }));
    });
    Object.keys(daily).forEach(k => { daily[k].routine = (s.scheduleChecks[k] || []).filter(Boolean).length; });
    const logs = s.behavior.filter(x => daily[day(x.ts)]);
    logs.forEach(x => { daily[day(x.ts)].logs++; });
    const tasks = (s.tasks || []).filter(t => t.completed && daily[day(t.completed)]);
    tasks.forEach(t => { daily[day(t.completed)].tasks++; });
    const timed = tasks.filter(t => t.spent > 0);
    const dates = Object.keys(daily);
    const sum = key => dates.reduce((n, d) => n + daily[d][key], 0);
    return {
      start: dates[0], end, daily, dates, goals, logs, tasks, timed,
      stars: sum("stars"), routine: sum("routine"),
      avg: timed.length ? duration(timed.reduce((n, t) => n + t.spent, 0) / timed.length) : "未计时",
      count: dates.filter(k => Object.values(daily[k]).some(Boolean)).length
    };
  }
  const mark = n => n ? String(n) : "—";
  function growth(s, days, end) {
    const v = summarize(s, days, end);
    const prev = summarize(s, days, offset(end, -days));
    const metrics = [
      ["目标打卡（次）", prev.stars, v.stars], ["作息勾选（次）", prev.routine, v.routine],
      ["完成作业（份）", prev.tasks.length, v.tasks.length], ["行为记录（条）", prev.logs.length, v.logs.length],
      ["每份平均计时", prev.avg, v.avg]
    ].map(([name, before, now]) => ({ name, before: mark(before), now: mark(now) }));
    const bars = [];
    const size = days === 7 ? 1 : days === 30 ? 5 : 15;
    for (let i = 0; i < days; i += size) {
      const dates = v.dates.slice(i, i + size);
      const value = dates.reduce((n, k) => n + v.daily[k].stars, 0);
      bars.push({ date: dates[0].slice(5).replace("-", "/"), value, text: mark(value) });
    }
    const max = Math.max(1, ...bars.map(b => b.value));
    bars.forEach(b => { b.height = Math.round(100 * b.value / max); });
    const best = s.goals.filter(g => v.goals[g.id]).sort((a, b) => v.goals[b.id] - v.goals[a.id])[0];
    const message = best ? "有 " + v.goals[best.id] + " 天点亮了「" + best.name + "」。和孩子聊聊，哪一次最有成就感？"
      : v.tasks.length ? "已经完成 " + v.tasks.length + " 份作业。今天最喜欢哪一步？"
      : "从记录一件小事开始。今天孩子做了什么值得肯定的事？";
    const goalRows = s.goals.filter(g => v.goals[g.id] || prev.goals[g.id]).map(g => ({
      id: g.id, name: g.name, before: mark(prev.goals[g.id]), now: mark(v.goals[g.id])
    }));
    // 按实际记录时间归类，不把记录次数解释为发生率。
    const times = ["上午", "下午", "晚间"];
    const byBehavior = new Map();
    let withRoutine = 0;
    v.logs.forEach(x => {
      const h = new Date(x.ts).getHours();
      const i = h < 12 ? 0 : h < 18 ? 1 : 2;
      if (!byBehavior.has(x.behavior)) byBehavior.set(x.behavior, [0, 0, 0]);
      byBehavior.get(x.behavior)[i]++;
      if (v.daily[day(x.ts)].routine) withRoutine++;
    });
    const patterns = [];
    byBehavior.forEach((counts, name) => {
      const text = times.map((t, i) => counts[i] ? t + " " + counts[i] + " 条" : "").filter(Boolean).join(" · ");
      patterns.push({ name, text });
    });
    const context = v.logs.length + " 条行为记录中，有 " + withRoutine + " 条的当天也勾选了作息。时段按填写时间划分，仅供回顾，不代表因果。";
    const notes = [];
    v.dates.slice().reverse().forEach(date => {
      const note = (s.notes || {})[date];
      if (note) fields.forEach(f => { if (note[f.key]) notes.push(date + " · " + f.label + "　" + note[f.key]); });
    });
    return { range: v.start + " 至 " + end, metrics, bars, size, message, notes, goalRows, patterns, context,
      hint: "这 " + days + " 天中有 " + v.count + " 天留下了以上记录。前期为此前 " + days + " 天。平均计时仅含有计时的已完成作业。— 表示无记录。" };
  }
  function report(s, enabled, end) {
    const v = summarize(s, 28, end);
    const rows = {
      summary: [
        v.stars && "目标打卡 " + v.stars + " 次。",
        v.routine && "作息勾选 " + v.routine + " 次。",
        v.tasks.length && "完成作业 " + v.tasks.length + " 份。" + (v.timed.length
          ? "其中计时 " + v.timed.length + " 份，平均专注用时 " + v.avg + "。" : "未计时。")
      ].filter(Boolean),
      behavior: v.logs.slice().sort((a,b) => a.ts - b.ts).map(x => {
        const d = new Date(x.ts);
        return [day(x.ts) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()), x.scene, x.behavior, x.response, x.note].filter(Boolean).join(" · ");
      }),
      meds: s.meds.filter(m => v.daily[m.date]).sort((a,b) => (a.date + a.time).localeCompare(b.date + b.time)).map(m =>
        [m.date, m.time, m.drug || "药名未填", "食欲 " + (m.appetite || "未填"), m.note].filter(Boolean).join(" · ")),
      school: [], ask: [], family: []
    };
    v.dates.forEach(date => {
      const n = (s.notes || {})[date];
      if (n) fields.forEach(f => {
        const key = ["school", "ask"].includes(f.key) ? f.key : "family";
        if (n[f.key]) rows[key].push(date + " · " + f.label + "　" + n[f.key]);
      });
    });
    return {
      title: "家庭复诊报告", range: v.start + " 至 " + end + " · 近 4 周", disclaimer,
      blocks: sections.filter(f => enabled[f.key]).map(f => ({
        title: f.label, lines: rows[f.key].length ? rows[f.key] : ["这段时间没有记录"]
      }))
    };
  }
  function asText(r) {
    return [r.title, r.range, ...r.blocks.map(b => [b.title, ...b.lines].join("\n")), r.disclaimer].join("\n\n");
  }
  return { day, offset, presets, examples, active, status, taskAction, taskTime, duration, tips, emergency,
    fields, saveNotes, sections, growth, report, asText, disclaimer };
})();
if (typeof module !== "undefined") module.exports = Family;
