/* ============================================================
   资料管家 MediaHub — 前端逻辑
   ============================================================ */
"use strict";

const $ = (s) => document.querySelector(s);

/* ---------------- 图标 ---------------- */
const sv = (inner, extra = "") =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" ${extra}>${inner}</svg>`;
const I = {
  chevL: sv('<path d="M14.5 5.5 8 12l6.5 6.5"/>', 'stroke-width="2.2"'),
  chevR: sv('<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>', 'stroke-width="2.2"'),
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.2"/><path d="m15.3 15.3 4.7 4.7"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3.5" y="3.5" width="7.4" height="7.4" rx="1.8"/><rect x="13.1" y="3.5" width="7.4" height="7.4" rx="1.8"/><rect x="3.5" y="13.1" width="7.4" height="7.4" rx="1.8"/><rect x="13.1" y="13.1" width="7.4" height="7.4" rx="1.8"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="4.5" cy="6" r="1.4"/><circle cx="4.5" cy="12" r="1.4"/><circle cx="4.5" cy="18" r="1.4"/><rect x="8.5" y="5.2" width="12" height="1.7" rx=".85"/><rect x="8.5" y="11.2" width="12" height="1.7" rx=".85"/><rect x="8.5" y="17.2" width="12" height="1.7" rx=".85"/></svg>',
  sort: sv('<path d="M4 6.5h16M4 12h10.5M4 17.5h5"/>', 'stroke-width="2"'),
  refresh: sv('<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 3.5V8h-4.5"/>', 'stroke-width="2"'),
  copy: sv('<rect x="9" y="9" width="11" height="11" rx="2.2"/><path d="M5.5 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v.5"/>'),
  cut: sv('<circle cx="6" cy="6.5" r="2.5"/><circle cx="6" cy="17.5" r="2.5"/><path d="M8.1 8.1 20 19M8.1 15.9 20 5"/>'),
  paste: sv('<rect x="4.5" y="4" width="15" height="17" rx="2.2"/><path d="M9 2.5h6V6H9z" fill="currentColor" stroke="none"/><path d="M9 11h6M9 15h4"/>'),
  trash: sv('<path d="M4.5 7h15M10 7V4.8h4V7M6.8 7l.9 12.5h8.6L17.2 7M10 10.5v6M14 10.5v6"/>'),
  photo: sv('<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.7" fill="currentColor" stroke="none"/><path d="m6.5 17 4-4 3 3 2.5-2.5 3.5 3.5"/>'),
  film: sv('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M8.2 4.5v15M15.8 4.5v15M3.5 9.5h4.7M3.5 14.5h4.7M15.8 9.5h4.7M15.8 14.5h4.7"/>'),
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.8v12.4c0 .9 1 1.5 1.8 1L20 13a1.2 1.2 0 0 0 0-2L9.8 4.8C9 4.3 8 4.9 8 5.8Z"/></svg>',
  home: sv('<path d="m3.5 10.5 8.5-7 8.5 7"/><path d="M5.5 9.2V20h13V9.2"/>'),
  stack: sv('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 10h16M10 10v10"/>'),
  drive: sv('<rect x="3" y="7" width="18" height="10" rx="2.5"/><circle cx="16.8" cy="12" r="1.4" fill="currentColor" stroke="none"/><path d="M6.5 12h6"/>'),
  folderBig: '<svg viewBox="0 0 24 24"><defs><linearGradient id="fgrad" x1="12" y1="3" x2="12" y2="21" gradientUnits="userSpaceOnUse"><stop stop-color="#7cc4ff"/><stop offset="1" stop-color="#2e8bff"/></linearGradient></defs><path fill="url(#fgrad)" d="M2.6 6.4c0-1.1.9-2 2-2h4.3c.55 0 1.07.22 1.45.6l1.25 1.25h7.2c1.1 0 2 .9 2 2v9.15c0 1.1-.9 2-2 2H4.6c-1.1 0-2-.9-2-2V6.4Z"/></svg>',
  check: sv('<path d="m5 12.5 4.5 4.5L19 7.5"/>', 'stroke-width="2.4"'),
  eye: sv('<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.6"/>'),
  rename: sv('<path d="M4.5 19.5h4L20 8a2.12 2.12 0 0 0-3-3L5.5 16.5z"/><path d="m14 7 3 3"/>'),
  shield: sv('<path d="M12 3l7 2.6v5.2c0 4.4-2.9 7.8-7 9.7-4.1-1.9-7-5.3-7-9.7V5.6L12 3z"/><path d="m9 11.5 2.2 2.2L15.5 9.4"/>'),
  bulb: sv('<path d="M9.5 18h5"/><path d="M10.2 21h3.6"/><path d="M12 3a6 6 0 0 0-3.9 10.6c.7.6 1.1 1.5 1.2 2.4h5.4c.1-.9.5-1.8 1.2-2.4A6 6 0 0 0 12 3z"/>'),
  imp: sv('<path d="M12 3v10.5"/><path d="m8 9.5 4 4 4-4"/><path d="M4 16.5v2.2a1.8 1.8 0 0 0 1.8 1.8h12.4a1.8 1.8 0 0 0 1.8-1.8v-2.2"/>'),
  dup: sv('<rect x="7.5" y="7.5" width="13" height="13" rx="2.5"/><path d="M16.5 4.5h-11a2 2 0 0 0-2 2v11"/>'),
  tag: sv('<path d="M3.5 11.6 11.9 20l8.6-8.6V3.5H12z"/><circle cx="15.3" cy="8.7" r="1.5" fill="currentColor" stroke="none"/>'),
  ai: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5l1.9 4.9 4.9 1.9-4.9 1.9L12 16.1l-1.9-4.9-4.9-1.9 4.9-1.9L12 2.5z"/><path d="M18.8 14.2l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1 1-2.6z"/><path d="M5.6 15.2l.85 2.2 2.2.85-2.2.85-.85 2.2-.85-2.2-2.2-.85 2.2-.85.85-2.2z"/></svg>',
};

