const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const F = require("../ADHD家庭助手/family.js");
const store = require("../微信小程序/utils/store.js");
const pdf = require("../ADHD家庭助手/report-pdf.js");

const start = new Date(2026, 2, 1, 17, 0).getTime();
const input = { title:"数学", estimate:"20", steps:"读题\n做题", minutes:2 };
test("作业可拆分、暂停和恢复，跨轮及后台不多记时间", () => {
  const s = store.seedApp();
  assert.throws(() => F.taskAction(s,"create",{...input,steps:" "}));
  F.taskAction(s,"create",input,start);
  assert.throws(() => F.taskAction(s,"create",input,start));
  F.taskAction(s,"toggle",null,start);
  F.taskAction(s,"split","第一句\n第二句",start+10000);
  F.taskAction(s,"done",null,start+15000);
  F.taskAction(s,"toggle",null,start+30000);
  const copy = JSON.parse(JSON.stringify(s));
  const t = F.active(copy);
  assert.equal(F.status(t,start+60000).time,"01:30");
  assert.equal(F.status(t,start+60000).step,"第二句");
  F.taskAction(copy,"toggle",null,start+60000);
  assert.equal(F.status(t,start+150000).mode,"rest");
  assert.equal(F.status(t,start+150000).time,"05:00");
  assert.equal(F.status(t,start+450000).mode,"ready");
  F.taskAction(copy,"toggle",null,start+600000);
  F.taskAction(copy,"done",null,start+605000);
  F.taskAction(copy,"done",null,start+610000);
  assert.equal(F.active(copy),undefined);
  assert.equal(t.spent,130000);
  assert.match(F.taskTime(t),/预计 20 分钟 · 计时/);
  assert.throws(() => F.taskAction(copy,"done"));
});
test("周报按当地日期跨月统计，区分无记录、未计时和前期", () => {
  const s=store.seedApp();
  const id=s.goals[0].id;
  s.checks["2026-02-23"]={[id]:[true,false,false,false,false,false,true]};
  s.checks["2026-02-16"]={[id]:[false,false,false,false,false,false,true]};
  s.scheduleChecks["2026-03-01"]=[true,true];
  s.behavior.push({ts:start,behavior:"主动收拾"});
  F.taskAction(s,"create",input,start);
  F.taskAction(s,"done",null,start);
  F.taskAction(s,"done",null,start);
  const v=F.growth(s,7,"2026-03-01");
  assert.deepEqual(v.metrics.map(m=>m.now),["2","2","1","1","未计时"]);
  assert.equal(v.metrics[0].before,"1");
  assert.equal(v.goalRows[0].now,"2");
  assert.equal(v.patterns[0].text,"下午 1 条");
  assert.equal(v.bars[1].text,"—");
  for(const n of [7,30,90]){
    const chart=F.growth(s,n,"2026-03-01");
    assert.equal(chart.bars.length*chart.size,n);
    assert.equal(chart.bars.reduce((a,b)=>a+b.value,0),n===7?2:3);
  }
});
test("复诊报告仅含所选字段和最近 28 天的记录",()=>{
  const s=store.seedApp();
  s.meds=[{date:"2026-02-01",drug:"过期"},{date:"2026-02-02",drug:"测试药名",note:"睡眠记录"},{date:"2026-03-02",drug:"未来"}];
  F.saveNotes(s,{school:"学校观察",ask:"复诊问题",voice:"孩子的话"},"2026-03-01");
  const text=options=>F.asText(F.report(s,options,"2026-03-01"));
  assert.doesNotMatch(text({summary:true}),/测试药名|学校观察|复诊问题|孩子的话/);
  assert.match(text({meds:true}),/测试药名.*睡眠记录/);
  assert.doesNotMatch(text({meds:true}),/未来|过期|学校观察/);
  assert.match(text({school:true}),/学校观察/);
  assert.doesNotMatch(text({ask:true}),/孩子的话/);
  assert.equal(F.report(s,{},"2026-03-01").blocks.length,0);
});
test("PDF 多页输出具有有效的页数与对象偏移",()=>{
  const ctx={fillRect(){},fillText(){},measureText(s){return {width:s.length*28};}};
  const canvas={getContext:()=>ctx,toDataURL:()=>"data:image/jpeg;base64,/9j/2Q=="};
  const bytes=pdf.build({title:"报告",range:"四周",blocks:[{title:"记录",lines:Array(90).fill("观察")}],disclaimer:"说明"},canvas,b=>Buffer.from(b,"base64"));
  const content=Buffer.from(bytes).toString("latin1");
  assert.match(content,/\/Count [3-9]/);
  const xref=Number(content.match(/startxref\n(\d+)/)[1]);
  assert.equal(content.slice(xref,xref+4),"xref");
  const offsets=content.slice(xref).match(/^\d{10} 00000 n /gm);
  offsets.forEach((x,i)=>assert.ok(content.slice(parseInt(x,10)).startsWith((i+1)+" 0 obj")));
});

