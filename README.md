<p align="center">
  <img src="docs/icon.png" width="76" alt="电商广告插件图标">
</p>

# 电商广告

中文 | [English](README.en.md)

[![DeepSeek Harness](https://img.shields.io/badge/DeepSeek-Harness%20插件-4D6BFE?style=flat-square)](https://github.com/GZ-AI-Native-Dev/dsh-plugin)
[![Version](https://img.shields.io/badge/version-0.8.88-2EA44F?style=flat-square)](https://github.com/GZ-AI-Native-Dev/dsh-plugin/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)](LICENSE)
[![Platform](https://img.shields.io/badge/Windows%20%7C%20macOS%20%7C%20Linux-x64%20%2F%20arm64-555?style=flat-square)](#其他)
[![Languages](https://img.shields.io/badge/语言-56%20种-8957E5?style=flat-square)](#其他)

**在 DeepSeek Harness 里，给一个商品链接或几张商品图，直接生成带货短视频。** 四种模式、56 种语言、720P 输出；付费前逐项确认，成片和质检报告直接在对话里交付。

<p align="center"><img src="docs/banner-zh.jpg" width="1000" alt="电商广告：DeepSeek Harness 插件，给一个商品链接直接生成带货短视频"></p>

<p align="center">
  <b><a href="#在-harness-里">界面</a></b> ·
  <b><a href="#效果展示">效果展示</a></b> ·
  <b><a href="#安装">安装</a></b> ·
  <b><a href="#四种模式">四种模式</a></b> ·
  <b><a href="#使用">使用</a></b> ·
  <b><a href="#配置">配置</a></b> ·
  <b><a href="#架构">架构</a></b>
</p>

---

## 架构

<p align="center"><a href="docs/architecture.png"><img src="docs/architecture.png" width="1080" alt="电商广告插件生产架构：四种模式、九阶段流水线、项目记忆与硬闸门"></a></p>

<p align="center"><sub>点击放大 · 可编辑源文件：<code>docs/architecture.svg</code>（本地需安装 Ma Shan Zheng / 霞鹜文楷字体）</sub></p>

- **九阶段，一条主链路。** 素材分析 → 脚本生成 → 判官团 → 关键帧 → 动态镜头 → 声音 → 合成 → 质检 → 发布门禁。每段都能单独重跑，失败从断点续起，已付费的云端任务不会重复提交。
- **项目记忆跨节点复用。** 创作意图、视觉圣经、镜头契约、人物 / 商品 / 场景锚点编译进每一条提示词；脚本、素材、任务、成片组成一条版本记录。
- **硬闸门贯穿全链。** 付费前确认（模型 / 用途 / 费用）→ 提示词校验 → 质检 → 对话交付。未确认不执行，失败就改稿重跑。

## 在 Harness 里

<p align="center"><img src="docs/plugin-ui.png" width="1000" alt="电商广告插件界面：左侧创作配置，右侧任务耗时、最近任务与成片预设"></p>

<p align="center"><sub>界面由插件自身的界面组件渲染，示例任务数据仅用于展示</sub></p>

装好之后，插件就在 Harness 的侧边栏里，不用另开网页：

- **左侧「电商广告」面板**：选模式、语言、主播性别、时长和字幕。
- **对话框**：贴商品链接，或上传商品图、人物参考图、参考视频。
- **右侧「制作进度」**：实时看任务；每一笔付费生成开始前，都会先列出模型、用途和费用。

成片、质检报告和下载入口都在对话里交付，默认不加背景音乐和字幕。

## 效果展示

> 以下素材与插件详情页底部的「效果展示」一致。点封面打开视频。

### 电商口播

主播手持商品讲解卖点，原生口型，15–30 秒。

<table>
  <tr>
    <td align="center" width="33%"><a href="https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/blob/main/showcase/talking-espresso.mp4"><img src="docs/showcase/talking-espresso.jpg" width="220" alt="咖啡机口播示例"></a><br><sub>咖啡机 · 30 秒</sub></td>
    <td align="center" width="33%"><a href="https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/blob/main/showcase/talking-towel.mp4"><img src="docs/showcase/talking-towel.jpg" width="220" alt="免洗洗毛巾口播示例"></a><br><sub>免洗洗毛巾 · 15 秒 · 带字幕</sub></td>
    <td align="center" width="33%"><a href="https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/blob/main/showcase/talking-tote.mp4"><img src="docs/showcase/talking-tote.jpg" width="220" alt="透明饮料手提袋口播示例"></a><br><sub>透明饮料手提袋 · 15 秒 · 带字幕</sub></td>
  </tr>
</table>

### 复刻爆款

按参考视频的场景、光线和机位，用新的商品和人物重拍。

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/showcase/lv-original.jpg" width="180" alt="复刻参考原片"></td>
    <td align="center" width="25%"><a href="https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/blob/main/showcase/lv-remake.mp4"><img src="docs/showcase/lv-remake.jpg" width="180" alt="复刻成片"></a><br><sub>原片 → 复刻成片</sub></td>
    <td align="center" width="25%"><img src="docs/showcase/fish-original.jpg" width="180" alt="复刻参考原片"></td>
    <td align="center" width="25%"><a href="https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/blob/main/showcase/fish-remake.mp4"><img src="docs/showcase/fish-remake.jpg" width="180" alt="复刻成片"></a><br><sub>原片 → 复刻成片</sub></td>
  </tr>
</table>

### 时尚广告

街头时装构图、材质特写，无口播，6–30 秒。

<table>
  <tr>
    <td align="center" width="50%"><a href="https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/blob/main/showcase/fashion-watch.mp4"><img src="docs/showcase/fashion-watch.jpg" width="220" alt="腕表时尚广告示例"></a><br><sub>玫瑰金腕表 · 20 秒 · 庄园与轿车外景</sub></td>
    <td align="center" width="50%"><a href="https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/blob/main/showcase/fashion-halter.mp4"><img src="docs/showcase/fashion-halter.jpg" width="220" alt="白色挂脖长裙时尚广告示例"></a><br><sub>白色挂脖长裙 · 街头时装构图</sub></td>
  </tr>
</table>

### 转场 show

把 2–9 条已有短视频编排成一条转场合辑，逐条转场或画中画，每条 2–10 秒。**全程不调用生成模型**，只做本地编排与合成。

## 安装

### 在 Harness 里（推荐）

1. 打开 Harness 的「插件」页，点 **添加插件**。
2. 输入安装仓库地址 `https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin` 并确认。
3. 装好后左侧出现「电商广告」，点进去选模式即可开始。

安装文件里已带 FFmpeg 和图片处理组件（Windows x64、macOS Intel / Apple 芯片、Linux x64 / arm64 各一份），第一次使用**不需要再下载**。

<details>
<summary><b>命令行安装 / 更新</b></summary>

按包名从插件源安装或更新最新版（`dsh-clipforge-commerce` 是这个包的技术标识）：

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/plugins/registry
```

更新时再运行一次同一条命令即可。不要重复添加同一个安装包地址来更新：部分版本的 Harness 会报「无法从依赖变更中确定安装了哪一个包」；遇到这个提示，先卸载插件再重新安装，或改用「插件」页详情底部的「更新」按钮。

</details>

## 四种模式

| 模式 | 做什么 | 时长 |
| --- | --- | --- |
| **电商口播** | 主播手持商品讲解卖点，原生口型与商品展示 | 15–30 秒 |
| **时尚广告** | 街头时装构图、材质特写，无口播 | 6–30 秒 |
| **复刻爆款** | 按参考视频的场景、光线和机位，用新的商品和人物重拍 | 6–120 秒 |
| **转场 show** | 把 2–9 条已有短视频编排成转场合辑，不调用生成模型 | 每条 2–10 秒 |

## 使用

1. 在左侧「电商广告」里选择模式、语言、主播性别、时长和字幕。
2. 在对话框里提供商品链接，或上传商品图和人物参考图。
3. 每一笔付费生成（生图、视频）开始前，都会先列出模型、用途和费用，**确认后才执行**。
4. 任务进度在右侧「制作进度」里查看，成片和质检报告在对话中交付。

> 默认 720P，支持 56 种语言和带字幕输出；默认不加背景音乐和字幕。

## 配置

在「电商广告」面板填写模型和接口信息，或写入本机 `.env`（`CLIPFORGE_ENV_FILE` 可指定路径）。模型名称、接口地址和参数都可以自定义，不绑定某一家服务商。**密钥只保存在本机，不随插件分发。**

| 用途 | 面板字段 / 环境变量前缀 |
| --- | --- |
| 脚本、审核、分析 | `llm*` / `CLIPFORGE_LLM_*` |
| 图片翻译 | `CLIPFORGE_TRANSLATION_*` |
| 参考图精修 | `CLIPFORGE_IMAGE_*` |
| 视频 | `CLIPFORGE_VIDEO_*` |

## 更新

- **在 Harness 里**：打开「插件」页本插件的详情页，在底部「版本」一栏点「更新」。
- **命令行**：重新运行上面的安装命令，会换成最新版。

更新会先下载并校验新版本的安装包（含全部系统的组件与运行库），期间可以照常使用，随后切换到新版本。

## 其他

- **自进化经验池**：客户反馈沉淀为写稿约束，同类商品自动避开已知问题。交付质检坏点自动记入台账；对话中反馈的坏点用 `clipforge_commerce_rsi capture` 记录后，命中教训会在规划 / 台词写稿与提示词编译（约束段 + 负面词）三处自动注入，同类新任务无需人工干预。
- **运行环境**：Node 22 及以上；Windows x64、macOS（Intel / Apple 芯片）、Linux x64 / arm64。安装包内自带 FFmpeg 和图片处理组件。
- **版本记录**：见 [GitHub Releases](https://github.com/GZ-AI-Native-Dev/dsh-plugin/releases)；完整记录在 `clipforge/integrations/deepseek-harness/HISTORY.md`。

## License

[MIT](LICENSE) © 2026 GZ-AI-Native-Dev

插件本体以 MIT 许可发布；仓库内 `clipforge/`、`openmotion/` 模块沿用各自许可证。

---

<sub>关键词：DeepSeek Harness 插件 · 电商口播 · 时尚广告 · 复刻爆款 · 转场 show · 带货短视频 · 商品图生视频 · 多语言配音 · AI 广告片 · dsh plugin</sub>