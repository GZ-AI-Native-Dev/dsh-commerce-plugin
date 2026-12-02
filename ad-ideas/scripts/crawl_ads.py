#!/usr/bin/env python3
"""爬取创意广告视频（UGC 带货/产品演示风格）。

数据源与本机可达性（2026-12-02 实测，美国机房 IP）：
  instagram  ✅ 免登录（hashtag 页 playwright 抓取 + yt-dlp 下载）
  youtube    ✅ 免登录（yt-dlp 搜索 + 下载，下载后 ffprobe 过滤竖屏）
  tiktok     ⛔ 403，需要 cookies.txt（浏览器导出）解锁搜索页
  pinterest  ⛔ 软封锁（空结果），需要 cookies.txt 解锁视频搜索
  facebook   ⛔ Ad Library 403，需要 cookies.txt 解锁，直下 fbcdn 视频

用法：
  .venv/bin/python scripts/crawl_ads.py --sources instagram,youtube --per-source 10
  # 有 cookie 时：
  .venv/bin/python scripts/crawl_ads.py --sources tiktok,pinterest,facebook \
      --cookies tiktok.txt --cookies pinterest.txt --cookies facebook.txt

cookie 文件：Netscape cookies.txt，浏览器装 "Get cookies.txt" 扩展导出。

输出：
  videos/<source>_<id>.mp4   下载的视频（已过滤：竖屏、3–90 秒）
  meta.jsonl                 每条记录 {source,id,url,title,duration,width,height,crawled_at}
  resume：已下载过的 id 自动跳过
"""
import argparse
import json
import os
import re
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VIDEOS = ROOT / "videos"
META = ROOT / "meta.jsonl"
CHROME = "/root/.cache/ms-playwright/chromium-1208/chrome-linux64/chrome"
UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
      "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")

IG_TAGS = ["foodchopper", "kitchengadgets", "amazonfinds", "tiktokmademedobuy",
           "ugcad", "viralproducts", "cleaninghack", "beautyfinds", "homehack"]
YT_QUERIES = ["tiktok made me buy it", "ugc product demo ad", "amazon finds kitchen gadget",
              "satisfying product review short", "viral gadget demo", "food chopper review"]
TT_KEYWORDS = ["food chopper", "kitchen gadget", "amazon find", "ugc ad"]
PIN_KEYWORDS = ["kitchen gadget video", "amazon finds", "ugc ad", "product demo"]
FB_KEYWORDS = ["food chopper", "kitchen gadget", "amazon find", "ugc"]

MIN_DUR, MAX_DUR = 3, 90


def log(msg: str) -> None:
    print(f"[crawl] {msg}", flush=True)


def load_done() -> set:
    done = set()
    if META.exists():
        for line in META.read_text().splitlines():
            try:
                done.add(json.loads(line).get("id", ""))
            except json.JSONDecodeError:
                pass
    return done


def save_meta(rec: dict) -> None:
    rec = {"crawled_at": datetime.now(timezone.utc).isoformat(), **rec}
    with META.open("a") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")


def ffprobe(path: Path) -> dict | None:
    try:
        out = subprocess.run(
            ["ffprobe", "-v", "error", "-select_streams", "v:0",
             "-show_entries", "stream=width,height", "-show_entries",
             "format=duration", "-of", "json", str(path)],
            capture_output=True, text=True, timeout=20).stdout
        d = json.loads(out)
        s = d["streams"][0]
        return {"width": s["width"], "height": s["height"],
                "duration": float(d["format"]["duration"])}
    except Exception:
        return None


def is_creative_ad(path: Path) -> bool:
    """竖屏 + 3–90s 才算创意广告素材。"""
    info = ffprobe(path)
    if not info:
        return False
    return info["width"] < info["height"] and MIN_DUR <= info["duration"] <= MAX_DUR