/* ---------------- 工具函数 ---------------- */
const esc = (s) => String(s).replace(/[&<>"']/g,
  (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function humanSize(n) {
  if (!n && n !== 0) return "—";
  const u = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return (i === 0 ? n : n.toFixed(n >= 100 ? 0 : 1)) + " " + u[i];
}
function fmtDate(ts) {
  if (!ts) return "—";
  const d = new Date(ts * 1000);
  const p = (x) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
const JUNK_CODES = ["聊天软件缓存命名", "缩略图/预览残留", "图标/资源文件", "表情包/贴图",
  "重复下载副本", "应用数据目录", "游戏目录", "安装包/插件附带",
  "下载/网盘目录", "极小图片", "无拍摄信息"];
const JUNK_HIGH = 55, JUNK_MID = 30;

function junkReasons(jm) {
  const out = [];
  for (let i = 0; i < JUNK_CODES.length; i++) if (jm & (1 << i)) out.push(JUNK_CODES[i]);
  return out;
}

// 卡片角标：🗑 高置信 / ❓ 疑似。鼠标悬停给出判定原因 —— 可解释，不是黑盒
function junkBadge(it) {
  const j = it.junk || 0;
  if (j < JUNK_MID) return "";
  const high = j >= JUNK_HIGH;
  const why = junkReasons(it.jm || 0).join("、") || "规则命中";
  const tip = `垃圾置信 ${j}/100：${why}` + (it.src ? `（来源：${it.src}）` : "");
  return `<span class="jbadge ${high ? "high" : "mid"}" title="${esc(tip)}">${high ? "🗑" : "❓"}</span>`;
}

function kindLabel(it) {
  const ext = (it.ext || "").toUpperCase();
  return `${ext} ${it.type === "image" ? "图片" : "视频"}`;
}
function toast(msg, ms = 2200) {
  const box = $("#toasts");
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => { el.classList.add("out"); setTimeout(() => el.remove(), 260); }, ms);
}
function debounce(fn, ms) {
  let t = null;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

/* ---------------- 状态 ---------------- */
const state = {
  view: { mode: "home", key: "", path: "", label: "主页" },
  hist: [], hIdx: -1,
  sel: new Set(), anchor: null, cut: new Set(),
  clip: { action: null, count: 0 },
  flat: [],            // 当前视图内的媒体文件（用于预览导航 / 范围选择）
  idMap: {},           // id -> item（跨视图的选中项解析）
  loaded: 0, total: 0, sizeSum: 0,
  filters: { type: "", ext: "", size: "", date: "", time: "mtime",
             tier: "clean", src: "", jmin: 0 },   // 来源分层：默认 clean=不含应用数据
  viewNaming: false, ops: null,          // 相册命名中 / 最近一次可撤销的操作
  filterCounts: null,       // 联动计数（sizes/dates 分布跟随前置条件）
  filterScope: "所有项目",
  viewDateCounts: null,     // （保留字段，已由 filterCounts 取代）
  q: "", sort: "mtime", order: "desc", layout: "grid",
  scanning: false, overview: null, foldersPayload: null,
};

async function api(path, opts, timeoutMs) {
  // 同一 GET 请求并发去重：筛选/切换连点时复用在途请求，避免叠加卡顿
  const key = (opts && opts.method || "GET") + " " + path;
  if ((!opts || !opts.method || opts.method === "GET") && api._inflight.has(key))
    return api._inflight.get(key);
  const r = (async () => {
    const resp = await fetch(path, opts);
    if (!resp.ok) {
      let msg = resp.status;
      try { msg = (await resp.json()).error || msg; } catch (e) {}
      throw new Error(msg);
    }
    return resp.json();
  })();
  if (!opts || !opts.method || opts.method === "GET") {
    api._inflight.set(key, r);
    r.finally(() => api._inflight.delete(key));
  }
  return r;
}
api._inflight = new Map();
function jpost(url, data, timeoutMs) {
  if (!timeoutMs) {
    return api(url, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
  }
  // 带超时的 POST（AI 对话这类长请求）：超时中断，不无限等待
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  return api(url, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data), signal: ctl.signal,
  }).finally(() => clearTimeout(t));
}

/* ---------------- 侧栏 ---------------- */
const SIDEBAR_STATIC = [
  { sec: "收藏" },
  { mode: "home", label: "主页", icon: "home", color: "#0a84ff" },
  { mode: "all", label: "所有项目", icon: "stack", color: "#8e8e93" },
  { mode: "photos", label: "照片", icon: "photo", color: "#34c759" },
  { mode: "videos", label: "视频", icon: "film", color: "#af52de" },
  { mode: "others", label: "其他格式", icon: "stack", color: "#64d2ff" },
];

function buildSidebar() {
  const ov = state.overview;
  const sb = $("#sidebar");
  const parts = [];
  const active = state.view;
  const isActive = (mode, key) =>
    active.mode === mode && (active.key || "") === (key || "");
  const item = (o, cnt) => `
    <div class="sb-item ${isActive(o.mode, o.key) ? "active" : ""}" data-mode="${o.mode}" data-key="${o.key || ""}" data-path="${o.path || ""}" data-label="${esc(o.label)}">
      <span class="ic" style="color:${o.color || "#8e8e93"}">${I[o.icon]}</span>
      <span>${esc(o.label)}</span>
      ${o.bar ? `<span class="drivebar"><i style="width:${o.bar}%"></i></span>` : ""}
      <span class="cnt">${cnt || ""}</span>
    </div>`;

  for (const o of SIDEBAR_STATIC) {
    if (o.sec) { parts.push(`<div class="sb-title">${o.sec}</div>`); continue; }
    let cnt = "";
    if (ov) {
      if (o.mode === "all") cnt = ov.total ? ov.total.toLocaleString() : "";
      if (o.mode === "photos") cnt = ov.img ? ov.img.toLocaleString() : "";
      if (o.mode === "videos") cnt = ov.vid ? ov.vid.toLocaleString() : "";
      if (o.mode === "others") cnt = ov.other_count ? ov.other_count.toLocaleString() : "";
    }
    parts.push(item(o, cnt));
  }

  if (ov) {
    // 筛选板块：基于"收藏区"选定的类型（所有项目/照片/视频）继续联动筛选
    const f = state.filters;
    const fc = state.filterCounts;      // 联动计数（跟随已选类型/大小/日期）
    const opt = (v, label, n) => `<option value="${esc(v)}">${esc(label)}${n != null ? " (" + n.toLocaleString() + ")" : ""}</option>`;
    // 来源分层的选项（数量来自联动计数，切了其它条件也能跟着变）
    const srcCount = {};
    ((fc && fc.sources) || (ov && ov.sources) || []).forEach((g) => (srcCount[g.key] = g.count));
    const nAll = (ov && ov.total) || 0;
    const nMine = srcCount.mine || 0, nApp = srcCount.app || 0, nOther = srcCount.other || 0;
    const tierOpts = [
      ["clean", `不含应用数据 (${(nMine + nOther).toLocaleString()})`],
      ["", `全部 (${nAll.toLocaleString()})`],
      ["mine", `仅我的素材 (${nMine.toLocaleString()})`],
      ["app", `仅应用数据 (${nApp.toLocaleString()})`],
      ["other", `仅待定/下载 (${nOther.toLocaleString()})`],
    ].map(([v, l]) => opt(v, l, null)).join("");
    const timeLabel = f.time === "ctime" ? "创建时间" : "修改时间";
    // 大小档：联动接口的动态档位（覆盖到最大文件），空档计 0 一并显示
    let sizeRows;
    if (fc && fc.buckets) {
      const cnt = {};
      (fc.sizes || []).forEach((g) => (cnt[g.key] = g.count));
      sizeRows = fc.buckets.map(([k, l]) => ({ key: k, label: l, count: cnt[k] || 0 }));
    } else {
      sizeRows = ov.sizes;
    }
    const dateRows = fc ? fc.dates : ov.dates;
    // 格式行：具体扩展名（PNG/JPG/MP4…），随当前范围联动计数
    const extRows = fc && fc.exts ? fc.exts : (ov.types || []);
    parts.push('<div class="sb-title">筛选</div>');
    parts.push(`<div class="sb-filters">
      <select id="f-ext"><option value="">全部格式</option>${extRows.map((g) => opt(g.key, g.key, g.count)).join("")}</select>
      <select id="f-size"><option value="">全部大小</option>${sizeRows.map((g) => opt(g.key, g.label, g.count)).join("")}</select>
      <select id="f-date"><option value="">全部日期</option>${dateRows.map((g) => opt(g.key, g.label, g.count)).join("")}</select>
      <select id="f-time" title="时间依据">
        <option value="mtime">按修改时间（默认）</option>
        <option value="ctime">按创建时间</option>
      </select>
      <select id="f-tier" title="来源分层：把我的素材和 App 数据分开">${tierOpts}</select>
      <div class="sb-filter-note">范围：${esc(state.filterScope)} · 依据：${timeLabel}${fc ? " · 命中 " + fc.total.toLocaleString() : ""}</div>
    </div>`);

    // 发现问题：垃圾雷达（可解释、可白名单）。数量用未过滤前的全集算，切了分层也看得到
    const jk = (fc && fc.junk) || (ov && ov.junk) || {};
    const fmtGB = (n) => (n ? (n / 1073741824).toFixed(1) + " GB" : "");
    parts.push('<div class="sb-title">发现问题</div>');
    parts.push(`<div class="sb-junk">
      <div class="sb-item jrow ${state.filters.jmin === JUNK_HIGH ? "active" : ""}" data-jmin="${JUNK_HIGH}">
        <span class="ic" style="color:#ff3b30">🗑</span><span>高置信垃圾</span>
        <span class="cnt">${(jk.high || 0).toLocaleString()}</span></div>
      <div class="sb-item jrow ${state.filters.jmin === JUNK_MID ? "active" : ""}" data-jmin="${JUNK_MID}">
        <span class="ic" style="color:#ff9f0a">❓</span><span>疑似</span>
        <span class="cnt">${(jk.mid || 0).toLocaleString()}</span></div>
      <div class="sb-filter-note">合计 ${fmtGB(jk.high_size)} · 卡片角标说明判定原因</div>
      <div class="sb-item frow" id="sb-feat" title="读照片的拍摄信息与感知哈希：用来加固保护判定、并按内容找相似图">
        <span class="ic" style="color:#5e5ce6">◎</span><span>特征扫描</span>
        <span class="cnt" id="feat-cnt"></span></div>
      <div class="sb-filter-note" id="feat-note">读拍摄信息与相似特征（零费用，可随时停）</div>
    </div>`);

    const srcRows = ((ov && ov.srcs) || []).slice(0, 7);
    if (srcRows.length) {
      parts.push('<div class="sb-title">来源明细</div>');
      srcRows.forEach((g) => parts.push(
        `<div class="sb-item srow ${state.filters.src === g.key ? "active" : ""}" data-src="${esc(g.key)}">
          <span class="ic" style="color:#64d2ff">${I.tag}</span><span>${esc(g.key)}</span>
          <span class="cnt">${g.count.toLocaleString()}</span></div>`));
    }

    // 智能相册：把当前整套筛选存下来，侧栏常驻（"我的库"而不是软件写死的菜单）
    const views = (state.settings && state.settings.saved_views) || [];
    parts.push('<div class="sb-title">我的相册</div>');
    if (state.viewNaming) {
      parts.push(`<div class="sb-newname">
        <input id="view-name" placeholder="相册名字，回车保存" spellcheck="false" autocomplete="off">
        <button class="vbtn" id="view-save" title="保存">✓</button>
        <button class="vbtn" id="view-cancel" title="取消">✕</button></div>`);
    } else {
      parts.push(`<div class="sb-item vadd" id="view-add" title="把当前的来源/垃圾/格式/大小/日期/搜索整套条件存成一个相册">
        <span class="ic" style="color:#ffd60a">☆</span><span>把当前筛选存成相册</span></div>`);
    }
    views.forEach((v) => parts.push(
      `<div class="sb-item vrow" data-name="${esc(v.name)}" title="点一下套用这个相册">
        <span class="ic" style="color:#ffd60a">☆</span><span>${esc(v.name)}</span>
        <span class="cnt vdel" data-name="${esc(v.name)}" title="删除这个相册">✕</span></div>`));
  }

  parts.push('<div class="sb-title">工具</div>');
  parts.push(item({ mode: "setup", label: "导入设置", icon: "drive", color: "#5e5ce6" }, ""));
  parts.push(item({ mode: "ai", label: "AI 模型", icon: "ai", color: "#bf5af2" }, state.aiReady ? "已配置" : ""));
  parts.push(item({ mode: "dups", label: "重复文件", icon: "dup", color: "#ff9f0a" }, ""));

  if (ov && ov.tags && ov.tags.length) {
    parts.push('<div class="sb-title">导入归类</div>');
    ov.tags.forEach((t) =>
      parts.push(item({ mode: "tag", key: t.key, label: t.key, icon: "tag", color: "#64d2ff" }, t.count.toLocaleString())));
  }

  parts.push('<div class="sb-title">位置</div>');
  (ov ? ov.drives : []).forEach((d) => {
    const used = d.total ? Math.round(((d.total - d.free) / d.total) * 100) : 0;
    parts.push(item({ mode: "folder", path: d.path, label: `${d.letter}: ${d.total ? humanSize(d.total - d.free) + " 可用" : ""}`, icon: "drive", color: "#30d158", bar: used }, ""));
  });

  parts.push(`<div id="mixbox">
      <div class="mix-head">
        <span>媒体构成</span>
        <span class="mix-toggle"><button id="mix-bar" class="on" title="柱状图">▮▮</button><button id="mix-pie" title="饼状图">◕</button></span>
      </div>
      <div id="mix-body"></div>
    </div>`);

  parts.push(`
    <div id="scanbox">
      <div id="scanbox-text">正在初始化…</div>
      <button id="btn-rescan">重新扫描所有磁盘</button>
      <button id="btn-update"><span class="upd-dot hidden"></span>${state.appVersion ? "v" + state.appVersion + " · " : ""}检查更新</button>
    </div>`);
  sb.innerHTML = parts.join("");

  // 组合筛选下拉
  const bindF = (id, key) => {
    const el = sb.querySelector(id);
    if (!el) return;
    el.value = state.filters[key] || "";
    el.addEventListener("change", () => {
      state.filters[key] = el.value;
      // 保存当前侧栏滚动位置，联动重画后恢复
      const st = sb.scrollTop;
      navigate({ mode: "filtered", label: "筛选结果" });
      setTimeout(() => { sb.scrollTop = st; }, 80);
    });
  };
  bindF("#f-ext", "ext");
  bindF("#f-size", "size");
  bindF("#f-date", "date");
  const tsel = sb.querySelector("#f-tier");
  if (tsel) {
    tsel.value = state.filters.tier || "";
    tsel.addEventListener("change", () => {
      state.filters.tier = tsel.value;
      navigate({ mode: "filtered", label: tsel.value ? "来源筛选" : "全部" });
    });
  }
  sb.querySelectorAll(".jrow").forEach((el) => el.addEventListener("click", () => {
    const jm = +el.dataset.jmin || 0;
    if (state.filters.jmin === jm) {
      state.filters.jmin = 0;
    } else {
      state.filters.jmin = jm;      // 雷达要跨层看，务必把分层放开
      state.filters.tier = "";
      state.filters.src = "";
    }
    navigate({ mode: "filtered", label: state.filters.jmin ? (jm >= JUNK_HIGH ? "垃圾雷达" : "疑似垃圾") : "筛选结果" });
  }));
  sb.querySelectorAll(".srow").forEach((el) => el.addEventListener("click", () => {
    const s = el.dataset.src || "";
    state.filters.src = state.filters.src === s ? "" : s;
    state.filters.tier = "";
    navigate({ mode: "filtered", label: s ? "来源：" + s : "筛选结果" });
  }));
  const frow = sb.querySelector("#sb-feat");
  if (frow) frow.addEventListener("click", () => openFeatMenu(frow));
  updateFeatBox();

  // 我的相册
  const vadd = sb.querySelector("#view-add");
  if (vadd) vadd.addEventListener("click", () => {
    state.viewNaming = true;
    buildSidebar();
    const inp = $("#view-name");
    if (inp) inp.focus();
  });
  const vname = sb.querySelector("#view-name");
  if (vname) {
    const doSaveView = async () => {
      const name = vname.value.trim();
      if (!name) return toast("先给相册起个名字");
      try {
        const r = await jpost("/api/views", { action: "save", name, view: currentViewPayload() });
        state.settings = Object.assign(state.settings || {}, { saved_views: r.views || [] });
        state.viewNaming = false;
        toast("已存为相册：" + name);
        buildSidebar();
      } catch (ex) {
        toast("保存失败：" + (ex && ex.message || ex));
      }
    };
    vname.addEventListener("keydown", (e) => {
      if (e.key === "Enter") doSaveView();
      if (e.key === "Escape") { state.viewNaming = false; buildSidebar(); }
    });
    const vs = sb.querySelector("#view-save");
    if (vs) vs.addEventListener("click", doSaveView);
    const vc = sb.querySelector("#view-cancel");
    if (vc) vc.addEventListener("click", () => { state.viewNaming = false; buildSidebar(); });
  }
  sb.querySelectorAll(".vrow").forEach((el) => el.addEventListener("click", (e) => {
    if (e.target.classList.contains("vdel")) return;
    const v = ((state.settings && state.settings.saved_views) || [])
      .find((x) => x.name === el.dataset.name);
    if (v) applyView(v);
  }));
  sb.querySelectorAll(".vdel").forEach((el) => el.addEventListener("click", async (e) => {
    e.stopPropagation();
    if (!confirm(`删除相册「${el.dataset.name}」？\n（只删这个视图，不动任何文件）`)) return;
    try {
      const r = await jpost("/api/views", { action: "delete", name: el.dataset.name });
      state.settings = Object.assign(state.settings || {}, { saved_views: r.views || [] });
      toast("已删除相册");
      buildSidebar();
    } catch (ex) {
      toast("删除失败：" + (ex && ex.message || ex));
    }
  }));
  const ft = sb.querySelector("#f-time");
  if (ft) {
    ft.value = state.filters.time || "mtime";
    ft.addEventListener("change", () => {
      state.filters.time = ft.value;
      navigate({ mode: "filtered", label: "筛选结果" });
    });
  }

  sb.querySelectorAll(".sb-item").forEach((el) =>
    bindDropTarget(el, () => el.dataset.path || ""));
  $("#btn-rescan").addEventListener("click", async () => {
    await jpost("/api/scan", {});
    toast("已开始重新扫描所有磁盘");
    pollStatus();
  });
  bindMixToggle();
  renderMixChart();
  updateScanbox();
  $("#btn-update").addEventListener("click", checkUpdateFlow);
  applyUpdateBadge();          // 套用已知更新状态（请求在 main() 里已做过）
}

let mixMode = localStorage.getItem("mh-mix") || "bar";   // bar | pie

function renderMixChart() {
  const body = $("#mix-body");
  const barBtn = $("#mix-bar"), pieBtn = $("#mix-pie");
  if (!body) return;
  if (barBtn) {
    barBtn.classList.toggle("on", mixMode === "bar");
    pieBtn.classList.toggle("on", mixMode === "pie");
  }
  const ov = state.overview;
  if (!ov || !ov.drive_mix) { body.innerHTML = '<div class="mix-empty">暂无数据</div>'; return; }
  const cap = {};
  (ov.drives || []).forEach((d) => (cap[d.letter] = d.total || 0));
  const rows = ov.drive_mix.map((g) => Object.assign({}, g, {
    total: cap[g.drive] || 0,
    imgPct: g.size ? (g.img_size / g.size * 100) : 0,
    vidPct: g.size ? (g.vid_size / g.size * 100) : 0,
  }));

  if (mixMode === "bar") {
    // 每盘一根堆叠条：蓝=图片 紫=视频，宽度按媒体量相对最大盘
    const maxMedia = Math.max(...rows.map((r) => r.size), 1);
    body.innerHTML = rows.map((r) => `
      <div class="mix-row" title="${esc(r.drive)} 盘：图片 ${r.img} 个 (${humanSize(r.img_size)}) · 视频 ${r.vid} 个 (${humanSize(r.vid_size)})">
        <div class="mix-headrow"><b>${esc(r.drive)}</b><span>${r.img + r.vid} 个 · ${humanSize(r.size)}</span></div>
        <div class="mix-track"><i class="mi" style="width:${(r.size / maxMedia * 100).toFixed(1)}%"></i></div>
        <div class="mix-split">
          <i class="s-img" style="width:${r.imgPct.toFixed(1)}%" title="图片 ${r.imgPct.toFixed(0)}%"></i>
          <i class="s-vid" style="width:${r.vidPct.toFixed(1)}%" title="视频 ${r.vidPct.toFixed(0)}%"></i>
        </div>
        <div class="mix-legend"><span class="lg"><i class="dot img"></i>图 ${r.img.toLocaleString()}</span><span class="lg"><i class="dot vid"></i>视频 ${r.vid.toLocaleString()}</span></div>
      </div>`).join("");
  } else {
    // 全库饼图：按盘分块，每块内蓝紫双色表示图片/视频占比
    const totImg = rows.reduce((a, r) => a + r.img_size, 0);
    const totVid = rows.reduce((a, r) => a + r.vid_size, 0);
    const tot = Math.max(totImg + totVid, 1);
    const segs = [];
    let acc = 0;
    const colors = ["#0a84ff", "#5e5ce6", "#30d158", "#ff9f0a", "#ff375f", "#64d2ff", "#bf5af2"];
    rows.forEach((r, i) => {
      const isz = r.img_size, vsz = r.vid_size;
      for (const [kind, sz] of [["img", isz], ["vid", vsz]]) {
        if (!sz) continue;
        const start = acc / tot * 360;
        acc += sz;
        const end = acc / tot * 360;
        segs.push({ start, end, cls: kind === "img" ? "s-img" : "s-vid",
                    tip: `${r.drive} 盘 ${kind === "img" ? "图片" : "视频"} ${humanSize(sz)}` });
      }
    });
    const arcs = segs.map((s) =>
      `<div class="pie-seg ${s.cls}" style="transform:rotate(${s.start}deg) skewY(${s.end - s.start - 90}deg)" title="${esc(s.tip)}"></div>`).join("");
    body.innerHTML = `
      <div class="pie-wrap">
        <div class="pie">${arcs}<div class="pie-hole"><b>${humanSize(tot)}</b><span>图 ${humanSize(totImg)} · 视频 ${humanSize(totVid)}</span></div></div>
      </div>
      <div class="pie-legend">${rows.map((r) =>
        `<span class="lg"><i class="dot" style="background:${colors[i % colors.length]}"></i>${esc(r.drive)} ${humanSize(r.size)}</span>`).join("")}</div>`;
  }
}

function bindMixToggle() {
  // 侧栏会被 buildSidebar 反复重建，改用 document 级委托，永不失效
  if (bindMixToggle._done) return;
  bindMixToggle._done = true;
  document.addEventListener("click", (e) => {
    if (e.target.closest("#mix-bar")) { mixMode = "bar"; localStorage.setItem("mh-mix", "bar"); renderMixChart(); }
    else if (e.target.closest("#mix-pie")) { mixMode = "pie"; localStorage.setItem("mh-mix", "pie"); renderMixChart(); }
  });
}

function updateScanbox() {
  const el = $("#scanbox-text");
  if (!el) return;
  if (state.scanning) {
    const p = state.progress || {};
    el.innerHTML = `<b>正在扫描 ${((p.drives || []).join(" ") || "")}</b><br>已发现 <b>${(p.files || 0).toLocaleString()}</b> 个媒体文件…`;
  } else {
    const ov = state.overview;
    el.innerHTML = ov
      ? `索引共 <b>${ov.total.toLocaleString()}</b> 个项目 · ${humanSize(ov.total_size)}`
      : "索引为空";
  }
}

/* ---------------- 导航 ---------------- */
function navigate(view, push = true) {
  if (push) {
    state.hist = state.hist.slice(0, state.hIdx + 1);
    state.hist.push(JSON.parse(JSON.stringify(view)));
    state.hIdx = state.hist.length - 1;
  }
  state.view = view;
  load();
}
function goBack() { if (state.hIdx > 0) { state.hIdx--; state.view = JSON.parse(JSON.stringify(state.hist[state.hIdx])); load(); } }
function goFwd() { if (state.hIdx < state.hist.length - 1) { state.hIdx++; state.view = JSON.parse(JSON.stringify(state.hist[state.hIdx])); load(); } }

function clearSel() {
  state.sel.clear(); state.anchor = null;
  document.querySelectorAll(".card.selected,.lrow.selected,.scard.selected").forEach((el) => el.classList.remove("selected"));
  updateStatusbar(); updateBtns();
}

function updateBtns() {
  $("#btn-back").disabled = state.hIdx <= 0;
  $("#btn-fwd").disabled = state.hIdx >= state.hist.length - 1;
}

/* ---------------- 视图加载 ---------------- */
const PAGE = 120;

function highlightSidebar() {
  const v = state.view || {};
  const f = state.filters || {};

  // 1) item() 渲染出来的行：按当前视图高亮
  document.querySelectorAll("#sidebar .sb-item[data-mode]").forEach((el) => {
    const match = v.mode === "folder"
      ? el.dataset.mode === "folder" && el.dataset.path === v.path
      : el.dataset.mode === v.mode && (el.dataset.key || "") === (v.key || "");
    el.classList.toggle("active", match);
  });

  // 2) 没有 data-mode 的筛选行：按 state.filters 高亮。
  //    这些行以前只在渲染那一刻决定 active，两个后果：
  //      a) v.mode 为空时旧写法会退化成 `undefined === undefined` 恒等，
  //         点一下来源就把来源明细/垃圾雷达/相册全部点亮（"所有标题都被选上"）；
  //      b) state.filters 变了但侧栏没重画时，高亮会和实际筛选脱节。
  //    统一在这里按 state 定高亮，就不会再有这两种情况。
  document.querySelectorAll("#sidebar .srow").forEach((el) => {
    el.classList.toggle("active", !!f.src && el.dataset.src === f.src);
  });
  document.querySelectorAll("#sidebar .jrow").forEach((el) => {
    el.classList.toggle("active", String(f.jmin || 0) === el.dataset.jmin);
  });
}

async function load() {
  clearSel(); state.cut.clear();
  state.idMap = {};
  const v = state.view;
  // 收藏区（所有项目/照片/视频）= 筛选链的第一环：进入哪个，联动计数就以哪个为范围
  if (["all", "photos", "videos", "filtered"].includes(v.mode)) {
    const scopeType = v.mode === "photos" ? "photos" : v.mode === "videos" ? "videos" : "";
    // 类型维度选择（照片/视频）与筛选状态同步
    if (["all", "photos", "videos"].includes(v.mode)) state.filters._scope = scopeType;
    const f = state.filters;
    const qs = new URLSearchParams({
      type: scopeType,
      fext: state.filters.ext || "",
      fsize: state.filters.size || "",
      fdate: state.filters.date || "",
      ftime: state.filters.time || "mtime",
      tier: state.filters.tier || "",
      src: state.filters.src || "",
      jmin: state.filters.jmin || 0,
    });
    api("/api/filter-counts?" + qs)
      .then((d) => {
        state.filterCounts = d;
        state.filterScope = scopeType === "photos" ? "照片" : scopeType === "videos" ? "视频" : "所有项目";
        buildSidebar();       // 重画下拉计数（注意：buildSidebar 会重建 DOM，值已在 state 中）
      })
      .catch(() => {});
  } else {
    state.filterCounts = null;
    state.filterScope = "";
  }
  highlightSidebar();
  updateHeader();
  updateBtns();
  $("#homeview").classList.add("hidden");
  $("#dupsview").classList.add("hidden");
  $("#grid").classList.add("hidden");
  $("#listview").classList.add("hidden");
  $("#pathbar").classList.add("hidden");
  $("#empty").classList.add("hidden");
  $("#sentinel").classList.add("hidden");
  showEmpty("加载中…", true);
  // 3 秒未返回才提示（后端正常远快于此）；成功渲染时会 clearTimeout（见 hideEmpty）

  try {
    if (v.mode === "home") return await loadHome();
    if (v.mode === "dups") return await loadDups();
    if (v.mode === "folder") return await loadFolder(v.path, 0);
    return await loadItems(v, 0);
  } catch (ex) {
    showEmpty("加载失败：" + ex.message);
  }
}

function hideEmpty() {
  clearTimeout(load._hintTimer);
  $("#empty").classList.add("hidden");
}

function showEmpty(text, spin = false) {
  const el = $("#empty");
  const wasHidden = el.classList.contains("hidden");
  el.classList.remove("hidden");
  el.innerHTML = `${I.photo}<p>${esc(text)}${spin ? " …" : ""}</p>`;
  if (spin && wasHidden) {
    // 只有新发起的加载才计时提示
    clearTimeout(load._hintTimer);
    load._hintTimer = setTimeout(() => {
      if (!$("#empty").classList.contains("hidden"))
        el.innerHTML = `${I.photo}<p>仍在加载（服务繁忙时会稍慢，通常几秒内恢复）…</p>`;
    }, 3000);
  } else {
    clearTimeout(load._hintTimer);
  }
}

function updateHeader() {
  const v = state.view;
  let title = v.label || "主页";
  $("#viewtitle").textContent = title;
  $("#crumb").textContent = title;
  document.title = `${title} - 资料管家`;
}

function viewSubHTML() {
  const bits = [];
  if (state.total) bits.push(`<b>${state.total.toLocaleString()}</b> 个项目`);
  if (state.sizeSum) bits.push(`共 ${humanSize(state.sizeSum)}`);
  if (state.loaded < state.total) bits.push(`已显示 ${state.loaded.toLocaleString()}`);
  $("#viewsub").innerHTML = bits.join(" · ");
}

/* ---- 主页 ---- */
function poolHTML() {
  return `<div id="import-pool" title="把图片 / 视频拖进来">
    <div class="pool-icon">${I.folderBig}</div>
    <div class="pool-text">
      <b>把图片 / 视频拖到这里</b>
      <span>从任何窗口拖进来即可 —— 松手后自动接收，问你"这是什么"，然后自动归类、建目录、写资料清单。网页里的图片也能直接拖进来。</span>
    </div>
    <button class="btn" id="pool-browse">浏览文件…</button>
  </div>`;
}

function bindPool() {
  const poolEl = $("#import-pool");
  if (!poolEl) return;
  poolEl.addEventListener("click", (e) => {
    if (!e.target.closest("#pool-browse")) $("#import-input").click();
  });
  $("#pool-browse").addEventListener("click", () => $("#import-input").click());
  poolEl.addEventListener("dragover", (e) => {
    const types = [...((e.dataTransfer && e.dataTransfer.types) || [])];
    if (!types.includes("Files") && !types.includes("text/uri-list")) return;
    e.preventDefault();
    e.stopPropagation();          // 主页悬停在池子上：只高亮池子，不弹全屏遮罩
    poolEl.classList.add("drag");
  });
  poolEl.addEventListener("dragleave", (e) => {
    if (e.relatedTarget && poolEl.contains(e.relatedTarget)) return;
    poolEl.classList.remove("drag");
  });
  poolEl.addEventListener("drop", (e) => {
    e.preventDefault();
    e.stopPropagation();
    poolEl.classList.remove("drag");
    $("#import-overlay").classList.add("hidden");
    const dt = e.dataTransfer;
    if (dt.files && dt.files.length) return stageFiles(dt.files);
    const urls = extractDropUrls(dt);
    if (urls.length) importUrls(urls);
  });
}

async function loadHome() {
  const data = await api("/api/home");
  state.flat = [];
  state.total = data.total; state.sizeSum = data.total_size; state.loaded = 0;
  const stripLink = { recent: { mode: "all" }, big: { mode: "all" }, videos: { mode: "videos" }, photos: { mode: "photos" } };
  const stripSort = { recent: ["date", "desc"], big: ["size", "desc"], videos: ["date", "desc"], photos: ["date", "desc"] };
  const html = poolHTML() + data.strips.map((s) => {
    const link = stripLink[s.key] || { mode: "all" };
    const cards = s.items.map((it, i) => mediaCard(it, i, true)).join("");
    return `<div class="strip">
      <div class="strip-head"><h2>${esc(s.title)}</h2><a data-mode="${link.mode}">查看全部 ›</a></div>
      <div class="strip-row">${cards}</div>
    </div>`;
  }).join("");
  hideEmpty();
  $("#homeview").innerHTML = html || "";
  $("#homeview").classList.remove("hidden");
  $("#homeview").querySelectorAll("img[data-src]").forEach(enqueueThumb);   // 主页横条缩略图入队
  bindPool();
  // 每个横条单独绑定（注意：homeview 的第一个子元素是拖入池，不能用 children[si] 定位横条，会整体错位一格）
  const stripEls = $("#homeview").querySelectorAll(".strip");
  data.strips.forEach((s, si) => {
    s.items.forEach((it) => { state.idMap[it.id] = it; });
    const stripEl = stripEls[si];
    if (!stripEl) return;
    stripEl.querySelectorAll(".scard").forEach((el, i) => {
      el.dataset.idx = i;
      bindCardEvents(el, s.items, i);
    });
    const a = stripEl.querySelector("a");
    if (a) a.addEventListener("click", () => {
      const cfg = stripLink[s.key];
      navigate(cfg.mode === "all"
        ? { mode: "all", label: s.key === "big" ? "按大小排序" : "按日期排序", _sort: stripSort[s.key][0], _order: stripSort[s.key][1] }
        : { mode: cfg.mode, label: cfg.mode === "videos" ? "视频" : "照片" });
    });
  });
  if (!data.total) showEmpty(state.scanning ? "正在扫描磁盘，请稍候" : "没有找到任何图片或视频，点击左下角“重新扫描”");
  viewSubHTML(); updateStatusbar();
}

/* ---- 分类视图 ---- */
const VIEWMAP = { photos: "image", videos: "video", tag: "tag", others: "all_others" };   // 前端模式 -> 后端 view 参数
// 当前视图对应的查询串（不含 limit/offset）：列表加载与「全选全部匹配项」共用同一套条件，
// 保证全选选到的就是用户眼前这批结果（含侧栏筛选、搜索、排序、范围）
function itemsQuery(v) {
  const vm = VIEWMAP[v.mode] || v.mode;
  const others = v.mode === "others" ? "&others=1" : "";
  // 联动筛选链：收藏区选的类型（照片/视频/全部）作为第一条件，加上大小/日期/时间依据
  const scope = v.mode === "filtered"
    ? (state.filters._scope || "")
    : (v.mode === "photos" ? "photos" : v.mode === "videos" ? "videos" : "");
  let useView = vm, useKey = encodeURIComponent(v.key || "");
  if (v.mode === "filtered" || v.mode === "photos" || v.mode === "videos") {
    useView = "all";
    useKey = "";
  }
  const scopeParam = scope ? "&scope=" + scope : "";
  const f = state.filters;
  const combo = `&fext=${encodeURIComponent(f.ext || "")}&fsize=${encodeURIComponent(f.size || "")}&fdate=${encodeURIComponent(f.date || "")}&ftime=${encodeURIComponent(f.time || "mtime")}`;
  const extra = v._sort ? `&sort=${v._sort}&order=${v._order}` : "";
  const tierQ = f.tier ? `&tier=${encodeURIComponent(f.tier)}` : "";
  const srcQ = f.src ? `&src=${encodeURIComponent(f.src)}` : "";
  const junkQ = f.jmin ? `&jmin=${f.jmin}` : "";
  return `view=${useView}&key=${useKey}&q=${encodeURIComponent(state.q)}&sort=${v._sort || state.sort}&order=${v._order || state.order}${others}${scopeParam}${combo}${extra}${tierQ}${srcQ}${junkQ}`;
}

async function loadItems(v, offset) {
  const data = await api(`/api/items?${itemsQuery(v)}&limit=${PAGE}&offset=${offset}`);
  state.total = data.total; state.sizeSum = data.size_sum;
  if (offset === 0) {
    state.flat = data.items;
    state.loaded = data.items.length;
    renderMedia(data.items);
  } else {
    state.flat = state.flat.concat(data.items);
    state.loaded = state.flat.length;
    appendMedia(data.items);
  }  $("#sentinel").classList.toggle("hidden", state.loaded >= state.total);
  viewSubHTML(); updateStatusbar();
  if (!state.total) showEmpty(state.q ? `没有匹配 “${state.q}” 的结果` : "这里还没有内容");
}

// 缩略图加载队列：并发 6（与浏览器同域名连接上限一致），避免把连接池占满导致
// 后续 API 请求（翻页/筛选）排队等待，页面出现"仍在加载"假死
const thumbQueue = { q: [], running: 0, MAX: 6 };
function enqueueThumb(img) {
  if (!img || img.dataset.queued === "1") return;
  img.dataset.queued = "1";
  thumbQueue.q.push(img);
  pumpThumbs();
}
function pumpThumbs() {
  while (thumbQueue.running < thumbQueue.MAX && thumbQueue.q.length) {
    const img = thumbQueue.q.shift();
    if (!img || !img.isConnected) { continue; }     // 已从 DOM 移除，跳过
    if (!img.dataset.src) { continue; }
    if (img.src && img.src !== location.href) { continue; }   // 已加载过
    thumbQueue.running++;
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      thumbQueue.running--;
      pumpThumbs();
    };
    img.addEventListener("load", done, { once: true });
    img.addEventListener("error", done, { once: true });
    img.src = img.dataset.src;
    // 兜底：8 秒未响应则释放名额（超时后加载完成仍会触发 load，但 settled 已防重入）
    setTimeout(done, 8000);
  }
}

function renderMedia(items) {
  const grid = $("#grid"), list = $("#listview");
  items.forEach((it) => { state.idMap[it.id] = it; });
  hideEmpty();
  grid.classList.remove("hidden");
  // 先渲染卡片骨架（缩略图占位），图片本体交给限流队列 → 页面立刻可交互
  if (state.layout === "grid") {
    grid.innerHTML = items.map((it, i) => mediaCard(it, i)).join("");
  } else {
    list.classList.remove("hidden");
    list.innerHTML = listHead() + items.map((it, i) => listRow(it, i)).join("");
  }
  bindMediaEvents();
  grid.querySelectorAll("img[data-src]").forEach(enqueueThumb);
}

function appendMedia(items) {
  items.forEach((it) => { state.idMap[it.id] = it; });
  const base = state.flat.length - items.length;
  if (state.layout === "grid") {
    $("#grid").insertAdjacentHTML("beforeend", items.map((it, i) => mediaCard(it, base + i)).join(""));
  } else {
    $("#listview").insertAdjacentHTML("beforeend", items.map((it, i) => listRow(it, base + i)).join(""));
  }
  bindMediaEvents();
  $("#grid").querySelectorAll("img[data-src]").forEach(enqueueThumb);
}

function mediaCard(it, idx, small = false) {
  const cls = small ? "scard" : "card";
  return `<div class="${cls}" data-id="${it.id}" data-idx="${idx}" draggable="true">
    <div class="thumb">
      <img data-src="/api/thumb?path=${encodeURIComponent(it.path)}" alt="" onerror="this.parentElement.classList.add('nothumb')">
      <div class="fallback">${I[it.type === "image" ? "photo" : "film"]}<span class="ext">${esc((it.ext || "").toUpperCase())}</span></div>
      ${it.type === "video" ? `<div class="play"><i>${I.play}</i></div>` : ""}
      ${junkBadge(it)}
    </div>
    <div class="label" title="${esc(it.name)}">${esc(it.name)}</div>
    <div class="sub">${humanSize(it.size)}</div>
  </div>`;
}

function listHead() {
  return `<div class="lrow lhead"><span class="lcell">名称</span><span class="lcell r">大小</span><span class="lcell r">种类</span><span class="lcell r">创建日期</span></div>`;
}
function listRow(it, idx) {
  return `<div class="lrow" data-id="${it.id}" data-idx="${idx}" draggable="true">
    <span class="lcell lname"><span style="color:${it.type === "image" ? "#0a84ff" : "#af52de"}">${I[it.type === "image" ? "photo" : "film"]}</span>${esc(it.name)} ${junkBadge(it)}</span>
    <span class="lcell r dim">${humanSize(it.size)}</span>
    <span class="lcell r dim">${kindLabel(it)}</span>
    <span class="lcell r dim">${fmtDate(it.mtime)}</span>
  </div>`;
}

function bindMediaEvents() {
  $("#grid").querySelectorAll(".card").forEach((el) => bindCardEvents(el, state.flat, el.dataset.idx * 1));
  $("#listview").querySelectorAll(".lrow:not(.lhead)").forEach((el) => bindCardEvents(el, state.flat, el.dataset.idx * 1));
}

/* ---- 文件夹视图 ---- */
async function loadFolder(path, retry = 0) {
  const data = await api(`/api/browse?path=${encodeURIComponent(path || "")}&q=${encodeURIComponent(state.q)}&sort=${state.sort}&order=${state.order}`);
  state.foldersPayload = data;
  state.path = data.path;
  state.total = data.files.length; state.sizeSum = data.files.reduce((a, b) => a + b.size, 0);
  state.flat = data.files; state.loaded = data.files.length;
  data.files.forEach((it) => { state.idMap[it.id] = it; });
  renderFolder(data);
  if (retry === 0) $("#sentinel").classList.add("hidden");
  viewSubHTML(); updateStatusbar();
  if (!data.files.length && !data.dirs.length)
    showEmpty(state.q ? `没有匹配 “${state.q}” 的结果` : "此文件夹没有媒体文件");
}

function renderFolder(data) {
  hideEmpty();
  $("#pathbar").classList.remove("hidden");
  const crumbs = data.crumbs.map((c, i) =>
    `<span class="crumb ${i === data.crumbs.length - 1 ? "last" : ""}" data-path="${esc(c.path)}">${esc(c.name)}</span>`
  ).join('<span class="crumb-sep">›</span>');
  $("#pathbar").innerHTML = crumbs + (data.parent ? `<span class="crumb" data-path="${esc(data.parent)}" style="color:var(--accent)">← 上级</span>` : "");
  $("#pathbar").querySelectorAll(".crumb").forEach((el) => {
    el.addEventListener("click", () => navigate({ mode: "folder", path: el.dataset.path, label: el.dataset.path }));
    bindDropTarget(el, () => el.dataset.path);
  });

  const grid = $("#grid"), list = $("#listview");
  grid.classList.remove("hidden");
  const dirCards = data.dirs.map((d) => `
    <div class="card dircard" data-path="${esc(d.path)}" draggable="false">
      <div class="thumb dirthumb">
        <img data-src="/api/folder-thumb?path=${encodeURIComponent(d.path)}" alt=""
             onerror="this.parentElement.classList.add('nothumb')">
        <div class="fallback">${I.folderBig}</div>
      </div>
      <div class="label dir" title="${esc(d.name)}">${esc(d.name)}</div>
      <div class="sub">${d.count ? d.count + " 个媒体" : ""}</div>
    </div>`).join("");
  const fileCards = data.files.map((it, i) => mediaCard(it, i)).join("");
  const listDirs = data.dirs.map((d) => `
    <div class="lrow dircard" data-path="${esc(d.path)}" draggable="false">
      <span class="lcell lname"><span style="color:#2e8bff">${I.folderBig.replace('viewBox="0 0 24 24"', 'viewBox="0 0 24 24"')}</span>${esc(d.name)}</span>
      <span class="lcell r dim"></span><span class="lcell r dim">文件夹</span><span class="lcell r dim"></span>
    </div>`).join("");
  const listFiles = data.files.map((it, i) => listRow(it, i)).join("");

  if (state.layout === "grid") {
    grid.innerHTML = dirCards + fileCards;
  } else {
    list.classList.remove("hidden");
    list.innerHTML = listHead() + listDirs + listFiles;
  }
  bindMediaEvents();
  grid.querySelectorAll("img[data-src]").forEach(enqueueThumb);
  grid.querySelectorAll(".dircard").forEach((el) => {
    el.addEventListener("click", () => navigate({ mode: "folder", path: el.dataset.path, label: el.dataset.path }));
    bindDropTarget(el, () => el.dataset.path);
  });
  $("#scroller").ondragover = (e) => { if (state.view.mode === "folder") e.preventDefault(); };
  $("#scroller").ondrop = (e) => {
    if (state.view.mode !== "folder") return;
    e.preventDefault();
    handleMoveDrop(e, state.path);
  };
}

/* ---------------- 卡片事件（选择 / 预览 / 拖拽） ---------------- */
function bindCardEvents(el, flat, idx) {
  el.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    const id = el.dataset.id;
    if (e.metaKey || e.ctrlKey) {
      toggleSel(id);
    } else if (e.shiftKey) {
      rangeSel(flat, idx);
    } else if (!el.classList.contains("selected")) {
      clearSel(); state.sel.add(id); state.anchor = idx;
      applySelClasses();
    }
    state.anchor = idx;
  });
  el.addEventListener("click", (e) => {
    if (e.detail > 1) return;   // 双击由 dblclick 处理
    updateStatusbar(); updateBtns();
  });
  el.addEventListener("dblclick", () => openQL(flat, idx));
  el.addEventListener("dragstart", (e) => {
    const id = el.dataset.id;
    if (!state.sel.has(id)) { clearSel(); state.sel.add(id); applySelClasses(); }
    const ids = [...state.sel];
    e.dataTransfer.setData("text/mh-ids", JSON.stringify(ids));
    e.dataTransfer.effectAllowed = "move";

    // 桌面端：改用"系统级拖拽"，这样能把文件拖到资源管理器 / 其它程序 / 浏览器的上传区。
    // 网页的 HTML5 拖拽只能在页面内部生效，出不了应用窗口。拖回本窗口的文件夹仍然按
    // "移动"处理 —— 系统拖拽会带上真实文件路径，bindDropTarget 认这个（见 droppedPaths）。
    // ⚠ state.idMap 是 id -> 条目对象（不是路径），要取 .path。仓库既有写法见 doClip：
    //   items.map((i) => i.path)
    const paths = ids.map((x) => (state.idMap[x] || {}).path).filter(Boolean);
    if (paths.length && window.desktop && window.desktop.startDragFile) {
      // 必须 preventDefault：让这一次拖拽**只由系统 OLE 拖拽**承担。
      // 踩过的坑：不 preventDefault 时网页拖拽与系统拖拽同时进行、OLE 状态打架，
      // 主进程会被原生层直接终结（没有日志也没有 crash dump，表现是"拖一下应用就没了"）。
      // 之所以现在能安全 preventDefault，是因为上面的 paths 已经是真实路径 —— 早先
      // paths 是条目对象、会被主进程过滤成空，startDrag 起不来，再 preventDefault 就是
      // "完全拖不动"。内部"拖到文件夹 = 移动"照样可用：系统拖拽带 Files，handleMoveDrop 认。
      e.preventDefault();
      window.desktop.startDragFile(paths);
    }
  });
  el.addEventListener("dragend", () => document.querySelectorAll(".dropover").forEach((d) => d.classList.remove("dropover")));
}

