import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, writeFileSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import {
  REAL_CHROME_UA,
  MAX_TIKTOK_IMAGES,
  TIKTOK_EXTRACT_JS,
  ALI1688_EXTRACT_JS,
  AgentBrowserUnavailableError,
  isTikTokShopUrl,
  is1688OfferUrl,
  tiktokImageHash,
  ali1688ImageHash,
  imageContentHash,
  isAllowedTikTokImageUrl,
  isAllowedAli1688ImageUrl,
  slugify,
  sniffImageExt,
  extFromUrl,
  buildTikTokImagePlan,
  parseChainOutput,
  resolveBrowseBin,
  type TikTokExtracted,
} from "@/lib/tiktok-agent-browser";

// ─── fixtures：真实 TikTok CDN URL 形态（p16-oec-general-useast5.ttcdn-us.com，
//     tos-useast5-i-omjb5zjo8w-tx/<32位hash>~tplv-…-resize/crop-webp:W:H.webp?签名参数） ───

const ttImg = (hash: string, variant = "resize-webp:800:800") =>
  `https://p16-oec-general-useast5.ttcdn-us.com/tos-useast5-i-omjb5zjo8w-tx/${hash}~tplv-fhlh96nyum-${variant}.webp?dr=12190&t=555f072d&ps=933b5bde&shp=c940a200&shcp=9b759fb9&idc=useast5&from=3376456192`;

const GALLERY_HASHES = [
  "c0d4702fe74643049b352975d61c08c7", "a1b2c3d4e5f60718293a4b5c6d7e8f90",
  "0f1e2d3c4b5a69788796a5b4c3d2e1f0", "11223344556677889900aabbccddeeff",
  "abcdefabcdefabcdefabcdefabcdef12", "12345678123456781234567812345678",
  "98765432987654329876543298765432", "feedfacefeedfacefeedfacefeedface",
  "deadbeefdeadbeefdeadbeefdeadbeef",
];
const DETAIL_HASHES = [
  "5d42aac10dc94aa794e9a730b278fba4", "716c87052459485689151a4d4ff8c2ab",
  "00000000000000000000000000000001", "00000000000000000000000000000002",
  "00000000000000000000000000000003", "00000000000000000000000000000004",
  "00000000000000000000000000000005", "00000000000000000000000000000006",
  "00000000000000000000000000000007",
];
const SKU_NAMES = ["Black", "Gray", "Black-2pcs", "Gray-2pcs", "Purple", "Black Bundle", "Gray Bundle", "Purple Bundle"];
const SKU_HASHES = [
  "10000000000000000000000000000001", "10000000000000000000000000000002",
  "10000000000000000000000000000003", "10000000000000000000000000000004",
  "10000000000000000000000000000005", "10000000000000000000000000000006",
  "10000000000000000000000000000007", "10000000000000000000000000000008",
];

const PRODUCT_ID = "1732392794170430163";
const PRODUCT_TITLE = "Powerful Mini Turbo Jet Fan Handheld Blower - Portable Type-C Cordless Rechargeable";

/** 完整提取结果（真实商品结构：9 画廊 + 9 详情 + 8 SKU） */
function fullExtracted(): TikTokExtracted {
  return {
    ok: true,
    challenged: false,
    productId: PRODUCT_ID,
    title: PRODUCT_TITLE,
    priceText: "$17.56 - 28.54",
    description: "High-Speed Turbo Blower for car cleaning.",
    gallery: GALLERY_HASHES.map((h) => ttImg(h)),
    detail: DETAIL_HASHES.map((h) => ttImg(h, "resize-webp:790:1227")),
    sku: SKU_NAMES.map((name, i) => ({ name, url: ttImg(SKU_HASHES[i]) })),
  };
}

// ─── isTikTokShopUrl ───────────────────────────────────────────────

describe("isTikTokShopUrl", () => {
  it("识别 shop.tiktok.com 商品页", () => {
    expect(isTikTokShopUrl(`https://shop.tiktok.com/us/pdp/powerful-turbo-jet-fan/${PRODUCT_ID}`)).toBe(true);
    expect(isTikTokShopUrl("https://shop.tiktok.com/view/product/123")).toBe(true);
  });
  it("拒绝其它域名 / 非法 URL", () => {
    expect(isTikTokShopUrl("https://www.tiktok.com/@someone/video/123")).toBe(false);
    expect(isTikTokShopUrl("https://tiktok.com")).toBe(false); // 无 shop. 前缀
    expect(isTikTokShopUrl("https://example.com/p/1")).toBe(false);
    expect(isTikTokShopUrl("https://shop.tiktok.com.evil.com/p/1")).toBe(false);
    expect(isTikTokShopUrl("not a url")).toBe(false);
    expect(isTikTokShopUrl("")).toBe(false);
  });
});

