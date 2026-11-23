/**
 * 反爬站点商品抓取 —— agent browser（gstack browse，headless Chromium）+ 真实 Chrome UA。
 *
 * 目前覆盖两类站点（同一套浏览器编排，各自的提取脚本）：
 *
 * 1) TikTok Shop（shop.tiktok.com）：
 *    WAF 拦无头 UA（"HeadlessChrome" 标记）→ 真实 Chrome UA 即可放行。
 *    图片全部取自页面权威数据块 `__MODERN_ROUTER_DATA__`（SSR hydration JSON）：
 *      - 画廊图（gallery[0] 即 og:image 主图）： product_info.images[].url_list[0]
 *      - 详情长图：                              product_info.desc_blocks 中 type==="image" 的块
 *      - SKU 变体图（带规格名）：                product_info.sale_props[].sale_prop_values[].image
 *    严格要求只收「当前商品」的图片：product_info.product_id 必须与 URL 尾部商品 ID 一致。
 *
 * 2) 1688（detail.1688.com / m.1688.com 的 /offer/<id>.html）：
 *    阿里 bixi 系统按 IP 拦截（cloud_ip_bl 云 IP 黑名单）→ 浏览器+UA 无法绕过，
 *    仅在中国大陆网络出口下可用（本模块不解决 IP 问题，只负责抓取与明确报错）。
 *    图片取自页面权威数据块 window.__INITIAL_DATA__ 中当前 offer 的子树，
 *    按字段路径分类 gallery/detail/sku；og:image 作为主图锚点排第一。
 *
 * 运行约束（gstack browse 的行为，已在实现中适配）：
 *   - root 环境需 CONTAINER=1 让 Chromium 自动加 --no-sandbox；
 *   - browse server 在父 CLI 进程退出 15s 后自杀 → 所有命令通过单次 `browse chain`
 *     在同一个 CLI 进程里连跑（chain 期间父进程存活，会话状态不丢）；
 *   - download 的落盘路径必须在 /tmp 或 server cwd 之下 → 先下到临时目录，
 *     由调用方（route）搬到项目数据目录并按真实文件头修正扩展名。
 */

import { execFile } from "child_process";
import { access, constants as fsConstants, mkdir, mkdtemp, readFile, rm, writeFile } from "fs/promises";
import { existsSync } from "fs";
import { homedir, tmpdir } from "os";
import { join } from "path";

/** 真实 Chrome UA —— 通过 TikTok WAF 的关键（默认 headless UA 会被识别并弹滑块验证码） */
export const REAL_CHROME_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36";

/** 单商品图片总量上限（防御性：正常商品 gallery+detail+sku 合计 20~40 张） */
export const MAX_TIKTOK_IMAGES = 60;

/** TikTok 图片 CDN 域名白名单（download 走浏览器网络栈，不做 ssrf-guard 逐跳校验，这里手动把关） */
const ALLOWED_IMAGE_HOST_SUFFIXES = [
  ".ttcdn-us.com",
  ".tiktokcdn-us.com",
  ".tiktokcdn.com",
  ".tiktok.com",
  ".byteoversea.com",
  ".ibyteimg.com",
];

/** 1688 商品图 CDN 域名白名单（阿里系图床） */
const ALLOWED_1688_IMAGE_HOST_SUFFIXES = [".alicdn.com", ".alicdn.net", ".1688.com"];

// ==================== 类型 ====================

/** 页面内提取脚本返回的结构（TikTok 与 1688 提取脚本的统一 JSON 输出） */
export interface TikTokExtracted {
  ok: boolean;
  challenged: boolean;
  /** 拦截类型（仅 1688 使用）：ip_blocked = bixi 云 IP 黑名单；login_required = 登录墙 */
  challengeKind?: string;
  productId: string;
  title: string;
  priceText: string | null;
  description: string | null;
  /** 权威画廊图，第一张即主图（og:image） */
  gallery: string[];
  /** 详情长图 */
  detail: string[];
  /** SKU 变体图 */
  sku: { name: string; url: string }[];
}

