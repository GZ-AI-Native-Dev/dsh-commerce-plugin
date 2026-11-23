import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // standalone output: next build additionally emits .next/standalone (minimal server.js + nft-traced dependency subset),
  // used by the Electron main process to fork-start the server without requiring npm install on the user's machine. Does not affect next dev.
  output: "standalone",
  // 2026-11-20 事故修复:Turbopack dev 文件系统缓存(Next 16 默认开启的 beta 特性)在本机 32 核
  // 上反复整包重编译/重序列化(单次 16~85s、最多 5 路并发),next-server RSS 一路涨到 34.5GB,
  // 把 63GB 的宿主机活锁压死(见 /var/log/memory-snapshots/memory-20261120-112816.log)。
  // 关闭后 dev 不再写 .next/dev/cache,增量编译仍在内存中正常进行。
  experimental: {
    turbopackFileSystemCacheForDev: false,
  },
  // better-sqlite3 is a native module; mark it external (loaded via require, so the bundler won't try to bundle its .node file)
  serverExternalPackages: ["better-sqlite3"],
  // Keep the file trace honest: nft's conservative directory collection was dragging the local
  // data/ (user uploads/outputs — 96MB of it), the docs site and other repo-only folders into
  // .next/standalone, which then shipped inside every desktop installer (issue: 330MB dmg).
  // data/ is a runtime-created directory (Electron uses userData anyway), never a build input.
  outputFileTracingExcludes: {
    "/**": ["./.git/**", "./.github/**", "./data/**", "./docs/**", "./tasks/**", "./release/**", "./integrations/**", "./e2e/**", "./remotion/**"],
  },
};

export default nextConfig;
