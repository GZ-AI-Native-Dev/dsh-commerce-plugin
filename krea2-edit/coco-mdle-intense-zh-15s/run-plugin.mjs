/**
 * CHANEL COCO MADEMOISELLE EAU DE PARFUM INTENSE 15s 中文口播：插件 0.8.47（源码树）标准流程。
 *   Image 1 = 角色转身图（Nanzhu：黑色短发、黑色方领短背心、黑色短裤、黑色细带高跟凉鞋）；Image 2 = 商品（粉色香水瓶正面）。
 * 用法（须从 /root/video-make 运行，插件从 cwd 读取 .env）：
 *   node run-plugin.mjs submit [v1|v2]   → 规划 → 停在 awaiting_approval（不提交 wan3）
 *   node run-plugin.mjs resume  [v1|v2] [approvalId]
 *   node run-plugin.mjs status  [v1|v2]
 */
import { resolveStandaloneConfig } from '/root/video-make/clipforge/integrations/deepseek-harness/config.mjs';
import { CommerceJobs } from '/root/video-make/clipforge/integrations/deepseek-harness/jobs.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = dirname(fileURLToPath(import.meta.url));
const [, , phase = 'status', tag = 'v1', approvalArg] = process.argv;
if (!['v1', 'v2'].includes(tag)) throw new Error('tag must be v1|v2');
const jobs = new CommerceJobs(() => resolveStandaloneConfig({ overrides: { imageTranslationMode: 'off' } }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const outDir = join(base, 'outputs-' + tag);
mkdirSync(outDir, { recursive: true });
const jobId = `coco-mdle-intense-zh-15s-${tag}`;
const TERMINAL = ['done', 'finished', 'finished_with_issues', 'failed', 'cancelled', 'prepared', 'interrupted', 'blocked', 'needs_review'];
const inputs = join(base, 'inputs');

const images = [join(inputs, 'presenter-nanzhu.jpg'), join(inputs, 'product-coco.jpg')];
const presenter = 'ONE adult woman only, exactly the woman in Image 1: young East Asian woman with a short black layered bob, middle-parted with fine wispy strands across the forehead, dark eyes, natural minimal makeup. Outfit locked piece by piece from Image 1: black square-neck cropped tank top, black shorts, black strappy heeled sandals. No other person on camera at any time. Image 1 is a four-view turnaround sheet with a small "Nanzhu" caption: use it only for identity and outfit, never copy the panel grid, grey studio background, the caption text or multiple figures into the video.';

const productFacts = 'CHANEL COCO MADEMOISELLE EAU DE PARFUM INTENSE（可可小姐馥郁香水/浓郁版淡香精）：长方形透明玻璃瓶，内装粉色香水液，金属金色瓶颈环与标签边框，透明玻璃瓶盖，顶部金色喷头。瓶身标签印有 COCO、MADEMOISELLE、CHANEL、PARIS，瓶底一行 EAU DE PARFUM INTENSE。用法：按一下喷头，喷在手腕或颈侧。只能使用这些可见事实，不要编造香调成分、留香时长、适用场合建议以外的功效、容量、价格或认证。';

const imageBindings = 'Image 1 只锁定主播身份、发型与服装；Image 2 锁定商品：粉色香水液的长方形玻璃瓶、金色瓶颈、透明瓶盖与标签文字，标签朝镜头时每个字母都要与 Image 2 一致。';

const packagingLock = '"COCO" / "MADEMOISELLE" / "CHANEL" / "PARIS" / "EAU DE PARFUM INTENSE"';

const requirements = `中文（zh-CN）UGC 电商口播广告，总长 15 秒，正好 4 镜（0-4、4-8、8-12、12-15 秒），不要增删或合并镜头。画面中始终只有主播一人；每镜她都在镜头前、正脸或四分之三脸、嘴部清晰可见，用自然的中文口语对镜头说话（on_camera，原生对口型）。${imageBindings}
台词是客户确认的脚本：四句中文逐字复制进各镜 dialogue（同样的字、不加引号、不加句号、不加任何其他词），每句只说一遍，不在句首或句尾重复任何词；台词里不要出现任何数字或尺寸读法。
1) 0-4s 近景自拍：她右手举着粉色香水瓶贴在脸颊旁，瓶身标签朝向镜头，看着镜头说话。台词：{这瓶可可小姐，浓郁版淡香精}
2) 4-8s 手部近景（她的脸在画面上方、嘴可见）：右手握着瓶身，喷头对着左手手腕内侧，拇指按一下喷头，喷出一小片细密水雾，瓶子不晃。台词：{对着手腕喷一下，用量刚刚好}
3) 8-12s 近景：她把左手手腕凑近颈侧，微微侧头、眼睛半闭，像在闻香味，然后看向镜头。台词：{凑近闻一下，是我很喜欢的味道}
4) 12-15s 中近景自拍：她把香水瓶举到胸前、标签平正对镜，肩膀放松，对着镜头微笑。台词：{出门前喷一下，心情都不一样}
卖点是：可可小姐浓郁版淡香精、一喷即用、味道好闻、出门前的仪式感。不要编造香调成分、留香时长、容量、价格。瓶子全程是同一瓶：粉色液体、金色瓶颈、透明瓶盖，标签文字不变不糊；每镜内机位固定，干净硬切，切点两侧瓶子始终在同一只右手、服装与发型一致。手指始终握着瓶身、不穿透；喷雾只是一小片细密水雾、一闪即散，不要烟雾、光效或粒子特效。每镜一个主要动作，缓起缓停。环境：现代卧室的浅色梳妆台前，傍晚暖色侧光从窗边照入，米白墙面，背景简洁。无 BGM、无画面文字、无 logo 贴纸。`;

const input = {
  requestId: jobId, images, presenterReferenceId: 1, productReferenceId: 2,
  presenter, language: 'zh-CN', durationSec: 15, presenterGender: 'female',
  adMode: 'commerce', productName: 'CHANEL COCO MADEMOISELLE EAU DE PARFUM INTENSE', productDescription: productFacts,
  packagingLock, requirements,
  voice: 'zh-CN；年轻女声，清亮亲切，自然口语节奏，像朋友分享好物，近距离收音',
  subtitles: false, allowFallbackMulti: false, dryRun: false,
};

const brief = (s) => ({ status: s.status, stage: s.stage, error: s.error, next: s.next, videoPath: s.videoPath, videoUrl: s.videoUrl, warnings: s.warnings, images: (s.images || []).map((i) => ({ id: i.id, path: i.path, referenceRole: i.referenceRole, referenceAction: i.referenceAction })), operations: (s.operations || []).map((o) => `${o.stage}:${o.status}`), quality: s.quality, qualityReport: s.qualityReport && { status: s.qualityReport.status, issues: s.qualityReport.issues, fullFilm: s.qualityReport.dialogue?.fullFilm }, contentCheck: s.contentCheck && { status: s.contentCheck.status, issues: s.contentCheck.issues } });

async function poll(minutes) {
  const deadline = Date.now() + minutes * 60 * 1000; let last = '';
  for (;;) {
    const s = await jobs.status({ jobId });
    const line = `${s.status} / ${s.stage || ''}`;
    if (line !== last) { last = line; console.log(`[poll ${new Date().toISOString()}] ${line}`); }
    if (s.status === 'awaiting_approval' && s.pendingApproval) {
      console.log('PENDING_APPROVAL ' + JSON.stringify(s.pendingApproval, null, 1));
      writeFileSync(join(outDir, 'pending-approval.json'), JSON.stringify({ jobId, status: s.status, pendingApproval: s.pendingApproval }, null, 2));
      writeFileSync(join(outDir, 'plan-snapshot.json'), JSON.stringify({ plan: s.plan, planPath: s.planPath, promptPath: s.promptPath, images: s.images }, null, 2));
      return s;
    }
    if (TERMINAL.includes(s.status)) { console.log('TERMINAL ' + JSON.stringify(brief(s), null, 1)); return s; }
    if (Date.now() > deadline) { console.log('TIMEOUT still ' + line); return s; }
    await sleep(5000);
  }
}

try {
  if (phase === 'submit') {
    const r = await jobs.start(input);
    console.log('STARTED ' + JSON.stringify(r));
    await poll(30);
  } else if (phase === 'resume') {
    const current = await jobs.status({ jobId });
    const approvalId = approvalArg || current.pendingApproval?.id;
    if (approvalArg && !current.pendingApproval) throw new Error('No pending approval; status=' + current.status);
    const r = await jobs.resume({ jobId, ...(approvalId ? { approvalId } : {}) });
    console.log('RESUMED ' + JSON.stringify({ status: r.status, stage: r.stage, error: r.error }));
    await poll(40);
  } else {
    const s = await jobs.status({ jobId });
    console.log(JSON.stringify(brief(s), null, 2));
  }
} catch (e) { console.error('ERROR ' + (e?.stack || e?.message || e)); process.exitCode = 1; } finally { jobs.close(); }