// ─── tiktokImageHash ───────────────────────────────────────────────

describe("tiktokImageHash", () => {
  it("同一张图的 resize/crop 变体 hash 相同（去重键）", () => {
    const resize = ttImg("c0d4702fe74643049b352975d61c08c7", "resize-webp:800:800");
    const crop = ttImg("c0d4702fe74643049b352975d61c08c7", "crop-webp:800:800");
    expect(tiktokImageHash(resize)).toBe("c0d4702fe74643049b352975d61c08c7");
    expect(tiktokImageHash(resize)).toBe(tiktokImageHash(crop));
  });
  it("无 hash 的 URL 回退为整个 URL", () => {
    const u = "https://p16-oec-general-useast5.ttcdn-us.com/other.webp";
    expect(tiktokImageHash(u)).toBe(u);
  });
});

// ─── isAllowedTikTokImageUrl ───────────────────────────────────────

describe("isAllowedTikTokImageUrl", () => {
  it("放行 https + TikTok 系 CDN 域名", () => {
    for (const host of [
      "p16-oec-general-useast5.ttcdn-us.com",
      "p19-oec-general-useast5.tiktokcdn-us.com",
      "p19.tiktokcdn.com",
      "lf16-tiktok-web.tiktok.com",
      "p9-f2.byteoversea.com",
      "p3-ipv4.ibyteimg.com",
    ]) {
      expect(isAllowedTikTokImageUrl(`https://${host}/tos/x~tplv.webp?x=1`)).toBe(true);
    }
  });
  it("拒绝非 https、非白名单域名、非法 URL", () => {
    expect(isAllowedTikTokImageUrl("http://p16-oec-general-useast5.ttcdn-us.com/x.webp")).toBe(false);
    expect(isAllowedTikTokImageUrl("https://evil.com/x.webp")).toBe(false);
    expect(isAllowedTikTokImageUrl("https://ttcdn-us.com.evil.com/x.webp")).toBe(false); // 后缀必须落在主机名上
    expect(isAllowedTikTokImageUrl("https://internal-host/x.webp")).toBe(false);
    expect(isAllowedTikTokImageUrl("file:///etc/passwd")).toBe(false);
    expect(isAllowedTikTokImageUrl("not-a-url")).toBe(false);
    // 路径里带白名单域名不算（SSRF 常见伪装）
    expect(isAllowedTikTokImageUrl("https://internal/.ttcdn-us.com/x")).toBe(false);
  });
});

// ─── slugify ───────────────────────────────────────────────────────

describe("slugify", () => {
  it("SKU 规格名转 slug", () => {
    expect(slugify("Black")).toBe("black");
    expect(slugify("Black-2pcs")).toBe("black-2pcs");
    expect(slugify("Purple Bundle")).toBe("purple-bundle");
  });
  it("空/纯非拉丁名回退 sku，超长截断到 30", () => {
    expect(slugify("")).toBe("sku");
    expect(slugify("颜色/红色")).toBe("sku");
    expect(slugify("a".repeat(50))).toHaveLength(30);
  });
});

// ─── sniffImageExt ─────────────────────────────────────────────────

describe("sniffImageExt", () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Buffer.alloc(8)]);
  const webp = Buffer.concat([Buffer.from("RIFF", "ascii"), Buffer.alloc(4), Buffer.from("WEBP", "ascii"), Buffer.alloc(4)]);
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  it("按魔数识别 png/webp/jpg", () => {
    expect(sniffImageExt(png)).toBe("png");
    expect(sniffImageExt(webp)).toBe("webp");
    expect(sniffImageExt(jpg)).toBe("jpg");
  });
  it("无法识别返回 null（空/垃圾/过短）", () => {
    expect(sniffImageExt(Buffer.alloc(0))).toBeNull();
    expect(sniffImageExt(Buffer.from("hello world this is text!!"))).toBeNull();
    expect(sniffImageExt(Buffer.from([0x89, 0x50]))).toBeNull();
  });
});

// ─── extFromUrl ────────────────────────────────────────────────────

