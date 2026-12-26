// 只接受应用能够完整读取的 v1 数据。旧备份没有作业、回顾或练习奖励。
function validBackup(s) {
  const obj = v => v !== null && typeof v === "object" && !Array.isArray(v);
  const str = v => typeof v === "string";
  const opt = v => v === undefined || str(v);
  const num = v => Number.isSafeInteger(v) && v >= 0;
  const date = v => str(v) && /^\d{4}-\d\d-\d\d$/.test(v) && Family.offset(v, 0) === v;
  const ts = v => num(v) && v <= 8640000000000000;
  const id = v => str(v) && /^[a-zA-Z0-9_-]+$/.test(v) && !(v in Object.prototype);
  const named = x => id(x.id) && str(x.name);
  const list = (items, fn) => Array.isArray(items) && items.every(x => obj(x) && fn(x));
  const dict = (data, key, check) => obj(data) && Object.keys(data).every(k => key(k) && check(data[k]));
  const flags = a => Array.isArray(a) && a.every(b => [true, false, 0, 1].includes(b));
  const optionalBool = v => v === undefined || typeof v === "boolean";
  const task = t => (t.estimate === undefined || (num(t.estimate) && t.estimate <= 600)) && str(t.title) && Family.presets.includes(t.minutes) && num(t.spent) && ts(t.started) &&
    ts(t.completed) && num(t.left) && t.left > 0 && t.left <= t.minutes * 60000 &&
    list(t.steps, step => str(step.title) && typeof step.done === "boolean") &&
    t.steps.length > 0 && t.steps.length <= 24 && t.steps.every((p, i) => !p.done || !i || t.steps[i-1].done) &&
    !!t.completed === t.steps.every(p => p.done);
  return obj(s) && s.v === 1 &&
    list(s.goals, x => named(x) && optionalBool(x.archived)) &&
    list(s.rewards, x => named(x) && num(x.cost) && x.cost > 0 && optionalBool(x.done)) &&
    list(s.redemptions, x => named(x) && ts(x.ts) && num(x.cost)) &&
    dict(s.checks, date, w => dict(w, id, a => flags(a) && a.length === 7)) &&
    list(s.schedule, x => str(x.item) && str(x.time)) && dict(s.scheduleChecks, date, a => Array.isArray(a) && flags(a.map(v => v === null ? false : v))) &&
    list(s.behavior, x => id(x.id) && ts(x.ts) && str(x.behavior) && opt(x.scene) && opt(x.response) && opt(x.note)) &&
    list(s.meds, m => id(m.id) && date(m.date) && str(m.drug) && str(m.time) && str(m.appetite) && opt(m.note)) &&
    obj(s.medLast) && opt(s.medLast.drug) && (s.fs === undefined || [0.9,1,1.15].includes(s.fs)) &&
    (s.bonusStars === undefined || list(s.bonusStars, x => ts(x.ts) && num(x.amount))) &&
    (s.tasks === undefined || (list(s.tasks, task) && s.tasks.filter(t => !t.completed).length <= 1)) &&
    (s.notes === undefined || dict(s.notes, date, row => dict(row, k => Family.fields.some(f => k === f.key), str)));
}
