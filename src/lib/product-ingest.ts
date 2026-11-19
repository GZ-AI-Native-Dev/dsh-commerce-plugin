/**
 * One-click product URL ingest — paste a product page URL and automatically extract
 * title / price / description / product images.
 *
 * This is the standard link-first entry point for an e-commerce workflow.
 * Extraction priority: JSON-LD (schema.org Product) > OpenGraph > Twitter Card > <title>/<meta description>.
 * Pure functions (parsing decoupled from network), unit-testable;
 * downstream hands off to the existing analyzeProduct + script engine for selling-point extraction.
 */

export interface ProductIngest {
  title: string;
  priceText?: string;
  description?: string;
  images: string[]; // absolute URLs, deduplicated
  sourceUrl: string;
}

const CURRENCY_SYMBOL: Record<string, string> = {
  USD: "$", CNY: "¥", RMB: "¥", EUR: "€", GBP: "£", JPY: "¥", HKD: "HK$", TWD: "NT$", KRW: "₩", AUD: "A$", CAD: "C$",
};

const NAMED_ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

/**
 * Decode common HTML entities (e.g. &amp; &#39; frequently found in meta content).
 * Single-pass scan, each entity decoded exactly once: chained replace() calls would re-interpret
 * the `&` produced by an earlier replacement as the start of the next entity pattern
 * (e.g. `&amp;#39;` should remain as the literal `&#39;`, but chaining would wrongly decode it to `'`);
 * a single-pass callback prevents this.
 */