describe("extFromUrl", () => {
  it("从 URL 路径推断扩展名（忽略 query、统一小写、jpeg→jpg）", () => {
    expect(extFromUrl("https://x.com/a.jpg?q=1")).toBe("jpg");
    expect(extFromUrl("https://x.com/a.jpeg")).toBe("jpg");
    expect(extFromUrl("https://x.com/a.PNG")).toBe("png");
    expect(extFromUrl(ttImg("c0d4702fe74643049b352975d61c08c7"))).toBe("webp");
  });
  it("无扩展名/非法 URL 返回 null", () => {
    expect(extFromUrl("https://x.com/a.bin?b=1")).toBeNull();
    expect(extFromUrl("https://x.com/noext")).toBeNull();
    expect(extFromUrl("::bad::")).toBeNull();
  });
});

// ─── parseChainOutput ──────────────────────────────────────────────

describe("parseChainOutput", () => {
  it("解析 [cmd] result 行；重复命令名后行覆盖前行", () => {
    const stdout = [
      "[browse] Starting server...",
      `[useragent] User agent set: ${REAL_CHROME_UA}`,
      "[goto] Navigated to https://shop.tiktok.com/us/pdp/x/1 (200)",
      "[wait] Network idle",
      `[eval] ${JSON.stringify({ ok: true, gallery: ["u1", "u2"] })}`,
      "[download] Downloaded: /tmp/clipforge-tiktok-xxx/dl/gallery-01.img (45KB, image/webp)",
      "[download] ERROR: download failed: 403",
      "some noise line without brackets",
    ].join("\n");
    const map = parseChainOutput(stdout);
    expect(map.get("useragent")).toContain("Chrome/145");
    expect(map.get("eval")).toBe(JSON.stringify({ ok: true, gallery: ["u1", "u2"] }));
    expect(map.get("download")).toBe("ERROR: download failed: 403"); // 以最后一行为准
    expect(map.has("wait")).toBe(true);
    expect(map.size).toBe(6);
  });
  it("eval 的 JSON 结果保持单行（脚本返回字符串的约定）", () => {
    const payload = JSON.stringify({ ok: true, title: "Multi\nLine & <b>Tag</b>" });
    const map = parseChainOutput(`[eval] ${payload}\n`);
    expect(JSON.parse(map.get("eval")!)).toEqual({ ok: true, title: "Multi\nLine & <b>Tag</b>" });
  });
});

// ─── buildTikTokImagePlan（核心：顺序/命名/去重/上限） ──────────────

