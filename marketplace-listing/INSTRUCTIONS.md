# dsh-market 上架准备（2026-12-10）

## 路径说明

`dsh-market/dsh-market` 仓库**不收插件条目**（README 明说）。上架路径是向
**awesome-dsh-plugin/awesome-dsh-plugin** 注册表提 PR，合并后 dsh-market 市场与站点会在一天内自动收录。

## 已完成的准备

| 事项 | 状态 | 说明 |
| --- | --- | --- |
| `dsh.bundle` manifest | ✅ 已具备 | 安装仓库根 `package.json` 声明 `dsh.bundle.patch: ./cordis.patch.yml`，`cordis.patch.yml` 在根目录（CI 硬性检查，只声明 `dsh.client` 会被拒） |
| `dsh-plugin` topic | ✅ 已添加 | 已给 `GZ-AI-Native-Dev/dsh-commerce-plugin` 加上 `dsh-plugin` + `deepseek-harness` |
| 市场卡片图标 | ✅ 已推送 | `docs/icon.png`（512×512，从 icon.svg 渲染），已提交到安装仓库并验证 raw URL 200 |
| 截图声明 | ✅ 已推送 | 安装仓库根 `screenshots.json`（6 张：banner + 5 张成品帧），全部为仓库内已有图片，raw 验证通过 |
| 修 404 链接 | ✅ 已推送 | 安装仓库 README 链接的 `HISTORY.md` 之前 404，已生成（16 条版本记录）并推送 |
| 打包链持久化 | ✅ 已改源码 | `pack.mjs` 复制清单新增 `screenshots.json`、`docs/icon.png`，并自动从 README「版本记录」生成 `HISTORY.md`——下次发版整树重建时这些文件不会被抹掉；`package.json` files 同步 |
| 条目文件 | ✅ 已验证 | `data/plugins/GZ-AI-Native-Dev__dsh-commerce-plugin.yml` 已写入 fork 分支，本地跑过 `node scripts/generate-readme.mjs`（与 CI 同套校验，15275 条目通过） |
| PR 分支 | ✅ 已就绪 | fork `Gsgysjvx/awesome-dsh-plugin` 分支 `add-dsh-commerce-plugin` 已推远端（提交 64c799d，仅含那一个 yml 文件） |
| 测试 | ✅ 4/4 通过 | `icon.test.mjs`、`detail-page.test.mjs`；`pack.mjs` 语法检查通过 |

## 剩下唯一一步：提交 PR

**年龄闸门**：注册表 CI 要求仓库创建满 1 天。安装仓库创建于
**2026-12-11T01:37:04Z 之后**（北京时间 12 月 11 日 09:37 后）提交 PR。

（提前提交也不会废：gate 会自动重跑达标，但最好直接等过了再提。）

提交命令：

```sh
cd /tmp/opencode/adp-fork
gh pr create \
  --repo awesome-dsh-plugin/awesome-dsh-plugin \
  --head Gsgysjvx:add-dsh-commerce-plugin \
  --title "Add GZ-AI-Native-Dev/dsh-commerce-plugin" \
  --body-file /root/video-make/marketplace-listing/pr-body.md
```

若 `/tmp/opencode/adp-fork` 已被清理，重新克隆并 cherry-pick：

```sh
git clone https://github.com/Gsgysjvx/awesome-dsh-plugin.git && cd awesome-dsh-plugin
git checkout -b add-dsh-commerce-plugin 64c799d 2>/dev/null || git checkout add-dsh-commerce-plugin
git push -u origin add-dsh-commerce-plugin
```

## 提交后流程

1. **CI 检查**（自动，红叉不经过人）：条目数 ≤3、`dsh.bundle`、仓库年龄、格式。
2. **维护者评审**（人工，会实际读插件源码）：描述是否与代码一致（四个模式名与
   `docs/detail.en.md` 一一对应）、分类是否贴切、是否可疑代码。预计 1–3 天。
3. 若需修改：PR 被打 `held: author` 标签，改好后**推到同一分支 + 留一条评论**即可，不要重开 PR。
4. **合并后**：README 自动重新生成，dsh-market 与 awesome-dsh-plugin.com 一天内自动收录。

## 长期维护（合并后）

- **改描述/分类**：改 fork 里的 `data/plugins/GZ-AI-Native-Dev__dsh-commerce-plugin.yml`，再提一个只动这一个文件的 PR。
- **换截图**：直接改自己安装仓库的 `screenshots.json` 并推送，无需 PR，下次构建自动生效。
- **换图标**：替换安装仓库 `docs/icon.png` 即可（YML 里的 URL 不含版本，指向 main）。
- **发新版本**：走现有发布流程即可；`pack.mjs` 已确保 icon/screenshots/HISTORY 随版进入安装仓库整树。
- **保持维护状态**：注册表定期扫描，仓库消失/归档/长期停更会被移除。

## 相关文件

- 本目录：`GZ-AI-Native-Dev__dsh-commerce-plugin.yml`（条目副本）、`pr-body.md`（PR 描述）
- 源码改动：`clipforge/integrations/deepseek-harness/{pack.mjs, package.json, screenshots.json, docs/icon.png}`
- 安装仓库新增提交：`34b614c`（icon.png / screenshots.json / HISTORY.md）
- fork 分支：`Gsgysjvx/awesome-dsh-plugin@add-dsh-commerce-plugin`（提交 `64c799d`）
