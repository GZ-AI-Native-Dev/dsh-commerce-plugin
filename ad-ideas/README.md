# ad-ideas — 创意广告素材库

爬取与参考视频同风格的竖屏 UGC 创意广告（10–30s 产品演示类）。
参考样本：`/root/video-make/mmexport1796177844677.mp4`（NUITY NEW SPHERE 食物切碎机广告）。

## 目录结构

```
ad-ideas/
├── scripts/crawl_ads.py     主爬虫（python，用 .venv 里的 playwright + 系统 yt-dlp）
├── scripts/ig_discover.py   IG 标签页发现工具（crawl_ads.py 的子功能，可单独跑）
├── videos/                  下载的广告视频（<source>_<id>.mp4，全部竖屏 3–90s）
├── meta.jsonl               每条视频的来源 URL、时长、分辨率、标签、抓取时间
├── cookies/                 各平台 cookies.txt（可选，解锁被封平台）
└── .venv/                   python 虚拟环境（playwright）
```

## 快速使用

```bash
cd /root/video-make/ad-ideas
# 默认：instagram + youtube，总量 20 条
.venv/bin/python scripts/crawl_ads.py

# 只爬 IG，换标签，最多 30 条
.venv/bin/python scripts/crawl_ads.py --sources instagram --total 30 \
    --tags kitchengadgets,amazonfinds,cleaninghack

# youtube 搜索词自定义
.venv/bin/python scripts/crawl_ads.py --sources youtube \
    --queries "ugc ad,kitchen gadget demo,amazon finds"
```

断点续爬：`meta.jsonl` 里的 id 会自动跳过，重复运行只补新内容。

## 各平台可达性（本机实测，美国机房 IP，2026-12-02）

| 平台     | 免登录 | 说明 |
|----------|--------|------|
| instagram | ✅ | hashtag 页（`/popular/<tag>/`）playwright 抓 reel 链接，yt-dlp 直接下。唯一完全可用的匿名源 |
| youtube   | ⚠️ 搜索可、下载被拦 | 播放流被 "Sign in to confirm you're not a bot"（IP 级，浏览器/所有 player_client/innertube/invidious 全试过了）。把 cookies.txt 放进 `cookies/youtube.txt` 解锁 |
| tiktok    | ❌ 403 | 搜索页和 Creative Center 都 403。`cookies/tiktok.txt` 解锁后脚本自动走 playwright 搜索页 |
| pinterest | ❌ 软封锁 | 匿名搜索返回空结果。`cookies/pinterest.txt` 解锁 |
| facebook  | ❌ 403 | Ad Library 403。`cookies/facebook.txt` 解锁后脚本从创意卡片 `<video>` 直下 fbcdn 流 |

cookies 获取：浏览器装 "Get cookies.txt LOCALLY" 扩展 → 登录平台 → 导出 Netscape 格式 `cookies.txt` → 放 `cookies/<平台>.txt`。

## 过滤规则

- 竖屏（宽 < 高）
- 时长 3–90 秒
- 下载后用 ffprobe 实测，不达标自动删除
- 分辨率 ≤1080p（省空间）

## 已知限制

- IG 单个标签页约 30–40 个 reel，其中 ~35% 是横版/长视频会被过滤，实际命中率 6–7 成
- `#tiktokmademedobuy` 这类长标签偶尔渲染 0 条，换个标签即可
- 每次运行 playwright 启动约 10s，IG 每个标签约 10s
