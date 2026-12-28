import { describe, it, expect } from "vitest";
import {
  parseProductFromHtml,
  decodeEntities,
  getMeta,
  toAbsolute,
  extractJsonLdProduct,
  isBotChallenge,
} from "@/lib/product-ingest";

describe("product-ingest helpers", () => {
  it("decodeEntities 解码常见实体并归一空白", () => {
    expect(decodeEntities("A &amp; B&#39;s  caf&#xe9;")).toBe("A & B's café");
  });
  it("getMeta 兼容 property/name 与属性顺序", () => {
    expect(getMeta(`<meta property="og:title" content="Hi">`, ["og:title"])).toBe("Hi");
    expect(getMeta(`<meta content="Yo" name="twitter:title">`, ["twitter:title"])).toBe("Yo");
  });
  it("toAbsolute 解析相对路径", () => {
    expect(toAbsolute("/img/a.jpg", "https://shop.com/p/1")).toBe("https://shop.com/img/a.jpg");
    expect(toAbsolute("https://cdn.com/x.jpg", "https://shop.com")).toBe("https://cdn.com/x.jpg");
  });
});

describe("parseProductFromHtml", () => {
  it("JSON-LD Product 优先：取 name/价格(带币种)/描述/图片", () => {
    const html = `<html><head><title>Store</title>
      <script type="application/ld+json">${JSON.stringify({
        "@context": "https://schema.org",
        "@type": "Product",
        name: "云柔加厚抽纸",
        description: "3层加厚，囤货必备",
        image: ["https://cdn.shop.com/a.jpg", "https://cdn.shop.com/b.jpg"],
        offers: { "@type": "Offer", price: "39.9", priceCurrency: "CNY" },
      })}</script></head><body></body></html>`;
    const p = parseProductFromHtml(html, "https://shop.com/p/1");
    expect(p.title).toBe("云柔加厚抽纸");
    expect(p.priceText).toBe("¥39.9");
    expect(p.description).toContain("囤货必备");
    expect(p.images).toEqual(["https://cdn.shop.com/a.jpg", "https://cdn.shop.com/b.jpg"]);
  });

  it("JSON-LD 在 @graph 数组里也能找到 Product", () => {
    const html = `<script type="application/ld+json">${JSON.stringify({
      "@graph": [{ "@type": "WebSite" }, { "@type": "Product", name: "X", offers: { price: 5.9, priceCurrency: "USD" } }],
    })}</script>`;
    const node = extractJsonLdProduct(html);
    expect(node?.name).toBe("X");
    expect(parseProductFromHtml(html, "https://s.com").priceText).toBe("$5.9");
  });

  it("无 JSON-LD → OpenGraph 兜底（含相对图片转绝对）", () => {
    const html = `<head>
      <meta property="og:title" content="精华液 30ml">
      <meta property="og:description" content="紧致抗老">
      <meta property="og:image" content="/static/serum.jpg">
      <meta property="product:price:amount" content="129">
      <meta property="product:price:currency" content="USD">
    </head>`;
    const p = parseProductFromHtml(html, "https://brand.com/products/serum");
    expect(p.title).toBe("精华液 30ml");
    expect(p.description).toBe("紧致抗老");
    expect(p.priceText).toBe("$129");
    expect(p.images).toEqual(["https://brand.com/static/serum.jpg"]);
  });

  it("无 JSON-LD / 无 OG → <title> + meta description 兜底", () => {
    const html = `<head><title>神奇拖把 - 天猫</title><meta name="description" content="一拖即净"></head>`;
    const p = parseProductFromHtml(html, "https://x.tmall.com/item");
    expect(p.title).toBe("神奇拖把 - 天猫");
    expect(p.description).toBe("一拖即净");
    expect(p.images).toEqual([]);
  });

  it("图片去重（JSON-LD 与 og:image 同一张只留一份）", () => {
    const html = `
      <script type="application/ld+json">${JSON.stringify({ "@type": "Product", name: "A", image: "https://c.com/x.jpg" })}</script>
      <meta property="og:image" content="https://c.com/x.jpg">
      <meta name="twitter:image" content="https://c.com/y.jpg">`;
    const p = parseProductFromHtml(html, "https://c.com");
    expect(p.images).toEqual(["https://c.com/x.jpg", "https://c.com/y.jpg"]);
  });
});

