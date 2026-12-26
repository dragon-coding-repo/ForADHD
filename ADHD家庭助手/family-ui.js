"use strict";
let taskTick, taskMinutes = 5, period = 7, selectedTip = -1;
let enabled = { summary: true }, openDate, draft = {};
const el = id => document.getElementById(id);
function clearFamilyDrafts() {
  openDate = null;
  draft = {};
  selectedTip = -1;
  enabled = { summary: true };
}
function familyLinks() {
  const task = Family.active(S);
  return `<div class="launch">
    <button onclick="nav('task')"><span class="launch-icon">▶</span>作业闯关<small>${task?"继续第 "+(Family.status(task).index+1)+" 步":"拆成小步骤"}</small></button>
    <button onclick="selectedTip=-1;nav('aid')"><span class="launch-icon">♡</span>情境急救箱<small>现在怎么说</small></button>
    <button onclick="nav('growth')"><span class="launch-icon">▥</span>成长周报<small>含复诊报告</small></button>
  </div>`;
}
function renderFamily() {
  clearInterval(taskTick);
  if (cur === "task") renderTask();
  if (cur === "aid") renderAid();
  if (cur === "growth") renderGrowth();
  if (cur === "visit") renderVisit();
}
function renderTask() {
  clearInterval(taskTick);
  const t = Family.active(S);
  const recent = (S.tasks || []).filter(x => x.completed).slice(-5).reverse();
  const last = recent[0];
  const done = last && Family.day(last.completed) === todayKey();
  if (!t) {
    el("v-family").innerHTML = (done ? `<section class="card encouragement">
      <h3>每一步都做完了！</h3>「${esc(last.title)}」完成了 ${last.steps.length} 步。
      <button class="btn plain" onclick="nav('checkin')">去打卡，肯定今天的努力</button></section>` : "") +
      `<section class="card"><h3>今天想完成什么？</h3>
      <div class="chips">${Family.examples.map((e,i)=>`<button class="chip" onclick="fillTask(${i})">${e.title}</button>`).join("")}</div>
      <div class="field"><label for="taskName">任务名称</label><input id="taskName" maxlength="40" placeholder="例如，数学练习"></div>
      <div class="field"><label for="taskSteps">每行一小步，可点上面的例子开始</label>
      <textarea id="taskSteps" rows="5" maxlength="1464" placeholder="打开练习本&#10;读第一题&#10;圈出关键词"></textarea></div>
      <div class="field"><label for="estimate">预计总用时（分钟，可不填）</label>
      <input id="estimate" type="number" inputmode="numeric" min="1" max="600" placeholder="例如，20"></div>
      <h3>每轮专注多久？</h3><div class="chips" id="minutes">${Family.presets.map(m=>
        `<button class="chip ${taskMinutes===m?"sel":""}" onclick="chooseMinutes(${m},this)">${m} 分</button>`).join("")}</div>
      <p class="small muted">每轮到时自动休息 5 分钟，准备好再继续。任务进度保存在本机。</p>
      <button class="btn" onclick="actTask('create')">开始闯关</button></section>` +
      (last ? `<section class="card"><h3>最近完成</h3>${recent.map(x=>`<div class="row"><div class="grow"><b>${esc(x.title)}</b>
        <div class="t2">${Family.day(x.completed)} · ${x.steps.length} 步 · ${Family.taskTime(x)}</div></div></div>`).join("")}</section>`:"");
    return;
  }
  const v = Family.status(t);
  el("v-family").innerHTML = `<section class="card focus-card">
    <div class="muted small">${esc(v.title)} · 第 ${v.index+1} / ${v.count} 步</div>
    <div class="prog"><i style="width:${v.pct}%"></i></div>
    <h2>${esc(v.step)}</h2><div id="caption"></div><div class="task-clock" id="time"></div>
    <div class="muted small" id="detail"></div>
    <div class="btnrow"><button class="btn plain" id="button" onclick="actTask('toggle')"></button>
    <button class="btn" onclick="actTask('done')">我完成了！</button></div>
    ${t.steps.length<24?`<button class="text-action" onclick="el('splitBox').classList.toggle('hide');el('parts').focus()">有点难，帮我拆小</button>
    <div class="field hide" id="splitBox"><label for="parts">把当前一步拆成至少两步，每行一步</label>
    <textarea id="parts" rows="3" maxlength="1464" placeholder="读第一句话&#10;圈出题目里的数字"></textarea>
    <button class="btn plain" onclick="actTask('split')">换成这几步</button></div>`:""}
    </section><section class="card"><h3>全部步骤</h3>
    ${v.steps.map((step,i)=>`<div class="step ${i===v.index?"current":""}">${step.done?"✓":i+1}　${esc(step.title)}</div>`).join("")}
    <button class="text-action danger" onclick="actTask('discard')">放弃这份任务</button></section>`;
  function refreshClock() {
    const view = Family.status(t);
    for (const id of ["caption","time","detail","button"]) el(id).textContent = view[id];
    if (view.mode === "ready") clearInterval(taskTick);
  }
  refreshClock();
  if (t.started) taskTick = setInterval(refreshClock, 500);
}
function chooseMinutes(m, button) {
  taskMinutes=m;
  el("minutes").querySelectorAll("button").forEach(c=>c.classList.toggle("sel", c===button));
}
function fillTask(i) {
  el("taskName").value = Family.examples[i].title;
  el("taskSteps").value = Family.examples[i].steps;
}
function actTask(action) {
  if (action==="discard" && !confirm("放弃当前任务和它的进度？已完成的其他任务会保留。")) return;
  const value = action==="create" ? {title:el("taskName").value, steps:el("taskSteps").value, estimate:el("estimate").value, minutes:taskMinutes}
    : action==="split" ? el("parts").value : null;
  try {
    const message = Family.taskAction(S, action, value);
    if (!save()) return;
    renderTask();
    if (action!=="toggle") window.scrollTo(0,0);
    if (message) toast(message);
  } catch (e) { toast(e.message); }
}
function renderAid() {
  const tip=Family.tips[selectedTip];
  el("v-family").innerHTML = (tip?
    `<section class="card"><button class="text-action" onclick="selectTip(-1)">‹ 全部情境</button>
    <h2>${tip.title}</h2><div class="small muted">${tip.tag} · 手册 ${tip.ref}</div>
    <div class="quote"><b>可以这样说</b><p>“${tip.say}”</p></div>
    ${tip.steps.map((s,i)=>`<div class="advice"><span>${i+1}</span>${s}</div>`).join("")}
    ${selectedTip===1?'<button class="btn plain" onclick="nav(\'task\')">一起拆分作业</button>':""}
    <button class="btn" onclick="nav('log')">记下这次观察</button></section>`:
    `<section class="card"><h3>现在遇到什么困难？</h3>${Family.tips.map((t,i)=>
      `<button class="row scene" onclick="selectTip(${i})"><span class="grow"><b>${t.title}</b><small>${t.tag}</small></span>›</button>`).join("")}</section>`)
    + `<section class="card safety"><b>需要即时帮助？</b><p>${Family.emergency}</p>
    <a href="tel:120">急救 120</a>　<a href="tel:110">报警 110</a><p><a href="tel:12356">心理援助 12356</a></p></section>`;
}
function selectTip(i) { selectedTip=i; renderAid(); window.scrollTo(0,0); }

