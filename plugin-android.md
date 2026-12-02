# 移动端打通：现状、障碍与待办

> 更新于 2026-12-02。本文只记录已核实的事实；标注「待确认」的条目尚未核实。

## 目标

在手机上发一句「给这个商品链接做口播视频」，由本机（`ecs110-us`）上的 DSH agent 调用 `dsh-clipforge-commerce` 插件完成生成，结果回到手机端会话。

## 结论

**目前手机端没有入口，尚未打通。** 电脑侧（DSH + clipforge 插件 + backend）已在运行；缺失的是把 DSH 会话投到手机的 Host 插件（Xagent）。该插件要求 DSH 0.2.2-rc.5，而本机 DSH 是 0.1.5-rc.2，无法直接安装，需要先解决 DSH 版本问题。

## 当前环境（已核实）

| 组件 | 状态 | 位置 / 证据 |
| --- | --- | --- |
| DSH Web | 运行中，监听 `127.0.0.1:4391`（仅本机回环） | pid 2333444，`--profile web --no-open --port 4391`，cwd `/root/.dsh/profiles/web`，日志 `/tmp/opencode/dsh-web-restart.log` |
| DSH 版本 | `0.1.5-rc.2`（所有 `@deepseek-ai/*` 包同版本） | `/root/.dsh/profiles/node_modules/@deepseek-ai/dsh/package.json` |
| DSH 进程 Node | `v22.22.0`（nvm） | `/proc/2333444/exe` |
| DSH 进程管理 | 非 systemd，父进程为 1（手动后台启动） | 重启需手动执行同一命令 |
| `dsh-clipforge-commerce` | 已装并加载，`0.8.43` | `~/.dsh/profiles/web/package.json`；`dist/` 里最新为 `0.8.44` |
| clipforge backend | 运行中，`127.0.0.1:3199` | 独立于 DSH 进程 |
| 插件形态 | 仅注册 5 个 tools，无自定义 UI | `clipforge_commerce_create / status / resume / postprocess / doctor` |
| Xagent 服务端 | 运行中（systemd），`https://agent.xcodex.vip` | `ds-harness-remote-server.service`，`/opt/ds-harness-remote-server/current` → `releases/ios-live-activity-2-20261130-0c8e3b5`，package 版本 `0.5.21` |
| Xagent Host 插件包 | 已在本机，未安装 | `/root/xagent-baseline-release/xagent-0.7.1-xagent.1.tgz` |
| 在线 Host | 服务端日志有一个 `role: host` 设备在心跳 | 待确认是哪台机器 |
| 反向代理 | nginx 占用 80/443，未反代 4391 | `grep 4391 /etc/nginx` 无结果 |

## 当前障碍

### 1. DSH 版本不满足 Xagent 要求（主要障碍）

- Xagent `0.7.1-xagent.1` 的 peerDependencies 要求 `@deepseek-ai/dsh-api-gateway`、`dsh-settings` 等 `>=0.2.0-rc.1`；发布说明写明在「精确 DSH 0.2.2-rc.5」上验证。
- 本机全部为 `0.1.5-rc.2`。
- npm 上 `@deepseek-ai/dsh` 的 latest 为 `0.2.2-rc.5`。

### 2. 缺少 Xagent 依赖的 UI 包

- `dsh-client-ui-plugin-manager`：本机完全不存在（root 与 web profile 均无）。
- `dsh-client-ui-settings-plugins`、`dsh-client-ui-settings-plugin-inventory`、`dsh-client-ui-settings-general`：存在但为 `0.1.5-rc.2`。
- 这些 peer 多标记为 optional，安装不会报错，但运行时插件面板能否加载没有保证。

### 3. Node 版本

- DSH `0.2.2-rc.5` 的 engines 要求 `node >=24.9.0`。
- nvm 下仅有 `v20.19.0`、`v22.22.0`；当前 shell 默认 node 为 `v26.3.0`（满足要求）。
- Xagent 自身无 engines 限制。

### 4. 登录入口不可达

- DSH 只监听 `127.0.0.1:4391`，nginx 未反代。
- Xagent 安装后需要在本机 DSH 的插件页面「使用 Xcodex 账号登录」，这一步必须由用户本人完成，因此需要一条用户能打开该页面的通道。
- 待确认：用户当前通过什么方式访问 DSH 页面（SSH 隧道？）。

