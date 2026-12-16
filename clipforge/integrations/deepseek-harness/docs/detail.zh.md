![电商广告](banner.zh.jpg)

在 DeepSeek Harness 里，给一个商品链接或几张商品图，直接生成带货短视频。成片为 720P，支持 56 种语言和带字幕输出。

## 四种模式

| 模式 | 做什么 | 时长 |
| --- | --- | --- |
| 电商口播 | 主播手持商品讲解卖点，原生口型 | 15–30 秒 |
| 时尚广告 | 街头时装构图、材质特写，无口播 | 6–30 秒 |
| 复刻爆款 | 按参考视频的场景、光线和机位，用新的商品和人物重拍 | 6–120 秒 |
| 转场 show | 把 2–9 条已有短视频编排成转场合辑，不调用生成模型 | 每条 2–10 秒 |

各模式的成片示例见本页底部的「效果展示」，鼠标悬停即可播放。

## 安装

1. 打开 Harness 的「插件」页，点「添加插件」。
2. 输入安装包地址并确认：`https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/releases/latest/download/dsh-commerce-plugin-universal.tgz`。

安装包只含插件代码与清单；FFmpeg 和图片处理组件按当前系统在首次使用时下载并校验（约 47–66 MB，之后复用缓存），不需要手动安装。

## 使用命令行安装

按包名从插件源安装最新版本：

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

## 更新

- **在 Harness 里**：打开「插件」页本插件的详情页，在底部「版本」一栏点「更新」。
- **用命令行**：再运行一次安装命令，就会换成最新版本：

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

更新时会先下载并校验新版本的安装包，期间可以照常使用。不要重复添加同一个安装包地址来更新：部分版本的 Harness 会报「无法从依赖变更中确定安装了哪一个包」；遇到这个提示，先卸载本插件再重新安装，或改用上面的「更新」按钮。

## 使用

1. 在左侧「电商广告」里选择模式、语言、主播性别、时长和字幕。
2. 在对话里提供商品链接，或上传商品图和人物参考图。
3. 每一笔付费生成（生图、视频）开始前都会先列出模型、用途和费用，确认后才执行。

任务进度在右侧「制作进度」里查看，成片和质检报告在对话中交付。默认不加背景音乐和字幕。

## 配置

在「电商广告」面板填写模型和接口信息，或写入本机 `.env`（`CLIPFORGE_ENV_FILE` 可指定路径）。模型名称、接口地址和参数都可以自定义，不绑定某一家服务商。密钥只保存在本机，不随插件分发。界面支持简体中文、繁體中文、English、日本語、한국어、Español、Français、Deutsch、Português、Русский、Italiano、العربية、हिन्दी、ไทย、Tiếng Việt、Bahasa Indonesia、Türkçe 共 17 种常用语言，默认跟随 Harness 语言，也可以在面板的「界面语言」里手动切换；插件详情页也会随所选界面语言切换。

| 用途 | 面板字段 / 环境变量前缀 |
| --- | --- |
| 脚本、审核、分析 | `llm*` / `CLIPFORGE_LLM_*` |
| 图片翻译 | `CLIPFORGE_TRANSLATION_*` |
| 参考图精修 | `CLIPFORGE_IMAGE_*` |
| 视频 | `CLIPFORGE_VIDEO_*` |

运行环境：Node 22 及以上；Windows x64、macOS（Intel / Apple 芯片）、Linux x64 / arm64。
