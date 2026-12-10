# dsh-market 上架（已提交 PR）

**PR：https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/22150**（2026-12-10 提交，收录仓库 `GZ-AI-Native-Dev/dsh-plugin`）

## 架构（三通道各司其职）

| 通道 | 仓库 | 作用 |
| --- | --- | --- |
| 市场条目 / CI 合规 | `GZ-AI-Native-Dev/dsh-commerce-plugin`（源码仓） | 根 `package.json` 声明 `dsh.bundle` + 根 `cordis.patch.yml` + 根 `screenshots.json`；topic 已加 |
| 一键安装 / tarball | dsh-commerce-plugin 的 GitHub Release | 每版附**无版本名** `dsh-commerce-plugin-universal.tgz`（`latest/download/` 永不 404）；v0.8.88 已重命名并验证 200 |
| 命令行 / 在线更新 | OSS registry（`dsh-clipforge-commerce@latest`） | 包名保持不变以兼容已装用户；registry 清单兼容新旧文件名前缀 |

整树安装通道（把插件树推进独立安装仓库、供「输入仓库地址直装」）已于 2026-12-10 移除：目标仓库已删除，且该方式会把 1GB 源码仓当 npm 包安装（pnpm 依赖解析 + 原生构建被阻），不可行。

## 发版注意事项

- 发版走完整 `pack.mjs`（**勿用 `--ui-base`**，否则归档不含市场文件）；`publish-github.mjs` 已自动上传无版本名安装包副本，无需手动操作。
- README.md 的「版本记录」一节必须含当版本条目（发布脚本依赖它生成 HISTORY.md 与 release notes）。

## 提交后流程

1. CI 自动检查（条目格式、dsh.bundle、年龄、README 再生成）。
2. 维护者人审（读源码、核对描述与安装）——预计 1–3 天。
3. 若被 `held: author`：改完推到**同一分支**（`Gsgysjvx/awesome-dsh-plugin` 的 `add-dsh-plugin`）+ 留一条评论即可，**不要重开 PR**。
4. 合并后 dsh-market 与 awesome-dsh-plugin.com 一天内自动收录。

## 合并后维护

- 改描述/分类：改本目录 `GZ-AI-Native-Dev__dsh-plugin.yml` 副本 → 在 fork 分支上同步该文件 → 提 PR（只动这一个文件）。
- 换截图：改 dsh-plugin 仓库根 `screenshots.json` 直接推，无需 PR。
- 换图标：替换 dsh-plugin 仓库 `docs/icon.png`（YML 的 icon URL 指向 main，无版本）。
- 保持仓库活跃（注册表定期扫描，长期停更会被移除）。

## 本次相关提交

- 源码仓 `GZ-AI-Native-Dev/dsh-plugin`：`d70d40a0`（根目录合规化三件套 + 安装文案 + 发布脚本安全回滚与无版本名资产）；`5d277bad`（插件打包携带市场文件，此前会话已提交）
- Release v0.8.88：补传 `dsh-clipforge-commerce-universal.tgz(.sha256)`
- fork 分支：`Gsgysjvx/awesome-dsh-plugin@add-dsh-plugin`（提交 `eebe191`，仅含条目文件；旧分支 add-dsh-commerce-plugin 已删除）
- 本目录：`GZ-AI-Native-Dev__dsh-plugin.yml`（条目副本）、`pr-body.md`（PR 描述）
