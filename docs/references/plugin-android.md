# 移动端使用电商插件：需求、现状与实现规划

> 更新于 2026-12-03。本文只记录已核实的事实；标注「待确认」的条目尚未核实。
>
> 2026-12-03 改向：移动端方案不再经过 Xagent（`vip.xcodex.remote`）Host 插件，也不要求升级 DSH。目标是手机浏览器直接打开本机 DeepSeek Harness（DSH Web），在其中正常使用 `dsh-clipforge-commerce`。原 Xagent 路径（并行安装 DSH 0.2.2-rc.5 等）整体取消。

## 需求

在手机上打开 DSH Web，像电脑端一样使用电商插件：

1. 在会话里发一句「给这个商品链接做口播视频」，agent 调用 `clipforge_commerce_create` 创建任务，结果回到手机端会话。
2. 付费步骤的审批在手机上完成：用户看到 `status.pendingApproval` 中的模型、用途、提交次数与费用并同意后，agent 用 `clipforge_commerce_resume` + `approvalId` 继续。
3. 打开侧栏「电商广告」面板，查看统计、修改成片预设与模型配置、查看任务记录。
4. 成片链接能在手机上打开。

不在范围内：Xagent / Xcodex 账号、手机原生客户端、DSH 升级到 0.2.2、`reference_video` 以外的任何视频规则变更。

## 验收标准

| # | 标准 |
| --- | --- |
| 1 | 手机浏览器通过 HTTPS 地址打开 DSH Web，能进入会话并找到「电商广告」入口 |
| 2 | 面板在 360–430px 宽度下无横向滚动；下拉、开关、输入框可点选；输入框聚焦不触发 iOS 自动放大 |
| 3 | 手机会话中发送商品链接，`clipforge_commerce_create` 以只准备不计费方式创建任务，结果回到会话，面板出现该任务 |
| 4 | 付费审批能在手机上完成（看到费用并同意后 `resume`） |
| 5 | 电脑端 `127.0.0.1:4391` 的现有使用不受影响 |

## 当前环境（已核实）

| 组件 | 状态 | 证据 |
| --- | --- | --- |
| DSH Web | 运行中，`127.0.0.1:4391`，仅本机回环；无 token 访问返回 401 | `ss -ltnp`；`curl`；token URL 在 `/tmp/opencode/dsh-web-restart.log` |
| DSH 版本 | `0.1.5-rc.2`，进程 Node `v22.22.0` | `/root/.dsh/profiles/node_modules/@deepseek-ai/dsh/package.json` |
| 已装插件 | `dsh-clipforge-commerce` `0.8.43`，`patchReload: live` | `~/.dsh/profiles/web/package.json` |
| 插件源码 | `clipforge/integrations/deepseek-harness/`，版本 `0.8.46`；`dist/` 有 `0.8.46-universal.tgz` | `package.json` |
| 插件前端 | `client.js`（500 行）：`main` 插槽整页面板 + `sidebar.panellist` 入口「电商广告」；面板数据经 Harness 连接 RPC 读 `clipforge-commerce/jobs`（只读） | `client.js:475-498`，`index.mjs` |
| 插件工具 | `clipforge_commerce_create / status / resume / postprocess / cancel / doctor` | `jobs.mjs:143-160` |
| 面板样式 | 已有 `@media(max-width:1050px)` 与 `@media(max-width:560px)` 断点；输入控件 12–13px，按钮高 30px，行布局为「图标 / 文案 / 120–136px 控件」三列 | `client.js:45-207` |
| clipforge backend | `127.0.0.1:3199` 在监听；插件配置 `baseUrl` 指向 `3017`（未监听），`backend.mjs` 在不可达时拉起内置后端 | `ss`；`~/.dsh/profiles/web/cordis.patch.yml`；`backend.mjs:41-88` |
| nginx | 80 默认站点 → `8188`；443 `api.xcodex.vip` → `30082`；没有任何 4391 的反代 | `/etc/nginx/sites-enabled/*` |
| Node | 默认 `v22.22.0`；本机无 ≥24.9（仅 DSH 0.2.2 需要，本方案不需要） | `node -v`，`ls ~/.nvm/versions/node` |
| Xagent 包 | `/root/xagent-baseline-release/xagent-0.7.1-xagent.1.tgz`，未安装，本方案不使用 | — |

