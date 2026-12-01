# 在手机上控制 dsh-clipforge-commerce —— 基于 DS Harness Remote 的方案

> 结论先行:**插件无需任何代码改动即可在手机上完成控制**。正确路径是走 DSH Remote 的「会话内工具调用」:手机 → Remote Server → 宿主 DSH 会话 → `clipforge_commerce_*` 工具。任务创建、传图、付费审批、进度查询、成片下载全部是聊天原生交互。UI 面板路径是补充(改设置),backend HTTP 路径在 0.8.42 已退役(见文末)。

---

## 一、DS Harness Remote 是什么

DS Harness Remote 是 DeepSeek Harness 的远程访问方案:DSH 留在电脑上跑,手机/浏览器/另一台电脑作为客户端连回同一份会话、工作区与工具。宿主**只建立出站加密连接,不开放公网端口**;手机与宿主之间端到端加密(Noise_IK,LAN→P2P→TURN→Relay 四路)。

### 相关链接

| 资源 | 地址 |
|---|---|
| 上游项目 GitHub | https://github.com/liguobao/ds-harness-remote |
| 本仓库 fork(Xagent)GitHub | https://github.com/ljx149/ds-harness-remote |
| 上游 npm 插件包 | https://www.npmjs.com/package/ds-harness-remote (当前 `ds-harness-remote@0.6.4`) |
| Xagent 测试版安装包(tgz) | https://github.com/ljx149/ds-harness-remote/releases/tag/xagent-0.8.1-xagent.4 |
| 上游托管 Web 端(完整 Remote Web) | https://dsh.r2049.cn/app |
| 本项目自托管 server(最小版) | https://agent.xcodex.vip (systemd: `ds-harness-remote-server`) |
| 自托管镜像 | `ghcr.io/liguobao/ds-harness-remote/server:latest` |
| 插件市场页 | https://dshfind.com/zh/plugins/liguobao/ds-harness-remote |
| 协议契约文档 | 仓库 `docs/protocol.md`、`docs/plugin-integration.md` |

> fork 说明:Xagent(`@xcoder/xagent`,包 id `vip.xcodex.remote`)是 `liguobao/ds-harness-remote` 的 fork 演进——同一代码库 rebrand,Component ID / Cordis instance ID / settings namespace / 凭证目录保持不变,升级不丢配对与会话。fork 默认 `serverUrl = https://agent.xcodex.vip`(上游默认 `https://dsh.r2049.cn`)。

---

## 二、手机 → 插件的完整链路

```
手机 (Android App / 浏览器 / 另一台电脑的 DSH Desktop)
   │  HTTPS/WSS 账号登录,注册 role=client 设备
   ▼
Remote Server (agent.xcodex.vip — 只见密文,不执行任务)
   │  connect.incoming → Noise_IK 端到端加密
   ▼
宿主电脑: DSH (web profile) + ds-harness-remote 插件 (host facet)
   │  HarnessRemoteBridge → 官方 Typert Gateway
   │  白名单方法: session/prompt|list|follow|events、
   │  userQuestions/answer、pluginManager/*、settings/*、
   │  workspaceFiles/*、terminal/* …
   ▼
DSH 会话 (agent)
   │  会话内调用本插件注册的 host 工具
   ▼
dsh-clipforge-commerce: index.mjs → CommerceJobs (NativeEngine)
   │  成片经 attachments.saveFileStream 以聊天附件回传
   ▼
手机收到: 流式文本 + 文件附件(可下载/保存)
```

关键事实:插件 `index.mjs:35-39` 把 6 个工具注册进宿主 `tools` 服务;所有工具的输入输出都是**纯 JSON + 文本 + 文件附件**;付费审批(`PAID_APPROVAL_REQUIRED` → `pendingApproval` → `approvalId` → `resume`)是纯文本状态 + 两步工具调用,没有任何 UI 按钮依赖。**这就是聊天通道天然适配的原因。**

---

## 三、落地步骤(路径 A:会话内工具控制 —— 推荐)

### 1. 宿主侧:安装 Remote 插件

本机 DSH web profile 目前只装了 `dsh-clipforge-commerce`,需补装 Remote 插件。二选一:

```sh
# 方式一:装上游 npm 版(连 dsh.r2049.cn 托管服务)
dsh plugin --profile web add -w ds-harness-remote@0.6.4

# 方式二:装本 fork 的 Xagent 测试版(连 agent.xcodex.vip,我们自己的 server)
#   先下载: https://github.com/ljx149/ds-harness-remote/releases/download/xagent-0.8.1-xagent.4/xcoder-xagent-0.8.1-xagent.4.tgz
dsh plugin --profile web add -w /完整路径/xcoder-xagent-0.8.1-xagent.4.tgz
```