describe("buildTikTokImagePlan", () => {
  it("完整商品：画廊→详情→SKU 顺序、命名约定、画廊主图（og:image）排第一", () => {
    const plan = buildTikTokImagePlan(fullExtracted());
    expect(plan).toHaveLength(9 + 9 + 8);
    // 顺序与命名
    expect(plan.slice(0, 9).map((p) => p.name)).toEqual(
      Array.from({ length: 9 }, (_, i) => `gallery-${String(i + 1).padStart(2, "0")}`),
    );
    expect(plan.slice(9, 18).map((p) => p.name)).toEqual(
      Array.from({ length: 9 }, (_, i) => `detail-${String(i + 1).padStart(2, "0")}`),
    );
    expect(plan.slice(18).map((p) => p.name)).toEqual([
      "sku-black", "sku-gray", "sku-black-2pcs", "sku-gray-2pcs",
      "sku-purple", "sku-black-bundle", "sku-gray-bundle", "sku-purple-bundle",
    ]);
    // 类别标记
    expect(plan.every((p) => ["gallery", "detail", "sku"].includes(p.kind))).toBe(true);
    expect(plan.filter((p) => p.kind === "gallery")).toHaveLength(9);
    // 主图（og:image）排第一
    expect(plan[0].url).toBe(fullExtracted().gallery[0]);
  });

  it("按内容 hash 去重：SKU 图与画廊重复时保留画廊那份；同一图 resize/crop 变体只留一次", () => {
    const ex = fullExtracted();
    // SKU[0] 的图 = 画廊主图（换 crop 变体 URL，hash 相同）
    ex.sku = [{ name: "Black", url: ttImg(GALLERY_HASHES[0], "crop-webp:800:800") }];
    // 画廊第 2、3 张是同一张图（resize vs crop 变体）
    ex.gallery = [ex.gallery[0], ex.gallery[1], ttImg(GALLERY_HASHES[1], "crop-webp:800:800")];
    const plan = buildTikTokImagePlan(ex);
    expect(plan).toHaveLength(2 + 9); // 画廊去重后 2 张 + 详情 9 张；重复 SKU 不进清单
    expect(plan.map((p) => p.name)).toEqual([
      "gallery-01", "gallery-02",
      ...Array.from({ length: 9 }, (_, i) => `detail-${String(i + 1).padStart(2, "0")}`),
    ]);
    expect(plan.some((p) => p.kind === "sku")).toBe(false);
    // 画廊编号不因去重出现跳号
    expect(plan[0].url).toBe(ex.gallery[0]);
  });

  it("SKU slug 撞名时追加 -2 后缀；非 http(s) 的 URL 被过滤", () => {
    const ex = fullExtracted();
    ex.gallery = [];
    ex.detail = [];
    ex.sku = [
      { name: "Black", url: ttImg(SKU_HASHES[0]) },
      { name: "black", url: ttImg(SKU_HASHES[1]) }, // 同 slug（大小写折叠）
      { name: "Black", url: "javascript:alert(1)" }, // 非法协议 → 过滤
      { name: "Gray", url: ttImg(SKU_HASHES[2]) },
      { name: "", url: ttImg(SKU_HASHES[3]) }, // 空 slug → 按本组序号命名（第 4 个 SKU → sku-04）
    ];
    const plan = buildTikTokImagePlan(ex);
    expect(plan.map((p) => p.name)).toEqual(["sku-black", "sku-black-2", "sku-gray", "sku-04"]);
  });

  it("中文等非拉丁 SKU 规格名 → 按序号命名（sku-01..，保证唯一可读）", () => {
    const ex = fullExtracted();
    ex.gallery = [];
    ex.detail = [];
    ex.sku = [
      { name: "蓝色", url: ttImg(SKU_HASHES[0]) },
      { name: "红色", url: ttImg(SKU_HASHES[1]) },
      { name: "Black", url: ttImg(SKU_HASHES[2]) }, // 混合：拉丁名正常 slug
    ];
    const plan = buildTikTokImagePlan(ex);
    expect(plan.map((p) => p.name)).toEqual(["sku-01", "sku-02", "sku-black"]);
  });

  it(`总量上限 MAX_TIKTOK_IMAGES=${MAX_TIKTOK_IMAGES} 截断`, () => {
    const ex = fullExtracted();
    ex.gallery = Array.from({ length: 100 }, (_, i) => ttImg(`${String(i).padStart(32, "0")}`));
    ex.detail = [];
    ex.sku = [];
    const plan = buildTikTokImagePlan(ex);
    expect(plan).toHaveLength(MAX_TIKTOK_IMAGES);
    expect(plan[0].name).toBe("gallery-01");
    expect(plan[59].name).toBe("gallery-60");
  });
});

// ─── TIKTOK_EXTRACT_JS（在 jsdom 里直接执行页面内提取脚本） ─────────

/** 构造与真实页面同构的 __MODERN_ROUTER_DATA__ 数据块 */
function buildRouterData(productId = PRODUCT_ID) {
  return {
    loaderData: {
      product_detail: {
        productInfo: {
          product_info: {
            product_id: productId,
            title: PRODUCT_TITLE,
            images: GALLERY_HASHES.map((h) => ({ url_list: [ttImg(h)] })),
            desc_blocks: [
              { type: "text", text: "High-Speed Turbo Blower", rich_text: { template: "{{SGlna_0}}" } },
              ...DETAIL_HASHES.map((h) => ({
                type: "image",
                image: { width: 790, height: 1227, uri: `tos-useast5-i-omjb5zjo8w-tx/${h}`, url_list: [ttImg(h, "resize-webp:790:1227")] },
              })),
              { type: "image", image: { width: 1, height: 1, uri: "tos-x/no-url-list" } }, // 无 url_list → 过滤
            ],
            price: {
              symbol_position: 1,
              is_interval_price: true,
              real_price: "$17.56 - 28.54",
              currency: "USD",
              currency_symbol: "$",
              min_sku_price: "17.56",
            },
            sale_props: [
              {
                prop_name: "Color",
                sale_prop_values: SKU_NAMES.map((name, i) => ({
                  prop_value: name,
                  prop_value_id: `76376717575835993${i}`,
                  image: { url_list: [ttImg(SKU_HASHES[i])] },
                })),
              },
            ],
            skus: [], // 旧字段，图片以 sale_props 为准
          },
        },
      },
    },
  };
}

function runExtractJs(): TikTokExtracted {
  return JSON.parse(eval(TIKTOK_EXTRACT_JS) as string);
}

