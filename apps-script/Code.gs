/* 與宋元思書｜原文 × 語譯 對照・框出白話　後端（Google Apps Script）
 * 部署：試算表 → 擴充功能 → Apps Script → 貼上本檔 → 改第 8 行密碼 → 貼上答案（ANSWER_KEY）→ 部署 → 網頁應用程式
 *       （執行身分：我；存取權：所有人）→ 把 /exec 網址交給 Claude 填進 config.js
 * 密碼與答案只在這裡，GitHub 上沒有。學生資料存在這份試算表。
 * 學生在語譯上框出原文句對應的白話；交卷後只有框錯的題目會出現提示（少框／框太多＋引導問題）。
 */
/* ====== 老師要改的設定 ====== */
const PASSWORD = "change-me"; // ← 第 8 行：改成 10 字以上、英數混合的教師密碼
const CLASSES = ["902"];        // ← 參加的班級，例如 ["801","802","803"]
const ACT = "song";              // 活動代號（不用改）：song＝文白對照；explore＝課文探究
/* =========================== */

/* ====== 答案區（GitHub 上是佔位；真正的答案老師另外拿到，整段貼上取代） ======
 * 格式：題號: { core: "標準段落（語譯原文）", max: "可接受的最大範圍（可省略）", q: "錯了才出現的引導問題", ref: "參考答案" }
 * 判分：學生框的範圍要蓋到 core 的 8 成以上，且超出 max 的字不超過 1 個（標點不算）。
 */
const ANSWER_KEY = {
  /* 請把老師拿到的「ANSWER_KEY 答案區」整段貼在這裡 */
};
/* 活動三微電影：只蒐集學生作品（分類、特色、視角、動靜、聲音、特效、片名、旁白、結尾），不評分 */
const F_KEY = {};  /* 微電影不評分，不需要答案 */
const W_KEY = {};  /* W 心情不評分，不需要答案 */
/* ============================================================== */

const SH_DATA = "資料（程式用）", SH_LOG = "作答紀錄（老師看）", SH_DRAFT = "雲端草稿", SH_SET = "設定";
const DATA_HEAD = ["key", "班級", "座號", "姓名", "best", "tries", "attempts", "upd"];
const ITEM_IDS = ["1a","1b","1c","1d","2a","2b","2c","2d","3a","3b","3c","3d","4a","4b","4c","4d","5a","5b","5c","5d","6a","6b","6c","6d"];
const ITEM_WORDS = ["風煙俱淨","從流飄蕩，任意東西","一百許里","天下獨絕","水皆縹碧","直視無礙","急湍甚箭","猛浪若奔",
  "皆生寒樹","負勢競上","互相軒邈","爭高直指","泉水激石","泠泠作響","嚶嚶成韻","蟬則千轉不窮",
  "鳶飛戾天者","望峰息心","經綸世務者","窺谷忘返","橫柯上蔽","在晝猶昏","疏條交映","有時見日"];
/* 六段語譯（與網頁相同，判分用） */
const YI = [
  "沒有風，也沒有雲霧，天和山同一顏色，我坐在船裡，隨流水四處漂行。從富陽到桐廬，約一百里左右，沿途奇異的山光水色，可以說是天下獨一無二的景觀。",
  "江水都是青綠色的，千丈深的水底也可以看得很清楚，水中游動的魚和細小的石子，也可以毫無阻礙的直接看到。水流得很急，比飛箭還快，洶湧的波浪，就像奔騰的駿馬。",
  "兩岸的高山，都長著耐寒常綠的樹木。彼此依恃著地勢，競相向上，互爭高遠，一直朝上伸展，形成了千百座的山峰。",
  "泉水沖擊著岩石，發出清脆的流水聲；可愛的鳥兒此起彼落的鳴叫著，形成一片和諧的音韻。蟬兒一直鳴唱著，猿猴也叫個不停。",
  "一心追求飛黃騰達的人，看到這奇特的山峰，定會停止追求名利的欲望；平日忙於處理政事的人，看到這幽美的山谷，也會流連忘返。",
  "橫斜的樹枝遮蔽了天空，雖是白天也好像黃昏一般；只有在稀疏枝條交互掩映的空隙，偶爾可以看到陽光。"];
const PUNCT = /[，。；、：！？「」]/;
const CIRC = "①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳㉑㉒㉓㉔㉕㉖㉗㉘㉙㉚㉛㉜㉝㉞㉟";
const LOG_HEAD = ["時間", "班級", "座號", "姓名", "第幾次", "答對", "總題數", "用時(秒)", "疑似亂答", "專注指數", "離開次數", "離開秒數", "發呆秒數", "貼上次數"]
  .concat(ITEM_IDS.map(function (id, i) { return CIRC.charAt(i) + ITEM_WORDS[i]; }));

const W_IDS = ["wA", "wB", "wC", "wD", "wE"];
const SH_LOG2 = "探究紀錄（老師看）";
const LOG2_HEAD = ["時間", "班級", "座號", "姓名", "第幾次", "對幾張", "總數", "用時(秒)", "疑似亂答", "專注指數", "離開次數", "離開秒數", "發呆秒數", "貼上次數"]
  .concat(W_IDS.map(function (id) { return "事件" + id.charAt(1); })).concat(["挫折與情緒的槓桿：觀察"]);
const F_FR = ["A", "B", "C", "D", "E", "F", "G", "H", "I"];
const F_IDS = F_FR.map(function (x) { return "g" + x; }).concat(F_FR.map(function (x) { return "t" + x; }));
const SH_LOG3 = "微電影紀錄（老師看）";
const LOG3_HEAD = ["時間", "班級", "座號", "姓名", "第幾次", "對幾題", "總數", "用時(秒)", "疑似亂答", "專注指數", "離開次數", "離開秒數", "發呆秒數", "貼上次數"]
  .concat(F_IDS).concat(["片名", "開場旁白", "結尾（吳均口吻）"]);