装完在插件的 Remote 设置里确认 `serverUrl`:
- Xagent 版默认已是 `https://agent.xcodex.vip`,无需改;
- 上游版默认 `https://dsh.r2049.cn`。

> 同时保留 `dsh-clipforge-commerce` 在 bundles 里(本机 `~/.dsh/profiles/web/package.json` 现状即可,不用动)。

### 2. Server 侧:确认自托管服务在线

```sh
systemctl status ds-harness-remote-server    # 本机已部署,active (running)
curl -s https://agent.xcodex.vip/healthz     # 健康检查
```

自托管 server(agent.xcodex.vip)与上游托管(dsh.r2049.cn)的差异:

| | dsh.r2049.cn(上游托管) | agent.xcodex.vip(自托管最小版) |
|---|---|---|
| 完整 Remote Web 聊天界面 | ✅(闭源独立仓库) | ❌ 仅登录/设备列表页 |
| Android App 可连 | ✅ | ✅(App 里 Switch server) |
| 鉴权 | OAuth + 邮箱密码 | xcodex 账号模式(`DSH_SERVER_AUTH_MODE=xcodex`) |
| 设备配对 v1(DSH-Go 扫码) | ✅ | ❌ 最小 server 不支持,fail-closed |

**推论:手机端用 Android 原生 App 连自托管 server 完全可行;若想用手机浏览器完整聊天,需用上游托管 `https://dsh.r2049.cn`。**

### 3. 手机侧:安装客户端并连接

- **Android**:从 https://github.com/ljx149/ds-harness-remote/releases/latest (或上游 releases) 下载 APK。登录页右上三点菜单 → **Switch server** → 改为 `https://agent.xcodex.vip` → 登录 xcodex 账号 → 选择在线 Host。私网 HTTP 明文仅允许 localhost/10.0.2.2/RFC1918/CGNAT,公网必须 HTTPS。
- **iPhone/iPad**:上游 https://github.com/liguobao/ds-harness-remote/issues/20 (TestFlight),或浏览器打开 `https://dsh.r2049.cn/app` 复用 Harness 原生界面。
- **另一台电脑**:装 DSH + 同款 Remote 插件,客户端模式复用 DSH 原生界面(此时本插件的 client facet 面板也能渲染,见路径 B)。

### 4. 手机上控制插件的日常操作(会话示例)

手机上对宿主工作区的 DSH 会话直接发消息即可,agent 会调 `clipforge_commerce_*` 工具:

| 操作 | 手机上怎么说/怎么做 |
|---|---|
| 创建任务 | 「用 clipforge 创建任务:商品链接 https://… ,requestId `clipforge-m-001`,其余参数读面板设置」——`url`/`images` 缺省读宿主面板配置,参数无需手填 |
| 传商品图/角色图 | 在聊天里直接发图,然后说「用刚上传的图作为商品图创建任务」——`images` 参数接受 **Harness 上传聊天图的只读路径**(`index.mjs` 工具描述已声明,禁 base64) |
| 查进度 | 「查一下任务 `jobId` 的进度」→ `clipforge_commerce_status`;若返回 `finished_with_issues`,agent 会同时转述 qualityReport.issues |
| **付费审批(硬闸)** | 任务进入 `awaiting_approval` 后,`pendingApproval` 会以文本形式回传(模型/用途/提交次数/预估费用)。手机上读完,回复「同意,继续提交」→ agent 以 `approvalId` 调 `clipforge_commerce_resume`。**未同意不会提交;失败重试须重新确认**——这正是 AGENTS.md 规则 5 在手机上的落点 |
| 后处理 | 「给 jobId xxx 加字幕/混 BGM」→ `clipforge_commerce_postprocess`(不调视频模型,不产生计费确认) |
| 取消 | 「取消任务 xxx」→ `clipforge_commerce_cancel` |
| 自检 | 「跑一下 clipforge doctor」→ `clipforge_commerce_doctor`(不调模型,返回 pluginVersion 等) |
| 收成片 | 成片经 `attachments.saveFileStream` 作为**聊天附件**回传,手机端直接点开预览/下载(Android 支持保存到手机,≤100MiB) |

> 面板上改的创作参数(广告模式/语言/主播性别/时长等)存宿主 `configForms`(volatile),工具调用时现读、即时生效——手机会话里说「把广告语言改成泰文再重新生成」时,agent 可经宿主 `settings/mutate` 远程改配置(该接口在 Remote 白名单内),或直接在工具参数里覆盖。

### 5. 补充能力(Remote 白名单内,无需改插件)

