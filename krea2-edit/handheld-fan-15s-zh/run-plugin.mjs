/**
 * 迷你手持风扇（粉色）15s 中文视频：走插件 0.8.46（源码树）标准流程。
 *   commerce 口播 / fashion 时尚，各 15s，zh-CN；角色图 + 两张商品图直传（referenceSetMode=off，不精修）。
 *   图中英文尺寸标注无需翻译：按上次任务同样 overrides imageTranslationMode:'off'。
 * 用法（须从 /root/video-make 运行，插件从 cwd 读取 .env）：
 *   node run-plugin.mjs submit commerce|fashion     → 规划 → 停在 awaiting_approval（不提交 wan3）
 *   node run-plugin.mjs resume  commerce|fashion [approvalId]
 *   node run-plugin.mjs status  commerce|fashion
 */
import { resolveStandaloneConfig } from '/root/video-make/clipforge/integrations/deepseek-harness/config.mjs';
import { CommerceJobs } from '/root/video-make/clipforge/integrations/deepseek-harness/jobs.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = dirname(fileURLToPath(import.meta.url));
const [, , phase = 'status', mode = 'commerce', approvalArg] = process.argv;
if (!['commerce', 'fashion'].includes(mode)) throw new Error('mode must be commerce|fashion');
const jobs = new CommerceJobs(() => resolveStandaloneConfig({ overrides: { imageTranslationMode: 'off' } }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const outDir = join(base, mode === 'commerce' ? 'outputs-commerce' : 'outputs-fashion');
mkdirSync(outDir, { recursive: true });
const jobId = `handheld-fan-zh-${mode}-15s-${process.env.JOB_TAG || 'v1'}`;
const TERMINAL = ['done', 'finished', 'finished_with_issues', 'failed', 'cancelled', 'prepared', 'interrupted', 'blocked', 'needs_review'];
const inputs = join(base, 'inputs');

const images = [join(inputs, 'character-turnaround.png'), join(inputs, 'product-1-pink.webp'), join(inputs, 'product-2-dims.webp')];
const presenter = 'ONE adult woman only, exactly the woman in Image 1: young East Asian woman, black hair in a long single braid over her left shoulder with soft centre-parted strands, natural makeup. Outfit locked piece by piece from Image 1: mint-green sheer long-sleeve chiffon dress with a white lace floral-print band and ruffled hem, white crocheted lace sleeveless vest, mint-green sheer chiffon scarf around the neck, cream pointed flats. No other person on camera at any time. Image 1 is a four-view turnaround sheet: use it only for identity and outfit, never copy the panel grid, white studio background or multiple figures into the video.';
const productFacts = '粉色迷你手持风扇：整体高 13.2cm，扇头直径 6.3cm，扇头厚 4.1cm；手柄正面一个圆形按键（下方一个小指示灯孔），柄底一圈环状握纹；小巧一手可握，可放口袋或随身包。只能使用这些可见事实，不要编造电池容量、档位、充电方式、续航、材质、价格或认证。';
const imageBindings = 'Image 1 只锁定主播身份、发型与服装；Image 2 锁定商品：粉色迷你手持风扇的外观、配色与结构；Image 3 仅参考结构与尺寸（高 13.2cm、扇头直径 6.3cm、扇头厚 4.1cm），它是黑色版本，颜色不要用，图中的尺寸标注文字与箭头也不要出现在画面里。';

const commerce = {
  adMode: 'commerce', productName: '粉色迷你手持风扇', productDescription: productFacts,
  requirements: `中文（zh-CN）UGC 电商口播广告，总长 15 秒，约 3 镜（每镜 2–5 秒）。画面中始终只有主播一人；每镜她都在镜头前、正脸或四分之三脸、嘴部清晰可见，用自然的中文口语对镜头说话（on_camera，原生对口型）。${imageBindings}
卖点只围绕：一手可握的口袋尺寸、按键一按就吹、随手拿出来就能用。台词只用这些事实，口语化、像朋友分享，不要编造电池、档位、充电、续航、价格。每镜台词不超过 25 个汉字（中文口语密度每秒不超过 5 个字），完整短句，逐字写进 dialogue，不加标点之外的装饰。
动作：她用右手握着手柄，拇指按一下圆形按键，扇头转向自己的脸和颈侧，薄纱围巾尾端和耳边的碎发被风吹得轻轻飘动；另一只手自然下垂或轻扶围巾。手指始终握着手柄、不穿透；风扇不变形、不变色、不出现在手里之前的状态。每镜一个主要动作，动作有起点和落点，缓起缓停。环境：春夏室内靠窗或户外树荫下的自然光，简洁干净的背景。机位每镜固定，干净硬切，切点两侧风扇与服装状态一致。无 BGM、无画面文字、无 logo 贴纸。`,
  voice: 'zh-CN；年轻女声，清亮亲切，自然口语节奏，像朋友分享好物，近距离收音',
};

const fashion = {
  adMode: 'fashion', productName: '粉色迷你手持风扇', productDescription: productFacts,
  requirements: `时尚广告，15 秒，无口播、无对白、无字幕，全程主播闭口不说话（mouthClosed）。画面中始终只有主播一人。${imageBindings}
创意母题（只选这一个）：风扇送出的风与她的薄纱围巾、裙摆的互动。起点：她低头看着手里的粉色风扇，拇指按下按键；变化：扇头抬起朝向自己，薄荷绿薄纱围巾尾端和裙摆被风轻轻掀起，她抬头、转头，围巾与碎发随风摆动；落点：她迈步向前，裙摆回落，风扇仍在手里。动作有起点、变化和落点，不重复同一动作，不僵硬摆拍，不无信息慢镜。
穿插一两个商品细节镜：手柄圆形按键被拇指按下、环状握纹、扇头轮廓与粉色哑光外壳。手指始终握着手柄、不穿透；风扇不变形、不变色。服装全程不变，不换装、不换人、不换色。环境：春夏户外花园或树荫下的自然光，柔和方向光，背景简洁。运镜服务于动作（跟随迈步、随手势靠近细节、看到目标后落稳），每镜只做一个清楚的视觉意图，干净硬切或匹配剪辑，相邻镜头姿态与方向接得上。声音：真实风声、按键轻响、布料摩擦，不加音乐。无画面文字、无 logo 贴纸。`,
  subtitles: false,
};

const common = {
  requestId: jobId, images, presenterReferenceId: 1, productReferenceId: 2,
  presenter, language: 'zh-CN', durationSec: 15, presenterGender: 'female',
  subtitles: false, allowFallbackMulti: false, dryRun: false,
  ...(mode === 'commerce' ? commerce : fashion),
};

// ---- v2 返修（客户反馈：口播开头重复一句；时尚无调性）----
const V2 = process.env.JOB_TAG === 'v2';
const commerceV2 = {
  requirements: `中文（zh-CN）UGC 电商口播广告，总长 15 秒，正好 3 镜，每镜 5 秒（0-5、5-10、10-15），不要增删或合并镜头。画面中始终只有主播一人；每镜她都在镜头前、正脸或四分之三脸、嘴部清晰可见，用自然的中文口语对镜头说话（on_camera，原生对口型）。${imageBindings}
台词是客户确认的脚本：三句中文逐字复制进各镜的 dialogue 字段（同样的字、不加引号、不加句号、不加任何其他词），每句只说一遍，不在句首或句尾重复任何词。台词里不要出现任何数字或尺寸读法。
1) 0-5s 近景自拍：她右手握着粉色风扇贴在右脸颊旁，拇指按一下圆形按键，薄荷绿围巾尾端被风轻轻掀起。台词：{小小一支，一手就能握住}
2) 5-10s 近景自拍：同一只手握着手柄，手腕慢慢把扇头转向脸和颈侧，围巾尾端和耳边碎发轻轻飘动。台词：{拇指按一下，风就吹过来}
3) 10-15s 中近景自拍：她把同一台风扇落到胸前，握姿不变，风扇在画面里清晰可见。台词：{口袋大小，出门随手带上}
卖点是：一手可握的口袋尺寸、按键一按就吹、出门随手带上。不要编造电池、档位、充电、续航、价格。手指始终握着手柄、不穿透；风扇不变形、不变色。每镜一个主要动作，缓起缓停。环境：春夏室内靠窗的自然光，简洁干净的背景。机位每镜固定，干净硬切，切点两侧风扇与服装状态一致。无 BGM、无画面文字、无 logo 贴纸。`,
};
const fashionV2 = {
  requirements: `时尚广告，15 秒，正好 5 镜，每镜 3 秒（0-3、3-6、6-9、9-12、12-15），不要增删或合并镜头。无口播、无对白、无字幕，全程主播闭口不说话（mouthClosed）。画面中始终只有主播一人。${imageBindings}
方向：极简室内硬光 editorial（不是街头、不是花园、不是「试用产品」）。场景只有一个空旷的极简室内：米白色平整墙面与浅灰地面，一面高窗的硬光斜切进画面，在墙上留下一道边缘锐利的几何光影；没有任何家具与陈设，不要树、不要草地、不要室外。色彩：米白 / 浅灰 / 薄荷绿为主，粉色风扇是画面里唯一的彩色点缀。光线：单一方向的硬光，明暗分界清晰，阴影深但不死黑；薄纱与发丝有轮廓光；曝光克制，皮肤不过亮。镜头语言：85mm 中长焦为主、浅景深，全身边角用 35mm 低角度；每镜机位固定或只做一次缓慢移动。姿态：雕塑感——肩背挺直、脖子拉长、下巴微抬、眼神越过镜头或直视镜头，动作干脆、有停顿，不忙碌、不摆拍微笑。
1) 0-3s 低角度全身：她侧身站在硬光斜切的墙前，右手垂在身侧握着粉色风扇，围巾尾端垂到腰侧；她静止不动，只有薄纱和碎发轻微飘动，目光越过镜头。
2) 3-6s 中近景 85mm：她抬右手到胸前，拇指干脆地按一下按键；粉色哑光外壳在硬光下出一条锐利高光，背景是白蕾丝马甲与墙上的几何光影。
3) 6-9s 特写：风扇的风把围巾尾端和耳边碎发吹起，逆光让薄纱透光、纱从她的小臂滑过；她脸半侧、眼睛微闭。
4) 9-12s 近景：她转头正对镜头，风扇停在颈侧下方；硬光在她脸上切出明暗分界，肩背挺直、眼神直视镜头、嘴唇闭合。
5) 12-15s 全身：她向前迈一大步后停住，裙摆与围巾回落并稳定，风扇举在胸前；光影不动，她静止不动作为收束。
手指始终握着手柄、不穿透；风扇不变形、不变色。服装全程不变，不换装、不换人。相邻镜头姿态与方向接得上：同一只右手、同侧光方向、同一面墙。干净硬切。声音：安静的室内空间感、按键轻响、风扇低鸣、薄纱摩擦，不加音乐。无画面文字、无 logo 贴纸。`,
};

const final = V2 ? { ...common, ...(mode === 'commerce' ? commerceV2 : fashionV2) } : common;

const brief = (s) => ({ status: s.status, stage: s.stage, error: s.error, next: s.next, videoPath: s.videoPath, videoUrl: s.videoUrl, warnings: s.warnings, images: (s.images || []).map((i) => ({ id: i.id, path: i.path, referenceRole: i.referenceRole, referenceAction: i.referenceAction })), operations: (s.operations || []).map((o) => `${o.stage}:${o.status}`), quality: s.quality, contentCheck: s.contentCheck && { status: s.contentCheck.status, issues: s.contentCheck.issues } });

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
    const r = await jobs.start(final);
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
