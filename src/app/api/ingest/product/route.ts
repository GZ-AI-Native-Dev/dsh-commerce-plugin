import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { projects } from "@/lib/db/schema";
import { getUploadsDir } from "@/lib/paths";
import { mkdir, writeFile } from "fs/promises";
import { join, basename } from "path";
import { parseProductFromHtml, isBotChallenge } from "@/lib/product-ingest";
import { inferExtension, MAX_DOWNLOAD_BYTES } from "@/lib/providers/stock-types";
import { safeFetch } from "@/lib/ssrf-guard";
import { apiError, errText } from "@/lib/api-error";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
const MAX_HTML_BYTES = 3 * 1024 * 1024;
const MAX_IMAGES = 9;

/**
 * Fetch the product page with cookie-session persistence. Some storefronts (TikTok Shop) serve a
 * "Security Check" interstitial on the first request that sets a session cookie (s_v_web_id); a
 * plain fetch drops it and keeps getting the challenge. Capture set-cookie, and if the page is a
 * bot challenge, retry with the cookie (a realistic browser UA too). Returns the parsed product
 * plus whether it was still challenged after all attempts.
 */
async function fetchProductPage(url: string): Promise<{ product: ReturnType<typeof parseProductFromHtml>; challenged: boolean }> {
  let cookie = "";
  let product: ReturnType<typeof parseProductFromHtml> | null = null;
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
 * POST /api/ingest/product — one-click product link import.
 * body: { url, createProject? } (createProject defaults to true: create a commerce project + download the first 3 product images)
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

  // Fetch HTML with cookie-session persistence (descriptive browser UA + timeout + size cap +
  // anti-bot challenge retry). safeFetch still blocks internal/metadata addresses + validates each redirect hop.
  let product: ReturnType<typeof parseProductFromHtml>;
  let challenged = false;
  try {
    const r = await fetchProductPage(url);
    product = r.product;
    challenged = r.challenged;
  } catch (e) {
    const msg = e instanceof Error && e.name === "AbortError" ? errText(req, "抓取超时", "Fetch timed out") : e instanceof Error ? e.message : String(e);
    return apiError(req, `抓取商品页失败：${msg}`, `Failed to fetch product page: ${msg}`, 502);
  }

  if (challenged) {
    return apiError(req, `商品页被反爬拦截（${product.title || "Security Check"}）：该店铺对当前出口 IP 弹了安全校验，换网络出口或稍后再试`, `Product page is behind an anti-bot wall (${product.title || "Security Check"}); change the egress IP or retry later`, 422);
  }
  if (!product.title && product.images.length === 0) {
    return NextResponse.json({ error: errText(req, "没能从该链接解析出商品信息，请改用手动填写", "Could not parse product info from this link; please fill it in manually"), product }, { status: 422 });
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
    for (const [i, img] of product.images.slice(0, MAX_IMAGES).entries()) {
      try {
        const filePath = await safeDownloadImage(img, destDir, `ingest_${Date.now()}_${i}`);
        savedImages.push(`/api/files/products/${libraryProductId}/${basename(filePath)}`);
      } catch {
        /* Skip images that fail to download or are blocked by SSRF protection */
      }
    }
    return NextResponse.json({ product, images: savedImages });
  }

  if (!createProject) return NextResponse.json({ product });

  // Create a commerce project + download the first few product images and persist them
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
  for (const [i, img] of product.images.slice(0, MAX_IMAGES).entries()) {
    try {
      const filePath = await safeDownloadImage(img, destDir, `ingest_${Date.now()}_${i}`);
      saved.push(`/api/files/${proj.id}/${basename(filePath)}`);
    } catch {
      /* Skip images that fail to download or are blocked by SSRF protection */
    }
  }
  if (saved.length > 0) {
    await db.update(projects).set({ productImages: saved, updatedAt: new Date() }).where(eq(projects.id, proj.id));
  }

  return NextResponse.json({ projectId: proj.id, product, productImages: saved });
}
