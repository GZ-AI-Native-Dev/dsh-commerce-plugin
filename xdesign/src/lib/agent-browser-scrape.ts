/**
 * Shared product extraction for browser-rendered pages.
 * TikTok and 1688 use current-product hydration data; other sites use JSON-LD,
 * metadata and the rendered product DOM. The native plugin's agent-browser.mjs
 * owns isolated Chromium sessions, guarded requests and image downloads.
 */
/** 真实 Chrome UA（默认 headless UA 含 "HeadlessChrome" 标记，会被 TikTok 等站点 WAF 拦截） */
export const REAL_CHROME_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36";

/** 浏览器通道单商品图片上限（画廊+详情+SKU 总和） */
export const MAX_BROWSER_IMAGES = 60;

/** 已知电商图片 CDN 域名后缀白名单（TikTok 系 + 阿里系） */
const KNOWN_CDN_SUFFIXES = [
  ".ttcdn-us.com",
  ".tiktokcdn-us.com",
  ".tiktokcdn.com",
  ".tiktok.com",
  ".byteoversea.com",
  ".ibyteimg.com",
  ".alicdn.com",
  ".alicdn.net",
  ".1688.com",
];

/** 常见两段式 TLD（co.uk 等）——计算页面注册域用 */
const TWO_LEVEL_TLDS = new Set([
  "co.uk", "org.uk", "ac.uk", "gov.uk",
  "com.cn", "net.cn", "org.cn", "gov.cn",
  "com.au", "net.au", "com.br", "com.mx",
  "co.jp", "co.kr", "co.tw", "co.in", "co.nz", "com.sg", "com.hk",
]);

/** 页面内提取脚本返回的结构（UNIVERSAL_EXTRACT_JS 的 JSON 输出，全站点统一） */
export interface BrowserExtracted {
  ok: boolean;
  challenged: boolean;
  /** 拦截类型：ip_blocked（bixi 云 IP 黑名单）/ login_required / captcha */
  challengeKind: string;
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
  /** 页面内实际发现过的图片主机名（下载白名单的动态部分） */
  imageHosts: string[];
}

/** 下载清单条目：文件名（不含扩展名）+ 原图 URL + 类别 */
export interface ImagePlanItem {
  name: string;
  url: string;
  kind: "gallery" | "detail" | "sku";
}

/** agent browser 已下载到临时目录的一张商品图 */
export interface ScrapeFile extends ImagePlanItem {
  /** 临时文件路径（.img 扩展名，扩展名按真实文件头由调用方修正） */
  tmpPath: string;
}

/** 一次浏览器抓取的完整结果 */
export interface BrowserScrape {
  extracted: BrowserExtracted;
  plan: ImagePlanItem[];
  files: ScrapeFile[];
  /** 临时工作目录（调用方用完负责 rm） */
  workDir: string;
}

/** 本机没有可用的 gstack browse 二进制 */
export class AgentBrowserUnavailableError extends Error {
  constructor(detail: string) {
    super(detail);
    this.name = "AgentBrowserUnavailableError";
  }
}

// ==================== 纯函数（可单测） ====================

/** 是否为 TikTok Shop 商品页链接 */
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
 * alicdn 系图片 URL 的内容 hash：按「域名 + 归一化路径」去重，
 * 折叠常见尺寸/格式变体（xxx.jpg_.webp、xxx.jpg_400x400、xxx.preview 等同图不同形）。
 * 非 alicdn URL 退化为「域名+路径」（query 已天然剔除）——通用站点的同图不同 query 变体也折叠。
 */
export function ali1688ImageHash(url: string): string {
  try {
    const u = new URL(url);
    let p = u.pathname;
    if (/(^|\.)alicdn\.(com|net)$/i.test(u.hostname)) {
      p = p.replace(/(\.(?:jpe?g|png|webp|gif))(?:_.*)?$/i, "$1"); // 去掉 .jpg_.webp / .jpg_50x50.jpg 等变体尾
      p = p.replace(/\.preview$/i, "");
    }
    return u.hostname + p;
  } catch {
    return url;
  }
}

/** 通用图片内容 hash（TikTok 32 位 hash 优先，否则按归一化「域名+路径」） */
export function imageContentHash(url: string): string {
  const h = tiktokImageHash(url);
  return h !== url ? h : ali1688ImageHash(url);
}

/** 主机名是否为内网/本地地址（浏览器下载白名单的硬性排除项，防 SSRF） */
export function isPrivateHost(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[|\]$/g, "");
  if (/^[^.]+$/.test(h)) return true; // 单标签主机（localhost 等本地名）
  if (/^(127\.|0\.|10\.|192\.168\.|169\.254\.)/.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
  if (h === "::1" || /^[fcd][0-9a-f]{2}:/.test(h) || /^fe80:/.test(h)) return true;
  return false;
}

/** 主机名的注册域（co.uk 等两段式 TLD 处理；尽力而为的启发，不做完整 PSL） */
export function registrableDomain(host: string): string {
  const parts = host.toLowerCase().replace(/^\[|\]$/g, "").split(".").filter(Boolean);
  if (parts.length <= 2) return parts.join(".");
  const last2 = parts.slice(-2).join(".");
  if (TWO_LEVEL_TLDS.has(last2) && parts.length >= 3) return parts.slice(-3).join(".");
  return last2;
}

/**
 * 浏览器图片下载白名单（通用，替代按站点定制的白名单）：
 *   https + 非内网主机，且主机满足其一：
 *   a) 与商品页同注册域（站内图床）；b) 已知电商 CDN 后缀；c) 页面内实际发现过的图片主机。
 */
