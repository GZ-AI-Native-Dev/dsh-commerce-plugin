---
name: wan3-gate-rules
description: 写 wan3 视频提示词（replicatePrompt 手写五段式全文）、复刻手写稿（replicateScene / replicateScript / replicateBounds）或口播台词之前必须先加载。列出提交前所有闸门对提示词与台词的硬规则（10000 字符上限与各段预算、逐镜行动作写法、分镜边界、台词密度、转场、禁用表述），并带本地预检脚本 preflight.mjs，在创建任务前把全部确定性闸门跑一遍，力争一次写对。闸门规则变更时同步更新 rules.md。
metadata:
  skill_version: 0.2.0
  owner: clipforge
  tags:
    - video generation
    - wan3
    - replicate
---

# wan3 闸门规则：写之前先看，写之后先预检

提示词由你按 wan3-pe 五段式直接写成完整全文（`replicatePrompt`），插件原样提交给 wan3：不编译、不优化、不补任何内容，全文 ≤ 10000 字符。所以固定条款要你自己写进全文，逐镜动作必须占预算大头。

全文在插件里要过十来道确定性闸门。这些闸门只在**建任务之后、几次模型调用之后**才执行，每轮试错约两分钟。本 skill 把规则前置到动笔之前，并提供不调模型的本地预检。

## 何时加载

- 要手写 wan3 提示词全文（`replicatePrompt`）或复刻稿（`replicateScene` / `replicateScript` / `replicateBounds`）之前。
- 要手写任何 wan3 提示词或口播台词之前。
- 口播模式（`adMode:'commerce'`，无参考视频）同样用 `replicatePrompt` 手写全文：场景由你设计并写进 `Scene/lighting EXACTLY:`，不绑场景参考帧；入参见 `rules.md` 的 P9。
- **修改任何闸门规则之后**：同步更新本目录的 `rules.md`。

## 加载顺序

1. 本 skill（`SKILL.md` + `rules.md`）：知道什么能过、什么必挂。
2. `wan3-pe`：五段式请求体怎么组织。
3. `ai-transition-prompts`：每个切点怎么选转场类型、怎么写切点条件。
4. 动笔：先 `bounds`，再 `script`（边界决定每句台词的字数预算），最后照 `templates/prompt.txt` 写全文 `prompt.txt`。
5. 跑 `preflight.mjs --prompt`，PASS 再创建任务。FAIL 只改稿，不删断言、不绕过。

## 预检

```bash
node <本目录>/preflight.mjs --prompt prompt.txt --script script.json \
  --bounds 0,3,6,9,12 (--reference 原片.mp4 | --seconds 12) \
  [--language zh-CN] [--no-scene-image | --scene-image 3]
```

口播（无参考视频）：`--seconds <成片时长> --no-scene-image`，成片 15–30 秒，分镜末值等于成片时长。样例见 `test/fixtures/written-commerce/`。

- 输出逐镜台词预算表（自然目标字数、上限、实际字数）、各段字符数与占比。
- 覆盖范围：全文 ≤ 10000 字符、逐镜行（每镜时间码与动作/机位/台词）、[Plot Summary] 必须是篇幅最大的一段、台词密度与逐字一致、固定条款是否写全，以及运行时 `gate-video-prompt.mjs --strict --wan3pe --lipsync --single-person`。
- 同时检查逐镜行的动作细节：画面里有脸要写表情或视线（拦），台词占满镜长还排多个动作（提示），本镜开头与上一镜结尾的手和道具接不上（提示）。
- 同时检查景别节奏：相邻两镜景别相同（拦），全片没有特写或某镜没写景别词（提示）。
- 旧的场景表路径（`--scene scene.json`，由插件编译）仍可预检，但编译稿会超过 10000 字符，不再推荐；它的 `wan3-pe` 优化器和台词评审模型不在预检范围之内。

## 动笔前最该记住的十二条

1. **台词字数只按本镜时长算**。中文每镜汉字数 ≤ 镜长 × 5.75，自然节奏是每秒 3 字。台词延续到下一镜不增加预算，所以说话的那一镜要够长。
2. **空台词只给「上一句确实读不完」的延续镜**。空台词会编译成「继续说上一句」，上一句读得完时模型会自己填词（成片多出一句台外语）。想要安静的插入镜，就写一句短台词。
3. **动作描述里不要出现英文双引号**。闸门把镜头节点里引号内的文字都当成台词算字数。
4. **场景描述、动作、补充要求里不要写画幅、分辨率、fps 和整数秒数**（如 `9:16`、`720P`、`15 seconds`）。它们是 API 参数，出现在正文即 FAIL。
5. **不写走入、入画、建置广角、推拉**。首镜直接开拍，人物已在画面里，手里已拿着商品，镜内机位固定。
6. **不写分屏、双人、多 panel**，也不要写静音生成、后期配音、TTS。口播由模型原生对口型生成。
7. **场景表里每个操作部件从首帧起就可操作**；切点两侧物体状态一致，变化只能在镜内以连续动作发生。
8. **`scene.outfit` 和 `scene.camera` 在 motion 路径不会被读取**。服装走入参 `outfitDescription`。
9. **每镜提示词的大头是动作细节，镜间衔接写进镜头自己的动作里**。`actions[i]` 三段式：起手状态（上一镜切点的 `incoming`）→ 过程（握持点、接触点、方向、每个阶段看得见的变化，写过程不写结果）→ 收尾状态（本镜切点的 `outgoing`）。一镜一个主动作，要两个动作就拆镜。`framings[i]` 写景别、构图和人物的视线、表情。预检对这三处都会拦：`没写它的起手状态`、`没写它的收尾状态`、`画面里有脸，但动作和 framings 都没写表情`。完整范本见 `rules.md` 的示例 `scene.json`。
10. **全文 ≤ 10000 字符，[Plot Summary] 必须是篇幅最大的一段**。固定条款写一次就够，场景、材质形容词、排除清单不占预算；逐镜行每镜 500–750 字符。违反：`手写提示词 N 字符超过上限 10000`、`逐镜行（[Plot Summary] N 字符）不是篇幅最大的一段`。
11. **逐镜行固定写法**：`N. Shot N t0-t1 sec: <动作>; FRAMING/CAMERA: <机位、表情>. The presenter says at a natural pace: "<台词>"`。时间码与 `bounds` 一致，引号里的台词与 `replicateScript` 逐字相同，动作至少 60 字符。违反：`镜头N 缺逐镜行`、`新商品台词未逐字入剧情段`。
12. **相邻两镜景别必须一近一远，全片至少一个特写。** `FRAMING/CAMERA` 以景别开头并写清什么占满画面；卖点动作拿特写，撕、倒、挤不占两镜。切点写在动作进行中；`CUT STATE LOCK` 只锁物体状态，不要写 `framing must not change at a cut`（会让模型切点不换景别）。违反：`镜头N 与镜头N-1 景别相同`。

完整规则、每条规则在闸门里的出处，以及一份能通过预检的示例（场景表与手写全文各一份），见 [`rules.md`](./rules.md)。空壳模板见 [`templates/`](./templates/)（`prompt.txt`、`scene.json`、`script.json`）。

## 规则同步约定

`rules.md` 是闸门规则的唯一清单，末尾的「出处索引」把每条规则钉到闸门源码的字面量上。`test/gate-rules-skill.test.mjs` 会校验这些字面量仍然存在于源码，并验证 `rules.md` 里的示例能通过预检。

改了闸门规则而没更新 `rules.md`，测试会失败。此时更新 `rules.md`（必要时同步本文件和 `preflight.mjs`），不要改测试去迁就。