function toggleSel(id) {
  state.sel.has(id) ? state.sel.delete(id) : state.sel.add(id);
  applySelClasses(); updateStatusbar();
}
function rangeSel(flat, idx) {
  if (state.anchor == null) state.anchor = idx;
  const [a, b] = [Math.min(state.anchor, idx), Math.max(state.anchor, idx)];
  clearSel();
  for (let i = a; i <= b && i < flat.length; i++) state.sel.add(flat[i].id);
  applySelClasses(); updateStatusbar();
}
function selectAll() {
  clearSel();
  state.flat.forEach((it) => state.sel.add(it.id));
  applySelClasses(); updateStatusbar();
}

// 特殊视图（主页/文件夹/重复文件）没走 /api/items，全选只能覆盖已加载的
function selectAllFallback() {
  const m = state.view.mode;
  if (m === "folder") { selectAll(); return toast(`已全选本目录 ${state.sel.size} 项`); }
  if (m === "home") return toast("主页是概览页，请先进入「照片 / 视频 / 所有项目」再全选");
  if (m === "dups") return toast("重复文件请按分组逐组确认保留项");
  toast("这里没有可全选的内容");
}

// 取「当前视图的全部匹配项」精简清单：已全部加载就用内存里的，否则向服务端要一次
async function allMatchingItems() {
  if (state.loaded >= state.total && state.flat.length) {
    return { items: state.flat, total: state.total, truncated: false };
  }
  const d = await api(`/api/items?${itemsQuery(state.view)}&ids_only=1`);
  return { items: d.items || [], total: d.total, truncated: !!d.truncated };
}

