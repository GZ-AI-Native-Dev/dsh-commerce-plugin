# Xdesign 插件：开发说明与版本记录

本文件记录开发约定与各版本说明，不随安装包分发。插件页显示的简介见 [README.md](README.md)。

## 版本记录

各版本的用户可见改动见 [README.md](README.md) 的「版本记录」一节，按版本由新到旧排列。

## 开发约定

- 安装文件（universal 包与安装仓库）都随包带上 macOS Intel、macOS Apple 芯片、Windows x64、Linux x64 / arm64 的 FFmpeg 与图片处理组件。
- 发布会：每个版本一个 PR；发布页在源码仓库，发布页只放一个通用安装包与一份校验值。
- 更新通道：插件源上的 registry；安装与更新说明见 README。
- 经验池（rsi/）记录交付与用户反馈的坏点，写稿与提示词编译时按命中注入约束。