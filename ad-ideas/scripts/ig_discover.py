#!/usr/bin/env python3
"""Discover Instagram Reels URLs from public hashtag pages (no login)."""
import json, sys
from playwright.sync_api import sync_playwright

UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
      "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")

def discover(tag: str, limit: int = 12) -> list[str]:
    urls = []
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path="/root/.cache/ms-playwright/chromium-1208/chrome-linux64/chrome",
            headless=True,
            args=["--no-sandbox", "--disable-dev-shm-usage"],
        )
        ctx = browser.new_context(user_agent=UA, locale="en-US",
                                  viewport={"width": 1366, "height": 900})
        page = ctx.new_page()
        page.goto(f"https://www.instagram.com/explore/tags/{tag}/",
                  wait_until="domcontentloaded", timeout=45000)
        page.wait_for_timeout(4000)
        # grab all reel/permalink links from the rendered grid
        links = page.eval_on_selector_all(
            'a[href*="/reel/"], a[href*="/p/"]',
            "els => els.map(e => e.href)")
        browser.close()
    for u in links:
        u = u.split("?")[0]
        if u not in urls:
            urls.append(u)
        if len(urls) >= limit:
            break
    return urls

if __name__ == "__main__":
    tag = sys.argv[1] if len(sys.argv) > 1 else "foodchopper"
    n = int(sys.argv[2]) if len(sys.argv) > 2 else 12
    print(json.dumps(discover(tag, n), indent=1))