def ytdlp_download(url: str, vid: str) -> Path | None:
    VIDEOS.mkdir(exist_ok=True)
    # 统一用临时名，成功后按平台重命名
    tmp = VIDEOS / f"_dl_{vid}.%(ext)s"
    cmd = ["yt-dlp", "--no-playlist", "--no-warnings",
           "-f", "bv*[height<=1080][ext=mp4]+ba[ext=m4a]/b[ext=mp4]/b",
           "--merge-output-format", "mp4",
           "--write-info-json", "-o", str(tmp)]
    ck = ROOT / "cookies" / "youtube.txt"
    if ck.exists():
        cmd += ["--cookies", str(ck)]
    cmd.append(url)
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
    if r.returncode != 0:
        log(f"  download failed: {url} :: {r.stderr.strip().splitlines()[-1] if r.stderr.strip() else '?'}")
        return None
    files = [f for f in VIDEOS.glob(f"_dl_{vid}.*")
             if f.suffix in (".mp4", ".mkv", ".webm")]
    if not files:
        return None
    return files[0]


def rename_and_meta(path: Path, source: str, url: str, title: str,
                    extra: dict | None = None) -> bool:
    info = ffprobe(path)
    if not info or not is_creative_ad(path):
        path.unlink(missing_ok=True)
        log(f"  rejected (not vertical/short): {url}")
        return False
    vid = re.search(r"([A-Za-z0-9_-]{6,})", url.split("?")[0].rstrip("/").rsplit("/", 1)[-1])
    vid = vid.group(1) if vid else path.stem
    final = VIDEOS / f"{source}_{vid}.mp4"
    if final.exists():
        path.unlink(missing_ok=True)
        return False
    path.replace(final)
    # 清掉 yt-dlp 的 info json
    for j in VIDEOS.glob(f"_dl_{vid}.info.json"):
        j.unlink(missing_ok=True)
    rec = {"source": source, "id": vid, "url": url, "title": title[:120],
           "duration": round(info["duration"], 1), "width": info["width"],
           "height": info["height"], **(extra or {})}
    save_meta(rec)
    log(f"  ✓ {final.name} ({rec['duration']}s {info['width']}x{info['height']})")
    return True


def ig_cookies() -> list:
    cfile = ROOT / "cookies" / "instagram.txt"
    if not cfile.exists():
        return []
    cookies = []
    for line in cfile.read_text().splitlines():
        if line.startswith("#") or not line.strip():
            continue
        parts = line.split("\t")
        if len(parts) >= 7:
            cookies.append({"name": parts[5], "value": parts[6],
                            "domain": parts[0].lstrip("."), "path": parts[2]})
    return cookies


def crawl_instagram(tags: list, per_tag: int, done: set, budget: int) -> int:
    from playwright.sync_api import sync_playwright
    urls: list[tuple[str, str]] = []  # (url, tag)
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--disable-dev-shm-usage"])
        ctx = b.new_context(user_agent=UA, locale="en-US",
                            viewport={"width": 1366, "height": 900})
        ck = ig_cookies()
        if ck:
            ctx.add_cookies(ck)
            log(f"instagram: {len(ck)} cookies loaded")
        for tag in tags:
            page = ctx.new_page()
            try:
                page.goto(f"https://www.instagram.com/popular/{tag}/",
                          wait_until="domcontentloaded", timeout=45000)
                page.wait_for_timeout(4500)
                hrefs = page.eval_on_selector_all(
                    'a[href*="/reel/"], a[href*="/p/"]',
                    "els => els.map(e => e.href)")
                need = min(per_tag, budget)
                got = 0
                for h in hrefs:
                    u = h.split("?")[0]
                    if any(d in u for d in done) or u in [x[0] for x in urls]:
                        continue
                    urls.append((u, tag))
                    got += 1
                    if got >= need:
                        break
                log(f"instagram tag #{tag}: {got} urls")
            except Exception as e:
                log(f"instagram tag #{tag} failed: {e}")
            finally:
                page.close()
            if len(urls) >= budget:
                break
        b.close()
    ok = 0
    for u, tag in urls:
        if u in done or budget <= 0:
            continue
        vid = u.rstrip("/").rsplit("/", 1)[-1]
        tmp = ytdlp_download(u, vid)
        if tmp and rename_and_meta(tmp, "instagram", u, f"#{tag}", {"tag": tag}):
            done.add(vid)
            ok += 1
            budget -= 1
        time.sleep(1)
    return ok