## 障碍

1. **手机没有入口**：DSH 只监听回环地址，nginx 未反代，手机无法到达。
2. **DSH 0.1.5 外壳的手机适配未验证**：侧栏在窄屏下是否能展开、「电商广告」入口是否能点到、会话页能否正常输入，均未实测。
3. **插件面板的手机细节未验证**，从样式推断的风险点：
   - 输入框 / 下拉框字号 12–13px，iOS Safari 聚焦时会自动放大页面；
   - 按钮高 30px，低于常见的 44px 触控目标；
   - 三列行布局在 360px 宽度下文案列只剩约 160px，副标题会被截断；
   - 部分状态只靠 `:hover` 表达，触屏没有悬停；
   - `.cf-config` 用 `100vh`，手机浏览器地址栏收展时会跳动。
4. **公网暴露的安全**：DSH 里的 agent 有本机 shell 能力，一旦反代到公网，DSH 的启动 token 就是唯一凭据，必须走 HTTPS 并妥善保管 token。

## 实现规划

| # | 事项 | 说明 | 执行人 | 状态 |
| --- | --- | --- | --- | --- |
| 1 | 手机视口基线测试 | 用本机 Playwright（Chromium 已在 `~/.cache/ms-playwright`）以 iPhone 13（390×844）与 360×640 视口打开 `127.0.0.1:4391`：首页 → 侧栏「电商广告」→ 面板 → 修改一项配置 → 模板弹窗 → 发送一条消息。记录每步是否可用、横向溢出元素、控制台错误与截图 | 电脑侧 | 未开始 |
| 2 | 修复插件面板的移动端问题 | 只改 `clipforge/integrations/deepseek-harness/client.js`，只修第 1 步实测发现的问题。预计：输入 / 下拉字号在 ≤560px 下提到 16px；触控目标高度 ≥40px；≤400px 时行改为「图标+文案」在上、控件整行在下；`100vh` 改 `100dvh`；底部留 safe-area；hover 状态补 `:active` / `aria` 等价态 | 电脑侧 | 未开始 |
| 3 | 打包并安装到 web profile | `build-universal.mjs` 产出新版本 tgz → 替换 `~/.dsh/profiles/web/package.json` 中的 0.8.43 → `clipforge_commerce_doctor` 确认加载。此步会改动运行中的 4391 环境，**执行前须用户确认**；失败则指回 0.8.43 | 电脑侧 | 未开始 |
| 4 | 打开手机访问通道 | 在 nginx 新增一个 443 server block 反代 `127.0.0.1:4391`（保留 `Host`、透传 `Upgrade`/`Connection` 以支持 WebSocket），不改动现有站点。需要域名与证书（见待确认 1）。**执行前须用户确认** | 电脑侧 | 未开始 |
| 5 | 真机验收 | 按验收标准 1–5 在手机上逐项走一遍，dryRun 只准备不计费 | 双方 | 未开始 |
| 6 | 回写本文档 | 记录实际修改、域名、版本号与验收结果 | 电脑侧 | 未开始 |

依赖顺序：1 → 2 → 3，4 可与 1–3 并行，5 需要 3 与 4 都完成。

## 回滚

- 访问通道：删除新增的 nginx 站点文件，`nginx -t && systemctl reload nginx`。
- 插件：把 `~/.dsh/profiles/web/package.json` 指回 `dist/dsh-clipforge-commerce-0.8.43-universal.tgz` 并重装。
- 本方案不修改 DSH 本体、4391 端口、backend 与 `/root/.dsh` 的其他内容。

## 待确认

1. 手机访问用的域名：复用 `api.xcodex.vip` 的子路径（需要处理路径前缀与 cookie 作用域，较复杂），还是新开子域名（需 DNS 与证书）。
2. 是否在 nginx 层再加一层 Basic Auth，作为 DSH token 之外的第二道凭据。
3. 用户手机的系统与机型（iOS / Android），决定第 5 步的真机范围。