export function decodeEntities(s: string): string {
  return s
    .replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, (m, e: string) => {
      if (e[0] === "#") {
        const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1));
        return Number.isFinite(code) ? String.fromCharCode(code) : m;
      }
      return NAMED_ENTITIES[e] ?? m;
    })
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Get the content of a meta tag (by property or name), handling both attribute orderings.
 * content is matched with a backreference to its opening quote: (["'])((?:(?!\1).)*)\1
 * rather than [^"']* — otherwise content="Tom's Mug" would be cut off at the apostrophe.
 * The content value lands in capture group 2.
 */
export function getMeta(html: string, keys: string[]): string | undefined {
  for (const key of keys) {
    const k = escapeRe(key);
    const m =
      html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=(["'])((?:(?!\\1).)*)\\1`, "i")) ||
      html.match(new RegExp(`<meta[^>]+content=(["'])((?:(?!\\1).)*)\\1[^>]*(?:property|name)=["']${k}["']`, "i"));
    if (m && m[2].trim()) return decodeEntities(m[2]);
  }
  return undefined;
}

/** Resolve a potentially relative URL to an absolute URL; returns the original value on failure */
export function toAbsolute(url: string, base: string): string {
  try {
    return new URL(url, base).href;
  } catch {
    return url;
  }
}

// ==================== JSON-LD ====================

/* eslint-disable @typescript-eslint/no-explicit-any */
function findProductNode(data: any): any | undefined {
  if (!data || typeof data !== "object") return undefined;
  if (Array.isArray(data)) {
    for (const d of data) {
      const f = findProductNode(d);
      if (f) return f;
    }
    return undefined;
  }
  const type = data["@type"];
  if (type === "Product" || (Array.isArray(type) && type.includes("Product"))) return data;
  if (data["@graph"]) return findProductNode(data["@graph"]);
  return undefined;
}

/** Find the schema.org Product node inside JSON-LD script blocks */
export function extractJsonLdProduct(html: string): any | undefined {
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    try {
      const node = findProductNode(JSON.parse(m[1].trim()));
      if (node) return node;
    } catch {
      /* skip blocks with invalid JSON */
    }
  }
  return undefined;
}

/**
 * Price formatting: check whether price already contains a currency symbol or alphabetic currency code
 * before prepending one (to avoid double-prefixing like $$19.99);
 * treat 0 / negative / non-numeric values as invalid (to avoid emitting meaningless "$0").
 * Shared by both the JSON-LD and OpenGraph extraction paths.
 */
function formatPrice(price: unknown, currency: string | undefined): string | undefined {
  if (price == null) return undefined;
  const raw = String(price).trim();
  if (!raw) return undefined;
  // pure numeric 0/negative values are immediately invalid; symbol-prefixed strings (e.g. $0) are checked by parsed numeric value
  const asNum = Number(raw);
  if (Number.isFinite(asNum) && asNum <= 0) return undefined;
  const numeric = parseFloat(raw.replace(/[^\d.]/g, ""));
  if (!Number.isFinite(numeric) || numeric <= 0) return undefined;
  // already contains a currency symbol or an alphabetic currency prefix like "USD " — return as-is without adding another
  if (/[¥$€£₩]/.test(raw) || /^[A-Za-z]{2,3}[\s ]/.test(raw)) return raw;
  const cur = (currency || "").toUpperCase();
  const sym = CURRENCY_SYMBOL[cur] ?? (cur ? `${cur} ` : "");
  return `${sym}${raw}`;
}

function jsonLdPrice(node: any): string | undefined {
  const offers = Array.isArray(node.offers) ? node.offers[0] : node.offers;
  const price = offers?.price ?? offers?.lowPrice ?? offers?.highPrice;
  return formatPrice(price, offers?.priceCurrency || node.priceCurrency);
}

function jsonLdImages(node: any): string[] {
  const img = node.image;
  if (!img) return [];
  const arr = Array.isArray(img) ? img : [img];
  return arr.map((x: any) => (typeof x === "string" ? x : x?.url)).filter((x: any): x is string => typeof x === "string" && x.length > 0);
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Read only the current TikTok PDP product gallery, never reviews/recommendations. */
export function extractTikTokImages(html: string, baseUrl: string): string[] {
  const url = new URL(baseUrl);
  if (url.hostname !== "shop.tiktok.com") return [];
  const productId = url.pathname.match(/\/(\d+)\/?$/)?.[1];
  if (!productId) return [];
  const block = html.match(/<script\b[^>]*id=["']__MODERN_ROUTER_DATA__["'][^>]*>([\s\S]*?)<\/script>/i)?.[1];
  if (!block) return [];
  try {
    const data = JSON.parse(block);
    for (const page of Object.values(data.loaderData ?? {}) as Array<{ page_config?: { components_map?: unknown[] } }>) {
      for (const raw of page?.page_config?.components_map ?? []) {
        const info = (raw as { component_data?: { product_info?: { product_id?: string; images?: Array<{ url_list?: string[] }> } } })?.component_data?.product_info;
        if (String(info?.product_id) !== productId) continue;
        return (info?.images ?? []).slice(0, 12).map(image => image.url_list?.[0]).filter((u): u is string => typeof u === "string");
      }
    }
  } catch { /* Malformed or changed hydration: retain standard metadata fallback. */ }
  return [];
}

// ==================== Main parsing ====================

/**
 * Heuristic: is this HTML an anti-bot / security-check interstitial rather than a real product
 * page? Storefronts (e.g. TikTok Shop) gate the product page behind a "Security Check" that sets
 * a session cookie; a plain fetch drops it and keeps getting the challenge. We detect the
 * challenge so the caller can retry with the captured cookie instead of parsing a challenge page
 * as if it were a product (title "Security Check", zero images).
 */
export function isBotChallenge(html: string, title: string): boolean {
  // Real product markers present → it's a genuine product page, never a challenge, even if the
  // title looks odd. Checked first so a challenge-looking title can't misclassify a real page.
  if (/__MODERN_ROUTER_DATA__|application\/ld\+json|og:image/i.test(html)) return false;
  if (/security\s*check|just\s+a\s+moment|please\s+(?:verify|complete)|human\s+verification|checking\s+your\s+browser|captcha/i.test(title)) return true;
  if (/security\s*check|captcha|gstatic\.com\/recaptcha|challenge-platform|verifying/i.test(html)) return true;
  return false;
}

/** Parse product info from a product page HTML (JSON-LD first, OG/Twitter/title as fallback) */
export function parseProductFromHtml(html: string, baseUrl: string): ProductIngest {
  const ld = extractJsonLdProduct(html);

  // title
  const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const title =
    (ld?.name && decodeEntities(String(ld.name))) ||
    getMeta(html, ["og:title", "twitter:title"]) ||
    (titleTag && decodeEntities(titleTag)) ||
    "";

  // price
  const ogPrice = getMeta(html, ["product:price:amount", "og:price:amount"]);
  const ogCur = getMeta(html, ["product:price:currency", "og:price:currency"]);
  const priceText = (ld && jsonLdPrice(ld)) || formatPrice(ogPrice, ogCur);

  // description
  const description =
    (ld?.description && decodeEntities(String(ld.description))) ||
    getMeta(html, ["og:description", "twitter:description", "description"]);

  // images: JSON-LD + OG + Twitter, all converted to absolute URLs, deduplicated
  const raw: string[] = [
    ...extractTikTokImages(html, baseUrl),
    ...jsonLdImages(ld ?? {}),
    ...(getMeta(html, ["og:image", "og:image:secure_url"]) ? [getMeta(html, ["og:image", "og:image:secure_url"])!] : []),
    ...(getMeta(html, ["twitter:image", "twitter:image:src"]) ? [getMeta(html, ["twitter:image", "twitter:image:src"])!] : []),
  ];
  const seen = new Set<string>();
  const images: string[] = [];
  for (const u of raw) {
    if (!u) continue;
    const abs = toAbsolute(decodeEntities(u), baseUrl);
    if (!/^https?:\/\//i.test(abs)) continue;
    if (seen.has(abs)) continue;
    seen.add(abs);
    images.push(abs);
  }

  return { title: title.trim(), priceText, description, images, sourceUrl: baseUrl };
}