### 5. 手机客户端入口待确认

- Xagent 使用 Xcodex 账号（Supabase 登录），原版客户端入口（GitHub Releases APK、`dsh.r2049.cn/app`）不认该账号。
- 待确认：用户手机上安装的 Xcodex 客户端是哪一个。

### 6. clipforge 在 DSH 0.2.2 上的兼容性未验证

- 插件只依赖 `tools` 服务与 `@deepseek-ai/cordis >=4 <5`，预期兼容，但未实测。
- `dsh-plugin.json` 的 `manifestVersion 0.15` / `facets.host.apiVersion v1alpha1` 在 0.2.2 上是否仍被接受，待验证。

## 可选路径

| | 做法 | 对现有环境影响 | 风险 |
| --- | --- | --- | --- |
| A（建议） | 并行安装：`DSH_HOME=/root/.dsh-v2` 另起 DSH 0.2.2-rc.5，新端口（如 4392），装 Xagent + clipforge；backend 3199 两边共用 | 无，0.1.5 / 4391 不动 | 低；失败直接删除新目录 |
| B | 原地升级 0.1.5 → 0.2.2-rc.5 | 生产 DSH 停机 | 中；0.2.x 数据格式降级不保证 |
| C | 直接把 Xagent 装进 0.1.5 | 无 | 高，预期不可用 |

## 需要做的事情（按路径 A）

| # | 事项 | 执行人 | 状态 |
| --- | --- | --- | --- |
| 1 | 确认路径（A / B） | 用户 | 待定 |
| 2 | 准备 Node >=24.9.0（nvm 安装 24.x，或使用现有 v26.3.0） | 电脑侧 | 未开始 |
| 3 | 以 `DSH_HOME=/root/.dsh-v2` 安装 DSH 0.2.2-rc.5 的 web profile，端口 4392 | 电脑侧 | 未开始 |
| 4 | 安装 `xagent-0.7.1-xagent.1.tgz` | 电脑侧 | 未开始 |
| 5 | 安装 `dsh-clipforge-commerce`（0.8.43 或 0.8.44），迁移现有 `cordis.patch.yml` 配置，确认 backend 地址与 `jobsDir` 指向现有目录 | 电脑侧 | 未开始 |
| 6 | 启动并验证：页面可打开、Xagent 面板出现、`clipforge_commerce_doctor` 通过 | 电脑侧 | 未开始 |
| 7 | 打开登录入口（反代或隧道），用户在插件页面用 Xcodex 账号登录 | 用户 | 未开始 |
| 8 | 手机客户端用同一账号登录，选择本机 Host，打开 `/root/video-make` 工作区 | 用户 | 未开始 |
| 9 | 端到端 dryRun：发商品链接，`clipforge_commerce_create` 只准备不计费，确认结果回到手机 | 双方 | 未开始 |
| 10 | 验证通过后决定是否退役 0.1.5 环境 | 用户 | 待定 |

## 回滚

- 路径 A：停止新进程，删除 `/root/.dsh-v2`，现有环境不受影响。
- 路径 B：升级前需完整备份 `~/.dsh`（不含 `node_modules`），回滚时整体恢复；0.2.x 写入的数据能否被 0.1.5 读取不保证。

## 待确认清单

1. 用户当前如何打开本机 DSH 页面。
2. 用户手机上使用的 Xcodex 客户端。
3. 服务端日志中在线的 Host 是哪台机器、DSH 版本。
4. `dsh-clipforge-commerce` 在 DSH 0.2.2-rc.5 上的兼容性。
5. Xagent Host `0.7.1-xagent.1` 与服务端 `0.5.21`（定制）的协议兼容性。

## 参考

- Xagent 服务端说明：`/opt/ds-harness-remote-server/current/README.md`
- Xagent 发布记录：`/root/xagent-baseline-release/*.md`
- 上游项目：<https://github.com/liguobao/ds-harness-remote>
- 上游兼容性说明：<https://github.com/liguobao/ds-harness-remote/blob/main/docs/compatibility.md>