const webDir=path.resolve(__dirname,"../ADHD家庭助手");
function web(t) {
  const read=name=>fs.readFileSync(path.join(webDir,name),"utf8");
  const html=read("index.html").replace(/<script src="([^"]+)"><\/script>/g,(_,name)=>"<script>"+read(name)+"</script>");
  const dom=new JSDOM(html,{url:"https://example.test/app/",runScripts:"dangerously",beforeParse(w){
    w.scrollTo=()=>{}; w.confirm=()=>true;
  }});
  t.after(()=>dom.window.close());
  return dom.window;
}
test("网页首次写入、领星并发、计时器到时与单选",t=>{
  const w=web(t), key=store.APPKEY;
  const s=JSON.parse(w.localStorage.getItem(key));
  assert.equal(s.goals.length,2);
  s.bonusStars=[{amount:2,ts:start}];
  w.localStorage.setItem(key,JSON.stringify(s));
  w.toggleSched(0);
  assert.equal(JSON.parse(w.localStorage.getItem(key)).bonusStars[0].amount,2);
  w.tPreset(10);w.tPreset(5);
  assert.equal(w.document.querySelectorAll(".mask .sel").length,1);
  w.tToggle();
  w.eval("tEnd=Date.now()-1;tTick()");
  assert.match(w.document.getElementById("tSub").textContent,/完成/);
  assert.equal(w.document.getElementById("tDone").classList.contains("hide"),false);
});
test("网页拒绝残缺、错误类型与非法标识备份，旧版可恢复，写入失败不覆盖",async t=>{
  const w=web(t), key=store.APPKEY, initial=w.localStorage.getItem(key);
  const legacy=JSON.parse(initial);
  assert.equal(w.validBackup(legacy),true);
  for(const changes of [{goals:[{id:"bad'",name:"a"}]},{meds:[{}]},{checks:[]},{tasks:[{}]},{notes:{"2026-01-01":{win:3}}}]){
    assert.equal(w.validBackup({...legacy,...changes}),false);
  }
  const input={files:[new w.File(['{"v":1,"goals":[]}'],"bad.json")]};
  const read=new Promise(resolve=>{
    const Real=w.FileReader;
    w.FileReader=class extends Real{constructor(){super();this.addEventListener("loadend",resolve);}};
  });
  w.importData(input);await read;
  assert.equal(w.localStorage.getItem(key),initial);
  w.toggleSched(0);
  assert.equal(w.replaceState(legacy),true);
  assert.equal(w.localStorage.getItem(key),initial);
  w.Storage.prototype.setItem=()=>{throw new Error("full")};
  assert.equal(w.replaceState({...legacy,goals:[]}),false);
  assert.equal(w.eval("S.goals.length"),2);
  assert.equal(w.localStorage.getItem(key),initial);
});
test("网页作业、回顾、报告预览与情境入口可用，用户输入按文本呈现",t=>{
  const w=web(t),q=selector=>w.document.querySelector(selector);
  w.nav("task");w.fillTask(0);
  q("#taskName").value="<b>测试</b>";
  w.actTask("create");w.actTask("done");
  assert.match(q(".focus-card").textContent,/<b>测试<\/b>/);
  w.nav("aid");w.selectTip(1);
  assert.match(q(".quote").textContent,/第一题/);
  w.nav("growth");q("#n-ask").value="我想问的问题";q("#n-ask").dispatchEvent(new w.Event("input"));w.saveReview();
  w.nav("visit");assert.doesNotMatch(q("article").textContent,/我想问的问题/);
  w.eval("enabled.ask=true;renderVisit()");
  assert.match(q("article").textContent,/我想问的问题/);
  assert.equal(w.validBackup(JSON.parse(w.localStorage.getItem(store.APPKEY))),true);
});