/** 下载清单条目：文件名（不含扩展名）、来源 URL、类别 */
export interface TikTokImagePlanItem {
  name: string;
  url: string;
  kind: "gallery" | "detail" | "sku";
}

/** 已下载到临时目录的文件 */
export interface TikTokScrapeFile {
  name: string;
  url: string;
  kind: "gallery" | "detail" | "sku";
  tmpPath: string;
}

export interface TikTokBrowserScrape {
  extracted: TikTokExtracted;
  plan: TikTokImagePlanItem[];
  files: TikTokScrapeFile[];
  /** 临时工作目录（调用方用完负责 rm） */
  workDir: string;
}

/** TikTok/1688 共用的浏览器抓取结果（TikTokBrowserScrape 的语义别名） */
export type BrowserScrape = TikTokBrowserScrape;

/** 本机没有可用的 gstack browse 二进制 */
export class AgentBrowserUnavailableError extends Error {
  constructor(detail: string) {
    super(detail);
    this.name = "AgentBrowserUnavailableError";
  }
}

// ==================== 纯函数（可单测） ====================

/** 是否为 TikTok Shop 商品页链接（走 agent browser 专用通道） */
export function isTikTokShopUrl(url: string): boolean {
  try {
    return new URL(url).hostname === "shop.tiktok.com";
  } catch {
    return false;
  }
}

/** 是否为 1688 商品页链接（detail.1688.com / m.1688.com 的 /offer/<id>.html） */
export function is1688OfferUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return (u.hostname === "detail.1688.com" || u.hostname === "m.1688.com") && /\/offer\/\d+\.html/i.test(u.pathname);
  } catch {
    return false;
  }
}

/** 提取 TikTok CDN 图片 URL 的内容 hash（去重键：同一张图的 resize/crop 变体 hash 相同） */
export function tiktokImageHash(url: string): string {
  return /([0-9a-f]{32})~/.exec(url)?.[1] ?? url;
}

/**
 * 1688（alicdn）图片 URL 的内容 hash：按「域名后缀 + 归一化路径」去重，
 * 折叠常见尺寸/格式变体（xxx.jpg_.webp、xxx.jpg_400x400、xxx.preview 等同图不同形）。
 */
export function ali1688ImageHash(url: string): string {
  try {
    const u = new URL(url);
    let p = u.pathname;
    p = p.replace(/(\.(?:jpe?g|png|webp|gif))(?:_.*)?$/i, "$1"); // 去掉 .jpg_.webp / .jpg_50x50.jpg 等变体尾
    p = p.replace(/\.preview$/i, "");
    return u.hostname.split(".").slice(-3).join(".") + p;
  } catch {
    return url;
  }
}

/** 通用图片内容 hash（TikTok 32 位 hash 优先，否则按 alicdn 归一化路径） */
export function imageContentHash(url: string): string {
  const h = tiktokImageHash(url);
  return h !== url ? h : ali1688ImageHash(url);
}

/** 仅允许 https + TikTok 系 CDN 域名（防 SSRF：不给浏览器喂内网/任意地址） */
export function isAllowedTikTokImageUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    return ALLOWED_IMAGE_HOST_SUFFIXES.some((s) => u.hostname.endsWith(s));
  } catch {
    return false;
  }
}

/** 仅允许 https + 阿里系图床域名（1688 通道的下载白名单） */
export function isAllowedAli1688ImageUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    return ALLOWED_1688_IMAGE_HOST_SUFFIXES.some((s) => u.hostname.endsWith(s));
  } catch {
    return false;
  }
}

/** SKU/规格名 → 文件名 slug（小写、非字母数字折叠为 -、限长） */
export function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
  return slug || "sku";
}

/**
 * 按文件头魔数识别图片真实格式（TikTok CDN 偶尔会以 .webp 之名吐 PNG 数据）。
 * 返回 null 表示无法识别。
 */