describe("TIKTOK_EXTRACT_JS（页面内提取脚本）", () => {
  const originalTitle = document.title;
  const setBodyText = (text: string) => {
    (document.body as HTMLElement & { innerText?: string }).innerText = text;
  };
  beforeEach(() => {
    window.history.pushState({}, "", `/us/pdp/powerful-turbo-jet-fan-100000-rpm/${PRODUCT_ID}`);
    document.getElementById("__MODERN_ROUTER_DATA__")?.remove();
    document.querySelector('meta[property="og:description"]')?.remove();
    document.title = originalTitle;
    setBodyText("");
  });
  afterEach(() => {
    document.getElementById("__MODERN_ROUTER_DATA__")?.remove();
    document.querySelector('meta[property="og:description"]')?.remove();
    document.title = originalTitle;
  });

  it("从 __MODERN_ROUTER_DATA__ 提取 title/价格/三类图（og:description 优先）", () => {
    const el = document.createElement("div");
    el.id = "__MODERN_ROUTER_DATA__";
    el.textContent = JSON.stringify(buildRouterData());
    document.body.appendChild(el);
    const meta = document.createElement("meta");
    meta.setAttribute("property", "og:description");
    meta.setAttribute("content", "Official og description text");
    document.head.appendChild(meta);

    const out = runExtractJs();
    expect(out.ok).toBe(true);
    expect(out.challenged).toBe(false);
    expect(out.productId).toBe(PRODUCT_ID);
    expect(out.title).toBe(PRODUCT_TITLE);
    expect(out.priceText).toBe("$17.56 - 28.54");
    expect(out.description).toBe("Official og description text");
    expect(out.gallery).toEqual(GALLERY_HASHES.map((h) => ttImg(h)));
    expect(out.detail).toEqual(DETAIL_HASHES.map((h) => ttImg(h, "resize-webp:790:1227"))); // 无 url_list 的块被过滤
    expect(out.sku.map((s) => s.name)).toEqual(SKU_NAMES);
    expect(out.sku.map((s) => s.url)).toEqual(SKU_HASHES.map((h) => ttImg(h)));
  });

  it("无 og:description 时用 desc_blocks 文本块拼接", () => {
    const el = document.createElement("div");
    el.id = "__MODERN_ROUTER_DATA__";
    el.textContent = JSON.stringify(buildRouterData());
    document.body.appendChild(el);

    const out = runExtractJs();
    expect(out.description).toBe("High-Speed Turbo Blower");
  });

  it("product_id 与 URL 尾部 ID 不一致 → ok=false（排除嵌入的其它商品数据）", () => {
    const el = document.createElement("div");
    el.id = "__MODERN_ROUTER_DATA__";
    el.textContent = JSON.stringify(buildRouterData("9999999999999999999")); // 页面数据是另一个商品
    document.body.appendChild(el);

    const out = runExtractJs();
    expect(out.ok).toBe(false);
    expect(out.gallery).toEqual([]);
  });

  it("验证码/安全拦截页（无 router data + Security Check 标题）→ challenged=true", () => {
    document.title = "Security Check";
    (document.body as HTMLElement & { innerText?: string }).innerText = "Please verify you are human. captcha slider";
    const out = runExtractJs();
    expect(out.ok).toBe(false);
    expect(out.challenged).toBe(true);
    expect(out.productId).toBe(PRODUCT_ID); // 仍带出 URL 里的商品 ID 供诊断
  });

  it("router data 存在但 JSON 损坏 → ok=false 不抛异常", () => {
    const el = document.createElement("div");
    el.id = "__MODERN_ROUTER_DATA__";
    el.textContent = "{broken json!!";
    document.body.appendChild(el);
    expect(() => runExtractJs()).not.toThrow();
    expect(runExtractJs().ok).toBe(false);
  });
});

// ─── resolveBrowseBin ──────────────────────────────────────────────

describe("resolveBrowseBin", () => {
  it("BROWSE_BIN 环境变量优先（指向存在的文件即生效）", () => {
    const dir = mkdtempSync(join(tmpdir(), "clipforge-browse-bin-"));
    try {
      const fake = join(dir, "browse");
      writeFileSync(fake, "#!/bin/sh\n", { mode: 0o755 });
      const prev = process.env.BROWSE_BIN;
      process.env.BROWSE_BIN = fake;
      try {
        expect(resolveBrowseBin()).toBe(fake);
      } finally {
        if (prev === undefined) delete process.env.BROWSE_BIN;
        else process.env.BROWSE_BIN = prev;
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

// ─── 错误类型 ──────────────────────────────────────────────────────

describe("AgentBrowserUnavailableError", () => {
  it("带 name 与 detail message", () => {
    const e = new AgentBrowserUnavailableError("not found");
    expect(e).toBeInstanceOf(Error);
    expect(e.name).toBe("AgentBrowserUnavailableError");
    expect(e.message).toBe("not found");
  });
});
