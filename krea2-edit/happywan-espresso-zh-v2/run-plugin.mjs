/**
 * La Marzocco Linea Micra 30s 中文口播：女模特，动作链=开机→咖啡粉到手柄→扣上手柄→开始萃取→2s后均匀出液到浓缩杯。
 * 用法（须从 /root/video-make 运行，插件从 cwd 读取 .env）：
 *   DRY_RUN=1 node run-plugin.mjs submit   → 只跑规划与闸门，停在 prepared（不提交视频）
 *   node run-plugin.mjs resume <approvalId> → 付费提交（须先经用户确认）
 *   node run-plugin.mjs status
 */
import { resolveStandaloneConfig } from '/tmp/cf-0860/package/config.mjs';
import { CommerceJobs } from '/tmp/cf-0860/package/jobs.mjs';
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = dirname(fileURLToPath(import.meta.url));
const jobs = new CommerceJobs(() => resolveStandaloneConfig({
  overrides: {
    videoModel: 'happywan-prime',
    videoGenerationEnabled: true,
    imageTranslationMode: 'off',
  },
}));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const phase = process.argv[2] || 'status';
const jobId = 'happywan-espresso-zh-v2' + (process.env.JOB_SUFFIX || '');
const TERMINAL = ['done', 'finished', 'finished_with_issues', 'failed', 'cancelled', 'prepared', 'interrupted', 'blocked', 'needs_review'];

async function poll(minutes) {
  const deadline = Date.now() + minutes * 60 * 1000; let last = '';
  for (;;) {
    const s = await jobs.status({ jobId });
    const line = `${s.status} / ${s.stage || ''}`;
    if (line !== last) { last = line; console.log(`[poll ${new Date().toISOString()}] ${line}`); }
    if (s.pendingApproval) { console.log('PENDING_APPROVAL ' + JSON.stringify(s.pendingApproval)); return s; }
    if (TERMINAL.includes(s.status)) {
      console.log('TERMINAL ' + JSON.stringify({ status: s.status, stage: s.stage, error: s.error, next: s.next, videoPath: s.videoPath, warnings: s.warnings }, null, 1));
      if (s.videoPath) { mkdirSync(join(base, 'outputs'), { recursive: true }); copyFileSync(s.videoPath, join(base, 'outputs/final.mp4')); console.log('COPIED ' + join(base, 'outputs/final.mp4')); }
      return s;
    }
    if (Date.now() > deadline) { console.log('TIMEOUT still ' + line); return s; }
    await sleep(5000);
  }
}

