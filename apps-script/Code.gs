/* 與宋元思書｜原文 × 語譯 對照・字義書寫練習　後端（Google Apps Script）
 * 部署：試算表 → 擴充功能 → Apps Script → 貼上本檔 → 改第 8 行密碼 → 貼上答案（ANSWER_KEY）→ 部署 → 網頁應用程式
 *       （執行身分：我；存取權：所有人）→ 把 /exec 網址交給 Claude 填進 config.js
 * 密碼與答案只在這裡，GitHub 上沒有。學生資料存在這份試算表。
 * 學生作答前看不到任何提示；交卷後只有寫錯的題目會出現提示（語譯中的對應句＋引導問題）。
 */
/* ====== 老師要改的設定 ====== */
const PASSWORD = "change-me"; // ← 第 8 行：改成 10 字以上、英數混合的教師密碼
const CLASSES = ["701", "902"];  // ← 參加的班級，例如 ["801","802","803"]
const ACT = "song";              // 活動代號（不用改）
/* =========================== */

/* ====== 答案區（GitHub 上是佔位；真正的答案老師另外拿到，整段貼上取代） ======
 * 格式：題號: { ok: [可接受的關鍵詞…], look: "提示：語譯中要找的句子", q: "提示：引導問題", ref: "參考答案" }
 */
const ANSWER_KEY = {
  /* 請把老師拿到的「ANSWER_KEY 答案區」整段貼在這裡 */
};
/* ============================================================== */

const SH_DATA = "資料（程式用）", SH_LOG = "作答紀錄（老師看）", SH_DRAFT = "雲端草稿", SH_SET = "設定";
const DATA_HEAD = ["key", "班級", "座號", "姓名", "best", "tries", "attempts", "upd"];
const ITEM_IDS = ["1a","1b","1c","1d","1e","2a","2b","2c","2d","2e","2f","3a","3b","3c","3d","3e","3f",
  "4a","4b","4c","4d","4e","4f","4g","5a","5b","5c","5d","5e","6a","6b","6c","6d","6e","6f"];
const ITEM_WORDS = ["俱","共","從","許","絕","縹碧","見","礙","甚","若","奔","夾岸","寒樹","負","競","軒邈","直指",
  "激","泠泠","好","韻","轉","窮","絕","鳶飛戾天者","息","經綸世務者","窺","返","柯","蔽","晝","猶","昏","疏"];
const CIRC = "①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳㉑㉒㉓㉔㉕㉖㉗㉘㉙㉚㉛㉜㉝㉞㉟";
const LOG_HEAD = ["時間", "班級", "座號", "姓名", "第幾次", "答對", "總題數", "用時(秒)", "疑似亂答", "專注指數", "離開次數", "離開秒數", "發呆秒數", "貼上次數"]
  .concat(ITEM_IDS.map(function (id, i) { return CIRC.charAt(i) + ITEM_WORDS[i]; }));

function doGet() { return out_({ ok: true, app: "song-yuansi", time: new Date().toISOString() }); }

function doPost(e) {
  let req = {};
  try { req = JSON.parse(e.postData.contents || "{}"); } catch (err) { return out_({ ok: false, error: "bad json" }); }
  const a = req.action;
  const readOnly = { info: 1, login: 1, list: 1, me: 1, check: 1, draftLoad: 1 };
  const lock = LockService.getScriptLock();
  if (!readOnly[a]) { if (!lock.tryLock(20000)) return out_({ ok: false, error: "系統忙碌，請再按一次" }); }
  try {
    switch (a) {
      case "info": return out_({ ok: true, classes: CLASSES, keyReady: keyReady_() });
      case "login": return out_({ ok: checkPw_(req.password) });
      case "me": return out_(me_(req));
      case "save": return out_(save_(req));
      case "check": return out_(check_(req));
      case "list": return out_(list_(req));
      case "setSetting": return out_(setSetting_(req));
      case "delAttempt": return out_(delAttempt_(req));
      case "delStudent": return out_(delStudent_(req));
      case "clearClass": return out_(clearClass_(req));
      case "draftSave": return out_(draftSave_(req));
      case "draftLoad": return out_(draftLoad_(req));
      default: return out_({ ok: false, error: "unknown action" });
    }
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message || err) });
  } finally { try { lock.releaseLock(); } catch (x) {} }
}