- `pluginManager/*`:手机上列出/启停/更新插件 bundle(含 clipforge 本身);
- `settings/describe|mutate|replace|update`:远程改宿主与插件设置(**Remote 插件自身的访问设置如 `loopback.ports` 除外——协议规定只能 Host 本地改**);
- `workspaceFiles/*` 只读 + 文件预览:核对生成的 `reproduction.json`、质检报告等产物;
- `terminal/*`:远程终端(以 Host 用户身份运行,受 `terminal.enabled` 控制,独立于 Agent 审批)。

---

## 四、路径 B:UI 面板(现状与边界)

`client.js` 面板(侧栏「电商广告」)当前定位是**创作参数设置表单**,没有任务操作 UI(「最近任务」是空态占位,文案明示「在对话中…查询进度与成片」)。

- ✅ CSS 已有手机级断点:`@media(max-width:560px)` 单列布局(`client.js:174`),另含暗色与 `prefers-reduced-motion`;但冒烟测试只测到 760px 宽,**未在真机验证**。
- ✅ **另一台电脑的 DSH Desktop**(客户端模式)复用 Harness 原生界面时,面板可正常渲染(该电脑本地也装 clipforge 插件即可)。
- ⚠️ **Android 原生 App 不加载宿主 web UI**(协议明确「no model HTML or scripts run in Android」)。若要面板进 Android,需走专门原生适配,参考 fork 已有的 Intelligent UI 先例(构建时捆绑审核过的离线 renderer,动作需原生确认)——属于后续增强,非本方案必需。
- ⚠️ 上游 Remote Web 完整站点闭源,能否带第三方插件面板未验证。

**建议:面板维持"改设置"定位即可,任务控制全走路径 A。** 若后续要在面板加任务操作,需先接宿主聊天/工具服务桥(当前 client 只消费 `slots` + `configForms`,是新增宿主服务依赖的工程)。

## 五、路径 C:backend HTTP 直连(不推荐,0.8.42 已退役)

`backend.mjs`/`backend/`(Next.js standalone,~80 条 API)不再进 0.8.42 安装包;现行 `NativeEngine` 进程内执行,`listeningPort: null`,任务数据落 `~/.dsh/clipforge-jobs/<jobId>.json`,**没有任何 HTTP 暴露**。

即使恢复 backend,手机也够不着:
- `loopback.call`(本地开发服务预览)明确「Android/Remote Web preview 不在本版范围」,只能给另一台电脑的 Desktop 用;
- `plugin.route.v1` 路由白名单编译期固定为 `api/bot`(DS Bot 专用),fail-closed,插件无法自行开通。

**结论:不要为"手机可控"重建 backend HTTP——路径 A 已覆盖全部控制需求,且零改动。**

---

## 六、验证清单(打通时逐项确认)

1. [ ] 宿主装 Remote 插件并确认 `serverUrl` 指向所选 server(上面第三节步骤 1)
2. [ ] server 在线(`systemctl status ds-harness-remote-server` / healthz)
3. [ ] 手机 App Switch server → 登录 → 宿主显示在线(同账号自动配对;`authorization: "account"` 即授权边)
4. [ ] 手机会话里跑 `clipforge_commerce_doctor` → 返回 pluginVersion,链路通
5. [ ] 手机聊天发图 → 创建任务 → 确认 `images` 收到的是 Harness 上传图只读路径(**真机验证路径格式**)
6. [ ] 触发一次付费确认 → 手机上看到 `pendingApproval` 文本 → 回复同意 → `resume` 带 `approvalId` 提交成功
7. [ ] 成片以聊天附件回传,手机可预览/保存
8. [ ] `awaiting_approval` 状态下不回复同意时,确认任务停住不提交(硬闸生效)
9. [ ] (可选)手机上验证 `pluginManager/listPlugins` 能看到 clipforge 并可启停

## 七、安全边界(手机端使用须知)

- **配对设备 = 完全受信任设备**(拥有与电脑本机相近的操作权限);手机丢失立即在电脑端撤销设备。
- Remote 插件自身的访问设置(`loopback.ports` 等)**禁止被远程修改**,只能 Host 本地设置入口改(协议 fail-closed)。
- 远程终端以 Host 用户身份运行,独立于 Agent 审批;不用时关 `terminal.enabled`。
- 付费审批硬闸在手机上依然生效(插件侧 `approvePaidCall`,与 Remote 无关、不可绕过)。
- 文件预览只读;`workspace.upload.v1` 仅受控上传。
- 换 server 时 App 会断开旧 Host 并清除其凭据与信任,凭据按 `serverUrl` 分区隔离,不会发给新 Origin。

---

*文档版本:2026-11-30。基于 dsh-clipforge-commerce 0.8.42 与 @xcoder/xagent 0.8.1-xagent.4 的实测代码调查(`index.mjs`/`jobs.mjs`/`client.js`/`engine.mjs` 与 `packages/plugin/src/*`、`docs/protocol.md`)。*