export function sniffImageExt(buf: Buffer): string | null {
  if (buf.length >= 12 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "png";
  if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  return null;
}

/** 从 URL 路径推断图片扩展名（sniff 失败时的兜底） */
export function extFromUrl(url: string): string | null {
  try {
    const m = /\.(jpe?g|png|webp|gif|avif)$/i.exec(new URL(url).pathname);
    return m ? m[1].toLowerCase().replace("jpeg", "jpg") : null;
  } catch {
    return null;
  }
}

/**
 * 由提取结果生成有序下载清单：
 *   顺序 = 画廊（主图 og:image 排第一，即 gallery[0]）→ 详情图 → SKU 变体图；
 *   命名 = gallery-01.. / detail-01.. / sku-<slug>（中文名等非拉丁规格用 sku-01.. 序号）；
 *   去重 = 按内容 hash，画廊优先级最高（SKU 图与画廊重复时只保留画廊那份）。
 * 纯函数。
 */
export function buildTikTokImagePlan(extracted: TikTokExtracted): TikTokImagePlanItem[] {
  const seen = new Set<string>();
  const plan: TikTokImagePlanItem[] = [];
  const used = new Set<string>();
  const push = (url: string | undefined, kind: TikTokImagePlanItem["kind"], base: string) => {
    if (!url || plan.length >= MAX_TIKTOK_IMAGES) return;
    if (!/^https?:\/\//i.test(url)) return;
    const h = imageContentHash(url);
    if (seen.has(h)) return;
    seen.add(h);
    let name = base;
    for (let i = 2; used.has(name); i++) name = `${base}-${i}`;
    used.add(name);
    plan.push({ name, url, kind });
  };
  extracted.gallery.forEach((u) => push(u, "gallery", `gallery-${String(plan.length + 1).padStart(2, "0")}`));
  extracted.detail.forEach((u) => push(u, "detail", `detail-${String(plan.filter((p) => p.kind === "detail").length + 1).padStart(2, "0")}`));
  extracted.sku.forEach((s) => {
    const slug = slugify(s.name || "");
    // 中文名等非拉丁规格名无法生成 slug → 按 SKU 序号命名，保证唯一且可读
    const base = slug && slug !== "sku" ? `sku-${slug}` : `sku-${String(plan.filter((p) => p.kind === "sku").length + 1).padStart(2, "0")}`;
    push(s.url, "sku", base);
  });
  return plan;
}

/**
 * 解析 `browse chain` 的输出（形如 `[goto] Navigated...` 的行，每命令一行，
 * eval 的结果因脚本返回字符串而是单行 JSON）。返回命令名 → 结果文本的映射。
 */
export function parseChainOutput(stdout: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of stdout.split("\n")) {
    const m = /^\[(\w[\w-]*)\] (.*)$/.exec(line);
    if (m) map.set(m[1], m[2]);
  }
  return map;
}

// ==================== 页面内提取脚本（在浏览器上下文执行，返回单行 JSON 字符串） ====================

export const TIKTOK_EXTRACT_JS = `(() => {
  const out = { ok: false, challenged: false, productId: '', title: '', priceText: null, description: null, gallery: [], detail: [], sku: [] };
  out.productId = (location.pathname.match(/\\/(\\d+)\\/?$/) || [])[1] || '';
  const el = document.getElementById('__MODERN_ROUTER_DATA__');
  if (!el || !el.textContent) {
    const t = (document.title || '') + ' ' + (document.body ? document.body.innerText.slice(0, 300) : '');
    out.challenged = /security\\s*check|captcha|verify|滑块/i.test(t);
    return JSON.stringify(out);
  }
  let data;
  try { data = JSON.parse(el.textContent); } catch (e) { return JSON.stringify(out); }
  let info = null;
  const walk = (n) => {
    if (info || !n || typeof n !== 'object') return;
    if (n.product_id !== undefined && Array.isArray(n.images)) { info = n; return; }
    if (Array.isArray(n)) { for (let i = 0; i < n.length; i++) walk(n[i]); }
    else { for (const k of Object.keys(n)) walk(n[k]); }
  };
  walk(data);
  if (!info) return JSON.stringify(out);
  if (out.productId && String(info.product_id) !== out.productId) return JSON.stringify(out);
  out.ok = true;
  out.title = String(info.title || info.product_name || '').trim();
  const price = info.price || {};
  out.priceText = price.real_price || (price.min_sku_price ? String(price.currency_symbol || '') + price.min_sku_price : null);
  const ogDesc = document.querySelector('meta[property="og:description"]');
  if (ogDesc && ogDesc.getAttribute('content')) out.description = ogDesc.getAttribute('content');
  else if (Array.isArray(info.desc_blocks)) {
    out.description = info.desc_blocks
      .filter((b) => b && b.type === 'text' && b.text)
      .slice(0, 3)
      .map((b) => b.text)
      .join(' ') || null;
  }
  const http = (u) => typeof u === 'string' && /^https?:\\/\\//.test(u);
  out.gallery = (Array.isArray(info.images) ? info.images : [])
    .map((im) => im && im.url_list ? im.url_list[0] : null)
    .filter(http);
  out.detail = (Array.isArray(info.desc_blocks) ? info.desc_blocks : [])
    .filter((b) => b && b.type === 'image' && b.image && Array.isArray(b.image.url_list))
    .map((b) => b.image.url_list[0])
    .filter(http);
  const skus = [];
  if (Array.isArray(info.sale_props)) {
    for (const prop of info.sale_props) {
      const values = prop && Array.isArray(prop.sale_prop_values) ? prop.sale_prop_values : [];
      for (const v of values) {
        const im = v && v.image && Array.isArray(v.image.url_list) ? v.image.url_list[0] : null;
        if (http(im)) skus.push({ name: String((v && v.prop_value) || (prop && prop.prop_name) || ''), url: im });
      }
    }
  }
  out.sku = skus;
  return JSON.stringify(out);
})()
`;

// ==================== 1688 页面内提取脚本（浏览器上下文执行，返回单行 JSON 字符串） ====================

/**
 * 1688 offer 页提取：权威数据块 window.__INITIAL_DATA__ 中「当前 offer」子树 +
 * og:image 主图锚点。防御式写法（1688 数据结构随版本演进，字段路径以启发式分类）：
 *   - bixi punish（云 IP 黑名单）→ challenged + challengeKind='ip_blocked'
 *   - offer 子树定位：子树内 offerId/offer_id === URL 的 /offer/<id>.html；多候选取图片最多者
 *   - 图片分类：按字段路径含 sku/spec/prop → SKU；detail/desc → 详情；image/pic/zoom → 画廊
 *   - 详情富文本（HTML 字符串里的 <img>）也会被解出
 *   - og:image 归一化后放画廊第一位（主图）
 */
export const ALI1688_EXTRACT_JS = `(() => {
  const out = { ok: false, challenged: false, challengeKind: '', productId: '', title: '', priceText: null, description: null, gallery: [], detail: [], sku: [] };
  out.productId = (location.pathname.match(/offer\\/(\\d+)\\.html/i) || [])[1] || '';

  // ── bixi punish（云 IP 黑名单）：换 UA/加 Cookie 均无效，只有换出口 IP ──
  const bodyText = document.body ? String(document.body.innerText || '').slice(0, 400) : '';
  if (/bixi\\.alicdn\\.com\\/punish/i.test(location.href) || /access\\s*denied/i.test(document.title || '') || /unusual\\s*traffic/i.test(bodyText)) {
    out.challenged = true;
    out.challengeKind = 'ip_blocked';
    return JSON.stringify(out);
  }
  // 登录墙/跳登录
  if (/login|passport\\.1688/i.test(location.href) || /登录/i.test(document.title || '')) {
    out.challenged = true;
    out.challengeKind = 'login_required';
    return JSON.stringify(out);
  }

  // ── og/meta 锚点（跨版本最稳定：og:image 即主图）──
  const meta = (name) => {
    const el = document.querySelector('meta[property="' + name + '"]') || document.querySelector('meta[name="' + name + '"]');
    return el && el.getAttribute('content') ? el.getAttribute('content') : null;
  };
  const ogTitle = meta('og:title');
  const ogImage = meta('og:image');
  const ogDesc = meta('og:description') || meta('description');

  // ── alicdn 图片 URL 归一化（去 query、折叠尺寸/格式变体）──
  const norm = (u) => {
    if (typeof u !== 'string') return null;
    let s = u.trim();
    if (s.startsWith('//')) s = 'https:' + s;
    if (!/^https?:\\/\\//i.test(s)) return null;
    if (!/alicdn\\.(com|net)\\//i.test(s)) return null;
    if (!/\\.(jpe?g|png|webp|gif)($|[_.?])/i.test(s)) return null;
    let p = s.split('?')[0];
    p = p.replace(/(\\.(?:jpe?g|png|webp|gif))(?:_.*)?$/i, '$1');
    p = p.replace(/\\.preview$/i, '');
    return p;
  };
  const normKey = (u) => { const n = norm(u); return n ? n.toLowerCase() : null; };

  // ── 权威数据块：window.__INITIAL_DATA__（历史兜底 window.detailData）──
  let data = null;
  try { data = window.__INITIAL_DATA__ || window.detailData || null; } catch (e) {}
  if (typeof data === 'string') { try { data = JSON.parse(data); } catch (e) { data = null; } }

  // 在数据块里定位当前 offer 的子树（offerId 匹配；多候选取图片最多者，排除推荐位其它 offer）
  let offerNode = null;
  if (data && typeof data === 'object') {
    const candidates = [];
    const seen = new Set();
    const walkFind = (n) => {
      if (!n || typeof n !== 'object' || seen.has(n)) return;
      seen.add(n);
      const id = n.offerId !== undefined ? n.offerId : (n.offer_id !== undefined ? n.offer_id : n.offerID);
      if (id !== undefined && out.productId && String(id) === out.productId) { candidates.push(n); return; }
      if (Array.isArray(n)) { for (const v of n) walkFind(v); }
      else { for (const k of Object.keys(n)) walkFind(n[k]); }
    };
    walkFind(data);
    let best = null, bestCnt = -1;
    const countImgs = (c) => {
      let cnt = 0;
      const scan = (n, ss) => {
        if (!n || typeof n !== 'object' || ss.has(n)) return;
        ss.add(n);
        if (Array.isArray(n)) { for (const v of n) scan(v, ss); return; }
        for (const k of Object.keys(n)) { const v = n[k]; if (typeof v === 'string') { if (normKey(v)) cnt++; } else scan(v, ss); }
      };
      scan(c, new Set());
      return cnt;
    };
    for (const c of candidates) { const cnt = countImgs(c); if (cnt > bestCnt) { best = c; bestCnt = cnt; } }
    offerNode = best;
  }

  // ── 从 offer 子树收集图片（含富文本字符串里的 <img>），按字段路径分类 ──
  const items = []; // { url, path, holder }
  if (offerNode) {
    const seen = new Set();
    const IMG_URL_RE = /(?:https?:)?\\/\\/[^"'\\s\\\\]+alicdn\\.(?:com|net)\\/[^"'\\s\\\\]+?\\.(?:jpe?g|png|webp|gif)(?:_\\w+)?/gi;
    const walk = (n, path, holder) => {
      if (typeof n === 'string') {
        const u = norm(n);
        if (u) { items.push({ url: u, path: path, holder: holder }); return; }
        if (n.length > 200 && /alicdn\\.(com|net)\\//i.test(n)) {
          const ms = n.match(IMG_URL_RE) || [];
          for (const m of ms) { const u2 = norm(m); if (u2) items.push({ url: u2, path: path, holder: holder }); }
        }
        return;
      }
      if (!n || typeof n !== 'object' || seen.has(n)) return;
      seen.add(n);
      if (Array.isArray(n)) {
        n.forEach((v, i) => walk(v, path + '[' + i + ']', v && typeof v === 'object' && !Array.isArray(v) ? v : holder));
      } else {
        for (const k of Object.keys(n)) walk(n[k], path + '.' + k, n);
      }
    };
    walk(offerNode, '$', offerNode);
  }

  const clsOf = (path) => {
    const p = String(path).toLowerCase();
    if (/(sku|spec|prop)/.test(p)) return 'sku';
    if (/(detail|desc)/.test(p)) return 'detail';
    if (/(image|zoom|mainpic|pic|gallery|banner|video.*cover)/.test(p)) return 'gallery';
    return 'extra';
  };
  const skuNameOf = (holder) => {
    if (!holder || typeof holder !== 'object') return '';
    for (const k of ['name', 'value', 'propValue', 'valueName', 'propertyName', 'leafValue', 'text', 'title', 'subject']) {
      const v = holder[k];
      if (typeof v === 'string' && v.trim() && v.length < 40) return v.trim();
    }
    return '';
  };

  const seenKey = new Set();
  const addList = (list, it) => {
    const key = normKey(it.url);
    if (!key || seenKey.has(key)) return;
    seenKey.add(key);
    list.push(it);
  };
  const gallery = [], detail = [], sku = [], extra = [];
  for (const it of items) {
    const c = clsOf(it.path);
    if (c === 'sku') addList(sku, it);
    else if (c === 'detail') addList(detail, it);
    else if (c === 'gallery') addList(gallery, it);
    else addList(extra, it);
  }

  // og:image 是主图：放画廊第一位（已在画廊则提到最前）
  const ogKey = ogImage ? normKey(ogImage) : null;
  if (ogKey) {
    const idx = gallery.findIndex((it) => normKey(it.url) === ogKey);
    if (idx > 0) gallery.unshift(gallery.splice(idx, 1)[0]);
    else if (idx < 0) gallery.unshift({ url: norm(ogImage), path: 'og:image', holder: null });
  }

  // 画廊兜底：数据块没分出画廊时，用页面已渲染的主图区 <img>（仅 alicdn）
  if (gallery.length === 0) {
    const domImgs = Array.from(document.querySelectorAll('img'))
      .map((i) => i.currentSrc || i.src || i.getAttribute('data-src') || '')
      .map((u) => norm(u))
      .filter(Boolean);
    for (const u of domImgs) addList(gallery, { url: u, path: 'dom:img', holder: null });
    if (gallery.length > 10) gallery.length = 10;
  }
  // 画廊仍为空且有 extra → 退而求其次用 extra（比空手而归好；上限 10）
  if (gallery.length === 0 && extra.length > 0) {
    for (const it of extra.slice(0, 10)) addList(gallery, it);
  }

  out.gallery = gallery.map((it) => it.url);
  out.detail = detail.map((it) => it.url);
  out.sku = sku.map((it) => ({ name: skuNameOf(it.holder), url: it.url }));

  // ── 标题 / 价格 / 描述 ──
  const titleFromNode = (n) => {
    if (!n || typeof n !== 'object') return '';
    for (const k of ['subject', 'title', 'offerTitle']) {
      const v = n[k];
      if (typeof v === 'string' && v.trim().length > 2 && v.length < 200) return v.trim();
    }
    return '';
  };
  out.title = titleFromNode(offerNode) || (ogTitle ? String(ogTitle).trim() : '') || String(document.title || '').replace(/[-–—]\\s*1688\\.com.*$/i, '').trim();
  if (ogDesc) out.description = String(ogDesc).slice(0, 300);

  // 价格：offer 子树里 price 相关键下的数值（区间则拼成 min - max）
  if (offerNode) {
    const prices = [];
    const seenP = new Set();
    const walkP = (n) => {
      if (!n || typeof n !== 'object' || seenP.has(n)) return;
      seenP.add(n);
      if (Array.isArray(n)) { for (const v of n) walkP(v); return; }
      for (const k of Object.keys(n)) {
        const v = n[k];
        if (/price/i.test(k)) {
          if (typeof v === 'number' && isFinite(v)) prices.push(v);
          else if (typeof v === 'string' && /^\\d+(\\.\\d+)?$/.test(v.trim())) prices.push(Number(v.trim()));
        }
        if (v && typeof v === 'object') walkP(v);
      }
    };
    walkP(offerNode);
    if (prices.length === 1) out.priceText = '¥' + prices[0];
    else if (prices.length > 1) out.priceText = '¥' + Math.min.apply(null, prices) + ' - ¥' + Math.max.apply(null, prices);
  }

  out.ok = !!(out.title || (out.gallery.length + out.detail.length + out.sku.length) > 0);
  return JSON.stringify(out);
})()
`;

// ==================== 浏览器编排（依赖本机 gstack browse） ====================

/** 解析 gstack browse CLI 二进制路径；找不到返回 null */
export function resolveBrowseBin(): string | null {
  const candidates = [
    process.env.BROWSE_BIN,
    join(homedir(), ".claude", "skills", "gstack", "browse", "dist", "browse"),
    "/root/gstack/browse/dist/browse",
  ].filter((p): p is string => typeof p === "string" && p.length > 0);
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  return null;
}

async function assertExecutable(bin: string): Promise<void> {
  try {
    await access(bin, fsConstants.X_OK);
  } catch {
    throw new AgentBrowserUnavailableError(`browse 二进制不可执行：${bin}`);
  }
}

/**
 * 单次 `browse chain`：所有命令在同一个 CLI 进程里连跑（父进程存活期间会话状态不丢）。
 *
 * 不用 promisify(execFile)：它的 promise 在 'close'（stdio 管道关闭）时才 settle，
 * 而 chain CLI 派生的 browse server 守护进程可能继承管道、让 'close' 迟迟不触发（悬挂）。
 * 这里改为手动监听 + 看门狗：正常路径等 'close' 拿完整输出；超时 SIGKILL 直接判定失败，
 * 把最坏情况从「无限悬挂」变成确定性报错（上层转为 4xx/5xx 响应并清理临时目录）。
 */
function runBrowseChain(bin: string, commands: string[][], timeoutMs: number): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const child = execFile(
      bin,
      ["chain", JSON.stringify(commands)],
      { env: { ...process.env, CONTAINER: "1" }, maxBuffer: 64 * 1024 * 1024, windowsHide: true },
    );
    const MAX_OUT = 64 * 1024 * 1024;
    let stdout = "";
    let settled = false;
    const settle = (err: Error | null, out?: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(watchdog);
      if (err) reject(err);
      else resolve(out ?? "");
    };
    const watchdog = setTimeout(() => {
      child.kill("SIGKILL");
      settle(new Error(`browse chain 超时（${Math.round(timeoutMs / 1000)}s）：可能被目标站点限流，稍后重试`));
    }, timeoutMs);
    child.stdout?.on("data", (d: Buffer) => {
      if (stdout.length < MAX_OUT) stdout += d;
    });
    child.on("error", (err) => settle(err));
    child.on("close", (code) => {
      if (code === 0) settle(null, stdout);
      else settle(new Error(`browse chain 退出码 ${code}：${stdout.slice(-400)}`));
    });
  });
}

