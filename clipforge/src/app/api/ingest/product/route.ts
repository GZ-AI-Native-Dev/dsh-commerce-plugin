import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { projects } from "@/lib/db/schema";
import { getUploadsDir } from "@/lib/paths";
import { mkdir, readFile, rm, writeFile } from "fs/promises";
import { join, basename } from "path";
import { parseProductFromHtml, isBotChallenge, type ProductIngest } from "@/lib/product-ingest";
import { inferExtension, MAX_DOWNLOAD_BYTES } from "@/lib/providers/stock-types";
import { safeFetch } from "@/lib/ssrf-guard";
import { apiError, errText } from "@/lib/api-error";
import {
  AgentBrowserUnavailableError,
  is1688OfferUrl,
  isTikTokShopUrl,
  scrape1688ProductViaBrowser,
  scrapeTikTokProductViaBrowser,
  sniffImageExt,
  extFromUrl,
  type BrowserScrape,
  type TikTokScrapeFile,
} from "@/lib/tiktok-agent-browser";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
const MAX_HTML_BYTES = 3 * 1024 * 1024;
const MAX_IMAGES = 9; // 通用 safeFetch 通道仍只取前 9 张；浏览器通道（TikTok/1688）下载该商品全部图（画廊+详情+SKU）

// TikTok/1688 浏览器通道依赖 child_process 驱动本机 agent browser，且抓取+批量下载耗时长
export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Fetch the product page with cookie-session persistence. Some storefronts (TikTok Shop) serve a
 * "Security Check" interstitial on the first request that sets a session cookie (s_v_web_id); a
 * plain fetch drops it and keeps getting the challenge. Capture set-cookie, and if the page is a
 * bot challenge, retry with the cookie (a realistic browser UA too). Returns the parsed product
 * plus whether it was still challenged after all attempts.
 *
 * 注意：shop.tiktok.com / 1688 链接不再走这条通道——普通 fetch/无头默认 UA 会被 TikTok WAF
 * 的滑块验证码页拦截（1688 则按出口 IP 拦截），改走 agent browser（真实 Chrome UA）专用通道
 * （见 scrapeTikTokProductViaBrowser / scrape1688ProductViaBrowser）。
 */
async function fetchProductPage(url: string): Promise<{ product: ProductIngest; challenged: boolean }> {
  let cookie = "";
  let product: ProductIngest | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    const res = await safeFetch(url, {
      headers: {
        "User-Agent": UA,
        Accept: "text/html,application/xhtml+xml,*/*",
        "Accept-Language": "en-US,en;q=0.9",
        ...(cookie ? { Cookie: cookie } : {}),
      },
      signal: ctrl.signal,
    }).finally(() => clearTimeout(timer));
    if (!res.ok) throw new Error(`抓取商品页失败：HTTP ${res.status}`);
    const ct = res.headers.get("content-type") || "";
    if (!/text\/html|application\/xhtml/i.test(ct)) throw new Error("该链接不是网页（非 HTML），无法解析");
    // Merge captured session cookies (e.g. TikTok's s_v_web_id) so the next attempt presents them.
    const setCookies = (res.headers.getSetCookie?.() ?? []).map(c => c.split(";")[0]).filter(Boolean);
    if (setCookies.length) cookie = [...new Set([...cookie.split("; ").filter(Boolean), ...setCookies])].join("; ");
    const buf = Buffer.from(await res.arrayBuffer());
    const html = buf.subarray(0, MAX_HTML_BYTES).toString("utf8");
    product = parseProductFromHtml(html, url);
    if (!isBotChallenge(html, product.title)) return { product, challenged: false };
    if (!cookie) break; // challenged but no session cookie to retry with
    await new Promise(r => setTimeout(r, 800));
  }
  return { product: product!, challenged: true };
}

/** Download a single product image to local disk with SSRF protection (safeFetch validates each redirect hop to block og:image pointing to internal addresses). */
async function safeDownloadImage(url: string, destDir: string, base: string): Promise<string> {
  const res = await safeFetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`图片下载失败 ${res.status}`);
  const ct = res.headers.get("content-type");
  const declared = Number(res.headers.get("content-length") || 0);
  if (declared && declared > MAX_DOWNLOAD_BYTES) throw new Error("图片体积超限");
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.byteLength > MAX_DOWNLOAD_BYTES) throw new Error("图片体积超限");
  const filePath = join(destDir, `${base}.${inferExtension(url, ct, "image")}`);
  await writeFile(filePath, buf);
  return filePath;
}

/**
 * 把 agent browser 已下载到临时目录的商品图搬进项目数据目录。
 * 扩展名按真实文件头魔数修正（TikTok CDN 偶尔以 .webp 之名吐 PNG），
 * 返回可直接入库/回传前端的 /api/files 访问路径。
 */