export function isAllowedBrowserImageUrl(url: string, pageUrl: string, discoveredHosts: string[] = []): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    if (isPrivateHost(h)) return false;
    const page = new URL(pageUrl);
    const pr = registrableDomain(page.hostname);
    if (pr && (h === pr || h.endsWith("." + pr))) return true;
    if (KNOWN_CDN_SUFFIXES.some((s) => h.endsWith(s))) return true;
    return discoveredHosts.includes(h);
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
 * 由提取结果生成有序下载清单（全站点通用）：
 *   顺序 = 画廊（主图 og:image 排第一，即 gallery[0]）→ 详情图 → SKU 变体图；
 *   命名 = gallery-01.. / detail-01.. / sku-<slug>（中文名等无法拉丁化的规格用 sku-01.. 序号）；
 *   去重 = 按内容 hash，画廊优先级最高（SKU 图与画廊重复时只保留画廊那份）。
 * 纯函数。
 */
export function buildImagePlan(extracted: BrowserExtracted): ImagePlanItem[] {
  const seen = new Set<string>();
  const plan: ImagePlanItem[] = [];
  const used = new Set<string>();
  const push = (url: string | undefined, kind: ImagePlanItem["kind"], base: string) => {
    if (!url || plan.length >= MAX_BROWSER_IMAGES) return;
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

// ==================== 页面内提取脚本（浏览器上下文执行，返回单行 JSON 字符串） ====================
//
// 结构：拦截页识别 → URL 商品 ID → TikTok 权威块 → 1688 权威块 → 通用 JSON-LD/OG/DOM 兜底 → 汇总。
// 防御式写法：任一环节解析失败都静默降级，最终 out.ok 只在拿到标题或图片时为 true。

import { TIKTOK_EXTRACT_JS, ALI1688_EXTRACT_JS } from './tiktok-agent-browser';

export const UNIVERSAL_EXTRACT_JS = `(() => {
  if (location.hostname === 'shop.tiktok.com') return (${TIKTOK_EXTRACT_JS.trim()});
  if (/(^|\\.)1688.com$/.test(location.hostname)) return (${ALI1688_EXTRACT_JS.trim()});
  const out = {ok:false,challenged:false,challengeKind:'',productId:'',title:'',priceText:null,description:null,gallery:[],detail:[],sku:[],imageHosts:[]};
  const meta = name => document.querySelector('meta[property="'+name+'"],meta[name="'+name+'"]')?.content || '';
  const abs = value => { if (!value || typeof value !== 'string') return ''; try { const u = new URL(value, location.href); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } };
  const products = [];
  const walk = node => {
    if (!node || typeof node !== 'object') return;
    if ([node['@type']].flat().includes('Product')) products.push(node);
    if (Array.isArray(node)) node.forEach(walk); else if (node['@graph']) walk(node['@graph']);
    if (node.mainEntity) walk(node.mainEntity);
  };
  for (const el of document.querySelectorAll('script[type="application/ld+json"]')) { try { walk(JSON.parse(el.textContent)); } catch {} }
  const canonical = meta('og:url') || document.querySelector('link[rel="canonical"]')?.href || location.href;
  const product = products.find(p => abs(p.url || p['@id']).split('#')[0] === canonical.split('#')[0]) || (products.length === 1 ? products[0] : null);
  const hint = document.title + ' ' + (document.body?.innerText || '').slice(0,500);
  if (!product && /captcha|security check|verify you are human|access denied|登录后查看|验证码/i.test(hint)) {
    out.challenged=true;out.challengeKind='verification_required';return JSON.stringify(out);
  }
  out.title=product?.name || meta('og:title') || document.querySelector('h1')?.textContent?.trim() || document.title;
  out.description=product?.description || meta('og:description') || meta('description') || null;
  const offer=[product?.offers].flat().find(Boolean);out.priceText=offer?.price!=null ? String(offer.priceCurrency || '')+' '+String(offer.price) : null;
  const add=(list,value) => { const u=abs(typeof value==='string'?value:value?.url||value?.contentUrl||'');if(u&&!list.includes(u))list.push(u); };
  add(out.gallery,meta('og:image') || meta('twitter:image'));
  for(const item of [product?.image || []].flat())add(out.gallery,item);
  const root=document.querySelector('[itemtype*="schema.org/Product"],main,[role="main"]') || document.body;
  for(const img of root.querySelectorAll('img')) {
    if(img.closest('nav,header,footer,[class*="recommend"],[class*="related"]'))continue;
    if(/logo|avatar|icon/i.test(img.alt+' '+img.className))continue;
    const src=img.currentSrc||img.src||img.getAttribute('data-src');
    if(img.closest('[class*="description"],[id*="description"],[class*="detail"]')) add(out.detail,src);
    else if(img.closest('[class*="gallery"],[class*="product-image"],[class*="product-media"]') || (!out.gallery.length && img.naturalWidth>=250 && img.naturalHeight>=250))add(out.gallery,src);
  }
  for(const variant of product?.hasVariant || [])for(const img of [variant.image||[]].flat()) {const url=abs(typeof img==='string'?img:img?.url);if(url)out.sku.push({name:variant.name||variant.sku||'',url});}
  out.imageHosts=[...new Set([...out.gallery,...out.detail,...out.sku.map(s=>s.url)].map(u=>new URL(u).hostname))];
  out.ok=out.gallery.length+out.detail.length+out.sku.length>0;
  return JSON.stringify(out);
})()`;