/** 从 chain 输出里取指定命令的结果；ERROR 结果抛异常 */
function chainResult(stdout: string, cmd: string): string {
  const results = parseChainOutput(stdout);
  const r = results.get(cmd);
  if (r === undefined) throw new Error(`browse chain 输出中缺少 [${cmd}] 结果`);
  if (/^ERROR:/i.test(r)) throw new Error(`browse ${cmd} 失败：${r.replace(/^ERROR:\s*/i, "")}`);
  return r;
}

/** 串行队列：browse server 是共享单例（useragent 为全局状态），并发抓取会互相踩 */
let scrapeQueue: Promise<unknown> = Promise.resolve();
function serialize<T>(fn: () => Promise<T>): Promise<T> {
  const run = scrapeQueue.then(fn, fn);
  scrapeQueue = run.catch(() => {});
  return run;
}

/**
 * agent browser 抓取通用核心：抓取反爬站点商品页并下载该商品全部图片（画廊+详情+SKU）。
 *
 * 流程（两次 chain，各自单进程）：
 *   1. [useragent 真实 Chrome UA] → [goto 商品页] → [wait networkidle] → [eval 提取脚本]
 *      —— 从页面的权威数据块（TikTok __MODERN_ROUTER_DATA__ / 1688 window.__INITIAL_DATA__）
 *         拿 title/价格/三类图片 URL；
 *   2. [download × N] —— 图片经浏览器网络栈下载到临时目录（路径受 browse 安全限制）。
 *
 * 返回的 files 只含实际下载成功的文件；调用方负责把文件搬进项目数据目录、
 * 用 sniffImageExt 修正扩展名，最后 rm(workDir)。
 */