// 全选：覆盖当前视图的全部匹配项（不只是已加载的那几页），删图删视频不用一个个点
async function selectAllMatching() {
  const m = state.view.mode;
  if (m === "home" || m === "folder" || m === "dups") return selectAllFallback();
  if (!state.total) return toast("这个视图里没有可选择的项目");
  try {
    const d = await allMatchingItems();
    clearSel();
    d.items.forEach((it) => { state.idMap[it.id] = it; state.sel.add(it.id); });
    applySelClasses(); updateStatusbar();
    toast(d.truncated
      ? `已选 ${state.sel.size} 项（共 ${d.total} 项，超过 20000 上限，建议先用侧栏筛选缩小范围）`
      : `已全选 ${state.sel.size} 项`);
  } catch (ex) {
    toast("全选失败：" + (ex && ex.message || ex));
  }
}

// 反选：当前视图全部匹配项里，选中的取消、未选中的选中
async function invertSel() {
  const m = state.view.mode;
  if (m === "home" || m === "dups") return selectAllFallback();
  if (m === "folder") {
    if (!state.flat.length) return toast("这个目录里没有可选择的项目");
    const before0 = state.sel.size;
    state.flat.forEach((it) => {
      state.idMap[it.id] = it;
      state.sel.has(it.id) ? state.sel.delete(it.id) : state.sel.add(it.id);
    });
    applySelClasses(); updateStatusbar();
    return toast(`反选完成：${before0} → ${state.sel.size} 项`);
  }
  if (!state.total) return toast("这个视图里没有可选择的项目");
  try {
    const d = await allMatchingItems();
    const before = state.sel.size;
    d.items.forEach((it) => {
      state.idMap[it.id] = it;
      state.sel.has(it.id) ? state.sel.delete(it.id) : state.sel.add(it.id);
    });
    applySelClasses(); updateStatusbar();
    toast(`反选完成：${before} → ${state.sel.size} 项`);
  } catch (ex) {
    toast("反选失败：" + (ex && ex.message || ex));
  }
}
function applySelClasses() {
  document.querySelectorAll("[data-id]").forEach((el) => {
    el.classList.toggle("selected", state.sel.has(el.dataset.id));
    el.classList.toggle("cut", state.cut.has(el.dataset.id));
  });
}