// Regression suite for parsing bugs (reproduced from audit workflow): apostrophe truncation / double-decode / duplicate price symbol / $0
describe("product-ingest 解析健壮性回归", () => {
  it("getMeta：双引号 content 内含单引号不被截断", () => {
    expect(getMeta(`<meta property="og:title" content="Tom's Coffee Mug">`, ["og:title"])).toBe("Tom's Coffee Mug");
  });
  it("getMeta：单引号 content 内含双引号不被截断", () => {
    expect(getMeta(`<meta name="twitter:title" content='Say "Hi" now'>`, ["twitter:title"])).toBe('Say "Hi" now');
  });
  it("getMeta：既有简单用例不回归", () => {
    expect(getMeta(`<meta property="og:title" content="Hi">`, ["og:title"])).toBe("Hi");
    expect(getMeta(`<meta content="Yo" name="twitter:title">`, ["twitter:title"])).toBe("Yo");
  });
  it("decodeEntities：不二次解码已转义实体（&amp;#39; 保留为 &#39;）", () => {
    expect(decodeEntities("Tom&amp;#39;s")).toBe("Tom&#39;s");
    expect(decodeEntities("5 &amp;lt; 10")).toBe("5 &lt; 10");
  });
  it("decodeEntities：既有混合用例不回归", () => {
    expect(decodeEntities("A &amp; B&#39;s  caf&#xe9;")).toBe("A & B's café");
  });
  it("价格：已自带符号不重复加（$19.99 不变 $$19.99）", () => {
    const html = `<script type="application/ld+json">${JSON.stringify({ "@type": "Product", name: "X", offers: { price: "$19.99", priceCurrency: "USD" } })}</script>`;
    expect(parseProductFromHtml(html, "https://s.com").priceText).toBe("$19.99");
  });
  it("价格：0 / 负数视为无效（不产出 $0）", () => {
    const mk = (price: unknown) => `<script type="application/ld+json">${JSON.stringify({ "@type": "Product", name: "X", offers: { price, priceCurrency: "USD" } })}</script>`;
    expect(parseProductFromHtml(mk(0), "https://s.com").priceText).toBeUndefined();
    expect(parseProductFromHtml(mk("-5"), "https://s.com").priceText).toBeUndefined();
  });
  it("价格：纯数字正常加符号", () => {
    const html = `<script type="application/ld+json">${JSON.stringify({ "@type": "Product", name: "X", offers: { price: 19.99, priceCurrency: "USD" } })}</script>`;
    expect(parseProductFromHtml(html, "https://s.com").priceText).toBe("$19.99");
  });
  it("解析：含撇号标题 + 自带符号价格端到端正确", () => {
    const html = `<head>
      <meta property="og:title" content="L'Oréal Men's Serum">
      <script type="application/ld+json">${JSON.stringify({ "@type": "Product", name: "", offers: { price: "$29.90", priceCurrency: "USD" } })}</script>
    </head>`;
    const p = parseProductFromHtml(html, "https://shop.com/p");
    expect(p.title).toBe("L'Oréal Men's Serum");
    expect(p.priceText).toBe("$29.90");
  });
});

it("extracts only current TikTok product gallery, excluding reviews and related products", () => {
  const html = `<script type="application/json" id="__MODERN_ROUTER_DATA__">${JSON.stringify({ loaderData: { page: { page_config: { components_map: [
    { component_data: { product_info: { product_id: "123", images: [{ url_list: ["https://cdn.example/a.webp", "https://mirror.example/a.webp"] }, { url_list: ["https://cdn.example/b.webp"] }] }, review_info: { images: ["https://cdn.example/review.webp"] } } },
    { component_data: { product_info: { product_id: "456", images: [{ url_list: ["https://cdn.example/other.webp"] }] } } },
  ] } } } })}</script>`;
  expect(parseProductFromHtml(html, "https://shop.tiktok.com/us/pdp/shaver/123").images).toEqual(["https://cdn.example/a.webp", "https://cdn.example/b.webp"]);
  expect(parseProductFromHtml(html, "https://shop.tiktok.com/us/pdp/shaver/789").images).toEqual([]);
});

describe("isBotChallenge", () => {
  it("识别 TikTok Security Check 页（标题命中 + 无商品标记）", () => {
    expect(isBotChallenge("<html><title>Security Check</title></html>", "Security Check")).toBe(true);
  });
  it("识别 Cloudflare Just a moment 挑战页", () => {
    expect(isBotChallenge("<html><body>checking your browser</body></html>", "Just a moment...")).toBe(true);
  });
  it("有真实商品标记时不判为挑战（标题再怪也不算）", () => {
    const real = `<html><title>Security Check</title><script type="application/ld+json">{"@type":"Product","name":"X"}</script></html>`;
    expect(isBotChallenge(real, "Security Check")).toBe(false);
  });
  it("og:image 存在即视为真实商品页", () => {
    expect(isBotChallenge(`<html><meta property="og:image" content="/a.jpg"><title>验证中</title></html>`, "验证中")).toBe(false);
  });
  it("普通空页（无挑战标记、无商品标记）不判为挑战", () => {
    expect(isBotChallenge("<html><body>nothing</body></html>", "")).toBe(false);
  });
});
