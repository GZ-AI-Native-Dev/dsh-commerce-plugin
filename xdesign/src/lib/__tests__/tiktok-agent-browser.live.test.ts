import { describe, it, expect } from "vitest";
import { readFile, rm } from "fs/promises";
import {
  AgentBrowserUnavailableError,
  isAllowedTikTokImageUrl,
  scrapeTikTokProductViaBrowser,
  sniffImageExt,
  type TikTokBrowserScrape,
} from "@/lib/tiktok-agent-browser";

/**
 * Live 端到端测试：默认跳过，`LIVE_TIKTOK_E2E=1 pnpm vitest run src/lib/__tests__/tiktok-agent-browser.live.test.ts`
 * 才执行。验证 agent browser（真实 Chrome UA）通道对真实 TikTok Shop 商品页的完整行为：
 * 通过 WAF → 从 __MODERN_ROUTER_DATA__ 提取 → 浏览器网络栈下载该商品全部图片。
 *
 * 基线商品（人工核实过）：画廊 9 张（gallery-01 即 og:image 主图）+ 详情长图 9 张 + SKU 8 张 = 26 张。
 */
const LIVE_URL =
  process.env.LIVE_TIKTOK_URL ||
  "https://shop.tiktok.com/us/pdp/powerful-turbo-jet-fan-100000-rpm-portable-rechargeable/1732392794170430163";

const runLive = !!process.env.LIVE_TIKTOK_E2E;

describe.skipIf(!runLive)("scrapeTikTokProductViaBrowser (live E2E)", () => {
  it(
    "真实商品页：通过 WAF、提取权威数据、下载该商品全部图（画廊+详情+SKU）",
    { timeout: 300_000 },
    async () => {
      let scrape: TikTokBrowserScrape;
      try {
        scrape = await scrapeTikTokProductViaBrowser(LIVE_URL);
      } catch (e) {
        if (e instanceof AgentBrowserUnavailableError) {
          console.warn("跳过：本机没有 gstack browse 二进制 ->", e.message);
          return;
        }
        throw e;
      }
      try {
        const { extracted: ex, plan, files } = scrape;

        // —— 权威数据提取 ——
        expect(ex.challenged).toBe(false);
        expect(ex.ok).toBe(true);
        expect(ex.productId).toBe("1732392794170430163");
        expect(ex.title).toContain("Turbo Jet Fan");
        expect(ex.priceText).toMatch(/^\$[\d.]+/);
        expect(ex.gallery).toHaveLength(9);
        expect(ex.detail).toHaveLength(9);
        expect(ex.sku).toHaveLength(8);
        expect(ex.sku.every((s) => s.name.length > 0)).toBe(true);

        // —— 下载清单：全部为 TikTok 系 CDN 的 https 图，主图排第一 ——
        expect(plan).toHaveLength(26);
        expect(plan.every((p) => isAllowedTikTokImageUrl(p.url))).toBe(true);
        expect(plan[0].kind).toBe("gallery");
        expect(plan[0].name).toBe("gallery-01");
        expect(plan[9].name).toBe("detail-01");
        expect(plan[18].name).toBe("sku-black");

        // —— 浏览器网络栈下载：全部成功、均为可识别的图片格式、体积合理 ——
        expect(files).toHaveLength(26);
        for (const f of files) {
          const buf = await readFile(f.tmpPath);
          expect(buf.byteLength).toBeGreaterThan(1000);
          expect(sniffImageExt(buf)).not.toBeNull();
        }
      } finally {
        await rm(scrape.workDir, { recursive: true, force: true }).catch(() => {});
      }
    },
  );
});