async function persistBrowserImage(file: TikTokScrapeFile, destDir: string, urlPrefix: string): Promise<string> {
  const buf = await readFile(file.tmpPath);
  if (buf.byteLength === 0) throw new Error("空文件");
  if (buf.byteLength > MAX_DOWNLOAD_BYTES) throw new Error("图片体积超限");
  const ext = sniffImageExt(buf) ?? extFromUrl(file.url) ?? "webp";
  const finalPath = join(destDir, `${file.name}.${ext}`);
  await writeFile(finalPath, buf);
  return `/api/files/${urlPrefix}${file.name}.${ext}`;
}

/**
 * POST /api/ingest/product — one-click product link import.
 * body: { url, createProject? } (createProject defaults to true: create a commerce project + download product images)
 *
 * 三种抓取通道：
 *  - shop.tiktok.com：agent browser（gstack browse headless Chromium）+ 真实 Chrome UA。
 *    从页面权威数据块 __MODERN_ROUTER_DATA__ 提取，只下载「当前商品」的全部图片
 *    （画廊 gallery-01..（主图/og:image 排第一）→ 详情长图 detail-01.. → SKU 变体图 sku-<规格>），
 *    按内容 hash 去重，天然排除评论区/推荐位其它商品图、店铺头像、logo。
 *  - detail.1688.com / m.1688.com（/offer/<id>.html）：同一套 agent browser 通道，
 *    从 window.__INITIAL_DATA__ 当前 offer 子树提取（分类/排序/命名同上）。
 *    1688 的 bixi 反爬按出口 IP 拦截（云 IP 黑名单）→ 仅中国大陆网络出口可用，
 *    被拦截时返回明确的 422 中文报错。
 *  - 其它站点：沿用 safeFetch + JSON-LD/OG 解析，下载前 9 张。
 *
 * Fetch product page → parse title/price/description/images → (optionally) persist as a project; the frontend/MCP can then use the projectId to go straight to script → video generation.
 */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return apiError(req, "请求体不是合法 JSON", "Request body is not valid JSON");
  }

  const url = typeof body.url === "string" ? body.url.trim() : "";
  if (!/^https?:\/\/.+/i.test(url)) {
    return apiError(req, "请填写合法的商品链接（http/https）", "Please provide a valid product link (http/https)");
  }
  const createProject = body.createProject !== false;

  // agent browser 下载到临时目录的商品图（TikTok/1688 浏览器通道）；用完在 finally 里清理
  let browserFiles: TikTokScrapeFile[] = [];
  let workDir: string | null = null;

  try {
    // ─── 抓取与解析 ───
    let product: ProductIngest;
    if (isTikTokShopUrl(url) || is1688OfferUrl(url)) {
      // TikTok Shop / 1688：agent browser + 真实 Chrome UA（普通 fetch 会被 WAF/IP 黑名单拦截）
      const site = is1688OfferUrl(url) ? "1688" : "TikTok";
      let scrape: BrowserScrape;
      try {
        scrape = is1688OfferUrl(url) ? await scrape1688ProductViaBrowser(url) : await scrapeTikTokProductViaBrowser(url);
      } catch (e) {
        if (e instanceof AgentBrowserUnavailableError) {
          return apiError(req, `${site} 抓取依赖 agent browser：${e.message}`, `${site} scraping requires the agent browser: ${e.message}`, 501);
        }
        const msg = e instanceof Error ? e.message : String(e);
        return apiError(req, `agent browser 抓取商品页失败：${msg}`, `Agent-browser scrape failed: ${msg}`, 502);
      }
      workDir = scrape.workDir;
      const ex = scrape.extracted;
      if (ex.challenged) {
        // 1688 的拦截有明确分类，给针对性文案（bixi 云 IP 黑名单 / 登录墙）
        if (is1688OfferUrl(url) && ex.challengeKind === "ip_blocked") {
          return apiError(
            req,
            "1688 拦截了当前出口 IP（阿里 bixi 云 IP 黑名单）：需中国大陆网络 IP 出口，请在有国内出口的环境使用或稍后重试",
            "1688 blocked the current egress IP (Alibaba bixi cloud-IP blocklist): a mainland-China egress is required; use a CN network or retry later",
            422,
          );
        }
        if (is1688OfferUrl(url) && ex.challengeKind === "login_required") {
          return apiError(
            req,
            "1688 要求登录后才能查看该商品页：请稍后重试或换用其它商品链接",
            "1688 requires login to view this offer; retry later or use another link",
            422,
          );
        }
        return apiError(
          req,
          `商品页被反爬拦截（${ex.title || "Security Check"}）：agent browser 也未能通过该校验，稍后再试`,
          `Product page is behind an anti-bot wall (${ex.title || "Security Check"}); retry later`,
          422,
        );
      }
      if (!ex.ok || (!ex.title && scrape.plan.length === 0)) {
        return NextResponse.json(
          {
            error: errText(req, "没能从该链接解析出商品信息，请改用手动填写", "Could not parse product info from this link; please fill it in manually"),
            product: { title: ex.title, priceText: ex.priceText ?? undefined, description: ex.description ?? undefined, images: scrape.plan.map((p) => p.url), sourceUrl: url } satisfies ProductIngest,
          },
          { status: 422 },
        );
      }
      // 该商品全部图：画廊（主图第一）→ 详情 → SKU；对应 plan 顺序
      product = {
        title: ex.title,
        priceText: ex.priceText ?? undefined,
        description: ex.description ?? undefined,
        images: scrape.plan.map((p) => p.url),
        sourceUrl: url,
      };
      browserFiles = scrape.files;
    } else {
      // 非 TikTok/1688 站点：safeFetch + cookie 会话重试（safeFetch 拦内网/逐跳校验重定向）
      let r: Awaited<ReturnType<typeof fetchProductPage>>;
      try {
        r = await fetchProductPage(url);
      } catch (e) {
        const msg = e instanceof Error && e.name === "AbortError" ? errText(req, "抓取超时", "Fetch timed out") : e instanceof Error ? e.message : String(e);
        return apiError(req, `抓取商品页失败：${msg}`, `Failed to fetch product page: ${msg}`, 502);
      }
      product = r.product;
      if (r.challenged) {
        return apiError(req, `商品页被反爬拦截（${product.title || "Security Check"}）：该店铺对当前出口 IP 弹了安全校验，换网络出口或稍后再试`, `Product page is behind an anti-bot wall (${product.title || "Security Check"}); change the egress IP or retry later`, 422);
      }
      if (!product.title && product.images.length === 0) {
        return NextResponse.json({ error: errText(req, "没能从该链接解析出商品信息，请改用手动填写", "Could not parse product info from this link; please fill it in manually"), product }, { status: 422 });
      }
    }

    // Library-import mode: no project — download the product images into the product-library
    // storage (uploads/products/<id>/) and return persistent /api/files URLs. The page shows the
    // parsed fields in an editable review card; nothing enters the library until the user confirms.
    const libraryProductId =
      typeof body.libraryProductId === "string" && /^[a-zA-Z0-9\-]+$/.test(body.libraryProductId)
        ? body.libraryProductId
        : undefined;
    if (libraryProductId) {
      const destDir = join(getUploadsDir(), "products", libraryProductId);
      await mkdir(destDir, { recursive: true });
      const savedImages: string[] = [];
      if (browserFiles.length > 0) {
        // TikTok/1688：agent browser 已下载到临时目录的全部商品图，直接搬入
        for (const file of browserFiles) {
          try {
            savedImages.push(await persistBrowserImage(file, destDir, `products/${libraryProductId}/`));
          } catch {
            /* Skip images that fail to persist */
          }
        }
      } else {
        for (const [i, img] of product.images.slice(0, MAX_IMAGES).entries()) {
          try {
            const filePath = await safeDownloadImage(img, destDir, `ingest_${Date.now()}_${i}`);
            savedImages.push(`/api/files/products/${libraryProductId}/${basename(filePath)}`);
          } catch {
            /* Skip images that fail to download or are blocked by SSRF protection */
          }
        }
      }
      return NextResponse.json({ product, images: savedImages });
    }

    if (!createProject) return NextResponse.json({ product });

    // Create a commerce project + download the product images and persist them
    const db = getDb();
    const name = (product.title || "导入的商品").slice(0, 60);
    const [proj] = await db
      .insert(projects)
      .values({
        name,
        contentType: "product",
        productName: name,
        productDescription: product.description ?? null,
        productPrice: product.priceText ?? null,
        // Preserve the storefront link so it can flow into publish copy (UTM-tagged) and an end-card QR code
        shopUrl: url,
        productImages: [],
      })
      .returning();

    const destDir = join(getUploadsDir(), proj.id);
    await mkdir(destDir, { recursive: true });
    const saved: string[] = [];
    const imageSources: { originalUrl: string; localUrl: string }[] = [];
    if (browserFiles.length > 0) {
      // TikTok/1688：该商品全部图（画廊主图第一 → 详情 → SKU）
      for (const file of browserFiles) {
        try {
          const localUrl = await persistBrowserImage(file, destDir, `${proj.id}/`);
          saved.push(localUrl);
          imageSources.push({ originalUrl: file.url, localUrl });
        } catch {
          /* Skip images that fail to persist */
        }
      }
    } else {
      for (const [i, img] of product.images.slice(0, MAX_IMAGES).entries()) {
        try {
          const filePath = await safeDownloadImage(img, destDir, `ingest_${Date.now()}_${i}`);
          const localUrl = `/api/files/${proj.id}/${basename(filePath)}`;
          saved.push(localUrl);
          imageSources.push({ originalUrl: img, localUrl });
        } catch {
          /* Skip images that fail to download or are blocked by SSRF protection */
        }
      }
    }
    if (saved.length > 0) {
      await db.update(projects).set({ productImages: saved, updatedAt: new Date() }).where(eq(projects.id, proj.id));
    }

    return NextResponse.json({ projectId: proj.id, product, productImages: saved, imageSources });
  } finally {
    if (workDir) await rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}