/* ---------- 共用 ---------- */
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function sheet_(name, head) {
  let sh = ss_().getSheetByName(name);
  if (!sh) { sh = ss_().insertSheet(name); if (head) { sh.appendRow(head); sh.setFrozenRows(1); } }
  return sh;
}
function safe_(s) { s = String(s == null ? "" : s); return /^[=+\-@]/.test(s) ? "'" + s : s; }
function unsafe_(s) { return String(s == null ? "" : s).replace(/^'/, ""); }
function clip_(s, n) { return String(s == null ? "" : s).slice(0, n); }
function fmt_(d) { return Utilities.formatDate(d, "Asia/Taipei", "yyyy/MM/dd HH:mm:ss"); }
function keyReady_() { return Object.keys(ANSWER_KEY).length >= ITEM_IDS.length; }

function checkPw_(pw) {
  const c = CacheService.getScriptCache();
  const fails = Number(c.get("pwfail") || 0);
  if (fails >= 5) return false;
  if (!pw || PASSWORD === "change-me" || pw !== PASSWORD) { if (pw) c.put("pwfail", String(fails + 1), 600); return false; }
  c.remove("pwfail"); return true;
}
function who_(req) {
  const cls = String(req.cls || "").trim(), seat = Number(req.seat), name = clip_(String(req.name || "").trim(), 10);
  if (CLASSES.indexOf(cls) < 0) throw new Error("班級不在名單中");
  if (!(seat >= 1 && seat <= 60 && Math.floor(seat) === seat)) throw new Error("座號需為 1～60");
  if (!name) throw new Error("請填姓名");
  return { cls: cls, seat: seat, name: name, key: cls + "|" + seat };
}
function settings_() {
  const sh = sheet_(SH_SET, ["key", "value"]); const v = sh.getDataRange().getValues();
  const o = { publish: "0", lock: "0", maxTries: "5", minSec: "90" };
  for (let i = 1; i < v.length; i++) o[v[i][0]] = String(v[i][1]);
  return o;
}
function setSetting_(req) {
  if (!checkPw_(req.password)) return { ok: false, error: "密碼錯誤" };
  const key = clip_(req.key, 30);
  if (["publish", "lock", "maxTries", "minSec"].indexOf(key) < 0) return { ok: false, error: "設定名稱不正確" };
  const val = String(Number(req.value) || 0);
  const sh = sheet_(SH_SET, ["key", "value"]); const v = sh.getDataRange().getValues();
  for (let i = 1; i < v.length; i++) if (v[i][0] === key) { sh.getRange(i + 1, 2).setValue(val); return { ok: true }; }
  sh.appendRow([key, val]); return { ok: true };
}

/* ---------- 計分（只在後端） ---------- */
function norm_(s) { return String(s || "").replace(/[\s，。、；：！？「」『』（）()〔〕【】.,;:!?'"…—\-~～＝=→]/g, ""); }
function grade_(ans) {
  const ok = {}, hints = {}; let n = 0;
  ITEM_IDS.forEach(function (id, i) {
    const k = ANSWER_KEY[id]; const a = norm_(ans[id]);
    let good = false;
    if (k && a && a.length <= 20 && a !== ITEM_WORDS[i]) good = k.ok.some(function (w) { return a.indexOf(w) >= 0; });
    ok[id] = good ? 1 : 0; if (good) n++;
    else if (k) hints[id] = { look: k.look, q: k.q };
  });
  return { ok: ok, correct: n, total: ITEM_IDS.length, hints: hints };
}
function suspicious_(ans, sec, g, minSec) {
  if (g.correct === g.total) return "";
  const why = [];
  if (sec < minSec) why.push("用時 " + sec + " 秒");
  const vals = ITEM_IDS.map(function (id) { return norm_(ans[id]); });
  const blank = vals.filter(function (x) { return !x; }).length;
  if (blank >= ITEM_IDS.length / 2) why.push("空白 " + blank + " 題");
  const cnt = {}; let mx = 0;
  vals.forEach(function (x) { if (x) { cnt[x] = (cnt[x] || 0) + 1; mx = Math.max(mx, cnt[x]); } });
  if (mx >= 8) why.push("同一個答案寫了 " + mx + " 次");
  return why.join("、");
}
function cleanAns_(raw) {
  const ans = {}; raw = raw || {};
  ITEM_IDS.forEach(function (id) { ans[id] = clip_(String(raw[id] == null ? "" : raw[id]).trim(), 30); });
  return ans;
}
/* 專注報告：離開頁面、發呆、貼上 → 專注指數（0～100） */
function focus_(f) {
  f = f || {};
  const n = function (x, mx) { x = Math.round(Number(x) || 0); return Math.max(0, Math.min(mx, x)); };
  const o = { leaveN: n(f.leaveN, 999), leaveSec: n(f.leaveSec, 36000), idleSec: n(f.idleSec, 36000), paste: n(f.paste, 999) };
  o.idx = Math.max(0, Math.min(100, Math.round(100 - o.leaveN * 4 - o.leaveSec / 6 - o.idleSec / 15 - o.paste * 6)));
  return o;
}
function refs_() { const o = {}; ITEM_IDS.forEach(function (id) { if (ANSWER_KEY[id]) o[id] = ANSWER_KEY[id].ref; }); return o; }

/* ---------- 資料列 ---------- */
function rows_() {
  const sh = sheet_(SH_DATA, DATA_HEAD); const v = sh.getDataRange().getValues(); const list = [];
  for (let i = 1; i < v.length; i++) {
    if (!v[i][0]) continue;
    let at = []; try { at = v[i][6] ? JSON.parse(v[i][6]) : []; } catch (x) { at = []; }
    list.push({ row: i + 1, key: String(v[i][0]), cls: String(v[i][1]), seat: Number(v[i][2]), name: unsafe_(v[i][3]),
      best: Number(v[i][4]) || 0, tries: Number(v[i][5]) || 0, attempts: at, upd: String(v[i][7] || "") });
  }
  return list;
}
function find_(key) { const all = rows_(); for (let i = 0; i < all.length; i++) if (all[i].key === key) return all[i]; return null; }
function writeRow_(r) {
  const sh = sheet_(SH_DATA, DATA_HEAD);
  r.best = r.attempts.reduce(function (m, x) { return Math.max(m, x.score); }, 0);
  sh.getRange(r.row, 1, 1, 8).setValues([[r.key, r.cls, r.seat, safe_(r.name), r.best, r.tries, JSON.stringify(r.attempts), fmt_(new Date())]]);
}

/* ---------- 學生 ---------- */
function me_(req) {
  const w = who_(req); const r = find_(w.key); const st = settings_();
  if (r && r.name !== w.name) return { ok: false, error: "這個座號已用「" + r.name.slice(0, 1) + "○○」登記，若登記錯了請找老師" };
  const res = { ok: true, publish: st.publish === "1", maxTries: Number(st.maxTries), lock: st.lock === "1" };
  if (!r || !r.attempts.length) { res.me = null; return res; }
  const last = r.attempts[r.attempts.length - 1];
  const g = grade_(last.ans);
  res.me = { tries: r.tries, best: r.best, last: { t: last.t, sec: last.sec, score: last.score, ok: g.ok, hints: g.hints, ans: last.ans, focus: last.focus || null },
    history: r.attempts.map(function (a) { return { n: a.n, t: a.t, score: a.score, focus: a.focus || null }; }) };
  if (res.publish) res.refs = refs_();
  return res;
}
function save_(req) {
  if (!keyReady_()) return { ok: false, error: "老師還沒把答案貼進後端，請稍後再交" };
  const st = settings_();
  const teacher = req.password != null && checkPw_(req.password); /* 老師匯入成績碼 */
  if (req.password != null && !teacher) return { ok: false, error: "密碼錯誤" };
  const w = who_(req);
  if (!teacher && st.lock === "1") return { ok: false, error: "老師已暫停交卷" };
  const c = CacheService.getScriptCache(); const rk = "save" + w.key;
  if (!teacher && c.get(rk)) return { ok: false, error: "剛剛才交過，請 20 秒後再交一次" };
  let r = find_(w.key);
  if (r && r.name !== w.name) return { ok: false, error: "這個座號已用「" + r.name.slice(0, 1) + "○○」登記，若登記錯了請找老師" };
  const maxTries = Number(st.maxTries) || 5;
  if (!teacher && r && r.tries >= maxTries) return { ok: false, error: "已經交了 " + r.tries + " 次（上限 " + maxTries + " 次），想再改請找老師" };
  const ans = cleanAns_(req.answers); const sec = Math.max(0, Math.min(36000, Math.round(Number(req.sec) || 0)));
  const g = grade_(ans);
  const flag = suspicious_(ans, sec, g, Number(st.minSec) || 90);
  const fc = focus_(req.focus);
  const now = new Date();
  const t = clip_(req.time, 25) || fmt_(now);
  if (!r) {
    const sh = sheet_(SH_DATA, DATA_HEAD); sh.appendRow([w.key, w.cls, w.seat, safe_(w.name), 0, 0, "[]", fmt_(now)]);
    r = find_(w.key);
  }
  /* 去重：同一時間的作答不重複寫入 */
  if (r.attempts.some(function (x) { return x.t === t && x.score === g.correct; })) return { ok: true, dup: true, correct: g.correct, total: g.total, ok_: g.ok };
  r.tries += 1;
  r.attempts.push({ t: t, ts: now.getTime(), n: r.tries, sec: sec, score: g.correct, ans: ans, ok: g.ok, flag: flag, focus: fc });
  if (r.attempts.length > 20) r.attempts = r.attempts.slice(-20);
  writeRow_(r);
  sheet_(SH_LOG, LOG_HEAD).appendRow([t, w.cls, w.seat, safe_(w.name), r.tries, g.correct, g.total, sec, flag, fc.idx, fc.leaveN, fc.leaveSec, fc.idleSec, fc.paste]
    .concat(ITEM_IDS.map(function (id) { return safe_((g.ok[id] ? "✓ " : "✗ ") + ans[id]); })));
  if (!teacher) c.put(rk, "1", 20);
  const res = { ok: true, correct: g.correct, total: g.total, items: g.ok, hints: g.hints, tries: r.tries, maxTries: maxTries,
    best: r.best, publish: st.publish === "1", t: t, focus: fc,
    history: r.attempts.map(function (a) { return { n: a.n, t: a.t, score: a.score, focus: a.focus || null }; }) };
  if (res.publish) res.refs = refs_();
  return res;
}
/* 老師預覽：只判分、不存檔 */
function check_(req) {
  if (!checkPw_(req.password)) return { ok: false, error: "密碼錯誤" };
  if (!keyReady_()) return { ok: false, error: "答案還沒貼進後端" };
  const g = grade_(cleanAns_(req.answers));
  return { ok: true, preview: true, correct: g.correct, total: g.total, items: g.ok, hints: g.hints, refs: refs_(), tries: 1, maxTries: 5, focus: focus_(req.focus) };
}

/* ---------- 老師／排行榜 ---------- */
function list_(req) {
  const teacher = checkPw_(req.password); const all = rows_(); const st = settings_();
  const res = { ok: true, teacher: teacher, classes: CLASSES, keyReady: keyReady_(),
    settings: { publish: st.publish === "1", lock: st.lock === "1", maxTries: Number(st.maxTries), minSec: Number(st.minSec) } };
  /* 排行榜與全班統計（不含作答內容） */
  res.board = all.filter(function (x) { return x.attempts.length; }).map(function (x) {
    const o = { cls: x.cls, seat: x.seat, name: x.name, best: x.best, total: ITEM_IDS.length };
    if (teacher) { o.tries = x.tries; o.last = x.attempts[x.attempts.length - 1].t; o.flags = x.attempts.filter(function (a) { return a.flag; }).length;
      o.distract = x.attempts.filter(function (a) { return a.focus && a.focus.idx < 60; }).length; }
    return o;
  });
  const rate = {};
  CLASSES.forEach(function (c) {
    const xs = all.filter(function (x) { return x.cls === c && x.attempts.length; });
    const item = {};
    ITEM_IDS.forEach(function (id) {
      let n = 0; xs.forEach(function (x) {
        const b = x.attempts.reduce(function (m, a) { return a.score > m.score ? a : m; }, x.attempts[0]);
        if (b.ok && b.ok[id]) n++;
      });
      item[id] = xs.length ? Math.round(n / xs.length * 100) : null;
    });
    rate[c] = { done: xs.length, item: item };
  });
  res.rate = rate;
  if (teacher) {
    res.students = all.map(function (x) { return { cls: x.cls, seat: x.seat, name: x.name, best: x.best, tries: x.tries, attempts: x.attempts, upd: x.upd }; });
    res.refs = refs_();
    res.key = ANSWER_KEY; /* 題目檢查頁用：關鍵詞、提示、參考答案 */
  } else if (req.password) res.loginError = "密碼錯誤（連錯 5 次會暫停 10 分鐘）";
  return res;
}
function delAttempt_(req) {
  if (!checkPw_(req.password)) return { ok: false, error: "密碼錯誤" };
  const r = find_(String(req.cls) + "|" + Number(req.seat)); if (!r) return { ok: false, error: "找不到" };
  const before = r.attempts.length;
  r.attempts = r.attempts.filter(function (a) { return !(a.t === req.t && Number(a.n) === Number(req.n)); });
  if (r.attempts.length === before) return { ok: false, error: "找不到這次作答" };
  r.tries = Math.max(0, r.tries - 1);
  writeRow_(r); return { ok: true };
}
function delStudent_(req) {
  if (!checkPw_(req.password)) return { ok: false, error: "密碼錯誤" };
  const r = find_(String(req.cls) + "|" + Number(req.seat)); if (!r) return { ok: false, error: "找不到" };
  sheet_(SH_DATA, DATA_HEAD).deleteRow(r.row);
  delDraft_(function (k) { return k === r.key + "|" + ACT; });
  return { ok: true };
}
function clearClass_(req) {
  if (!checkPw_(req.password)) return { ok: false, error: "密碼錯誤" };
  const cls = String(req.cls); const sh = sheet_(SH_DATA, DATA_HEAD);
  rows_().filter(function (x) { return x.cls === cls; }).reverse().forEach(function (x) { sh.deleteRow(x.row); });
  delDraft_(function (k) { return k.indexOf(cls + "|") === 0; });
  return { ok: true };
}
function delDraft_(test) {
  const d = sheet_(SH_DRAFT, ["key", "姓名", "upd"]); const v = d.getDataRange().getValues();
  for (let i = v.length - 1; i >= 1; i--) if (test(String(v[i][0]))) d.deleteRow(i + 1);
}

/* ---------- 雲端草稿 ---------- */
function draftSave_(req) {
  const w = who_(req); const sh = sheet_(SH_DRAFT, ["key", "姓名", "upd"]);
  const json = String(req.json || ""); if (json.length > 40 * 45000) return { ok: false, error: "草稿太大" };
  const chunks = []; for (let i = 0; i < json.length; i += 45000) chunks.push("~" + json.slice(i, i + 45000));
  const upd = Number(req.upd) || Date.now(); const key = w.key + "|" + ACT;
  const v = sh.getDataRange().getValues(); let row = -1;
  for (let i = 1; i < v.length; i++) if (v[i][0] === key) { row = i + 1; break; }
  if (row > 0) {
    if (unsafe_(v[row - 1][1]) !== w.name) return { ok: false, error: "姓名不符" };
    if (Number(v[row - 1][2]) > upd) return { ok: true, skipped: true };
    sh.getRange(row, 1, 1, sh.getLastColumn()).clearContent();
  } else row = sh.getLastRow() + 1;
  if (sh.getMaxColumns() < 3 + chunks.length) sh.insertColumnsAfter(sh.getMaxColumns(), 3 + chunks.length - sh.getMaxColumns());
  sh.getRange(row, 1, 1, 3 + chunks.length).setValues([[key, safe_(w.name), upd].concat(chunks)]);
  return { ok: true, upd: upd };
}
function draftLoad_(req) {
  const w = who_(req); const sh = sheet_(SH_DRAFT, ["key", "姓名", "upd"]); const key = w.key + "|" + ACT;
  const v = sh.getDataRange().getValues();
  for (let i = 1; i < v.length; i++) if (v[i][0] === key) {
    if (unsafe_(v[i][1]) !== w.name) return { ok: true, draft: null };
    let s = ""; for (let j = 3; j < v[i].length; j++) { if (!v[i][j]) break; s += String(v[i][j]).replace(/^~/, ""); }
    return { ok: true, upd: Number(v[i][2]), json: s };
  }
  return { ok: true, draft: null };
}