def crawl_youtube(queries: list, per_query: int, done: set, budget: int) -> int:
    ok = 0
    for q in queries:
        if budget <= 0:
            break
        r = subprocess.run(
            ["yt-dlp", "--flat-playlist", "--no-warnings", "-J",
             f"ytsearch{max(5, per_query * 3)}:{q}"],
            capture_output=True, text=True, timeout=90)
        if r.returncode != 0:
            log(f"youtube search failed: {q}")
            continue
        entries = json.loads(r.stdout).get("entries", [])
        log(f"youtube '{q}': {len(entries)} candidates")
        for e in entries:
            if ok >= per_query or budget <= 0:
                break
            eid = e.get("id", "")
            if not eid or eid in done:
                continue
            dur = e.get("duration") or 0
            if not (MIN_DUR <= dur <= MAX_DUR):
                continue
            u = f"https://www.youtube.com/watch?v={eid}"
            tmp = ytdlp_download(u, eid)
            if tmp and rename_and_meta(tmp, "youtube", u, e.get("title", ""),
                                       {"query": q, "views": e.get("view_count") or 0}):
                done.add(eid)
                ok += 1
                budget -= 1
    return ok


def _pw_cookies(names: list, ctx) -> None:
    loaded = 0
    for n in names:
        f = ROOT / "cookies" / n
        if not f.exists():
            continue
        for line in f.read_text().splitlines():
            if line.startswith("#") or not line.strip():
                continue
            parts = line.split("\t")
            if len(parts) >= 7:
                try:
                    ctx.add_cookies({"name": parts[5], "value": parts[6],
                                     "domain": parts[0].lstrip("."), "path": parts[2]})
                    loaded += 1
                except Exception:
                    pass
    log(f"cookies loaded: {loaded}")


def crawl_tiktok(keywords: list, per_kw: int, done: set, budget: int) -> int:
    from playwright.sync_api import sync_playwright
    ok = 0
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--disable-dev-shm-usage"])
        ctx = b.new_context(user_agent=UA, locale="en-US",
                            viewport={"width": 1366, "height": 900})
        _pw_cookies(["tiktok.txt"], ctx)
        for kw in keywords:
            if budget <= 0:
                break
            page = ctx.new_page()
            try:
                page.goto(f"https://www.tiktok.com/search/video?q={kw.replace(' ', '+')}",
                          wait_until="domcontentloaded", timeout=45000)
                page.wait_for_timeout(5000)
                hrefs = page.eval_on_selector_all('a[href*="/video/"]',
                                                  "els => els.map(e => e.href)")
                hrefs = [h.split("?")[0] for h in hrefs if h.split("?")[0] not in done]
                log(f"tiktok '{kw}': {len(hrefs)} urls")
                for h in hrefs[:per_kw]:
                    if budget <= 0:
                        break
                    vid = h.rstrip("/").rsplit("/", 1)[-1]
                    tmp = ytdlp_download(h, vid)
                    if tmp and rename_and_meta(tmp, "tiktok", h, kw):
                        done.add(vid)
                        ok += 1
                        budget -= 1
                    time.sleep(1)
            except Exception as e:
                log(f"tiktok '{kw}' failed: {e}")
            finally:
                page.close()
        b.close()
    return ok


def crawl_pinterest(keywords: list, per_kw: int, done: set, budget: int) -> int:
    from playwright.sync_api import sync_playwright
    ok = 0
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--disable-dev-shm-usage"])
        ctx = b.new_context(user_agent=UA, locale="en-US",
                            viewport={"width": 1366, "height": 900})
        _pw_cookies(["pinterest.txt"], ctx)
        for kw in keywords:
            if budget <= 0:
                break
            page = ctx.new_page()
            try:
                page.goto(f"https://www.pinterest.com/search/videos/?q={kw.replace(' ', '+')}",
                          wait_until="domcontentloaded", timeout=45000)
                page.wait_for_timeout(5000)
                hrefs = page.eval_on_selector_all('a[href*="/pin/"]',
                                                  "els => els.map(e => e.href)")
                hrefs = [h.split("?")[0] for h in hrefs if h.split("?")[0] not in done]
                log(f"pinterest '{kw}': {len(hrefs)} urls")
                for h in hrefs[:per_kw]:
                    if budget <= 0:
                        break
                    vid = h.rstrip("/").rsplit("/", 1)[-1]
                    tmp = ytdlp_download(h, vid)
                    if tmp and rename_and_meta(tmp, "pinterest", h, kw):
                        done.add(vid)
                        ok += 1
                        budget -= 1
                    time.sleep(1)
            except Exception as e:
                log(f"pinterest '{kw}' failed: {e}")
            finally:
                page.close()
        b.close()
    return ok