/* ---------------- 框选 ---------------- */
(function rubberBand() {
  const band = $("#band"), scroller = $("#scroller");
  let sx = 0, sy = 0, active = false;
  scroller.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    if (e.target.closest(".card,.lrow,.scard,.dircard,.strip-head,a,button")) return;
    active = true; sx = e.clientX; sy = e.clientY;
    if (!e.shiftKey && !e.ctrlKey && !e.metaKey) clearSel();
    e.preventDefault();
  });
  window.addEventListener("mousemove", (e) => {
    if (!active) return;
    const x = Math.min(sx, e.clientX), y = Math.min(sy, e.clientY);
    const w = Math.abs(e.clientX - sx), h = Math.abs(e.clientY - sy);
    if (w < 4 && h < 4) return;
    band.classList.remove("hidden");
    band.style.cssText += `;left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    const rect = { l: x, t: y, r: x + w, b: y + h };
    document.querySelectorAll("#grid .card[data-id],#listview .lrow[data-id],#homeview .scard[data-id]").forEach((el) => {
      const r = el.getBoundingClientRect();
      const hit = r.left < rect.r && r.right > rect.l && r.top < rect.b && r.bottom > rect.t;
      hit ? state.sel.add(el.dataset.id) : state.sel.delete(el.dataset.id);
      el.classList.toggle("selected", hit);
    });
    updateStatusbar();
  });
  window.addEventListener("mouseup", () => {
    if (!active) return;
    active = false;
    band.classList.add("hidden");
    const els = [...document.querySelectorAll("#grid .card[data-id]")];
    if (els.length) {
      const ids = els.map((e2) => e2.dataset.id);
      const first = ids.findIndex((id) => state.sel.has(id));
      if (first >= 0) state.anchor = first;
    }
  });
})();

/* ---------------- 拖拽移动 ---------------- */
// 从 dataTransfer 里取出真实文件路径：自己发起的系统级拖拽、以及从资源管理器 / 其它程序
// 拖进来都会带 Files；浏览器模式下拿不到路径（返回空），调用方会回退到页面内的 mh-ids。
function droppedPaths(e) {
  const out = [];
  const dt = e && e.dataTransfer;
  if (!dt || !dt.files || !dt.files.length) return out;
  for (const f of dt.files) {
    let p = f && f.path;
    if (!p && window.desktop && window.desktop.pathForFile) {
      try { p = window.desktop.pathForFile(f); } catch (err) {}
    }
    if (p) out.push(p);
  }
  return out;
}

function bindDropTarget(el, getPath) {
  el.addEventListener("dragover", (e) => {
    const types = (e.dataTransfer && e.dataTransfer.types) ? [...e.dataTransfer.types] : [];
    // text/mh-ids = 页面内拖拽；Files = 系统级拖拽（自己 startDrag 出去的，或从资源管理器拖进来）
    if (!types.includes("text/mh-ids") && !types.includes("Files")) return;
    e.preventDefault(); e.stopPropagation();
    e.dataTransfer.dropEffect = "move";
    el.classList.add("dropover");
  });
  el.addEventListener("dragleave", () => el.classList.remove("dropover"));
  el.addEventListener("drop", (e) => {
    e.preventDefault(); e.stopPropagation();
    el.classList.remove("dropover");
    const path = getPath();
    if (path) handleMoveDrop(e, path);
  });
}

async function handleMoveDrop(e, target) {
  // 优先用 dataTransfer 里的真实文件路径（系统级拖拽都带 Files）；浏览器里读不到路径时
  // 再回退到页面内的 mh-ids。
  const paths = droppedPaths(e);
  if (!paths.length) {
    let ids = [];
    try { ids = JSON.parse(e.dataTransfer.getData("text/mh-ids") || "[]"); } catch (err) {}
    // idMap 是 id -> 条目对象，取 .path（别直接把对象当路径传，后端会全部判为"文件不存在"）
    paths.push(...ids.map((id) => (state.idMap[id] || {}).path).filter(Boolean));
  }
  if (!paths.length) return;
  const data = { action: "move", paths, target };
  const r = await jpost("/api/transfer", data);
  toast(`已移动 ${r.done} 个项目` + (r.errors.length ? `，${r.errors.length} 个失败` : ""));
  state.sel.clear();
  refreshAfterChange();
}

/* ---------------- 复制 / 剪切 / 粘贴 / 删除 ---------------- */
function selPaths() {
  return [...state.sel].map((id) => state.idMap[id]).filter(Boolean);
}

async function doClip(action) {
  const items = selPaths();
  if (!items.length) return toast(action === "copy" ? "先选择要复制的文件" : "先选择要剪切的文件");
  await jpost("/api/clipboard", { action, ids: items.map((i) => i.id), paths: items.map((i) => i.path) });
  state.clip = { action, count: items.length };
  state.cut.clear();
  if (action === "cut") items.forEach((i) => state.cut.add(i.id));
  applySelClasses();
  toast(`${action === "copy" ? "已复制" : "已剪切"} ${items.length} 个项目${action === "copy" ? "" : "，进入目标文件夹后按 Ctrl+V 粘贴"}`);
  updateStatusbar();
}

async function doPaste() {
  if (!state.clip.action) return toast("剪贴板是空的");
  if (state.view.mode !== "folder") return toast("请先在侧栏“位置”里进入某个文件夹，再粘贴");
  const r = await jpost("/api/transfer", { target: state.path });
  toast(`已${state.clip.action === "move" ? "移动" : "复制"} ${r.done} 个项目` + (r.errors.length ? `，${r.errors.length} 个失败` : ""));
  state.clip = { action: null, count: 0 };
  state.cut.clear(); applySelClasses();
  refreshAfterChange();
}

async function doDelete() {
  const items = selPaths();
  if (!items.length) return toast("先选择要删除的文件");
  const totalSize = items.reduce((a, b) => a + (b.size || 0), 0);
  const appN = items.filter((i) => (i.tier || "") === "app").length;
  let msg = `确定把 ${items.length} 个项目（${humanSize(totalSize)}）移到废纸篓吗？`;
  if (items.length > 200) {
    msg += `\n\n数量较多：其中 ${appN} 个属于「应用数据/缓存」。\n删除后可从系统回收站还原。`;
  }
  if (!confirm(msg)) return;
  if (items.length > 200 &&
      !confirm(`再确认一次：真的要移走 ${items.length} 个项目（${humanSize(totalSize)}）吗？`)) return;
  const r = await jpost("/api/delete", { ids: items.map((i) => i.id), paths: items.map((i) => i.path) });
  toast(`已删除 ${r.done} 个项目` + (r.errors.length ? `，${r.errors.length} 个失败` : ""));
  clearSel();
  refreshAfterChange();
}

function refreshAfterChange() {
  buildSidebar();
  load();
  _opsLast = 0;
  pollOps();
}

/* ---------------- Quick Look ---------------- */
const ql = { open: false, idx: 0, list: [] };

function openQL(list, idx) {
  ql.list = list; ql.idx = idx; ql.open = true;
  $("#quicklook").classList.remove("hidden");
  renderQL();
}
function closeQL() {
  ql.open = false;
  $("#quicklook").classList.add("hidden");
  $("#ql-stage").innerHTML = "";
}
function qlNav(d) {
  const n = ql.idx + d;
  if (n < 0 || n >= ql.list.length) return;
  ql.idx = n; renderQL();
}

function renderQL() {
  const it = ql.list[ql.idx];
  if (!it) return closeQL();
  $("#ql-name").textContent = it.name;
  $("#ql-count").textContent = ql.list.length > 1 ? `${ql.idx + 1} / ${ql.list.length}` : "";
  $("#ql-prev").disabled = ql.idx <= 0;
  $("#ql-next").disabled = ql.idx >= ql.list.length - 1;

  const stage = $("#ql-stage");
  const src = "/api/file?path=" + encodeURIComponent(it.path);
  if (it.type === "image") {
    stage.innerHTML = `<img src="${src}" alt="">`;
    stage.querySelector("img").onerror = () => noprev(stage, it);
  } else {
    stage.innerHTML = `<video src="${src}" controls autoplay muted></video>`;
    const v = stage.querySelector("video");
    let triedProxy = false;
    v.onerror = () => {
      if (triedProxy) return noprev(stage, it);
      triedProxy = true;      // 原片解不了（多为 HEVC 10-bit）→ 让后端转一小段可播的来
      makeProxy(stage, it);
    };
    v.play().catch(() => {});
  }

  api(`/api/info?path=${encodeURIComponent(it.path)}`).then((info) => {
    const rows = [
      ["种类", kindLabel(it)],
      ["大小", humanSize(it.size)],
      info.width ? ["分辨率", `${info.width} × ${info.height}`] : null,
      info.duration ? ["时长", fmtDur(info.duration)] : null,
      info.codec ? ["编码", info.codec.toUpperCase()] : null,
      info.shot_at ? ["拍摄时间", fmtDate(info.shot_at)] : null,
      info.camera ? ["拍摄设备", info.camera] : null,
      info.lens ? ["镜头", info.lens] : null,
      info.gps ? ["拍摄位置", `${info.gps[0].toFixed(5)}, ${info.gps[1].toFixed(5)}`] : null,
      ["创建时间", fmtDate(it.ctime)],
      ["修改时间", fmtDate(it.mtime)],
      ["位置", it.path, true],
    ].filter(Boolean);
    $("#ql-rows").innerHTML = rows.map(([k, v, link]) =>
      `<div class="ql-row"><span class="k">${k}</span><span class="v ${link ? "link" : ""}" ${link ? `data-path="${esc(it.path)}"` : ""}>${esc(v)}</span></div>`).join("");
    const loc = $("#ql-rows .v.link");
    if (loc) loc.addEventListener("click", () => {
      closeQL();
      goPath(it.path);      // 文件 → 进父目录并选中它（与 AI 回复里的路径链接同一套逻辑）
    });
  }).catch(() => {});
  const simBtn = $("#ql-sim");
  if (simBtn) simBtn.onclick = async () => {
    simBtn.disabled = true;
    try {
      const r = await api(`/api/features/similar?id=${encodeURIComponent(it.id)}&dist=12`);
      if (!r.ok || !(r.items || []).length || r.items.length < 2) {
        toast(r.error || "没找到相似的图（想更准可以先把特征扫描跑完）");
        return;
      }
      ql.list = r.items;
      ql.idx = 0;
      toast(`找到 ${r.items.length - 1} 张相似（共 ${r.total} 张含自己）：用 ←/→ 对比，不对的直接删`);
      renderQL();
    } catch (ex) {
      toast("查找失败：" + (ex && ex.message || ex));
    } finally {
      simBtn.disabled = false;
    }
  };
  $("#ql-reveal").onclick = async () => { await jpost("/api/reveal", { id: it.id, path: it.path }); };
  $("#ql-del").onclick = async () => {
    if (!confirm(`确定把 “${it.name}” 移到废纸篓吗？`)) return;
    const r = await jpost("/api/delete", { ids: [it.id], paths: [it.path] });
    toast(r.done ? "已移到废纸篓" : "删除失败");
    ql.list.splice(ql.idx, 1);
    if (!ql.list.length) return closeQL();
    ql.idx = Math.min(ql.idx, ql.list.length - 1);
    renderQL(); refreshAfterChange();
  };
}
function require_dir(p) {
  const i = Math.max(p.lastIndexOf("\\"), p.lastIndexOf("/"));
  return i > 0 ? p.slice(0, i) : p;
}
/* 浏览器解不了这个视频编码（大疆原片多为 HEVC/H.265 10-bit）时，
   让后端用自带的 ffmpeg 转一小段 720p H.264 来预览 —— 只生成一次，之后走缓存。 */
function makeProxy(stage, it) {
  const ext = esc((it.ext || "").toUpperCase());
  stage.innerHTML =
    `<div class="noprev">${I.film}<span class="bigext">${ext}</span>` +
    `<span>浏览器解不了这个编码（大疆原片多为 HEVC/H.265 十位）</span>` +
    `<span class="muted" id="proxy-hint">正在生成可播放预览（720p · 前 20 秒）…</span>` +
    `<div style="width:240px;height:6px;background:#e9e9ee;border-radius:3px;overflow:hidden;margin-top:8px">` +
    `<i id="proxy-bar" style="display:block;height:100%;width:0%;background:#4a8cff;transition:width .3s"></i></div>` +
    `<button class="btn" id="ql-open-default" style="margin-top:10px">用系统播放器打开</button></div>`;
  const hint = stage.querySelector("#proxy-hint");
  const bar = stage.querySelector("#proxy-bar");
  const btn = stage.querySelector("#ql-open-default");
  if (btn) btn.addEventListener("click", async () => {
    await jpost("/api/open_default", { id: it.id, path: it.path });
    toast("已用系统默认程序打开");
  });
  let n = 0;
  const step = async () => {
    n++;
    let r = null;
    try { r = await jpost("/api/proxy", { id: it.id, path: it.path }); } catch (e) { r = null; }
    if (!stage.isConnected) return;                    // Quick Look 已关闭
    if (!r) { hint.textContent = "预览服务没响应 —— 可点下面用系统播放器打开"; return; }
    if (r.status === "ready" && r.url) {
      stage.innerHTML = `<video src="${r.url}" controls autoplay muted></video>`;
      const v = stage.querySelector("video");
      v.onerror = () => noprev(stage, it);
      v.play().catch(() => {});
      toast(r.cached ? "播放的是已缓存预览（720p · 前 20 秒）" : "预览已生成（720p · 前 20 秒）");
      return;
    }
    if (r.status === "error") {
      hint.textContent = "预览生成失败：" + (r.error || "未知原因") + " —— 可点下面用系统播放器打开";
      bar.style.background = "#e05252";
      bar.style.width = "100%";
      return;
    }
    bar.style.width = Math.max(4, r.progress || 0) + "%";
    hint.textContent = (r.status === "queued" ? "排队中… " : "正在生成可播放预览… ")
      + (r.progress || 0) + "%（源片是 4K 十位，转码要等一会儿）";
    if (n < 300) setTimeout(step, 800);
    else hint.textContent = "生成超时 —— 可点下面用系统播放器打开";
  };
  step();
}

/* 点击路径链接：先问磁盘上的真实类型，再决定"进入目录"还是"进父目录并选中文件"。
   以前无条件 require_dir()，目录链接会被多剥一层（点 F:\a\b 落到 F:\a）；
   也修掉"路径已不存在却跳到别处"——那种情况现在会明确提示。 */
async function goPath(raw) {
  const p = String(raw || "").trim().replace(/[\\/]+$/, "");
  if (!p) return;
  let r = null;
  try { r = await api("/api/stat?path=" + encodeURIComponent(p)); } catch (e) { r = null; }
  if (r && r.is_dir) {
    navigate({ mode: "folder", path: p, label: p });
    toast("已进入文件夹：" + (r.name || p));
    return;
  }
  if (r && !r.exists) {
    toast("这个位置现在不存在了：" + p);
    return;
  }
  const dir = require_dir(p);
  navigate({ mode: "folder", path: dir, label: dir });
  const name = p.split(/[\\/]/).pop();
  setTimeout(() => {
    const low = p.toLowerCase();
    const el = [...document.querySelectorAll("#grid .card, #listview .lrow")].find((x) => {
      const it = state.idMap[x.dataset.id];
      return it && it.path && it.path.toLowerCase() === low;
    });
    if (el) {
      clearSel(); state.sel.add(el.dataset.id); state.anchor = 0;
      applySelClasses(); updateStatusbar();
      el.scrollIntoView({ block: "center" });
      toast("已定位到 " + name);
    } else {
      toast("已打开所在文件夹");
    }
  }, 700);
}

function noprev(stage, it) {
  const isVideo = it.type === "video";
  const hint = isVideo
    ? "此视频编码浏览器不支持（常见于 HEVC/H.265 大疆原片）"
    : "此格式无法在线预览";
  stage.innerHTML = `<div class="noprev">${I[isVideo ? "film" : "photo"]}` +
    `<span class="bigext">${esc((it.ext || "").toUpperCase())}</span>` +
    `<span>${hint}</span>` +
    `<button class="btn" id="ql-open-default" style="margin-top:10px">用系统播放器打开</button></div>`;
  const btn = stage.querySelector("#ql-open-default");
  if (btn) btn.addEventListener("click", async () => {
    await jpost("/api/open_default", { id: it.id, path: it.path });
    toast("已用系统默认程序打开");
  });
}
function fmtDur(s) {
  s = Math.round(s);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const p = (x) => String(x).padStart(2, "0");
  return h ? `${h}:${p(m)}:${p(sec)}` : `${m}:${p(sec)}`;
}

/* ---------------- 重命名 ---------------- */
let renameTarget = null;

function openRename() {
  const items = selPaths();
  if (items.length !== 1) return;
  renameTarget = items[0];
  $("#rename-input").value = renameTarget.name;
  $("#rename-err").classList.add("hidden");
  $("#rename-modal").classList.remove("hidden");
  const inp = $("#rename-input");
  inp.focus();
  inp.select();
}

function closeRename() {
  renameTarget = null;
  $("#rename-modal").classList.add("hidden");
}

async function doRename() {
  if (!renameTarget) return;
  const nn = $("#rename-input").value.trim();
  if (!nn || nn === renameTarget.name) return closeRename();
  try {
    await jpost("/api/rename", { path: renameTarget.path, new_name: nn });
    closeRename();
    toast("已重命名");
    refreshAfterChange();
  } catch (ex) {
    const el = $("#rename-err");
    el.textContent = ex.message;
    el.classList.remove("hidden");
  }
}

/* ---------------- 导入归类（拖进来 → 询问 → 自动整理标注） ---------------- */
const MAINSTREAM_EXTS = new Set(["jpg", "jpeg", "png", "gif", "webp", "bmp",
  "mp4", "mov", "avi", "mkv", "wmv", "flv", "webm", "m4v"]);
const IMG_EXT_SET = new Set("jpg jpeg png gif bmp webp heic heif tif tiff jfif ico avif dng".split(" "));
const VID_EXT_SET = new Set("mp4 mkv avi mov wmv flv webm m4v mpg mpeg 3gp ts m2ts mts rmvb rm vob f4v".split(" "));
const imp = { batch: null, files: [], localPaths: [], needUpload: [], uploading: false, importing: false };

function isMediaFile(f) {
  const ext = (f.name.split(".").pop() || "").toLowerCase();
  return IMG_EXT_SET.has(ext) || VID_EXT_SET.has(ext) ||
    (f.type || "").startsWith("image/") || (f.type || "").startsWith("video/");
}

function stageFiles(list) {
  if (imp.uploading || imp.importing) return toast("有导入任务正在进行中");
  const all = [...list];
  const files = all.filter(isMediaFile);
  if (!files.length) return toast("没有可导入的图片/视频文件");
  if (files.length < all.length) toast(`已跳过 ${all.length - files.length} 个非媒体文件`);
  imp.batch = "b" + Date.now();
  imp.files = files;
  // 有本地路径的（Electron 里真拖进来的文件）**不上传暂存**：提交时由后端直接搬。
  // 同盘是瞬时重命名；跨盘也只复制一次 —— 比"上传暂存再入库"少一份拷贝。
  imp.localPaths = [];
  imp.needUpload = [];
  for (const f of files) {
    const p = srcPathOf(f);
    if (p) imp.localPaths.push(p);
    else imp.needUpload.push(f);        // 浏览器模式 / 没有路径 → 仍然流式上传
  }
  imp.uploading = imp.needUpload.length > 0;
  $("#im-summary").classList.add("hidden");
  $("#im-form").classList.add("hidden");
  $("#im-progress").classList.remove("hidden");
  $("#im-title").textContent = "正在接收文件";
  $("#im-ok").classList.add("hidden");
  $("#im-cancel").classList.remove("hidden");
  $("#import-modal").classList.remove("hidden");
  if (!imp.needUpload.length) return stagingDone();     // 全是本地文件 → 直接出确认表单
  setImpBar(2, `准备接收 ${imp.needUpload.length} 个文件…`);
  uploadNext(0);
}

function setImpBar(pct, text) {
  $("#im-bar").style.width = Math.max(2, Math.min(100, pct)) + "%";
  if (text) $("#im-text").textContent = text;
}

function uploadNext(i) {
  const list = imp.needUpload || [];
  if (i >= list.length) return stagingDone();
  const f = list[i];
  setImpBar((i / list.length) * 100, `正在接收 ${i + 1} / ${list.length}：${f.name}`);
  const xhr = new XMLHttpRequest();
  xhr.open("POST", `/api/import/upload?batch=${encodeURIComponent(imp.batch)}` +
    `&name=${encodeURIComponent(f.name)}&src=${encodeURIComponent(srcPathOf(f))}`);
  xhr.onload = () => {
    if (xhr.status !== 200) { toast(`接收失败：${f.name}`); return cancelImport(); }
    uploadNext(i + 1);
  };
  xhr.onerror = () => { toast(`接收失败：${f.name}`); cancelImport(); };
  xhr.send(f);
}

async function stagingDone() {
  imp.uploading = false;
  const n = imp.files.length;
  const total = imp.files.reduce((a, f) => a + (f.size || 0), 0);
  const imgs = imp.files.filter((f) =>
    (f.type || "").startsWith("image/") || IMG_EXT_SET.has((f.name.split(".").pop() || "").toLowerCase())).length;
  $("#im-title").textContent = "导入整理";
  $("#im-progress").classList.add("hidden");
  $("#im-summary").classList.remove("hidden");
  $("#im-summary").innerHTML =
    `已接收 <b>${n}</b> 个文件（图片 ${imgs} · 视频 ${n - imgs}）· 共 <b>${humanSize(total)}</b>。<br>` +
    `告诉我这是什么内容，我来自动归类、建目录、写资料清单。`;
  $("#im-form").classList.remove("hidden");
  $("#im-ok").classList.remove("hidden");
  try {
    const st = (await api("/api/settings")).settings;
    const ov = state.overview || { drives: [] };
    const best = (ov.drives || []).slice().sort((a, b) => b.free - a.free)[0];
    $("#im-drive").innerHTML =
      '<option value="">自动 · 主盘优先（满了自动切次盘）</option>' +
      ov.drives.map((d) =>
        `<option value="${d.letter}">${esc(d.letter)}: 盘 · 剩余 ${humanSize(d.free)}</option>`).join("");
    $("#im-drive").value = "";      // 默认自动：主盘 → 次盘 → 最大剩余
    $("#im-lib").value = st.library_name || "资料库";
    $("#im-bydate").checked = !!st.organize_by_date;
    const tags = (ov.tags || []).map((t) => t.key);
    const presets = ["产品图", "素材视频", "截图", "生活照", "学习资料"];
    $("#im-cats").innerHTML = [...new Set([...tags, ...presets])]
      .map((t) => `<option value="${esc(t)}">`).join("");
    // 「保存到已有文件夹」下拉：资料库根 + 两级子目录（缩进体现层级）
    try {
      const tg = await api("/api/import/targets");
      const sel = $("#im-target");
      if (sel) {
        sel.innerHTML = '<option value="">按上面的方式自动新建分类文件夹</option>' +
          (tg.targets || []).map((t) =>
            `<option value="${esc(t.path)}">${"　".repeat(t.depth)}${esc(t.name)}</option>`).join("");
      }
    } catch (e) {}
  } catch (e) {}
  $("#im-category").focus();
  updateImpPath();
}

/* 取本地源文件路径（Electron：preload 的 pathForFile；老版本退回 File.path） */
function srcPathOf(f) {
  try {
    if (f && f.path) return f.path;
    if (window.desktop && window.desktop.pathForFile) {
      const p = window.desktop.pathForFile(f);
      if (p) return p;
    }
  } catch (e) {}
  return "";
}

function impPathPreview() {
  const tgt = $("#im-target") ? $("#im-target").value : "";
  if (tgt) return tgt + "\\";                 // 选了已有文件夹 → 就放这儿
  const auto = !$("#im-drive").value;
  const st = state.settings || {};
  // 自动模式：主盘 → 次盘 → 剩余最大盘（与后端 pick_import_drive 一致）
  const drives = ((state.overview || {}).drives || []);
  const byFree = drives.slice().sort((a, b) => b.free - a.free);
  const autoDrive = st.library_drive || st.backup_drive || (byFree[0] ? byFree[0].letter : "?");
  const drv = $("#im-drive").value || autoDrive;
  const lib = $("#im-lib").value.trim() || "资料库";
  const cat = $("#im-category").value.trim() || "未分类";
  const d = new Date();
  const day = d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  const sub = "";    // 单层命名：不再有月份中间目录
  return `${auto ? "(自动) " : ""}${drv}:\\${lib}${sub}\\${day} ${cat}\\`;
}

function updateImpPath() {
  const total = imp.files.reduce((a, f) => a + (f.size || 0), 0);
  $("#im-path").innerHTML =
    `将保存到 <b>${esc(impPathPreview())}</b><br>` +
    `共 ${imp.files.length} 个文件 · ${humanSize(total)} · 自动生成“_资料清单.json”记录每张图/每个视频的大小、分辨率、日期`;
}

async function doImport() {
  if (!imp.batch) return;
  const category = $("#im-category").value.trim() || "未分类";
  imp.importing = true;
  $("#im-form").classList.add("hidden");
  $("#im-progress").classList.remove("hidden");
  $("#im-cancel").classList.add("hidden");
  setImpBar(45, "正在归类整理…");
  try {
    await jpost("/api/settings", {
      library_drive: $("#im-drive").value,
      library_name: $("#im-lib").value.trim() || "资料库",
      organize_by_date: $("#im-bydate").checked,
    });
    const r = await jpost("/api/import/commit", {
      batch: imp.batch, category,
      note: $("#im-note").value.trim(),
      drive: $("#im-drive").value,
      by_date: $("#im-bydate").checked,
      target: $("#im-target") ? $("#im-target").value : "",
      move_sources: $("#im-move") ? $("#im-move").checked : false,
      sources: imp.files.map(srcPathOf).filter(Boolean),
      local_paths: imp.localPaths || [],        // 本地文件由后端直接搬（不做中转暂存）
    });
    setImpBar(100, "完成");
    const folder = r.folder;
    closeImport();
    toast(`已把 ${r.count} 个文件整理到 ${folder}` +
      (r.moved_direct ? `（${r.moved_direct} 个直接移动，未做中转暂存）` : "") +
      (r.moved_sources ? `，并删除了 ${r.moved_sources} 个原文件（剪切）` : ""));
    await refreshOverview();
    buildSidebar();
    navigate({ mode: "folder", path: folder, label: folder });
  } catch (ex) {
    toast("导入失败：" + ex.message);
    imp.importing = false;
    $("#im-form").classList.remove("hidden");
    $("#im-progress").classList.add("hidden");
    $("#im-cancel").classList.remove("hidden");
  }
}

async function cancelImport() {
  if (imp.batch) { try { await jpost("/api/import/cancel", { batch: imp.batch }); } catch (e) {} }
  closeImport();
}

/* 从网页拖图片进来：接收 text/uri-list */
function extractDropUrls(dt) {
  if (!dt || !dt.getData) return [];
  let txt = "";
  try { txt = dt.getData("text/uri-list") || ""; } catch (e) {}
  return txt.split(/\r?\n/).map((s) => s.trim())
    .filter((s) => s && !s.startsWith("#") && /^https?:\/\//i.test(s));
}

async function importUrls(urls) {
  if (imp.uploading || imp.importing) return toast("有导入任务正在进行中");
  imp.batch = "b" + Date.now();
  imp.files = [];
  imp.uploading = true;
  $("#im-summary").classList.add("hidden");
  $("#im-form").classList.add("hidden");
  $("#im-progress").classList.remove("hidden");
  $("#im-title").textContent = "正在接收文件";
  $("#im-ok").classList.add("hidden");
  $("#im-cancel").classList.remove("hidden");
  $("#import-modal").classList.remove("hidden");
  setImpBar(8, `正在接收 ${urls.length} 个网络图片…`);
  for (let i = 0; i < urls.length; i++) {
    setImpBar(8 + (80 * i) / urls.length, `接收 ${i + 1} / ${urls.length}`);
    try {
      const r = await jpost("/api/import/url", { batch: imp.batch, url: urls[i] });
      imp.files.push({ name: r.name, size: 0, type: "" });
    } catch (e) { /* 单个失败继续 */ }
  }
  imp.uploading = false;
  if (!imp.files.length) { toast("网络图片接收失败"); return closeImport(); }
  stagingDone();
}

function closeImport() {
  imp.batch = null; imp.files = [];
  imp.uploading = false; imp.importing = false;
  $("#import-modal").classList.add("hidden");
}

/* ---------------- 重复文件清理 ---------------- */
async function loadDups() {
  hideEmpty();                                  // 清除"加载中"占位（load() 会先行显示）
  const el = $("#dupsview");
  el.classList.remove("hidden");
  const d = await api("/api/dups");
  renderDups(d);
  hideEmpty();
}

function renderDups(d) {
  const el = $("#dupsview");
  d.groups.forEach((g) => g.items.forEach((it) => { state.idMap[it.id] = it; }));
  if (d.running) {
    const pct = d.total ? Math.round((d.done / d.total) * 100) : 5;
    el.innerHTML = `
      <div class="dupstats">正在分析重复文件（${esc(d.phase)}）：${d.done.toLocaleString()} / ${d.total.toLocaleString()} · 按大小分组 + 内容指纹比对，大文件较慢</div>
      <div class="pbar big"><i style="width:${pct}%"></i></div>`;
    setTimeout(() => { if (state.view.mode === "dups") loadDups().catch(() => {}); }, 1500);
    return;
  }
  let html = `<div class="dupstats">
    <span>分析完成：<b>${d.groups.length}</b> 组重复 · 冗余 <b>${d.dup_count}</b> 个 · 可释放 <b>${humanSize(d.wasted)}</b></span>
    <span class="flex1"></span>
    <button class="btn small" id="dup-rescan">重新分析</button>
    ${d.groups.length ? '<button class="btn small primary" id="dup-clean">智能清理：每组保留选中的一份</button>' : ""}
  </div>`;
  if (!d.groups.length)
    html += '<div class="duploading">没有发现重复文件 🎉 扫描更新后可点“重新分析”再查</div>';
  html += d.groups.map((g, gi) => `
    <div class="dupgroup" data-gi="${gi}">
      <div class="duphead">
        <b>${g.items.length} 份完全相同</b>
        <span class="dim">${humanSize(g.size)} / 份 · 冗余 ${humanSize(g.size * (g.items.length - 1))}</span>
        <span class="flex1"></span>
        <button class="btn small" data-del="${gi}">删除其余 ${g.items.length - 1} 个</button>
      </div>
      <div class="duprow">${g.items.map((it, i) => dupItemHTML(it, gi, i, i === 0)).join("")}</div>
    </div>`).join("");
  el.innerHTML = html;

  $("#dup-rescan").addEventListener("click", async () => {
    await jpost("/api/dups/scan", {});
    loadDups();
  });
  const clean = $("#dup-clean");
  if (clean) clean.addEventListener("click", () => {
    const paths = d.groups.map((g, gi) => {
      const keepIdx = currentKeepIdx(gi);
      return g.items.filter((_, i) => i !== keepIdx).map((it) => it.path);
    }).flat();
    confirmAndDeleteDups(paths, d.groups.length);
  });
  el.querySelectorAll("[data-del]").forEach((btn) => btn.addEventListener("click", () => {
    const gi = btn.dataset.del * 1;
    const g = d.groups[gi];
    const keepIdx = currentKeepIdx(gi);
    const paths = g.items.filter((_, i) => i !== keepIdx).map((it) => it.path);
    confirmAndDeleteDups(paths, 1);
  }));
  el.querySelectorAll(".dupitem").forEach((el2) => {
    el2.addEventListener("click", () => {
      const row = el2.closest(".dupgroup");
      row.querySelectorAll(".dupitem").forEach((x) => {
        x.classList.remove("keep");
        x.querySelector(".keepmark").textContent = "";
      });
      el2.classList.add("keep");
      el2.querySelector(".keepmark").textContent = "保留";
    });
    el2.addEventListener("dblclick", () => {
      const g = d.groups[el2.dataset.gi * 1];
      openQL(g.items, el2.dataset.i * 1);
    });
  });
}

function currentKeepIdx(gi) {
  const groupEl = document.querySelector(`.dupgroup[data-gi="${gi}"]`);
  if (!groupEl) return 0;
  const idx = [...groupEl.querySelectorAll(".dupitem")]
    .findIndex((x) => x.classList.contains("keep"));
  return idx < 0 ? 0 : idx;
}

function dupItemHTML(it, gi, i, keep) {
  return `<div class="dupitem ${keep ? "keep" : ""}" data-gi="${gi}" data-i="${i}" title="${esc(it.path)}">
    <span class="keepmark">${keep ? "保留" : ""}</span>
    <div class="thumb">
      <img data-src="/api/thumb?path=${encodeURIComponent(it.path)}" alt="" onerror="this.parentElement.classList.add('nothumb')">
      <div class="fallback">${I[it.type === "image" ? "photo" : "film"]}<span class="ext">${esc((it.ext || "").toUpperCase())}</span></div>
      ${it.type === "video" ? `<div class="play"><i>${I.play}</i></div>` : ""}
    </div>
    <div class="label" title="${esc(it.name)}">${esc(it.name)}</div>
    <div class="sub">${fmtDate(it.ctime)} · ${esc(it.drive)} 盘</div>
  </div>`;
}

async function confirmAndDeleteDups(paths, groups) {
  if (!paths.length) return;
  if (!confirm(`确定把 ${paths.length} 个重复文件移到废纸篓吗？（共 ${groups} 组，每组保留你选中的那份）`)) return;
  const r = await jpost("/api/dups/delete", { paths });
  toast(`已清理 ${r.done} 个重复文件` + (r.errors.length ? `，${r.errors.length} 个失败` : ""));
  refreshAfterChange();
  loadDups();
}

/* ---------------- 首次启动 / 导入设置（主盘 + 次盘） ---------------- */
function driveOptionsHTML() {
  const sorted = ((state.overview || {}).drives || []).slice().sort((a, b) => b.free - a.free);
  return sorted.map((d) =>
    `<option value="${esc(d.letter)}">${esc(d.letter)}: 盘 · 剩余 ${humanSize(d.free)}</option>`).join("");
}

async function openSetupModal(first) {
  let st = state.settings || {};
  try { st = (await api("/api/settings")).settings || {}; } catch (e) {}
  $("#su-title").textContent = first ? "欢迎使用资料管家" : "导入设置";
  $("#su-sub").innerHTML = first
    ? "先选择媒体资料的默认存放位置：<b>主盘</b>用于日常导入，空间不足时<b>次盘</b>自动接手。随时可在侧栏「工具 → 导入设置」修改。"
    : "修改媒体资料的默认存放位置：<b>主盘</b>日常导入，<b>次盘</b>在主盘空间不足时自动接手。";
  const prim = $("#su-primary"), back = $("#su-backup");
  const opts = driveOptionsHTML();
  prim.innerHTML = opts;
  back.innerHTML = opts;
  prim.value = st.library_drive || (prim.firstElementChild ? prim.firstElementChild.value : "");
  const alt = [...back.options].find((o) => o.value !== prim.value);
  back.value = st.backup_drive || (alt ? alt.value : "");
  if (back.value === prim.value && back.firstElementChild) back.selectedIndex = 0;
  $("#su-lib").value = st.library_name || "资料库";
  $("#su-bydate").checked = st.organize_by_date !== false;
  $("#su-err").classList.add("hidden");
  $("#setup-modal").classList.remove("hidden");
}

async function saveSetup() {
  const err = $("#su-err");
  err.classList.add("hidden");
  const prim = $("#su-primary").value, back = $("#su-backup").value;
  if (prim && prim === back) {
    err.textContent = "主盘和次盘不能是同一个盘";
    err.classList.remove("hidden");
    return;
  }
  try {
    await jpost("/api/settings", {
      library_drive: prim, backup_drive: back,
      library_name: $("#su-lib").value.trim() || "资料库",
      organize_by_date: $("#su-bydate").checked,
      initialized: true,
    });
    $("#setup-modal").classList.add("hidden");
    await refreshOverview();
    buildSidebar();
    toast(`已保存：默认导入到 ${prim || "自动"} 盘${back ? "，满了切 " + back + " 盘" : ""}`);
  } catch (ex) {
    err.textContent = ex.message;
    err.classList.remove("hidden");
  }
}

/* ---------------- AI 模型配置 ---------------- */
function aiHintText(proto) {
  if (proto === "ollama")
    return "Ollama 模式：模型列表请求 接口地址/api/tags，对话请求 /api/chat。接口地址填 http://127.0.0.1:11434，Key 可留空。";
  if (proto === "custom")
    return "自定义协议：在下方填写模型列表与对话的完整路径（也支持直接填完整 URL），请求体仍为 OpenAI 消息格式。";
  return "OpenAI 兼容模式：一键获取模型列表会请求 接口地址/v1/models，对话请求 /v1/chat/completions（地址以 /v1 结尾时自动识别）。";
}

async function openAIModal() {
  let ai = {};
  try {
    const st = await api("/api/settings");
    ai = (st.settings && st.settings.ai) || {};
  } catch (e) {}
  $("#ai-protocol").value = ai.protocol || "openai";
  $("#ai-base").value = ai.base_url || "";
  $("#ai-key").value = ai.api_key || "";
  $("#ai-model").value = ai.model || "";
  $("#ai-models-path").value = ai.models_path || "/v1/models";
  $("#ai-chat-path").value = ai.chat_path || "/v1/chat/completions";
  $("#ai-err").classList.add("hidden");
  aiToggleCustom();
  $("#ai-modal").classList.remove("hidden");
}

function aiToggleCustom() {
  const proto = $("#ai-protocol").value;
  document.querySelectorAll(".ai-custom-only").forEach((el) =>
    el.classList.toggle("hidden", proto !== "custom"));
  $("#ai-hint").textContent = aiHintText(proto);
}

function aiFormValues() {
  return {
    protocol: $("#ai-protocol").value,
    base_url: $("#ai-base").value.trim(),
    api_key: $("#ai-key").value.trim(),
    model: $("#ai-model").value.trim(),
    models_path: $("#ai-models-path").value.trim() || "/v1/models",
    chat_path: $("#ai-chat-path").value.trim() || "/v1/chat/completions",
  };
}

function renderAiModelMenu() {
  const menu = $("#ai-model-menu");
  const cur = $("#ai-model").value.trim();
  menu.innerHTML = (state.aiModels || []).map((m) =>
    `<div class="mi" data-m="${esc(m)}"><span class="ck">${cur === m ? "✓" : ""}</span>${esc(m)}</div>`).join("")
    || '<div class="mi" style="color:var(--text3)">尚未获取列表，先点"一键获取模型列表"</div>';
  menu.querySelectorAll(".mi[data-m]").forEach((el) =>
    el.addEventListener("click", async () => {
      const m = el.dataset.m;
      $("#ai-model").value = m;
      menu.classList.add("hidden");
      try {                       // 弹窗里选模型 = 即时生效，无需再点保存
        await jpost("/api/settings", { ai: { model: m } });
        if (state.settings && state.settings.ai) state.settings.ai.model = m;
        state.aiReady = true;
        refreshChatModelSelect();
        toast("已切换模型：" + m);
      } catch (e) {}
    }));
}

function toggleAiMenu(show) {
  const menu = $("#ai-model-menu");
  if (show === undefined) show = menu.classList.contains("hidden");
  if (show) renderAiModelMenu();
  menu.classList.toggle("hidden", !show);
}

async function aiFetchModels() {
  const err = $("#ai-err");
  err.classList.add("hidden");
  const btn = $("#ai-fetch");
  btn.disabled = true;
  btn.textContent = "获取中…";
  try {
    const r = await jpost("/api/ai/models", aiFormValues());
    state.aiModels = r.models;
    jpost("/api/settings", { ai: { available_models: r.models } }).catch(() => {});
    if (!$("#ai-model").value.trim() && r.models.length)
      $("#ai-model").value = r.models[0];
    toast(`已获取 ${r.models.length} 个模型，连接正常`);
    toggleAiMenu(true);            // 获取成功后直接展开列表供选择
  } catch (ex) {
    err.textContent = ex.message;
    err.classList.remove("hidden");
  }
  btn.disabled = false;
  btn.textContent = "一键获取模型列表";
}

async function aiSave() {
  const err = $("#ai-err");
  err.classList.add("hidden");
  try {
    await jpost("/api/settings", { ai: aiFormValues() });
    $("#ai-modal").classList.add("hidden");
    const v = aiFormValues();
    state.aiReady = !!(v.base_url && v.model);
    if (state.settings && state.settings.ai) state.settings.ai = { ...(state.settings.ai || {}), ...v };
    refreshChatModelSelect();      // 对话栏立即跟随新配置
    buildSidebar();
    toast("AI 模型配置已保存");
  } catch (ex) {
    err.textContent = ex.message;
    err.classList.remove("hidden");
  }
}

async function aiSuggest() {
  if (!imp.files.length) return toast("先拖入文件，再让 AI 识别");
  const btn = $("#im-ai");
  btn.disabled = true;
  btn.textContent = "AI 思考中…";
  const cur = $("#im-category").value.trim();
  try {
    const r = await jpost("/api/ai/suggest", {
      names: imp.files.map((f) => f.name),
      size: humanSize(imp.files.reduce((a, f) => a + (f.size || 0), 0)),
      category_hint: cur,          // 已填分类作为提示，AI 以此为准做补充
    });
    if (cur) {
      // 用户已填分类：绝不覆盖，只补空的备注等字段
      if (r.note && !$("#im-note").value.trim()) $("#im-note").value = r.note;
      updateImpPath();
      toast(r.note ? "已按你填写的分类补充信息" : "分类保持你填写的内容");
    } else {
      // 用户未填：AI 建议作为默认值（可直接修改）
      $("#im-category").value = r.category;
      if (r.note && !$("#im-note").value.trim()) $("#im-note").value = r.note;
      updateImpPath();
      toast(`AI 建议分类「${r.category}」，可直接修改`);
    }
  } catch (ex) {
    toast(ex.message);
  }
  btn.disabled = false;
  btn.innerHTML = I.ai + "AI 识别";
}

/* ---------------- 热更新 ---------------- */
function applyUpdateBadge() {
  const btn = $("#btn-update");
  if (!btn) return;
  const r = state.updateInfo;
  const ver = state.appVersion ? "v" + state.appVersion + " · " : "";
  if (r && r.has_new) {
    btn.classList.add("has-new");
    btn.innerHTML = `<span class="upd-dot"></span>发现新版本 v${r.latest}，点击更新`;
  } else {
    btn.classList.remove("has-new");
    btn.innerHTML = `<span class="upd-dot hidden"></span>${ver}检查更新`;
  }
}

async function checkUpdate() {
  try {
    const r = await api("/api/update/check");
    state.appVersion = r.current || state.appVersion;
    state.updateInfo = r;
    applyUpdateBadge();
    if (r.has_new) toast(`发现新版本 v${r.latest}，侧栏底部可一键更新`, 4000);
  } catch (e) { /* 离线/接口失败静默 */ }
}

/* ---------------- 更新面板：真进度条 / 保存路径 / 安装·取消·重试 ----------------
   老版本只在更新按钮上把文字从「下载中 0%」改到「下载中 40%」，而 47MB 的分卷
   要整份下完才跳一次 —— 用户看到的就是十几分钟不动、也没有任何提示、更不知道
   文件落在哪。这里换成常驻小面板，把该给的都给出来。 */
let _updTimer = null;

function updMB(n) { return (Number(n || 0) / 1048576).toFixed(1); }

function renderUpd(p) {
  const box = $("#updbox");
  if (!box) return;
  p = p || {};
  state.upd = p;
  const phase = p.phase || "idle";
  if (phase === "idle") {
    box.classList.add("hidden");
    box.innerHTML = "";
    return;
  }
  const file = p.file || "";
  const dir = p.dir || "";
  const where = file || dir;
  const whereLine = where
    ? `<div class="upd-line dim"><span class="upd-link" data-act="reveal" data-path="${esc(where)}">保存位置：${esc(where)}（点这里打开）</span></div>`
    : "";
  let html = "";
  if (phase === "downloading") {
    const pct = Math.max(0, Math.min(100, p.pct || 0));
    const bits = [];
    if (p.total) bits.push(`${updMB(p.done)} / ${updMB(p.total)} MB`);
    else if (p.done) bits.push(`已下载 ${updMB(p.done)} MB`);
    if (p.speed) bits.push(`${p.speed} MB/s`);
    if (p.parts) bits.push(`第 ${p.part || 1}/${p.parts} 分卷`);
    html =
      `<div class="upd-h">正在下载更新包<span class="upd-x" data-act="cancel" title="取消下载">✕</span></div>
       <div class="pbar big"><i style="width:${Math.max(2, pct)}%"></i></div>
       <div class="upd-line">${pct}%${bits.length ? " · " + bits.join(" · ") : ""}</div>
       ${whereLine}
       ${p.error ? `<div class="upd-line err">${esc(p.error)}</div>` : ""}`;
  } else if (phase === "ready") {
    state.updPath = file;
    const name = (file.split("\\").pop() || "");
    html =
      `<div class="upd-h">更新包已就绪</div>
       <div class="upd-line">${esc(name)}${p.total ? "（" + updMB(p.total) + " MB）" : ""}</div>
       ${whereLine}
       <div class="upd-btns">
         <button class="btn primary" data-act="install">立即安装</button>
         <button class="btn" data-act="later">稍后</button>
       </div>
       <div class="upd-line dim">安装时应用会自动退出，装完手动打开即可；资料库与设置都不会丢。</div>`;
  } else if (phase === "installing") {
    html = `<div class="upd-h">正在启动安装程序…</div>
            <div class="upd-line dim">应用即将退出，请稍候。</div>`;
  } else if (phase === "error") {
    html =
      `<div class="upd-h err">更新没有完成</div>
       <div class="upd-line err">${esc(p.error || "未知错误")}</div>
       ${whereLine}
       <div class="upd-btns">
         <button class="btn primary" data-act="retry">重试下载</button>
         ${where ? `<button class="btn" data-act="reveal" data-path="${esc(where)}">打开保存位置</button>` : ""}
         <button class="btn" data-act="close">关闭</button>
       </div>
       <div class="upd-line dim">也可以到 Gitee 发布页手动下载 part1/part2，用仓库里的合并脚本安装。</div>`;
  }
  box.innerHTML = html;
  box.classList.remove("hidden");
}

function startUpdPoll() {
  if (_updTimer) return;
  _updTimer = setInterval(async () => {
    try {
      const p = await api("/api/update/progress");
      renderUpd(p);
      if (p.phase !== "downloading") { clearInterval(_updTimer); _updTimer = null; }
    } catch (e) { /* 服务重启中，下一拍再说 */ }
  }, 1000);
}

// 打开应用时若发现服务端还在下载/已就绪，直接把面板亮出来（不用重新触发）
async function pollUpdateOnBoot() {
  try {
    const p = await api("/api/update/progress");
    if (p && p.phase && p.phase !== "idle") {
      renderUpd(p);
      if (p.phase === "downloading") startUpdPoll();
    }
  } catch (e) {}
}

function bindUpdBox() {
  const box = $("#updbox");
  if (!box || box.dataset.bound === "1") return;
  box.dataset.bound = "1";
  box.addEventListener("click", async (e) => {
    const el = e.target.closest("[data-act]");
    if (!el) return;
    const act = el.dataset.act;
    const path = el.dataset.path || state.updPath || (state.upd && state.upd.file) || "";
    try {
      if (act === "cancel") {
        await jpost("/api/update/cancel", {});
        toast("已请求取消下载（已下完的分卷会保留）");
        return;
      }
      if (act === "close" || act === "later") {
        box.classList.add("hidden");
        if (act === "later") toast("更新包已下载，随时点侧栏「检查更新」继续");
        return;
      }
      if (act === "reveal") {
        if (!path) return toast("还没有下载文件");
        await jpost("/api/reveal", { path });
        return;
      }
      if (act === "retry") {
        if (!(state.updAssets || []).length) return toast("请先点「检查更新」再试");
        await jpost("/api/update/download", { assets: state.updAssets });
        renderUpd({ phase: "downloading", pct: 0, part: 1, parts: 2, dir: (state.upd || {}).dir });
        startUpdPoll();
        return;
      }
      if (act === "install") {
        const exe = state.updPath || path;
        if (!exe) return toast("找不到更新包");
        if (!confirm(`现在安装更新？\n\n${exe}\n\n应用会自动退出，安装完成后手动打开即可。`)) return;
        renderUpd({ phase: "installing", file: exe });
        await jpost("/api/update/install", { exe });
        return;
      }
    } catch (ex) {
      toast("操作失败：" + (ex && ex.message || ex));
    }
  });
}

async function checkUpdateFlow() {
  // 点击时实时检查（不用缓存状态），保证反馈准确
  let r = state.updateInfo;
  try { r = await api("/api/update/check"); state.updateInfo = r; } catch (e) {
    return toast("检查更新失败：无法连接 Gitee（" + e.message + "）");
  }
  if (!r || !r.ok) return toast("检查更新失败：" + ((r && r.error) || "未知错误"));
  // 已经下好但没装（上次点了"稍后"）→ 直接把面板亮出来
  try {
    const p0 = await api("/api/update/progress");
    if (p0 && p0.phase === "ready" && p0.file) { renderUpd(p0); return; }
    if (p0 && p0.phase === "downloading") { renderUpd(p0); startUpdPoll(); return; }
  } catch (e) {}
  if (!r.has_new) {
    return toast(`当前已是最新版本 v${r.current}（Gitee 最新发布 v${r.latest}）`, 3500);
  }
  state.updAssets = r.assets || [];
  const latest = r.latest || "";
  const notes = (r.notes || "").slice(0, 400);
  if (!confirm(`发现新版本 v${latest}，是否现在下载？\n\n更新内容：\n${notes}\n\n包约 95MB；下载完成后会再问你是否安装（不会自动重启）。`)) return;
  try { await jpost("/api/update/download", { assets: state.updAssets }); }
  catch (e) { return toast("下载启动失败: " + e.message); }
  renderUpd({ phase: "downloading", pct: 0, done: 0, total: 0, speed: 0, part: 1, parts: 2 });
  startUpdPoll();
}

/* ---------------- 窗口拖拽（手动实现：无边框/最大化都能拖） ---------------- */
(function initDrag() {
  if (!window.desktop || !window.desktop.dragStart) return;   // 浏览器模式不启用
  const bar = $("#titlebar");
  if (!bar) return;
  let dragging = false;
  const noDrag = (t) => t.closest(".traffic,.tbtn,.seg,#searchwrap,#sortmenu,#scanpill,button,input,select,textarea");

  bar.addEventListener("mousedown", (e) => {
    if (e.button !== 0 || noDrag(e.target)) return;
    dragging = true;
    window.desktop.dragStart(e.screenX, e.screenY);
    e.preventDefault();
  });
  window.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    window.desktop.dragMove(e.screenX, e.screenY);
  });
  window.addEventListener("mouseup", () => {
    if (!dragging) return;
    dragging = false;
    window.desktop.dragEnd();
  });
  // 双击顶栏最大化/还原（原有逻辑保留，但排除交互元素）
  bar.addEventListener("dblclick", (e) => {
    if (noDrag(e.target)) return;
    shellCall("toggle_max_window");
  });
})();

/* ---------------- AI 助手对话 ---------------- */
const chat = { msgs: [], busy: false, think: "off", log: [] };   // log：完整记录（含工具调用），仅供导出用

function showChatMenu(btn, items, onPick) {
  const menu = $("#chat-menu");
  menu.innerHTML = items.map((it) =>
    `<div class="mi" data-v="${esc(it.v)}"><span class="ck">${it.check ? "✓" : ""}</span>${esc(it.label)}</div>`).join("");
  menu.classList.remove("hidden");
  const r = btn.getBoundingClientRect();
  const mh = menu.offsetHeight;
  let top = r.top - mh - 8;                    // 底部栏：优先向上弹出
  if (top < 8) top = r.bottom + 8;
  menu.style.left = Math.min(r.left, window.innerWidth - menu.offsetWidth - 10) + "px";
  menu.style.top = top + "px";
  menu.querySelectorAll(".mi").forEach((el) =>
    el.addEventListener("click", () => { menu.classList.add("hidden"); onPick(el.dataset.v); }));
}

function updateChatIcons() {
  const thinkBtn = $("#chat-think");
  const thinkName = { off: "关", on: "开", deep: "深" }[chat.think] || "关";
  thinkBtn.innerHTML = I.bulb;
  thinkBtn.classList.toggle("on", chat.think !== "off");
  thinkBtn.title = "思考深度：" + thinkName;
  const modelBtn = $("#chat-model-btn");
  modelBtn.innerHTML = I.ai;
  modelBtn.title = "模型：" + ((state.settings && state.settings.ai && state.settings.ai.model) || "未配置");
}

function chatContext() {
  const v = state.view;
  const parts = [];
  parts.push(v.mode === "folder" ? `文件夹 ${v.path}` : `${v.label}（分类视图）`);
  if (state.sel.size) {
    const names = selPaths().slice(0, 5).map((i) => i.name).join("、");
    parts.push(`已选中 ${state.sel.size} 个文件（${names}${state.sel.size > 5 ? " 等" : ""}）`);
  }
  if (state.clip.action) parts.push(`剪贴板有 ${state.clip.count} 个待${state.clip.action === "copy" ? "复制" : "移动"}项`);
  return parts.join("；");
}

/* AI 回复渲染：轻量 Markdown（标题/加粗/分隔线/列表）+ 路径可点击 */
function renderAIReply(text) {
  let html = esc(text);
  // 1) DSML 残留标记 → 代码块
  html = html.replace(/(&lt;\|?DSML\|[\s\S]*?&gt;)/g,
    (m) => `<code class="dsml">${m}</code>`);
  // 2) Markdown 先行：分隔线 / 标题 / 加粗（先做，避免与路径正则互相吃掉标记）
  html = html.replace(/^[ 	]*---+[ 	]*$/gm, '<hr class="md-hr">');
  html = html.replace(/^###\s+(.+)$/gm, '<div class="md-h3">$1</div>');
  html = html.replace(/^##\s+(.+)$/gm, '<div class="md-h2">$1</div>');
  html = html.replace(/^#\s+(.+)$/gm, '<div class="md-h1">$1</div>');
  html = html.replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>');
  // 3) 路径占位符化（反引号内 + 裸路径一次性处理，避免重复包裹）
  const paths = [];
  const put = (p) => { paths.push(p); return String.fromCharCode(2) + (paths.length - 1) + String.fromCharCode(2); };
  html = html.replace(/`([^`]+)`/g, (m, inner) => {
    const t = inner.trim();
    if (/^[A-Za-z]:[\\/]/.test(t)) return put(t.replace(/[（(【][^）)】]*$/, ""));
    return '<code>' + inner + '</code>';
  });
  html = html.replace(/([A-Za-z]:[\\/][^\s'"<>，。；）】`<（(【]+)/g, (m) => put(m));
  // 4) 占位符还原为可点击链接
  html = html.replace(new RegExp(String.fromCharCode(2) + '([0-9]+)' + String.fromCharCode(2), 'g'), (m, i) => {
    const p = paths[+i];
    return '<code class="pathcode"><span class="plink" data-path="' + p + '">' + p + '</span></code>';
  });
  // 5) 列表符规范化
  html = html.replace(/^(\s*)[-•*]\s+/gm, '$1· ');
  return html;
}

function chatAppend(cls, text) {
  const box = $("#chat-msgs");
  const hint = box.querySelector(".chat-hint");
  if (hint) hint.remove();
  const el = document.createElement("div");
  el.className = "bubble " + cls;
  if (cls.indexOf("ai") === 0 && cls.indexOf("err") === -1) {
    el.innerHTML = renderAIReply(text);
  } else {
    el.textContent = text;
  }
  // 每条提问/回答右上角挂「复制」：不依赖选中文字，鼠标移上去才显形
  if (/^(user|ai)/.test(cls) && cls.indexOf("typing") === -1) {
    const btn = document.createElement("button");
    btn.className = "bubcopy";
    btn.type = "button";
    btn.textContent = "复制";
    btn.title = "复制这条内容";
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const ok = await copyText(text);
      toast(ok ? "已复制这条内容" : "复制失败，请手动选中文字后按 Ctrl+C");
    });
    el.appendChild(btn);
  }
  box.appendChild(el);
  box.scrollTop = box.scrollHeight;
  return el;
}

// 写剪贴板：优先 Clipboard API（http://127.0.0.1 属安全上下文），失败退回 execCommand
async function copyText(s) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(s);
      return true;
    }
  } catch (e) {}
  try {
    const ta = document.createElement("textarea");
    ta.value = s;
    ta.style.cssText = "position:fixed;left:-9999px;top:0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch (e) { return false; }
}

function updateChatMeta() {
  const chars = chat.msgs.reduce((a, m) => a + (m.content || "").length, 0);
  $("#chat-meta").textContent = chat.msgs.length
    ? `${chat.msgs.length} 条 · ~${Math.max(1, Math.round(chars / 4 / 100) / 10)}k tok`
    : "";
}

function setChatBusy(b) {
  $("#chat-send").disabled = b;
}

function refreshChatModelSelect() {
  updateChatIcons();      // 模型名体现在图标 tooltip 上，菜单数据在 state.aiModels
}

function toggleChat(on) {
  if (on === undefined) on = $("#aichat").classList.contains("hidden");
  $("#aichat").classList.toggle("hidden", !on);
  $("#btn-chat").classList.toggle("active", on);
  if (on) refreshChatModelSelect();
}

async function chatSend() {
  const ta = $("#chat-text");
  const text = ta.value.trim();
  if (!text || chat.busy) return;
  if (!state.aiReady) return toast("先在 工具 → AI 模型 里配置模型");
  ta.value = "";
  ta.style.height = "auto";
  chat.msgs.push({ role: "user", content: text });
  chatAppend("user", text);
  chat.log.push({ role: "user", text, ts: Date.now() });
  chat.busy = true;
  setChatBusy(true);
  const typing = chatAppend("typing", "正在思考…");
  try {
    const r = await jpost("/api/ai/agent", {
      messages: chat.msgs.slice(-16),
      thinking: chat.think,
      allow_tools: true,          // 完全访问为唯一模式（按用户要求去除只读）
      context: chatContext(),
    }, 180000);                   // 180 秒超时（多步工具调用可能较慢）
    typing.remove();
    (r.steps || []).forEach((s) => {
      const a = s.args || {};
      const line = `🔧 ${s.tool}${a.q ? "：" + a.q : a.path ? "：" + a.path : ""} → ${(s.summary || "").split("\n")[0].slice(0, 80)}`;
      chatAppend("tool", line);
      chat.log.push({ role: "tool", text: line, tool: s.tool, args: a, summary: s.summary || "", ts: Date.now() });
    });
    // 主视图同步（从严 → 只响应明确的主操作，避免 AI 劫持用户筛选）：
    // - search_files：只在对话栏展示，不写搜索框、不导航（用户可点工具条里的"打开"按钮才跳转）
    // - open_reveal / move / delete：用户明确要求的位置操作，才切换主视图
    const lastStep = (r.steps || [])[r.steps.length - 1];
    try {
      if (lastStep && lastStep.tool === "open_reveal" && (lastStep.args || {}).path) {
        const dir = require_dir(lastStep.args.path);
        navigate({ mode: "folder", path: dir, label: dir });
      } else if (lastStep && (lastStep.tool === "move_files" || lastStep.tool === "delete_files")) {
        refreshAfterChange();
      }
    } catch (e) {}
    chat.msgs.push({ role: "assistant", content: r.reply });
    chatAppend("ai", r.reply);
    chat.log.push({ role: "assistant", text: r.reply, ts: Date.now() });
  } catch (ex) {
    typing.remove();
    const msg = String(ex && ex.message || ex);
    let friendly = msg;
    if (/abort|timeout|10060|fetch failed|Failed to fetch/i.test(msg)) {
      friendly = "模型服务响应超时或连接失败——请确认你本地的模型服务（如 127.0.0.1:8788）正在运行，然后重发一次。\n" +
                 "（本次查询历史已保留，直接重发即可继续）";
    }
    chatAppend("ai err", "⚠️ " + friendly);
    chat.log.push({ role: "error", text: friendly, ts: Date.now() });
  }
  chat.busy = false;
  setChatBusy(false);
  updateChatMeta();
}

function chatClear() {
  chat.msgs = [];
  chat.log = [];
  const box = $("#chat-msgs");
  box.innerHTML = '<div class="chat-hint">跟我说话就能找文件、做整理。试试：「找最大的 10 个视频」「最近 7 天的截图有哪些」「把 D 盘下载里的重复图删掉」<br>开启「允许电脑操作」后我可以直接执行搜索、定位、移动和删除。</div>';
  updateChatMeta();
}

/* ---------------- 对话导出（Markdown） ---------------- */
function fmtTs(ts) {
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

// 把整段对话（含每次工具调用的参数与结果）拼成 Markdown
function buildChatMD() {
  const ai = (state.settings && state.settings.ai) || {};
  const out = ["# 资料管家 · AI 助手对话记录", ""];
  out.push("| 项目 | 内容 |", "| --- | --- |");
  out.push(`| 导出时间 | ${fmtTs(Date.now())} |`);
  out.push(`| 应用版本 | ${state.appVersion || "-"} |`);
  out.push(`| 模型 | ${ai.model || "未配置"} |`);
  out.push(`| 记录条数 | ${chat.log.length} |`);
  out.push("");
  const roleName = { user: "🧑 我", assistant: "🤖 AI 助手", tool: "🔧 工具调用", error: "⚠️ 出错" };
  chat.log.forEach((m) => {
    out.push("---", "", `## ${roleName[m.role] || m.role}　\`${fmtTs(m.ts)}\``, "");
    if (m.role === "tool" && m.tool && m.tool !== "export") {
      out.push(`**工具**：\`${m.tool}\``, "");
      out.push("**参数**：", "", "```json", JSON.stringify(m.args || {}, null, 2), "```", "");
      out.push("**结果**：", "", "```text", (m.summary || "").trim(), "```", "");
    } else {
      out.push((m.text || "").trim(), "");
    }
  });
  out.push("---", "", "> 由资料管家 MediaHub 导出");
  return out.join("\n");
}

// 导出结果条：展示落盘路径 + 可点「在资源管理器中定位」
function showExportResult(path, chars) {
  const box = $("#chat-msgs");
  const hint = box.querySelector(".chat-hint");
  if (hint) hint.remove();
  const el = document.createElement("div");
  el.className = "bubble export";
  el.innerHTML = `📄 已导出对话记录：${chat.log.length} 条 / ${chars} 字符<br>` +
    `<code class="pathcode"><span class="chat-openfolder" data-reveal="${esc(path)}">${esc(path)}</span></code><br>` +
    `点上面的路径可在资源管理器中定位`;
  box.appendChild(el);
  box.scrollTop = box.scrollHeight;
  chat.log.push({ role: "tool", tool: "export", text: "已导出对话记录：" + path, args: {}, summary: path, ts: Date.now() });
  updateChatMeta();
}

async function chatExport() {
  if (!chat.log.length) return toast("还没有对话内容可以导出");
  const md = buildChatMD();
  const stamp = fmtTs(Date.now()).replace(/[^0-9]/g, "").slice(0, 14);
  const filename = `资料管家-AI对话-${stamp}.md`;
  try {
    const r = await jpost("/api/chat/export", { markdown: md, filename });
    showExportResult(r.path, md.length);
    toast("已导出 Markdown：" + r.path);
  } catch (ex) {
    // 服务端写盘失败时退回浏览器下载，至少别让内容丢了
    try {
      const url = URL.createObjectURL(new Blob([md], { type: "text/markdown;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast("已通过浏览器下载导出");
    } catch (e2) {
      toast("导出失败：" + (ex && ex.message || ex));
    }
  }
}

/* ---------------- 排序菜单 / 搜索 / 布局 ---------------- */
function buildSortMenu() {
  const m = $("#sortmenu");
  const items = [
    ["mtime", "修改日期（默认）"], ["ctime", "创建日期"], ["size", "大小"], ["name", "名称"],
  ];
  m.innerHTML = items.map(([k, l]) =>
    `<div class="mi" data-k="${k}"><span class="ck">${state.sort === k && !state.view._sort ? "✓" : ""}</span>${l}</div>`).join("")
    + '<div class="msep"></div>'
    + `<div class="mi" data-o="asc"><span class="ck">${state.order === "asc" ? "✓" : ""}</span>升序</div>`
    + `<div class="mi" data-o="desc"><span class="ck">${state.order === "desc" ? "✓" : ""}</span>降序</div>`;
  m.querySelectorAll(".mi").forEach((el) => el.addEventListener("click", () => {
    if (el.dataset.k) state.sort = el.dataset.k;
    if (el.dataset.o) state.order = el.dataset.o;
    m.classList.add("hidden");
    load();
  }));
}

const doSearch = debounce(() => {
  state.q = $("#search").value.trim();
  if (state.view.mode === "home" && state.q)
    state.view = { mode: "all", label: `搜索 “${state.q}”` };
  load();
}, 350);

/* ---------------- 状态轮询（实时） ---------------- */
let pollTimer = null;
async function pollStatus() {
  pollFeatures();
  try {
    const s = await api("/api/status");
    const was = state.scanning;
    state.scanning = s.scanning;
    state.progress = s.progress;
    $("#scanpill").classList.toggle("hidden", !s.scanning);
    $("#progress-bar").classList.toggle("indet", s.scanning);
    if (s.scanning) {
      $("#scanpill-text").textContent =
        `正在扫描 ${(s.progress.drives || []).join(" ")} · 已发现 ${(s.progress.files || 0).toLocaleString()} 个文件`;
      $("#progress-bar").style.width = "100%";
    } else {
      $("#progress-bar").style.width = s.count ? "100%" : "0%";
    }
    updateScanbox();
    if (was && !s.scanning) {
      toast(`扫描完成，共 ${s.count.toLocaleString()} 个媒体文件`);
      await refreshOverview();
      buildSidebar();
      load();
    }
    // 扫描期间只更新进度显示，不重建侧栏/视图（避免交互被轮询打断）
  } catch (e) { /* 服务器未就绪 */ }
}

async function refreshOverview() {
  try {
    state.overview = await api("/api/overview");
  } catch (e) {}
  try {
    const st = await api("/api/settings");
    state.settings = st.settings;
    const ai = (st.settings && st.settings.ai) || {};
    state.aiReady = !!(ai.base_url && ai.model);
    if (Array.isArray(ai.available_models) && ai.available_models.length)
      state.aiModels = ai.available_models;      // 恢复持久化的模型列表
  } catch (e) {}
}

/* ---------------- 状态栏 ---------------- */
// 快捷筛选 chips：把生效中的筛选显示成一排可点掉的小标签；右侧「⋯ 标记」是收录白名单
function renderChips() {
  const box = $("#chips");
  if (!box) return;
  const f = state.filters;
  const ops = state.ops || {};
  const chips = [];
  if (f.tier === "clean") chips.push(["不含应用数据", "tier"]);
  else if (f.tier === "mine") chips.push(["仅我的素材", "tier"]);
  else if (f.tier === "app") chips.push(["仅应用数据", "tier"]);
  else if (f.tier === "other") chips.push(["仅待定/下载", "tier"]);
  if (f.src) chips.push(["来源：" + f.src, "src"]);
  if (f.jmin) chips.push([f.jmin >= JUNK_HIGH ? "垃圾雷达（高置信）" : "疑似垃圾", "jmin"]);
  if (f.ext) chips.push(["格式：" + f.ext, "ext"]);
  if (f.size) chips.push(["大小筛选", "size"]);
  if (f.date) chips.push(["日期筛选", "date"]);
  if (state.q) chips.push(["搜索：" + state.q, "q"]);
  box.classList.remove("hidden");
  box.innerHTML =
    (chips.length
      ? chips.map(([label, kind]) => `<span class="chip on" data-kind="${kind}">${esc(label)}<i class="x">✕</i></span>`).join("")
      : '<span class="chip hint">按「来源」把 App 数据摘出去，用「垃圾雷达」捞出垃圾</span>')
    + '<span class="chip preset" data-preset="mine">只看我的素材</span>'
    + '<span class="chip preset" data-preset="junk">垃圾雷达</span>'
    + '<span class="chip preset" data-preset="app">只看应用数据</span>'
    + (ops.can_undo
      ? `<span class="chip undo" data-undo="1" title="把上一步文件操作退回去">↶ 撤销：${esc(ops.last.label || ops.last.kind)}</span>`
      : '')
    + '<span class="chip mark" id="chip-mark" title="收录白名单：手动指定这个目录属于哪一层">⋯ 标记</span>';
}

function bindChips() {
  const box = $("#chips");
  if (!box || box.dataset.bound === "1") return;
  box.dataset.bound = "1";
  box.addEventListener("click", (e) => {
    const on = e.target.closest(".chip.on");
    if (on) {
      const k = on.dataset.kind;
      if (k === "tier") state.filters.tier = "";
      else if (k === "src") state.filters.src = "";
      else if (k === "jmin") state.filters.jmin = 0;
      else if (k === "q") { state.q = ""; const si = $("#search"); if (si) si.value = ""; }
      else if (k === "ext" || k === "size" || k === "date") state.filters[k] = "";
      return navigate({ mode: "filtered", label: "筛选结果" });
    }
    const p = e.target.closest(".chip.preset");
    if (p) {
      const v = p.dataset.preset;
      if (v === "mine") Object.assign(state.filters, { tier: "mine", src: "", jmin: 0 });
      if (v === "junk") Object.assign(state.filters, { tier: "", src: "", jmin: JUNK_HIGH });
      if (v === "app") Object.assign(state.filters, { tier: "app", src: "", jmin: 0 });
      return navigate({ mode: "filtered", label: p.textContent.trim() });
    }
    if (e.target.closest(".chip.undo")) return undoLastOp();
    if (e.target.closest(".chip.mark")) return openMarkMenu(e.target.closest(".chip.mark"));
  });
}

function currentDirForMark() {
  const v = state.view;
  if (v.mode === "folder" && v.path) return v.path;
  const first = state.flat[0] || selPaths()[0];
  return first ? require_dir(first.path) : "";
}

// 收录白名单：把目录标成「我的素材 / 应用数据」，或加进永不判垃圾名单
function openMarkMenu(btn) {
  const dir = currentDirForMark();
  if (!dir) return toast("先进入一个文件夹，或选中一个文件");
  showChatMenu(btn, [
    { v: "mine", label: "标记为「我的素材」" },
    { v: "app", label: "标记为「应用数据」" },
    { v: "auto", label: "恢复自动判定" },
    { v: "keep", label: "这个目录永不判垃圾" },
    { v: "unkeep", label: "取消「永不判垃圾」" },
  ], async (v) => {
    try {
      const r = await jpost("/api/source/mark", { path: dir, action: v });
      toast(`已更新 ${r.changed} 个文件的来源判定`);
      state.filters.jmin = 0;
      await refreshOverview();
      buildSidebar();
      load();
    } catch (ex) {
      toast("操作失败：" + (ex && ex.message || ex));
    }
  });
}

/* 特征扫描：读拍摄信息与感知哈希。零费用、增量、可停可续 */
let _featLast = 0;

async function pollFeatures() {
  if (Date.now() - _featLast < 4000) return;
  _featLast = Date.now();
  try {
    state.feat = await api("/api/features/progress");
    updateFeatBox();
  } catch (e) {}
}

function updateFeatBox() {
  const f = state.feat || {};
  const cnt = $("#feat-cnt");
  const note = $("#feat-note");
  if (!cnt) return;
  const stored = f.stored || 0;
  if (f.running) {
    cnt.textContent = `${(f.done || 0).toLocaleString()}/${(f.total || 0).toLocaleString()}`;
    cnt.style.color = "var(--accent)";
    if (note) note.textContent = "正在扫描…点一下可停止（下次接着跑）";
    return;
  }
  cnt.style.color = "";
  const pending = f.pending;
  cnt.textContent = pending ? `待补 ${pending.toLocaleString()}` : "";
  if (note) {
    note.textContent = pending
      ? `已算 ${stored.toLocaleString()} 张，点一下开始补全`
      : `已算 ${stored.toLocaleString()} 张，已是最新`;
  }
}

function openFeatMenu(btn) {
  const f = state.feat || {};
  if (f.running) {
    return showChatMenu(btn, [{ v: "stop", label: "停止扫描（下次接着跑）" }], async () => {
      await jpost("/api/features/scan", { stop: true });
      toast("已请求停止，正在保存进度…");
      setTimeout(pollFeatures, 800);
    });
  }
  const pending = f.pending || 0;
  if (!pending) return toast("特征已经是最新的，无需补全");
  showChatMenu(btn, [
    { v: "500", label: "先试 500 张（约半分钟，零费用）" },
    { v: "all", label: `补全全部（${pending.toLocaleString()} 张，可随时停）` },
  ], async (v) => {
    await jpost("/api/features/scan", { limit: v === "500" ? 500 : 0, threads: 4 });
    toast(v === "500" ? "已开始扫描 500 张" : "已开始补全全部照片");
    _featLast = 0;
    setTimeout(pollFeatures, 600);
  });
}

/* 智能相册：把当前整套筛选条件存下来 / 套回去 */
function currentViewPayload() {
  return {
    label: state.view.label || "",
    filters: JSON.parse(JSON.stringify(state.filters)),
    q: state.q || "",
    sort: state.sort, order: state.order,
  };
}

function applyView(v) {
  const d = v.view || {};
  state.filters = Object.assign(
    { type: "", ext: "", size: "", date: "", time: "mtime", tier: "clean", src: "", jmin: 0 },
    d.filters || {});
  state.q = d.q || "";
  const si = $("#search");
  if (si) si.value = state.q;
  if (d.sort) state.sort = d.sort;
  if (d.order) state.order = d.order;
  state.viewNaming = false;
  navigate({ mode: "filtered", label: v.name });
  toast("已套用相册：" + v.name);
}

/* 操作撤销：移动/重命名搬回原位，复制把副本送进回收站 */
async function pollOps() {
  try {
    state.ops = await api("/api/ops");
    renderChips();
  } catch (e) {}
}

async function undoLastOp() {
  const ops = state.ops || {};
  if (!ops.can_undo) return toast("没有可撤销的操作");
  const last = ops.last || {};
  const what = last.kind === "copy" ? "把刚才复制的副本送进回收站" : "把刚才的改动搬回原位";
  if (!confirm(`撤销上一步「${last.label || last.kind}」（${last.count || 0} 项）？\n会${what}。`)) return;
  try {
    const r = await jpost("/api/ops/undo", {});
    toast(`已撤销 ${r.done} 项` + ((r.errors || []).length ? `，${r.errors.length} 项失败` : ""));
    refreshAfterChange();
    _opsLast = 0;
    pollOps();
  } catch (ex) {
    toast("撤销失败：" + (ex && ex.message || ex));
  }
}

let _opsLast = 0;

function updateStatusbar() {
  renderChips();
  const el = $("#status-text");
  const bits = [];
  if (state.total) bits.push(`共 <b>${state.total.toLocaleString()}</b> 个项目`);
  if (state.sel.size) bits.push(`已选择 <b>${state.sel.size}</b> 个`);
  if (state.clip.action) bits.push(`剪贴板：${state.clip.action === "copy" ? "复制" : "剪切"} <b>${state.clip.count}</b> 项`);
  el.innerHTML = bits.join(" · ") || "就绪";
  $("#btn-paste").disabled = !state.clip.action;
  $("#btn-rename").disabled = state.sel.size !== 1;
  $("#btn-copy").disabled = $("#btn-cut").disabled = $("#btn-del").disabled = !state.sel.size;
  $("#btn-selectall").disabled = $("#btn-invert").disabled = !state.total;
}

/* ---------------- 初始化 ---------------- */
/* 原生窗口控制（pywebview 壳；浏览器模式下静默无操作） */
/* 原生窗口控制：Electron 桌面壳优先，pywebview 兼容，浏览器模式下静默提示 */
function shellCall(m) {
  if (window.desktop) {
    window.desktop.win(m === "close_window" ? "close" : m === "min_window" ? "min" : "max");
    return true;
  }
  try {
    const api = window.pywebview && window.pywebview.api;
    if (api && api[m]) { api[m](); return true; }
  } catch (e) {}
  if (m === "close_window")
    toast("当前是浏览器模式：直接关闭标签页即可；桌面版请用安装的「资料管家」");
  return false;
}

function initIcons() {
  $("#btn-back").innerHTML = I.chevL;
  $("#btn-fwd").innerHTML = I.chevR;
  $("#btn-sort").innerHTML = I.sort;
  $("#btn-refresh").innerHTML = I.refresh;
  $("#searchicon").innerHTML = I.search;
  $("#lay-grid").innerHTML = I.grid;
  $("#lay-list").innerHTML = I.list;
  $("#btn-copy").innerHTML = I.copy + "复制";
  $("#btn-cut").innerHTML = I.cut + "剪切";
  $("#btn-paste").innerHTML = I.paste + "粘贴";
  $("#btn-rename").innerHTML = I.rename + "重命名";
  $("#btn-del").innerHTML = I.trash + "删除";
  $("#btn-import").innerHTML = I.imp + "导入";
  $("#btn-chat").innerHTML = I.ai;
  $("#btn-chat").classList.add("active");
  updateChatIcons();
  // 红绿灯 = 真实窗口控制（仅桌面壳内生效）
  $(".tl.red").addEventListener("click", () => shellCall("close_window"));
  $(".tl.yellow").addEventListener("click", () => shellCall("min_window"));
  $(".tl.green").addEventListener("click", () => shellCall("toggle_max_window"));

  $("#ql-prev").innerHTML = I.chevL;
  $("#ql-next").innerHTML = I.chevR;
}

function setLayout(mode) {
  state.layout = mode;
  $("#lay-grid").classList.toggle("active", mode === "grid");
  $("#lay-list").classList.toggle("active", mode === "list");
  load();
}

function bindGlobal() {
  // 侧栏点击用事件委托：扫描期间重建 DOM 也不会丢点击
  $("#sidebar").addEventListener("click", (e) => {
    const el = e.target.closest(".sb-item");
    if (!el) return;
    const mode = el.dataset.mode;
    // 没有 data-mode 的行（来源明细 .srow、垃圾雷达 .jrow、相册 .vrow、存相册 .vadd）
    // 都有各自的点击处理器，这里必须放行出去。以前会把它们当成 mode=undefined
    // 再导航一次：来源筛选的视图被覆盖（view.mode 变成 undefined），
    // 并且 highlightSidebar 会把所有这些行一起点亮。
    if (!mode) return;
    if (mode === "ai") return openAIModal();
    if (mode === "setup") return openSetupModal(false);
    if (mode === "folder")
      navigate({ mode: "folder", path: el.dataset.path, label: el.dataset.path });
    else
      navigate({ mode, key: el.dataset.key || "", label: el.dataset.label || el.dataset.key || "" });
  });
  $("#btn-back").addEventListener("click", goBack);
  $("#btn-fwd").addEventListener("click", goFwd);
  $("#btn-refresh").addEventListener("click", () => { refreshOverview().then(buildSidebar); load(); });
  $("#btn-sort").addEventListener("click", (e) => {
    e.stopPropagation();
    buildSortMenu();
    $("#sortmenu").classList.toggle("hidden");
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#sortmenu,#btn-sort")) $("#sortmenu").classList.add("hidden");
    if (!e.target.closest("#chat-menu,#chat-perm,#chat-think,#chat-model-btn")) $("#chat-menu").classList.add("hidden");
  });
  $("#lay-grid").addEventListener("click", () => setLayout("grid"));
  $("#lay-list").addEventListener("click", () => setLayout("list"));
  $("#search").addEventListener("input", doSearch);
  $("#btn-copy").addEventListener("click", () => doClip("copy"));
  $("#btn-cut").addEventListener("click", () => doClip("cut"));
  $("#btn-paste").addEventListener("click", doPaste);
  $("#btn-del").addEventListener("click", doDelete);
  $("#btn-rename").addEventListener("click", openRename);
  $("#btn-import").addEventListener("click", () => $("#import-input").click());
  $("#import-input").addEventListener("change", (e) => {
    if (e.target.files && e.target.files.length) stageFiles(e.target.files);
    e.target.value = "";
  });
  // 重命名弹窗
  $("#rename-ok").addEventListener("click", doRename);
  $("#rename-cancel").addEventListener("click", closeRename);
  $("#rename-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") doRename();
  });
  // 导入向导
  ["#im-category", "#im-lib", "#im-drive", "#im-bydate"].forEach((s) => {
    $(s).addEventListener("input", updateImpPath);
    $(s).addEventListener("change", updateImpPath);
  });
  const imTargetSel = $("#im-target");
  if (imTargetSel) imTargetSel.addEventListener("change", updateImpPath);
  $("#im-ok").addEventListener("click", doImport);
  $("#im-cancel").addEventListener("click", cancelImport);
  $("#su-ok").addEventListener("click", saveSetup);
  // AI 助手对话
  $("#chat-send").addEventListener("click", chatSend);
  $("#chat-text").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); chatSend(); }
  });
  $("#chat-text").addEventListener("input", (e) => {
    e.target.style.height = "auto";
    e.target.style.height = Math.min(e.target.scrollHeight, 150) + "px";
  });
  $("#chat-clear").addEventListener("click", chatClear);
  $("#chat-export").addEventListener("click", chatExport);
  $("#btn-selectall").addEventListener("click", selectAllMatching);
  $("#btn-invert").addEventListener("click", invertSel);
  $("#chat-attach").addEventListener("click", () => $("#import-input").click());
  $("#chat-think").addEventListener("click", (e) => {
    e.stopPropagation();
    showChatMenu(e.currentTarget, [
      { v: "off", label: "思考：关", check: chat.think === "off" },
      { v: "on", label: "思考：开（先推理再回答）", check: chat.think === "on" },
      { v: "deep", label: "思考：深（拆解+规划+核对）", check: chat.think === "deep" },
    ], (v) => { chat.think = v; updateChatIcons(); });
  });
  $("#chat-model-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    const list = state.aiModels || [];
    if (!list.length) return openAIModal();
    const cur = (state.settings && state.settings.ai && state.settings.ai.model) || "";
    showChatMenu(e.currentTarget, list.map((m) => ({ v: m, label: m, check: m === cur })),
      async (m) => {
        await jpost("/api/settings", { ai: { model: m } });
        if (state.settings && state.settings.ai) state.settings.ai.model = m;
        state.aiReady = true;
        updateChatIcons();
        buildSidebar();
        toast("已切换模型：" + m);
      });
  });
  $("#btn-chat").addEventListener("click", () => toggleChat());
  bindChips();
  pollFeatures();
  pollOps();
  bindUpdBox();
  pollUpdateOnBoot();
  $("#chat-close").addEventListener("click", () => toggleChat(false));
  $("#chat-msgs").addEventListener("click", (e) => {
    const rv = e.target.closest("[data-reveal]");
    if (rv) {
      jpost("/api/reveal", { path: rv.dataset.reveal })
        .then(() => toast("已在资源管理器中定位"))
        .catch((ex) => toast("打开失败：" + (ex && ex.message || ex)));
      return;
    }
    const pl = e.target.closest(".plink");
    if (!pl) return;
    goPath(pl.dataset.path);      // 目录进目录、文件进父目录并选中、不存在就明说
  });
  $("#im-ai").innerHTML = I.ai + "AI 识别";
  $("#im-ai").addEventListener("click", aiSuggest);
  // AI 模型配置弹窗
  $("#ai-protocol").addEventListener("change", aiToggleCustom);
  $("#ai-fetch").addEventListener("click", aiFetchModels);
  $("#ai-save").addEventListener("click", aiSave);
  $("#ai-cancel").addEventListener("click", () => $("#ai-modal").classList.add("hidden"));
  $("#ai-pick").addEventListener("click", (e) => {
    e.stopPropagation();
    toggleAiMenu();
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#ai-model-menu,#ai-pick")) $("#ai-model-menu").classList.add("hidden");
  });
  // 从资源管理器拖文件进来
  document.addEventListener("dragover", (e) => {
    const types = [...((e.dataTransfer && e.dataTransfer.types) || [])];
    if (!types.includes("Files") || types.includes("text/mh-ids")) return;
    e.preventDefault();
    $("#import-overlay").classList.remove("hidden");
  });
  document.addEventListener("dragleave", (e) => {
    if (!e.relatedTarget) $("#import-overlay").classList.add("hidden");
  });
  document.addEventListener("drop", (e) => {
    $("#import-overlay").classList.add("hidden");
    const types = [...((e.dataTransfer && e.dataTransfer.types) || [])];
    if (types.includes("text/mh-ids")) return;
    if (types.includes("Files")) {
      e.preventDefault();
      if (e.dataTransfer.files && e.dataTransfer.files.length) stageFiles(e.dataTransfer.files);
      return;
    }
    if (types.includes("text/uri-list")) {      // 从网页拖图片进来
      e.preventDefault();
      const urls = extractDropUrls(e.dataTransfer);
      if (urls.length) importUrls(urls);
    }
  });
  $("#ql-close").addEventListener("click", closeQL);
  $("#quicklook").addEventListener("click", (e) => { if (e.target.id === "quicklook") closeQL(); });
  $("#ql-prev").addEventListener("click", () => qlNav(-1));
  $("#ql-next").addEventListener("click", () => qlNav(1));
  $("#btn-more").addEventListener("click", loadMore);
  $("#sentinel").addEventListener("click", loadMore);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (ql.open) return closeQL();
      if (!$("#rename-modal").classList.contains("hidden")) return closeRename();
      if (!$("#ai-modal").classList.contains("hidden")) return $("#ai-modal").classList.add("hidden");
      if (!$("#import-modal").classList.contains("hidden") && !imp.importing) return cancelImport();
      $("#sortmenu").classList.add("hidden");
      return clearSel();
    }
    if (e.key === "F2" && state.sel.size === 1) { e.preventDefault(); openRename(); }
    if (e.target.closest("input,textarea")) {
      if (e.target.id === "search" && e.key === "Enter") e.target.blur();
      return;                      // 输入框内不打断输入（聊天框/搜索框的 Ctrl+C/V 属正常编辑）
    }
    const ctrl = e.ctrlKey || e.metaKey;
    // 有文字被选中、或焦点在 AI 对话栏里时，把 Ctrl+C / X / A / V 交还浏览器原生行为。
    // 否则「复制」会被下面的 doClip 抢走并 preventDefault —— 这正是复制不了 AI 回答的原因。
    const tsel = window.getSelection();
    const hasText = !!(tsel && !tsel.isCollapsed && String(tsel).trim());
    if (ctrl && (hasText || (e.target.closest && e.target.closest("#aichat")))) return;
    if (ql.open) {
      if (e.key === "ArrowLeft") qlNav(-1);
      if (e.key === "ArrowRight") qlNav(1);
      if (e.key === " ") { e.preventDefault(); const v = $("#ql-stage video"); if (v) v.paused ? v.play().catch(() => {}) : v.pause(); }
      return;
    }
    if (ctrl && e.key.toLowerCase() === "c") { e.preventDefault(); doClip("copy"); }
    else if (ctrl && e.key.toLowerCase() === "x") { e.preventDefault(); doClip("cut"); }
    else if (ctrl && e.key.toLowerCase() === "v") { e.preventDefault(); doPaste(); }
    else if (ctrl && e.key.toLowerCase() === "a") { e.preventDefault(); selectAll(); }
    else if (ctrl && e.key.toLowerCase() === "f") { e.preventDefault(); $("#search").focus(); }
    else if (e.key === "Delete") { doDelete(); }
    else if (e.key === "Enter" && state.sel.size) { const i = state.flat.findIndex((it) => state.sel.has(it.id)); if (i >= 0) openQL(state.flat, i); }
    else if (e.key === "F5") { e.preventDefault(); load(); }
  });
}

