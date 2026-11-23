#!/usr/bin/env bash
# guarded-run.sh — 在 systemd cgroup 作用域内运行 clipforge 的 Next.js 命令(dev/build/start)。
#
# 背景:2026-11-20 事故中,Turbopack(Next 16 默认 bundler)在这台 32 核宿主机上编译
# clipforge 时 RSS 无界增长(实测 dev 34.5GB / build 30.5GB),把 63GB 的整机活锁压死。
# next.config.ts 已关闭 dev 文件系统缓存(beta 特性),但为了彻底杜绝任何编译器内存失控
# 再次影响宿主机上的其他服务,请务必通过本脚本启动 dev/build。
#
# 用法:
#   scripts/guarded-run.sh dev            # 启动开发服务器(等价 pnpm dev)
#   scripts/guarded-run.sh build          # 生产构建
#   scripts/guarded-run.sh dev -- -p 3300 # 透传参数给 next dev
#   CLIPFORGE_MEM_CAP=8G scripts/guarded-run.sh dev   # 自定义内存上限
#
# 机制:systemd-run --scope 建立临时 cgroup(clipforge-dev-<user>.scope),
# MemoryMax=12G 硬顶 —— 超限时内核 cgroup OOM 只杀这个作用域内的进程,
# 宿主机与其余服务(k8s/docker/xcamshow 等)不受影响,不会重演整机死机。
set -euo pipefail
cd "$(dirname "$0")/.."

CMD="${1:-dev}"
[ $# -gt 0 ] && shift
# 剥离 pnpm 透传的前导 "--"(pnpm dev -- -p 3300 场景),避免 next 把 -p 当目录
if [ "${1:-}" = "--" ]; then shift; fi
case "$CMD" in
  dev|build|start) ;;
  *) echo "用法: $0 [dev|build|start] [额外参数,如 -p 3300]" >&2; exit 64 ;;
esac

# build 编译全量产物,默认放宽到 24G(dev 12G);可 CLIPFORGE_MEM_CAP 覆盖
case "$CMD" in
  dev|start) DEF_CAP="12G" ;;
  build) DEF_CAP="24G" ;;
esac
CAP="${CLIPFORGE_MEM_CAP:-$DEF_CAP}"
SWAP_CAP="${CLIPFORGE_MEM_SWAP:-2G}"
UNIT="clipforge-${CMD}-$(id -un)"

# 直接调用本地 next 可执行文件,绕开 pnpm 的参数转发差异(-- 会被透传给 next)
NEXT_BIN="$(pwd)/node_modules/.bin/next"
if [ ! -x "$NEXT_BIN" ]; then
  echo "错误: 找不到 $NEXT_BIN(先 pnpm install)" >&2
  exit 66
fi

if ! command -v systemd-run >/dev/null 2>&1; then
  echo "警告: systemd-run 不可用,退化为直接执行(无内存保护)!" >&2
  exec "$NEXT_BIN" "$CMD" "$@"
fi

echo "[guarded-run] unit=$UNIT MemoryMax=$CAP MemorySwapMax=$SWAP_CAP" >&2
exec systemd-run --scope --unit="$UNIT" \
  -p MemoryMax="$CAP" \
  -p MemorySwapMax="$SWAP_CAP" \
  -p OOMPolicy=kill \
  -- "$NEXT_BIN" "$CMD" "$@"