/* 活動四：江上知音（富春江歷代過客心靈群像），只蒐集想法、不評分 */
const P_IDS = ["wu", "meng", "li", "du", "wei", "su"], P_NAMES = ["吳均", "孟浩然", "李白", "杜牧", "韋莊", "蘇軾"];
const SH_LOG4 = "江上知音紀錄（老師看）";
const LOG4_HEAD = ["時間", "班級", "座號", "姓名", "第幾次", "用時(秒)", "疑似亂答", "專注指數", "離開次數", "離開秒數", "發呆秒數", "貼上次數"].concat(P_NAMES).concat(["總結"]);
/* 後測一：吳均〈與顧章書〉——景物歸類計分（答案只放在這裡）；心境、回溯式問卷只蒐集 */
const T1_IDS = ["k1", "k2", "k3", "k4", "k5", "k6"], T1_WORDS = ["森壁爭霞", "蟬吟鶴唳", "深溪蓄翠", "孤峰限日", "水響猿啼", "幽岫含雲"];
const T1_KEY = {};
const SEL_IDS = ["q1", "q2", "q3", "q4", "q5"];
const SH_LOG5 = "後測紀錄（老師看）";
const LOG5_HEAD = ["時間", "班級", "座號", "姓名", "第幾次", "景物得分", "總數", "用時(秒)", "疑似亂答", "專注指數", "離開次數", "離開秒數", "發呆秒數", "貼上次數"].concat(T1_WORDS)
  .concat(["心境", "心境字詞", "理由"]).concat(SEL_IDS.reduce(function (o, q, k) { return o.concat(["問卷" + (k + 1) + "以前", "問卷" + (k + 1) + "現在"]); }, [])).concat(["想一想"]);
/* 後測二（延後後測，平行卷）：吳均〈與施從事書〉——景物歸類計分；其他只蒐集；老師在教師區打開「開放後測二」學生才能交 */
const T2_IDS = ["m1", "m2", "m3", "m4", "m5", "m6", "m7", "m8"], T2_WORDS = ["絕壁干天", "歸飛之鳥", "清川萬轉", "秋露為霜", "企水之猿", "孤峰入漢", "春羅被逕", "綠嶂百重"];
const T2_KEY = {};
const SH_LOG6 = "後測二紀錄（老師看）";
const LOG6_HEAD = ["時間", "班級", "座號", "姓名", "第幾次", "景物得分", "總數", "用時(秒)", "疑似亂答", "專注指數", "離開次數", "離開秒數", "發呆秒數", "貼上次數"].concat(T2_WORDS)
  .concat(["心境", "心境字詞", "理由", "風雨如晦看法", "風雨如晦說明"]).concat(SEL_IDS.map(function (q, k) { return "問卷" + (k + 1) + "現在"; })).concat(["想一想"]);
function actOf_(req) { return req && ["explore", "film", "poets", "post1", "post2"].indexOf(req.act) >= 0 ? req.act : "song"; }
function idsOf_(act) { return act === "explore" ? W_IDS : act === "film" ? F_IDS : act === "poets" ? P_IDS : act === "post1" ? T1_IDS : act === "post2" ? T2_IDS : ITEM_IDS; }
function doGet() { return out_({ ok: true, app: "song-yuansi", time: new Date().toISOString() }); }