def crawl_facebook(keywords: list, per_kw: int, done: set, budget: int) -> int:
    """Ad Library 创意卡片内嵌 <video>，直接下 fbcdn 签名地址。"""
    from playwright.sync_api import sync_playwright
    ok = 0
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True,
                              args=["--no-sandbox", "--disable-dev-shm-usage"])
        ctx = b.new_context(user_agent=UA, locale="en-US",
                            viewport={"width": 1366, "height": 900})
        _pw_cookies(["facebook.txt"], ctx)
        for kw in keywords:
            if budget <= 0:
                break
            page = ctx.new_page()
            try:
                url = ("https://www.facebook.com/ads/library/"
                       "?active_status=active&ad_type=all&country=US"
                       f"&q={kw.replace(' ', '%20')}&search_type=keyword_unordered"
                       "&media_type=video")
                page.goto(url, wait_until="domcontentloaded", timeout=45000)
                page.wait_for_timeout(6000)
                for _ in range(5):  # 滚动加载
                    page.mouse.wheel(0, 2500)
                    page.wait_for_timeout(1500)
                vids = page.evaluate("""
                    () => Array.from(document.querySelectorAll('video'))
                          .map(v => v.currentSrc || v.src)
                          .filter(s => s && s.startsWith('http'))""")
                log(f"facebook '{kw}': {len(vids)} video urls")
                for src in vids[:per_kw]:
                    if budget <= 0:
                        break
                    data = ctx.request.get(src)
                    if data.status != 200:
                        continue
                    body = data.body()
                    if len(body) < 200_000:
                        continue
                    stamp = datetime.now().strftime("%H%M%S")
                    fp = VIDEOS / f"facebook_{stamp}_{len(body) // 1024}kb.mp4"
                    fp.write_bytes(body)
                    info = ffprobe(fp)
                    if info and info["width"] < info["height"] and MIN_DUR <= info["duration"] <= MAX_DUR:
                        save_meta({"source": "facebook",
                                   "id": f"{stamp}_{len(body) // 1024}kb",
                                   "url": src, "title": kw,
                                   "duration": round(info["duration"], 1),
                                   "width": info["width"], "height": info["height"]})
                        ok += 1
                        budget -= 1
                        log(f"  ✓ {fp.name}")
                    else:
                        fp.unlink(missing_ok=True)
            except Exception as e:
                log(f"facebook '{kw}' failed: {e}")
            finally:
                page.close()
        b.close()
    return ok


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--sources", default="instagram,youtube")
    ap.add_argument("--per-source", type=int, default=10,
                    help="每个关键词/标签最多下载条数")
    ap.add_argument("--total", type=int, default=20,
                    help="本次运行最多新增下载总数")
    ap.add_argument("--tags", default=",".join(IG_TAGS), help="instagram 标签，逗号分隔")
    ap.add_argument("--queries", default=",".join(YT_QUERIES), help="youtube 查询词")
    args = ap.parse_args()

    VIDEOS.mkdir(exist_ok=True)
    (ROOT / "cookies").mkdir(exist_ok=True)
    done = load_done()
    sources = [s.strip() for s in args.sources.split(",") if s.strip()]
    tags = [t.strip().lstrip("#") for t in args.tags.split(",") if t.strip()]
    queries = [q.strip() for q in args.queries.split(",") if q.strip()]
    n = args.per_source
    budget = args.total

    total = 0
    if "instagram" in sources:
        r = crawl_instagram(tags, n, done, budget)
        total += r
        budget -= r
    if "youtube" in sources and budget > 0:
        r = crawl_youtube(queries, n, done, budget)
        total += r
        budget -= r
    if "tiktok" in sources and budget > 0:
        r = crawl_tiktok(TT_KEYWORDS, n, done, budget)
        total += r
        budget -= r
    if "pinterest" in sources and budget > 0:
        r = crawl_pinterest(PIN_KEYWORDS, n, done, budget)
        total += r
        budget -= r
    if "facebook" in sources and budget > 0:
        r = crawl_facebook(FB_KEYWORDS, n, done, budget)
        total += r
        budget -= r

    count = len(list(VIDEOS.glob("*.mp4")))
    log(f"done. new this run: {total}, total in videos/: {count}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
