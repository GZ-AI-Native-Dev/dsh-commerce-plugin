<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

<!-- BEGIN:video-generation-rules -->
# 视频生成流水线强制规则（所有视频生成任务必须遵守）

1. **wan3 提示词必须经 wan3-pe skill 优化**：凡是模型 ID 匹配 `wan3.0-video*`（含 wan3.0-video-prime）的生成任务，提交前必须加载并严格执行 skill `wan3-pe`（规范副本：`/root/.config/opencode/skills/wan3-pe/SKILL.md`，项目原件 `/root/video-make/wan3-pe/SKILL.md`）。产出必须是其五段结构请求体；不得手工模仿结构、不得跳过 skill 直接写提示词。
2. **涉及分镜转场的任何视频模型必须经 ai-transition-prompts skill 优化**：凡是多分镜（≥2 个镜头节点）或含场景切换的视频生成任务，无论用什么模型（wan3、即梦、Veo、Seedance、Wan2.x、Kling 等），提交前必须加载并应用 skill `ai-transition-prompts`（规范副本：`/root/.config/opencode/skills/ai-transition-prompts/SKILL.md`，项目原件 `/root/video-make/AI分镜转场Skill_独立完整版 (1).txt`），为每个切点边界写明转场类型（图形/动作匹配、视线、遮挡、甩镜、声音 J-cut/L-cut、黑场、干净硬切）与切点条件，并落入请求体的 [转场与切点] 段。禁止只写「丝滑、电影级运镜」之类的空泛表述。
3. **提交前必须过提示词闸门**：任何视频提交脚本（test6/ 下及未来新增的生成脚本）在调用 API 前必须先运行 `node scripts/gate-video-prompt.mjs <prompt文件> [--strict]`，FAIL 时禁止提交。`--strict` 用于 wan3 口播广告类任务（要求四段齐全）。闸门失败的唯一修复方式是重新应用对应 skill，不得删除断言或绕过。
4. **精修图片模式的人工确认闸门**：凡启用精修图片模式、且精修后的图片将作为 wan3 输入参考图（`reference_image`）参与生成，精修完成后必须先把这批图（连同其作为图1/图2/…的角色与采用范围）提交客户确认；**未经客户明确确认，禁止直接进行视频生成**。客户确认是付费提交的前置硬闸门，与提示词闸门并列。
5. **计费确认**：wan3 及其他付费视频生成只在用户明确确认本轮提交后才发起；一次失败不自动重提，先读 `message`/`error_message` 再决策。
<!-- END:video-generation-rules -->