function doPost(e) {
  let req = {};
  try { req = JSON.parse(e.postData.contents || "{}"); } catch (err) { return out_({ ok: false, error: "bad json" }); }
  const a = req.action;
  const readOnly = { info: 1, login: 1, list: 1, me: 1, check: 1, draftLoad: 1, voiceLoad: 1 };
  const lock = LockService.getScriptLock();
  if (!readOnly[a]) { if (!lock.tryLock(28000)) return out_({ ok: false, error: "系統忙碌，請再按一次" }); }
  try {
    switch (a) {
      case "info": return out_({ ok: true, classes: CLASSES, keyReady: keyReady_("song"), keyReadyExplore: keyReady_("explore"), post2Open: settings_().post2 === "1" });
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
      case "voiceSave": return out_(voiceSave_(req));
      case "voiceLoad": return out_(voiceLoad_(req));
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
function keyReady_(act) { return act === "post2" ? Object.keys(T2_KEY).length === T2_IDS.length : act === "post1" ? Object.keys(T1_KEY).length === T1_IDS.length : act === "explore" || act === "film" || act === "poets" ? true : Object.keys(ANSWER_KEY).length >= ITEM_IDS.length; }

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
  const act = actOf_(req);
  return { cls: cls, seat: seat, name: name, act: act, key: cls + "|" + seat + (act === "song" ? "" : "|" + act) };
}
function settings_() {
  const sh = sheet_(SH_SET, ["key", "value"]); const v = sh.getDataRange().getValues();
  const o = { publish: "0", lock: "0", maxTries: "5", minSec: "90", post2: "0" };
  for (let i = 1; i < v.length; i++) o[v[i][0]] = String(v[i][1]);
  return o;
}
function setSetting_(req) {
  if (!checkPw_(req.password)) return { ok: false, error: "密碼錯誤" };
  const key = clip_(req.key, 30);
  if (["publish", "lock", "maxTries", "minSec", "post2"].indexOf(key) < 0) return { ok: false, error: "設定名稱不正確" };
  const val = String(Number(req.value) || 0);
  const sh = sheet_(SH_SET, ["key", "value"]); const v = sh.getDataRange().getValues();
  for (let i = 1; i < v.length; i++) if (v[i][0] === key) { sh.getRange(i + 1, 2).setValue(val); return { ok: true }; }
  sh.appendRow([key, val]); return { ok: true };
}

/* ---------- 計分（只在後端） ---------- */
function secOf_(id) { return Number(String(id).charAt(0)) - 1; }
function judge_(id, sel) {
  const k = ANSWER_KEY[id]; const yi = YI[secOf_(id)];
  if (!k || !sel) return { ok: false, why: "empty" };
  const max = k.max || k.core; const ci = yi.indexOf(k.core), mi = yi.indexOf(max);
  if (ci < 0 || mi < 0) return { ok: false, why: "key" };
  let cN = 0, cov = 0, out = 0, before = false, after = false;
  for (let i = ci; i < ci + k.core.length; i++) if (!PUNCT.test(yi[i])) { cN++; if (i >= sel.s && i < sel.e) cov++; else if (i < sel.s) before = true; else after = true; }
  for (let i = sel.s; i < sel.e; i++) if (!PUNCT.test(yi[i]) && (i < mi || i >= mi + max.length)) out++;
  const ok = cN > 0 && cov / cN >= 0.8 && out <= 1;
  let why = "";
  if (!ok) {
    if (cov === 0) why = "far";
    else if (cov / cN < 0.8 && out <= 1) why = before && after ? "short2" : before ? "start" : "end";
    else why = "much";
  }
  return { ok: ok, why: why };
}
const WHY_ = { empty: "這題還沒有框。", key: "答案設定有誤，請告訴老師。", far: "位置不對：再讀一次這句原文，找語譯裡意思一樣的地方。",
  start: "快對了！開頭要再往前一點。", end: "快對了！結尾要再往後一點。", short2: "少框了：前後都還要再拉長一點。",
  much: "框太多了：有些字是別句原文的意思，把範圍縮小一點。" };
function grade_(ans) {
  const ok = {}, hints = {}; let n = 0;
  ITEM_IDS.forEach(function (id) {
    const j = judge_(id, ans[id]);
    ok[id] = j.ok ? 1 : 0; if (j.ok) n++;
    else hints[id] = { msg: WHY_[j.why] || "", q: ANSWER_KEY[id] ? ANSWER_KEY[id].q : "" };
  });
  return { ok: ok, correct: n, total: ITEM_IDS.length, hints: hints };
}
function suspicious_(ans, sec, g, minSec) {
  if (g.correct === g.total) return "";
  const why = [];
  if (sec < minSec) why.push("用時 " + sec + " 秒");
  const vals = ITEM_IDS.map(function (id) { return ans[id] ? ans[id].s + "-" + ans[id].e : ""; });
  const blank = vals.filter(function (x) { return !x; }).length;
  if (blank >= ITEM_IDS.length / 2) why.push("空白 " + blank + " 題");
  const cnt = {}; let mx = 0;
  vals.forEach(function (x) { if (x) { cnt[x] = (cnt[x] || 0) + 1; mx = Math.max(mx, cnt[x]); } });
  if (mx >= 4) why.push("同一段框了 " + mx + " 次");
  return why.join("、");
}
function cleanAns_(raw) {
  const ans = {}; raw = raw || {};
  ITEM_IDS.forEach(function (id) {
    const v = raw[id]; const yi = YI[secOf_(id)];
    if (v && typeof v === "object") {
      const a = Math.max(0, Math.min(yi.length, Math.floor(Number(v.s)))), b = Math.max(0, Math.min(yi.length, Math.floor(Number(v.e))));
      if (b > a) { ans[id] = { s: a, e: b, t: yi.slice(a, b) }; return; }
    }
    ans[id] = null;
  });
  return ans;
}
function refs_() { const o = {}; ITEM_IDS.forEach(function (id) { if (ANSWER_KEY[id]) o[id] = ANSWER_KEY[id].ref || ANSWER_KEY[id].core; }); return o; }

/* 專注報告：離開頁面、發呆、貼上 → 專注指數（0～100） */
function focus_(f) {
  f = f || {};
  const n = function (x, mx) { x = Math.round(Number(x) || 0); return Math.max(0, Math.min(mx, x)); };
  const o = { leaveN: n(f.leaveN, 999), leaveSec: n(f.leaveSec, 36000), idleSec: n(f.idleSec, 36000), paste: n(f.paste, 999) };
  o.idx = Math.max(0, Math.min(100, Math.round(100 - o.leaveN * 4 - o.leaveSec / 6 - o.idleSec / 15 - o.paste * 6)));
  return o;
}

/* ---------- 課文探究①：W 型人生曲線 ---------- */
const W_Q_ = { wA: "他一開始是什麼身分？那時候順利嗎？", wB: "被皇帝賞識、文名遠播，是人生的哪一段？", wC: "書被當眾燒掉、官也丟了，這是最痛的時候嗎？",
  wD: "罷官之後去旅行，心情是在慢慢回升，還是更低落？", wE: "皇帝再請他回朝修史，這是人生的最後一段。" };
function cleanW_(raw) {
  const ans = {}; raw = raw || {};
  W_IDS.forEach(function (id) {
    const v = raw[id];
    if (v && typeof v === "object" && Number(v.slot) >= 1 && Number(v.slot) <= 5) ans[id] = { slot: Math.round(Number(v.slot)), y: Math.max(-100, Math.min(100, Math.round(Number(v.y) || 0))) };
    else ans[id] = null;
  });
  ans.refl = clip_(String(raw.refl || "").trim(), 400);
  /* 槓桿：學生自己寫的力量，d = 1 提升、-1 加重 */
  ans.lever = (Array.isArray(raw.lever) ? raw.lever : []).filter(function (x) { return x && typeof x === "object" && String(x.t || "").trim(); })
    .slice(0, 8).map(function (x) { return { t: clip_(String(x.t).trim(), 30), d: Number(x.d) < 0 ? -1 : 1 }; });
  return ans;
}
/* W 心情只蒐集學生的想法、不評分 */
function gradeW_(ans) { return { ok: {}, correct: 0, total: 0, hints: {} }; }
function suspiciousW_(ans, sec, g) {
  const why = []; if (sec < 20) why.push("用時 " + sec + " 秒");
  const blank = W_IDS.filter(function (id) { return !ans[id]; }).length; if (blank >= 3) why.push("空白 " + blank + " 張");
  return why.join("、");
}
function refsW_() { return {}; }
/* ---------- 活動三：富春江微電影 ---------- */
const TAGS_ = ["舟行自在", "水之深", "水之清", "水之急", "樹之多", "樹之高", "山之高", "聲之和", "光影明暗"];
const VIEWS_ = ["俯瞰", "平視", "仰視"], MOVES_ = ["動態", "靜態"], SNDS_ = ["wind", "bird", "water", "cicada", "ape"], FXS_ = ["light", "wind", "mist", "ripple"];
const GROUPS_ = ["boat", "water", "mount", "sound", "light"];
function cleanF_(raw) {
  raw = raw || {}; const ans = {};
  F_FR.forEach(function (x) {
    ans["g" + x] = GROUPS_.indexOf(raw["g" + x]) >= 0 ? raw["g" + x] : null;
    ans["t" + x] = TAGS_.indexOf(raw["t" + x]) >= 0 ? raw["t" + x] : null;
    ans["v" + x] = VIEWS_.indexOf(raw["v" + x]) >= 0 ? raw["v" + x] : null;
    ans["m" + x] = MOVES_.indexOf(raw["m" + x]) >= 0 ? raw["m" + x] : null;
    ans["snd" + x] = (Array.isArray(raw["snd" + x]) ? raw["snd" + x] : []).filter(function (y) { return SNDS_.indexOf(y) >= 0; }).slice(0, 3);
    ans["fx" + x] = FXS_.indexOf(raw["fx" + x]) >= 0 ? raw["fx" + x] : "";
    ans["line" + x] = clip_(String(raw["line" + x] || "").trim(), 80);
  });
  ans.seq = (Array.isArray(raw.seq) ? raw.seq : []).filter(function (x) { return F_FR.indexOf(x) >= 0; }).slice(0, 9);
  ans.title = clip_(String(raw.title || "").trim(), 30);
  ans.narr = clip_(String(raw.narr || "").trim(), 200);
  ans.end = clip_(String(raw.end || "").trim(), 400);
  /* 旁白：none 不要、tts 電腦配音、rec 自己錄音（錄音檔另存在「旁白錄音」工作表） */
  const v = raw.voice || {};
  ans.voice = { mode: ["none", "tts", "rec"].indexOf(v.mode) >= 0 ? v.mode : "none", vn: clip_(String(v.vn || ""), 80), rate: Math.max(0.6, Math.min(1.4, Number(v.rate) || 1)) };
  ans.rec = {}; const r0 = raw.rec || {};
  VOICE_IDS_.forEach(function (id) { const d = Number(r0[id]); if (d > 0) ans.rec[id] = Math.min(60, Math.round(d * 10) / 10); });
  return ans;
}
/* 微電影只蒐集作品、不評分 */
function gradeF_(ans) { return { ok: {}, correct: 0, total: 0, hints: {} }; }
function refsF_() { return {}; }
const FEELS_ = ["turn", "sad", "grudge"];
function cleanP_(raw) {
  raw = raw || {}; const ans = {};
  const idx = function (v) { return (Array.isArray(v) ? v : []).map(Number).filter(function (n) { return n >= 0 && n < 400 && Math.floor(n) === n; }).slice(0, 80); };
  P_IDS.forEach(function (id) {
    const x = raw[id] || {};
    ans[id] = { geo: idx(x.geo), mood: idx(x.mood), gw: clip_(String(x.gw || ""), 120), mw: clip_(String(x.mw || ""), 120),
      feel: (Array.isArray(x.feel) ? x.feel : []).filter(function (f) { return FEELS_.indexOf(f) >= 0; }).slice(0, 3), why: clip_(String(x.why || "").trim(), 200) };
  });
  ans.refl = clip_(String(raw.refl || "").trim(), 400);
  return ans;
}
function gradeP_(ans) { return { ok: {}, correct: 0, total: 0, hints: {} }; }
function cleanT1_(raw) {
  raw = raw || {}; const ans = {}; const CATS = ["mount", "water", "sound"];
  T1_IDS.forEach(function (id) { if (CATS.indexOf(raw[id]) >= 0) ans[id] = raw[id]; });
  ans.feel = (Array.isArray(raw.feel) ? raw.feel : []).filter(function (f) { return FEELS_.indexOf(f) >= 0; }).slice(0, 3);
  ans.mood = (Array.isArray(raw.mood) ? raw.mood : []).map(Number).filter(function (n) { return n >= 0 && n < 200 && Math.floor(n) === n; }).slice(0, 80);
  ans.mw = clip_(String(raw.mw || ""), 120); ans.why = clip_(String(raw.why || "").trim(), 300); ans.open = clip_(String(raw.open || "").trim(), 300);
  ans.sel = {}; const s0 = raw.sel || {};
  SEL_IDS.forEach(function (q) { const v = Array.isArray(s0[q]) ? s0[q] : []; const a = Math.round(Number(v[0])), b = Math.round(Number(v[1])); if (a >= 1 && a <= 5 && b >= 1 && b <= 5) ans.sel[q] = [a, b]; });
  return ans;
}
function cleanT2_(raw) {
  raw = raw || {}; const ans = {}; const CATS = ["mount", "water", "animal", "season"];
  T2_IDS.forEach(function (id) { if (CATS.indexOf(raw[id]) >= 0) ans[id] = raw[id]; });
  ans.feel = (Array.isArray(raw.feel) ? raw.feel : []).filter(function (f) { return FEELS_.indexOf(f) >= 0; }).slice(0, 3);
  ans.mood = (Array.isArray(raw.mood) ? raw.mood : []).map(Number).filter(function (n) { return n >= 0 && n < 200 && Math.floor(n) === n; }).slice(0, 80);
  ans.mw = clip_(String(raw.mw || ""), 120); ans.why = clip_(String(raw.why || "").trim(), 300);
  ans.deep = ["scene", "meaning", "both"].indexOf(raw.deep) >= 0 ? raw.deep : ""; ans.dwhy = clip_(String(raw.dwhy || "").trim(), 300); ans.open = clip_(String(raw.open || "").trim(), 300);
  ans.sel = {}; const s0 = raw.sel || {};
  SEL_IDS.forEach(function (q) { const n = Math.round(Number(s0[q])); if (n >= 1 && n <= 5) ans.sel[q] = n; });
  return ans;
}
function gradeT2_(ans) { const ok = {}; let c = 0; T2_IDS.forEach(function (id) { ok[id] = ans[id] === T2_KEY[id] ? 1 : 0; c += ok[id]; }); return { ok: ok, correct: c, total: T2_IDS.length, hints: {} }; }
function gradeT1_(ans) { const ok = {}; let c = 0; T1_IDS.forEach(function (id) { ok[id] = ans[id] === T1_KEY[id] ? 1 : 0; c += ok[id]; }); return { ok: ok, correct: c, total: T1_IDS.length, hints: {} }; }
function gradeAct_(act, ans) { return act === "explore" ? gradeW_(ans) : act === "film" ? gradeF_(ans) : act === "poets" ? gradeP_(ans) : act === "post1" ? gradeT1_(ans) : act === "post2" ? gradeT2_(ans) : grade_(ans); }
function cleanAct_(act, raw) { return act === "explore" ? cleanW_(raw) : act === "film" ? cleanF_(raw) : act === "poets" ? cleanP_(raw) : act === "post1" ? cleanT1_(raw) : act === "post2" ? cleanT2_(raw) : cleanAns_(raw); }
function refsAct_(act) { return act === "explore" ? refsW_() : act === "film" ? refsF_() : act === "poets" || act === "post1" || act === "post2" ? {} : refs_(); }

/* ---------- 資料列 ---------- */
function rows_() {
  const sh = sheet_(SH_DATA, DATA_HEAD); const v = sh.getDataRange().getValues(); const list = [];
  for (let i = 1; i < v.length; i++) {
    if (!v[i][0]) continue;
    let at = []; try { at = v[i][6] ? JSON.parse(v[i][6]) : []; } catch (x) { at = []; }
    const kp = String(v[i][0]).split("|");
    list.push({ row: i + 1, key: String(v[i][0]), act: kp[2] || "song", cls: String(v[i][1]), seat: Number(v[i][2]), name: unsafe_(v[i][3]),
      best: Number(v[i][4]) || 0, tries: Number(v[i][5]) || 0, attempts: at, upd: String(v[i][7] || "") });
  }
  return list;
}
/* 加速：只讀第一欄找列，再讀那一列（全班同時送出時不會塞車） */
function colA_(sh) { const n = sh.getLastRow(); return n < 2 ? [] : sh.getRange(2, 1, n - 1, 1).getValues().map(function (x) { return String(x[0]); }); }
function findRow_(sh, key, ck) {
  const c = CacheService.getScriptCache(), hit = Number(c.get(ck + key));
  if (hit > 1 && hit <= sh.getLastRow() && String(sh.getRange(hit, 1).getValue()) === key) return hit;
  const a = colA_(sh); const i = a.indexOf(key); if (i < 0) return -1;
  c.put(ck + key, String(i + 2), 21600); return i + 2;
}
function find_(key) {
  const sh = sheet_(SH_DATA, DATA_HEAD); const row = findRow_(sh, key, "dr|"); if (row < 0) return null;
  const v = sh.getRange(row, 1, 1, 8).getValues()[0];
  let at = []; try { at = v[6] ? JSON.parse(v[6]) : []; } catch (x) { at = []; }
  const kp = key.split("|");
  return { row: row, key: key, act: kp[2] || "song", cls: String(v[1]), seat: Number(v[2]), name: unsafe_(v[3]), best: Number(v[4]) || 0, tries: Number(v[5]) || 0, attempts: at, upd: String(v[7] || "") };
}
function writeRow_(r) {
  const sh = sheet_(SH_DATA, DATA_HEAD);
  r.best = r.attempts.reduce(function (m, x) { return Math.max(m, x.score); }, 0);
  sh.getRange(r.row, 1, 1, 8).setValues([[r.key, r.cls, r.seat, safe_(r.name), r.best, r.tries, JSON.stringify(r.attempts), fmt_(new Date())]]);
}

/* ---------- 學生 ---------- */
/* 同一個班級座號，第一次登記的姓名就綁定（三個活動、雲端草稿都算） */
function nameOwner_(cls, seat) {
  const c = CacheService.getScriptCache(), ck = "own|" + cls + "|" + seat, hit = c.get(ck); if (hit) return hit;
  let name = "";
  const sh = sheet_(SH_DATA, DATA_HEAD), n = sh.getLastRow();
  if (n > 1) { const v = sh.getRange(2, 2, n - 1, 3).getValues(); for (let i = 0; i < v.length; i++) if (String(v[i][0]) === cls && Number(v[i][1]) === seat) { name = unsafe_(v[i][2]); break; } }
  if (!name) { const d = sheet_(SH_DRAFT, ["key", "姓名", "upd"]), m = d.getLastRow();
    if (m > 1) { const v = d.getRange(2, 1, m - 1, 2).getValues(); for (let i = 0; i < v.length; i++) if (String(v[i][0]).indexOf(cls + "|" + seat + "|") === 0) { name = unsafe_(v[i][1]); break; } } }
  if (name) c.put(ck, name, 21600);
  return name;
}
function me_(req) {
  const w = who_(req); const r = find_(w.key); const st = settings_();
  const owner = nameOwner_(w.cls, w.seat);
  if (owner && owner !== w.name) return { ok: false, error: "這個座號已用「" + owner.slice(0, 1) + "○○」登記，若登記錯了請找老師" };
  if (r && r.name !== w.name) return { ok: false, error: "這個座號已用「" + r.name.slice(0, 1) + "○○」登記，若登記錯了請找老師" };
  const res = { ok: true, publish: st.publish === "1", maxTries: Number(st.maxTries), lock: st.lock === "1" };
  if (!r || !r.attempts.length) { res.me = null; return res; }
  const last = r.attempts[r.attempts.length - 1];
  const g = gradeAct_(w.act, last.ans);
  res.me = { tries: r.tries, best: r.best, last: { t: last.t, sec: last.sec, score: last.score, ok: g.ok, hints: g.hints, ans: last.ans, focus: last.focus || null },
    history: r.attempts.map(function (a) { return { n: a.n, t: a.t, score: a.score, focus: a.focus || null }; }) };
  if (res.publish) res.refs = refsAct_(w.act);
  return res;
}
function save_(req) {
  if (!keyReady_(actOf_(req))) return { ok: false, error: "老師還沒把答案貼進後端，請稍後再交" };
  const st = settings_();
  const teacher = req.password != null && checkPw_(req.password); /* 老師匯入成績碼 */
  if (req.password != null && !teacher) return { ok: false, error: "密碼錯誤" };
  const w = who_(req);
  if (!teacher && st.lock === "1") return { ok: false, error: "老師已暫停交卷" };
  const c = CacheService.getScriptCache(); const rk = "save" + w.key;
  const reflTry = w.act === "explore" && req.answers && req.answers.refl != null;
  if (!teacher && !reflTry && c.get(rk)) return { ok: false, error: "剛剛才交過，請 20 秒後再交一次" };
  let r = find_(w.key);
  const owner = nameOwner_(w.cls, w.seat);
  if (!teacher && owner && owner !== w.name) return { ok: false, error: "這個座號已用「" + owner.slice(0, 1) + "○○」登記，若登記錯了請找老師" };
  if (r && r.name !== w.name) return { ok: false, error: "這個座號已用「" + r.name.slice(0, 1) + "○○」登記，若登記錯了請找老師" };
  const maxTries = Number(st.maxTries) || 5;
  if (w.act === "explore" && r && r.attempts.length && req.answers && req.answers.refl != null) {
    const last = r.attempts[r.attempts.length - 1]; const a2 = cleanW_(req.answers);
    const same = W_IDS.every(function (id) { return JSON.stringify(last.ans[id] || null) === JSON.stringify(a2[id] || null); });
    if (same) {
      last.ans.refl = a2.refl; last.ans.lever = a2.lever; last.reflT = fmt_(new Date()); writeRow_(r);
      sheet_(SH_LOG2, LOG2_HEAD).appendRow([last.reflT, w.cls, w.seat, safe_(w.name), "心得", last.score, W_IDS.length, "", "", "", "", "", "", ""]
        .concat(W_IDS.map(function () { return ""; })).concat([safe_("【力量】" + a2.lever.map(function (x) { return (x.d > 0 ? "⬆" : "⬇") + x.t; }).join("、") + "　" + a2.refl)]));
      const g0 = gradeW_(last.ans);
      return { ok: true, reflOnly: true, correct: g0.correct, total: g0.total, items: g0.ok, hints: g0.hints, tries: r.tries, maxTries: maxTries, best: r.best, t: last.t, reflT: last.reflT };
    }
  }
  if (!teacher && w.act === "post2" && st.post2 !== "1") return { ok: false, error: "後測二還沒開放，請等老師說開始" };
  if (!teacher && (w.act === "post1" || w.act === "post2") && r && r.tries >= 1) return { ok: false, error: "後測只能送出一次，如果需要重做請找老師" };
  if (!teacher && r && r.tries >= maxTries) return { ok: false, error: "已經交了 " + r.tries + " 次（上限 " + maxTries + " 次），想再改請找老師" };
  const ans = cleanAct_(w.act, req.answers); const sec = Math.max(0, Math.min(36000, Math.round(Number(req.sec) || 0)));
  const g = gradeAct_(w.act, ans);
  const flag = w.act === "explore" ? suspiciousW_(ans, sec, g) : (w.act === "film" || w.act === "poets") ? (sec < 60 ? "用時 " + sec + " 秒" : "") : (w.act === "post1" || w.act === "post2") ? (sec < 150 ? "用時 " + sec + " 秒" : "") : suspicious_(ans, sec, g, Number(st.minSec) || 90);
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
  const FN_ = { turn: "轉念", sad: "感傷", grudge: "怨念" };
  if (w.act === "post2") sheet_(SH_LOG6, LOG6_HEAD).appendRow([t, w.cls, w.seat, safe_(w.name), r.tries, g.correct, g.total, sec, flag, fc.idx, fc.leaveN, fc.leaveSec, fc.idleSec, fc.paste]
    .concat(T2_IDS.map(function (id) { return (g.ok[id] ? "✓ " : "✗ ") + ({ mount: "山", water: "水", animal: "動物", season: "季節天候" }[ans[id]] || "（空白）"); }))
    .concat([ans.feel.map(function (f) { return FN_[f]; }).join("、"), safe_(ans.mw), safe_(ans.why), { scene: "只是寫景", meaning: "借句表達心意", both: "兩者都有" }[ans.deep] || "", safe_(ans.dwhy)])
    .concat(SEL_IDS.map(function (q) { return ans.sel[q] || ""; })).concat([safe_(ans.open)]));
  else if (w.act === "post1") sheet_(SH_LOG5, LOG5_HEAD).appendRow([t, w.cls, w.seat, safe_(w.name), r.tries, g.correct, g.total, sec, flag, fc.idx, fc.leaveN, fc.leaveSec, fc.idleSec, fc.paste]
    .concat(T1_IDS.map(function (id) { return (g.ok[id] ? "✓ " : "✗ ") + ({ mount: "奇山", water: "異水", sound: "聲音" }[ans[id]] || "（空白）"); }))
    .concat([ans.feel.map(function (f) { return FN_[f]; }).join("、"), safe_(ans.mw), safe_(ans.why)])
    .concat(SEL_IDS.reduce(function (o, q) { const v = ans.sel[q] || ["", ""]; return o.concat([v[0], v[1]]); }, [])).concat([safe_(ans.open)]));
  else if (w.act === "poets") sheet_(SH_LOG4, LOG4_HEAD).appendRow([t, w.cls, w.seat, safe_(w.name), r.tries, sec, flag, fc.idx, fc.leaveN, fc.leaveSec, fc.idleSec, fc.paste]
    .concat(P_IDS.map(function (id) { const x = ans[id]; return safe_("心境：" + (x.feel.map(function (f) { return FN_[f]; }).join("、") || "—") + "｜線索：" + (x.gw || "—") + "｜心境字詞：" + (x.mw || "—") + "｜原因：" + x.why); }))
    .concat([safe_(ans.refl)]));
  else if (w.act === "film") sheet_(SH_LOG3, LOG3_HEAD).appendRow([t, w.cls, w.seat, safe_(w.name), r.tries, g.correct, g.total, sec, flag, fc.idx, fc.leaveN, fc.leaveSec, fc.idleSec, fc.paste]
    .concat(F_IDS.map(function (id) { return ans[id] || "（空白）"; })).concat([safe_(ans.title), safe_(ans.narr), safe_(ans.end)]));
  else if (w.act === "explore") sheet_(SH_LOG2, LOG2_HEAD).appendRow([t, w.cls, w.seat, safe_(w.name), r.tries, g.correct, g.total, sec, flag, fc.idx, fc.leaveN, fc.leaveSec, fc.idleSec, fc.paste]
    .concat(W_IDS.map(function (id) { return (g.ok[id] ? "✓ " : "✗ ") + (ans[id] ? "階段" + ans[id].slot + "／" + ans[id].y + "分" : "（空白）"); })).concat([safe_(ans.refl || "")]));
  else sheet_(SH_LOG, LOG_HEAD).appendRow([t, w.cls, w.seat, safe_(w.name), r.tries, g.correct, g.total, sec, flag, fc.idx, fc.leaveN, fc.leaveSec, fc.idleSec, fc.paste]
    .concat(ITEM_IDS.map(function (id) { return safe_((g.ok[id] ? "✓ " : "✗ ") + (ans[id] ? ans[id].t : "（空白）")); })));
  if (!teacher) c.put(rk, "1", 20);
  const res = { ok: true, correct: g.correct, total: g.total, items: g.ok, hints: g.hints, tries: r.tries, maxTries: maxTries,
    best: r.best, publish: st.publish === "1", t: t, focus: fc,
    history: r.attempts.map(function (a) { return { n: a.n, t: a.t, score: a.score, focus: a.focus || null }; }) };
  if (res.publish) res.refs = refsAct_(w.act);
  return res;
}
/* 老師預覽：只判分、不存檔 */
function check_(req) {
  if (!checkPw_(req.password)) return { ok: false, error: "密碼錯誤" };
  const act = actOf_(req);
  if (!keyReady_(act)) return { ok: false, error: "答案還沒貼進後端" };
  const g = gradeAct_(act, cleanAct_(act, req.answers));
  return { ok: true, preview: true, correct: g.correct, total: g.total, items: g.ok, hints: g.hints, refs: refsAct_(act), tries: 1, maxTries: 5, focus: focus_(req.focus) };
}

/* ---------- 老師／排行榜 ---------- */
function list_(req) {
  const teacher = checkPw_(req.password); const act = actOf_(req); const IDS = idsOf_(act);
  const all = rows_().filter(function (x) { return x.act === act; }); const st = settings_();
  const res = { ok: true, act: act, teacher: teacher, classes: CLASSES, keyReady: keyReady_(act),
    settings: { publish: st.publish === "1", lock: st.lock === "1", maxTries: Number(st.maxTries), minSec: Number(st.minSec), post2: st.post2 === "1" } };
  /* 排行榜與全班統計（不含作答內容） */
  res.board = all.filter(function (x) { return x.attempts.length; }).map(function (x) {
    const o = { cls: x.cls, seat: x.seat, name: x.name, best: x.best, total: IDS.length };
    if (teacher) { o.tries = x.tries; o.last = x.attempts[x.attempts.length - 1].t; o.flags = x.attempts.filter(function (a) { return a.flag; }).length;
      o.distract = x.attempts.filter(function (a) { return a.focus && a.focus.idx < 60; }).length; }
    return o;
  });
  const rate = {};
  CLASSES.forEach(function (c) {
    const xs = all.filter(function (x) { return x.cls === c && x.attempts.length; });
    const item = {};
    IDS.forEach(function (id) {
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
    res.refs = refsAct_(act);
    res.key = act === "explore" ? W_KEY : act === "film" ? F_KEY : act === "poets" ? {} : act === "post1" ? T1_KEY : act === "post2" ? T2_KEY : ANSWER_KEY; /* 題目檢查頁用：關鍵詞、提示、參考答案 */
  } else if (req.password) res.loginError = "密碼錯誤（連錯 5 次會暫停 10 分鐘）";
  return res;
}
function delAttempt_(req) {
  if (!checkPw_(req.password)) return { ok: false, error: "密碼錯誤" };
  const r = find_(String(req.cls) + "|" + Number(req.seat) + (actOf_(req) === "song" ? "" : "|" + actOf_(req))); if (!r) return { ok: false, error: "找不到" };
  const before = r.attempts.length;
  r.attempts = r.attempts.filter(function (a) { return !(a.t === req.t && Number(a.n) === Number(req.n)); });
  if (r.attempts.length === before) return { ok: false, error: "找不到這次作答" };
  r.tries = Math.max(0, r.tries - 1);
  writeRow_(r); return { ok: true };
}
function delStudent_(req) {
  if (!checkPw_(req.password)) return { ok: false, error: "密碼錯誤" };
  const r = find_(String(req.cls) + "|" + Number(req.seat) + (actOf_(req) === "song" ? "" : "|" + actOf_(req))); if (!r) return { ok: false, error: "找不到" };
  sheet_(SH_DATA, DATA_HEAD).deleteRow(r.row);
  delDraft_(function (k) { return k === r.cls + "|" + r.seat + "|" + r.act; });
  CacheService.getScriptCache().remove("own|" + r.cls + "|" + r.seat);
  return { ok: true };
}
function clearClass_(req) {
  if (!checkPw_(req.password)) return { ok: false, error: "密碼錯誤" };
  const cls = String(req.cls); const sh = sheet_(SH_DATA, DATA_HEAD);
  rows_().filter(function (x) { return x.cls === cls; }).reverse().forEach(function (x) { sh.deleteRow(x.row); });
  delDraft_(function (k) { return k.indexOf(cls + "|") === 0; });
  const vs = sheet_(SH_VOICE, VOICE_HEAD); const vv = vs.getDataRange().getValues();
  for (let i = vv.length - 1; i >= 1; i--) if (String(vv[i][0]).indexOf(cls + "|") === 0) vs.deleteRow(i + 1);
  const ks = []; for (let n = 1; n <= 60; n++) ks.push("own|" + cls + "|" + n); CacheService.getScriptCache().removeAll(ks);
  return { ok: true };
}
function delDraft_(test) {
  const d = sheet_(SH_DRAFT, ["key", "姓名", "upd"]); const v = colA_(d); const c = CacheService.getScriptCache();
  for (let i = v.length - 1; i >= 0; i--) if (test(v[i])) { d.deleteRow(i + 2); c.remove("own|" + v[i].split("|").slice(0, 2).join("|")); }
}


/* ---------- 微電影旁白錄音（每段一列，base64 切段存） ---------- */
const SH_VOICE = "旁白錄音", VOICE_HEAD = ["key", "姓名", "upd", "格式"];
const VOICE_IDS_ = ["open"].concat(F_FR).concat(["end"]);
function voiceSave_(req) {
  const w = who_(req); const id = String(req.id || "");
  if (VOICE_IDS_.indexOf(id) < 0) return { ok: false, error: "錄音段落不正確" };
  const owner = nameOwner_(w.cls, w.seat); if (owner && owner !== w.name) return { ok: false, error: "姓名不符" };
  const data = String(req.data || ""); if (data.length > 10 * 45000) return { ok: false, error: "錄音太長了，請錄短一點" };
  if (data && !/^[A-Za-z0-9+\/=]+$/.test(data)) return { ok: false, error: "錄音格式不正確" };
  const mime = /^audio\/[a-z0-9.;=, -]+$/i.test(String(req.mime || "")) ? clip_(String(req.mime), 60) : "audio/webm";
  const sh = sheet_(SH_VOICE, VOICE_HEAD); const key = w.cls + "|" + w.seat + "|" + id;
  let row = colA_(sh).indexOf(key); if (row >= 0) row += 2;
  if (!data) { if (row > 0) sh.deleteRow(row); return { ok: true, deleted: true }; }
  const chunks = []; for (let i = 0; i < data.length; i += 45000) chunks.push("~" + data.slice(i, i + 45000));
  if (row > 0) sh.getRange(row, 1, 1, sh.getLastColumn()).clearContent(); else row = sh.getLastRow() + 1;
  if (sh.getMaxColumns() < 4 + chunks.length) sh.insertColumnsAfter(sh.getMaxColumns(), 4 + chunks.length - sh.getMaxColumns());
  sh.getRange(row, 1, 1, 4 + chunks.length).setValues([[key, safe_(w.name), Date.now(), mime].concat(chunks)]);
  return { ok: true };
}
function voiceLoad_(req) {
  const teacher = req.password && checkPw_(req.password);
  let cls, seat, name = null;
  if (teacher) { cls = String(req.cls || ""); seat = Number(req.seat); }
  else { const w = who_(req); cls = w.cls; seat = w.seat; name = w.name; }
  const sh = sheet_(SH_VOICE, VOICE_HEAD); const a = colA_(sh); const clips = {};
  for (let i = 0; i < a.length; i++) {
    const k = a[i]; if (k.indexOf(cls + "|" + seat + "|") !== 0) continue;
    const r = sh.getRange(i + 2, 1, 1, sh.getLastColumn()).getValues()[0];
    if (name !== null && unsafe_(r[1]) !== name) continue;
    let s = ""; for (let j = 4; j < r.length; j++) { if (!r[j]) break; s += String(r[j]).replace(/^~/, ""); }
    clips[k.split("|")[2]] = { mime: String(r[3] || "audio/webm"), data: s };
  }
  return { ok: true, clips: clips };
}

/* ---------- 雲端草稿 ---------- */
function draftSave_(req) {
  const w = who_(req); const sh = sheet_(SH_DRAFT, ["key", "姓名", "upd"]);
  const json = String(req.json || ""); if (json.length > 40 * 45000) return { ok: false, error: "草稿太大" };
  const chunks = []; for (let i = 0; i < json.length; i += 45000) chunks.push("~" + json.slice(i, i + 45000));
  const upd = Number(req.upd) || Date.now(); const key = w.cls + "|" + w.seat + "|" + w.act;
  const owner = nameOwner_(w.cls, w.seat); if (owner && owner !== w.name) return { ok: false, error: "姓名不符" };
  let row = findRow_(sh, key, "ft|");
  if (row > 0) {
    const h = sh.getRange(row, 1, 1, 3).getValues()[0];
    if (unsafe_(h[1]) !== w.name) return { ok: false, error: "姓名不符" };
    if (Number(h[2]) > upd) return { ok: true, skipped: true };
    sh.getRange(row, 1, 1, sh.getLastColumn()).clearContent();
  } else { row = sh.getLastRow() + 1; CacheService.getScriptCache().put("ft|" + key, String(row), 21600); }
  if (sh.getMaxColumns() < 3 + chunks.length) sh.insertColumnsAfter(sh.getMaxColumns(), 3 + chunks.length - sh.getMaxColumns());
  sh.getRange(row, 1, 1, 3 + chunks.length).setValues([[key, safe_(w.name), upd].concat(chunks)]);
  return { ok: true, upd: upd };
}
function draftLoad_(req) {
  const w = who_(req); const sh = sheet_(SH_DRAFT, ["key", "姓名", "upd"]); const key = w.cls + "|" + w.seat + "|" + w.act;
  const row = findRow_(sh, key, "ft|"); if (row < 0) return { ok: true, draft: null };
  const r = sh.getRange(row, 1, 1, sh.getLastColumn()).getValues()[0];
  if (unsafe_(r[1]) !== w.name) return { ok: true, draft: null };
  let s = ""; for (let j = 3; j < r.length; j++) { if (!r[j]) break; s += String(r[j]).replace(/^~/, ""); }
  return { ok: true, upd: Number(r[2]), json: s };
}