async function loadMore() {
  const v = state.view;
  if (v.mode === "folder" || v.mode === "home") return;
  if (state.loaded >= state.total) return;
  $("#btn-more").textContent = "加载中…";
  try { await loadItems(v, state.loaded); }
  finally { $("#btn-more").textContent = "加载更多"; }
}

async function main() {
  // 桌面壳（Electron / pywebview）内：铺满窗口，去掉页面级壁纸外框
  if (window.desktop || window.pywebview) document.body.classList.add("native");
  initIcons();
  bindGlobal();
  await refreshOverview();
  // 先取版本号（快），侧栏首次渲染即可显示版本
  try {
    const _st = await api("/api/update/check");
    state.appVersion = _st.current || "";
    state.updateInfo = _st;
  } catch (e) {}
  buildSidebar();
  checkUpdate();               // 后台核对（有新版时黄点+提示）
  refreshChatModelSelect();
  updateChatIcons();
  navigate({ mode: "home", label: "主页" });
  pollStatus();
  pollTimer = setInterval(pollStatus, 1600);
  if (state.settings && !state.settings.initialized) openSetupModal(true);
  setInterval(() => {   // 文件夹视图 20 秒静默刷新（实时）
    if (state.view.mode === "folder" && !document.hidden && !state.sel.size && !ql.open)
      loadFolder(state.path, 1).catch(() => {});
  }, 20000);
}

main();