async function scrapeProductViaAgentBrowser(
  url: string,
  extractJs: string,
  isAllowedUrl: (u: string) => boolean,
  opts?: { timeoutMs?: number },
): Promise<BrowserScrape> {
  return serialize(async () => {
    const bin = resolveBrowseBin();
    if (!bin) {
      throw new AgentBrowserUnavailableError(
        "本机未找到 gstack browse（agent browser）二进制；请安装 gstack 或通过 BROWSE_BIN 环境变量指定路径",
      );
    }
    await assertExecutable(bin);

    const timeoutMs = opts?.timeoutMs ?? 120_000;
    const workDir = await mkdtemp(join(tmpdir(), "clipforge-tiktok-"));
    try {
      // —— chain #1：设真实 UA → 打开商品页 → 等渲染 → 提取权威数据 ——
      const jsPath = join(workDir, "extract.js");
      await writeFile(jsPath, extractJs, "utf8");
      const scrapeCmds: string[][] = [
        ["useragent", REAL_CHROME_UA],
        ["goto", url],
        ["wait", "--networkidle"],
        ["eval", jsPath],
      ];
      const stdout1 = await runBrowseChain(bin, scrapeCmds, timeoutMs);
      const extracted = JSON.parse(chainResult(stdout1, "eval")) as TikTokExtracted;

      // —— 生成下载清单（只保留该站点 CDN 白名单内的 https URL）——
      const plan = buildTikTokImagePlan(extracted).filter((p) => isAllowedUrl(p.url));

      // —— chain #2：浏览器网络栈逐张下载到临时目录 ——
      const files: TikTokScrapeFile[] = [];
      if (plan.length > 0) {
        const dlDir = join(workDir, "dl");
        await mkdir(dlDir, { recursive: true });
        const dlCmds = plan.map((p) => ["download", p.url, join(dlDir, `${p.name}.img`)] as string[]);
        let stdout2: string;
        try {
          stdout2 = await runBrowseChain(bin, dlCmds, Math.max(timeoutMs, 90_000));
        } catch {
          stdout2 = ""; // 整个 chain 失败（如超时）：按无文件处理，调用方用 URL 兜底
        }
        const dlResults = parseChainOutput(stdout2);
        for (const p of plan) {
          const tmpPath = join(dlDir, `${p.name}.img`);
          if (!existsSync(tmpPath)) continue;
          const stat = await readFile(tmpPath).then((b) => b.length).catch(() => 0);
          if (!stat) continue;
          void dlResults; // 结果行仅作诊断，成败以落盘文件为准
          files.push({ ...p, tmpPath });
        }
      }

      return { extracted, plan, files, workDir };
    } catch (e) {
      await rm(workDir, { recursive: true, force: true }).catch(() => {});
      throw e;
    }
  });
}

/** 用 agent browser 抓取 TikTok Shop 商品页（真实 Chrome UA 过 WAF；__MODERN_ROUTER_DATA__ 提取） */
export async function scrapeTikTokProductViaBrowser(url: string, opts?: { timeoutMs?: number }): Promise<BrowserScrape> {
  return scrapeProductViaAgentBrowser(url, TIKTOK_EXTRACT_JS, isAllowedTikTokImageUrl, opts);
}

/**
 * 用 agent browser 抓取 1688 商品页（window.__INITIAL_DATA__ 提取）。
 * 注意：1688 的 bixi 反爬按 IP 拦截（cloud_ip_bl 云 IP 黑名单）——本函数不解决 IP 问题，
 * 需在中国大陆网络出口下运行；非国内出口会返回 challenged + challengeKind='ip_blocked'。
 */
export async function scrape1688ProductViaBrowser(url: string, opts?: { timeoutMs?: number }): Promise<BrowserScrape> {
  return scrapeProductViaAgentBrowser(url, ALI1688_EXTRACT_JS, isAllowedAli1688ImageUrl, opts);
}