function wxMock(t) {
  const data={};
  global.wx={
    getStorageSync:key=>structuredClone(data[key]),
    setStorageSync:(key,value)=>{data[key]=structuredClone(value);},
    showToast(){},pageScrollTo(){},vibrateShort(){},vibrateLong(){},createInnerAudioContext:()=>({stop(){},play(){}})
  };
  const pages=[];
  t.after(()=>{
    for (const page of pages) page.onUnload?.();
    delete global.wx;
    delete global.Page;
  });
  return (name,opts)=>{
    const file=require.resolve("../微信小程序/pages/"+name+"/"+name+".js");
    let p;
    global.Page=page=>{p=page;};
    delete require.cache[file];require(file);
    p.setData=values=>Object.assign(p.data,values);
    if(p.onLoad)p.onLoad(opts);
    if(p.onShow)p.onShow();
    pages.push(p);
    return p;
  };
}
const event=dataset=>({currentTarget:{dataset}});
test("小程序首周打卡、历史用药日期、计时器后台与到期",t=>{
  const page=wxMock(t);
  const check=page("checkin");
  assert.deepEqual(check.data.rows.map(r=>r.cells.length),[7,7]);
  check.onStar(event({gid:check.data.rows[0].id,dow:0}));
  assert.equal(check.data.weekTotal,1);
  const log=page("log");
  log.S.meds.push({id:"old",date:"2025-05-01",time:"08:00",drug:"历史记录"});
  log.saveMed();
  assert.ok(log.data.meds.some(m=>m.date==="2025-05-01"));
  assert.ok(log.data.meds.some(m=>m.date===store.todayKey()));
  const today=page("today");
  today.tToggle();today.onHide();today.onShow();
  assert.ok(today.tick && today.data.tRunning);
  today.onHide();today.deadline=Date.now()-100;today.onShow();
  assert.ok(today.data.tDone && !today.tick && !today.data.tRunning);
});
test("小程序闯关与回顾跨页面持久化，复诊预览按选择更新",t=>{
  const page=wxMock(t);
  const task=page("task");
  task.setData(input);
  task.act(event({action:"create"}));
  task.act(event({action:"done"}));
  assert.equal(task.data.task.step,"做题");
  task.act(event({action:"done"}));
  assert.equal(task.data.recent[0].title,"数学");
  const aid=page("aid");aid.choose(event({i:1}));
  assert.equal(aid.data.tip.title,"拖着不写作业");
  const growth=page("growth");growth.setData({draft:{ask:"家长问题"}});growth.save();
  assert.equal(growth.data.stats.metrics[2].now,"1");
  const visit=page("visit");
  assert.doesNotMatch(F.asText(visit.report),/家长问题/);
  visit.toggle(event({key:"ask"}));
  assert.match(F.asText(visit.report),/家长问题/);
});

test("小程序切回练习保留进度，在等候下一轮时到期也只结算一次",t=>{
  const page=wxMock(t);
  const game=page("game",{mode:"stroop"});
  game.E.hp=62;game.E.combo=3;
  game.onHide();game.onShow();
  assert.equal(game.E.hp,62);
  assert.equal(game.E.combo,3);
  assert.ok(game.tick && game.data.timePct>98);
  game.roundDone("完成");
  assert.equal(game.data.stage,"round");
  assert.ok(game.tick);
  game.onHide();
  game.E.endsAt=Date.now()-1;
  game.onShow();
  assert.equal(game.data.stage,"end");
  game.endSession(false);
  assert.equal(game.G.history.length,1);
});
test("小程序同一局重复写入不重复加星，存储失败不确认领取",t=>{
  wxMock(t);
  const s=store.loadApp();
  store.addBonus(s,2,"练习","session-1");
  store.addBonus(s,2,"练习","session-1");
  assert.equal(store.balance(store.loadApp()),2);
  wx.setStorageSync=()=>{throw new Error("full")};
  assert.equal(store.addBonus(s,2,"练习","session-2"),false);
  assert.equal(store.balance(store.loadApp()),2);
});
test("小程序复诊导出使用预览快照，清空选择后禁用导出",t=>{
  const page=wxMock(t),s=store.loadApp();
  F.saveNotes(s,{school:"学校反馈示例",voice:"保密内容"},F.day());
  store.saveApp(s);
  const visit=page("visit");
  let clipboard="",drawn="",file,opened;
  wx.setClipboardData=o=>{clipboard=o.data;};
  wx.env={USER_DATA_PATH:"mock"};
  wx.getFileSystemManager=()=>({writeFileSync:(_,v)=>{file=v;},unlink(){}});
  wx.openDocument=o=>{opened=o.filePath;o.success();};
  wx.base64ToArrayBuffer=s=>Buffer.from(s,"base64");
  const ctx={fillRect(){},fillText(s){drawn+=s;},measureText(s){return {width:s.length*28};}};
  const node={getContext:()=>ctx,toDataURL:()=>"data:image/jpeg;base64,/9j/2Q=="};
  visit.createSelectorQuery=()=>({select(){return this;},fields(){return this;},exec(fn){fn([{node}]);}});
  visit.toggle(event({key:"summary"}));
  visit.exportPdf();
  assert.equal(opened,undefined);
  visit.toggle(event({key:"school"}));
  visit.copy();visit.exportPdf();
  for(const text of [clipboard,drawn]){
    assert.match(text,/学校反馈示例/);
    assert.doesNotMatch(text,/保密内容/);
  }
  assert.equal(opened,"mock/家庭复诊报告.pdf");
  assert.equal(Buffer.from(file).subarray(0,5).toString(),"%PDF-");
});