const common = {
  adMode: 'commerce',
  images: [join(base, 'inputs/1-presenter.png'), join(base, 'inputs/2-product.png')],
  presenterReferenceId: 1, productReferenceId: 2,
  productName: 'La Marzocco Linea Micra 意式浓缩咖啡机',
  productDescription: 'La Marzocco Linea Micra 家用意式半自动咖啡机：白色机身、亮黑色底座、不锈钢比例式冲煮头区域、黑色手柄粉碗（portafilter）、正面白色压力表、右侧不锈钢蒸汽棒、滴液盘带红色 La Marzocco 标志。用法：开机预热，将现磨咖啡粉装入手柄粉碗压实，把手柄扣上冲煮头，放好浓缩杯后按萃取键开始萃取，约2秒预浸后咖啡液均匀流畅地流入杯中，萃出金黄油脂的意式浓缩。不虚构价格、优惠、成分或认证。',
  presenter: 'ONE adult presenter only: the young East Asian woman in Image 1 (early twenties, long black hair in a single side braid over one shoulder, sheer teal chiffon scarf, sheer pale-blue fitted long-sleeve top layered under a white lace V-neck vest with peplum hem, mint-green tiered maxi skirt with white and blue floral lace bands, cream ballet flats). Her outfit and hair stay identical for the whole film. No other person on camera. Setting: a bright airy modern kitchen with white walls, warm wood counter and generous soft daylight from a large side window; cheerful luminous morning look.',
  voice: '年轻女性中文口播，温暖自然，语速从容，像朋友分享好物',
  requirements: '中文（zh-CN）UGC 商品口播，30 秒。【景别总要求】特写镜头稍微更远一点：使用中近景（medium close-up / waist-up）为主，画面里始终能同时看到完整的咖啡机整体（白机身+黑底座+手柄+滴液盘都入画）和厨房整体环境（白墙、木台面、窗光）；关键动作仍要看得清楚，但不要怼脸微距——杯口萃取镜头也从稍远处拍摄，可见杯、手柄与机器整体关系。灯光方向：全片明亮通透——充足的柔和窗光、明亮厨房、面部与环境曝光明亮自然但活泼；避免昏暗、阴郁或欠曝的画面；保留真实皮肤质感与材质，只是光线充足。动作链必须按以下顺序自然连贯（用户指定）：(1) 开机：她按下电源开关，机器亮起预热；(2) 咖啡粉到手柄：她把现磨咖啡粉装入手柄粉碗并压实；(3) 扣上咖啡机：她把手柄对准冲煮头旋转扣紧；(4) 放好浓缩杯、按下萃取键开始萃取；(5) 约2秒预浸后，咖啡液均匀流畅地流入杯中，油脂金黄；(6) 结尾她出镜举起或端起浓缩杯展示，机器在画面中。【硬性动作规范，逐镜遵守】A. 压粉姿势：必须左手稳握手柄的黑色手柄、将粉碗端平，右手单独握压粉锤垂直向下压实粉面——绝不允许单手操作，绝不允许手握粉碗出水嘴一侧，绝不允许压粉锤与手柄同时被一只手握持；压粉时手柄整体放在台面或双手分工清晰。B. 按萃取键：食指真实地按向机身按键——手指先移到按键上方、接触按键、按键微微按入并有机器随即响应（按键灯/泵启动声），动作干脆自然，不悬空、不隔空点按、不慢动作。C. 浓缩杯是纯白不透明陶瓷杯：咖啡液绝不可透过杯身或杯底显色——杯外壁与杯底全程保持纯白，咖啡液面只能从杯口上方开口处看到；萃取镜头从稍远处取景杯口上方，可见液面升高与金黄油脂，不得出现半透明杯身效果。每一步在镜内以连续动作完成，切点两侧物体状态一致（粉碗内粉量、杯子位置、手柄状态逐镜衔接）；手柄扣紧动作可见旋转到位。台词口语化短句，每镜不超过该镜秒数×4字，留呼吸感，不赶词。出镜说话（脸与口型可见）至少4镜含结尾镜；仅产品展示与萃取镜头可用旁白。转场为干净硬切，每个切点写明类型与切点条件。画面只有她一人；每镜同脸同发型同穿搭。无音乐、无烧字（字幕由插件后期加）。',
  language: 'zh-CN', durationSec: 30,
  subtitles: false, dryRun: process.env.DRY_RUN === '1',
};

try {
  if (phase === 'submit') {
    const r = await jobs.start({ requestId: jobId, ...common });
    console.log('STARTED ' + JSON.stringify(r));
    const s = await poll(30);
    if (s.status === 'prepared') console.log('PREPARED ' + JSON.stringify({ next: s.next, promptPath: s.promptPath, planPath: s.planPath }));
  } else if (phase === 'resume') {
    const r = await jobs.resume({ jobId, approvalId: process.argv[3] });
    console.log('RESUMED ' + JSON.stringify(r));
    await poll(90);
  } else {
    const s = await jobs.status({ jobId });
    console.log(JSON.stringify({ status: s.status, stage: s.stage, pendingApproval: s.pendingApproval, error: s.error, next: s.next, videoPath: s.videoPath, warnings: s.warnings, qualityReport: s.qualityReport }, null, 2));
  }
} catch (e) { console.error('ERROR ' + (e?.stack || e?.message || e)); process.exitCode = 1; } finally { jobs.close(); }