function renderGrowth() {
  const date = todayKey();
  const v = Family.growth(S,period,date);
  if (openDate !== date) { draft = {...(S.notes||{})[date]}; openDate=date; }
  el("v-family").innerHTML = `<section class="card"><div class="chips">
    ${[7,30,90].map(n=>`<button class="chip ${period===n?"sel":""}" onclick="period=${n};renderGrowth()">近 ${n} 天</button>`).join("")}</div>
    <p class="muted small">${v.range}</p><h3>目标打卡次数 <small>每 ${v.size} 天一栏</small></h3>
    <div class="bars">${v.bars.map(b=>`<div><b>${b.text}</b><i style="height:${b.height}px"></i>${b.date}</div>`).join("")}</div>
    <div class="metric small muted"><span>家庭记录</span><span>前期</span><span>本期</span></div>
    ${v.metrics.map(m=>`<div class="metric"><span>${m.name}</span><span>${m.before}</span><b>${m.now}</b></div>`).join("")}
    <p class="muted small">${v.hint}</p><div class="quote">${esc(v.message)}</div>
    <button class="btn" onclick="enabled={summary:true};nav('visit')">生成复诊报告</button></section>
    ${v.goalRows.length?`<section class="card"><h3>各项目标打卡天数</h3>
    <div class="metric small muted"><span>目标</span><span>前期</span><span>本期</span></div>
    ${v.goalRows.map(g=>`<div class="metric"><span>${esc(g.name)}</span><span>${g.before}</span><b>${g.now}</b></div>`).join("")}</section>`:""}
    ${v.patterns.length?`<section class="card"><h3>行为记录时段</h3>
    ${v.patterns.map(p=>`<div class="row"><div class="grow"><b>${esc(p.name)}</b><div class="t2">${p.text}</div></div></div>`).join("")}
    <p class="small muted">${v.context}</p></section>`:""}
    <section class="card"><h3>今天的家庭回顾</h3><p class="muted small">按日期保存在本机，填写后请点保存。</p>
    ${Family.fields.map(f=>`<div class="field"><label for="n-${f.key}">${f.label}</label><textarea id="n-${f.key}" rows="2" maxlength="300" oninput="draft['${f.key}']=this.value">${esc(draft[f.key])}</textarea></div>`).join("")}
    <button class="btn plain" onclick="saveReview()">保存今天的回顾</button></section>
    ${v.notes.length?`<section class="card"><h3>回顾记录</h3>${v.notes.map(n=>`<p class="note">${esc(n)}</p>`).join("")}</section>`:""}
    <p class="small muted">${Family.disclaimer}</p>`;
}
function saveReview() {
  Family.saveNotes(S, draft, openDate);
  if (!save()) return;
  renderGrowth();
  toast("已保存家庭回顾");
}
function renderVisit() {
  const r = Family.report(S,enabled,todayKey());
  el("v-family").innerHTML = `<section class="card"><h3>选择报告内容</h3>
    <p class="small muted">只导出下方预览。可先回到周报保存今天的回顾。请核对隐私信息并妥善保管文件。</p>
    <div class="chips">${Family.sections.map(f=>`<button aria-pressed="${!!enabled[f.key]}" class="chip ${enabled[f.key]?"sel":""}" onclick="enabled['${f.key}']=!enabled['${f.key}'];renderVisit()">${enabled[f.key]?"✓ ":""}${f.label}</button>`).join("")}</div>
    <div class="btnrow"><button class="btn" onclick="downloadVisit()" ${r.blocks.length?"":"disabled"}>导出 PDF</button>
    <button class="btn plain" onclick="downloadVisit(true)" ${r.blocks.length?"":"disabled"}>保存文字版</button></div></section>
    <article class="card"><h3>${r.title}</h3><p class="small muted">${r.range}</p>
    ${r.blocks.map(b=>`<h4>${b.title}</h4>${b.lines.map(line=>`<p class="note">${esc(line)}</p>`).join("")}`).join("") || "请至少选择一项内容"}
    <p class="small muted">${r.disclaimer}</p></article>`;
  visitPreview=r;
}
let visitPreview;
function downloadVisit(plain) {
  if (!visitPreview.blocks.length) return;
  try {
    const data = plain ? Family.asText(visitPreview) : ReportPDF.build(visitPreview,document.createElement("canvas"),
      s=>Uint8Array.from(atob(s),ch=>ch.charCodeAt(0)));
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob([data],{type:plain?"text/plain;charset=utf-8":"application/pdf"}));
    link.download="家庭复诊报告_"+todayKey()+(plain?".txt":".pdf");
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  } catch(e) { toast("导出失败，请尝试保存文字版"); }
}
