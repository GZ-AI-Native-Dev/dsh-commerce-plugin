import { resolveStandaloneConfig } from './config.mjs';
import { CommerceJobs } from './jobs.mjs';

const jobs = new CommerceJobs(() =>
  resolveStandaloneConfig({ overrides: { imageTranslationMode: 'off' } })
);

const requirements = `严格按以下 5 个镜头执行，镜头数量固定为 5，不要增加、减少或合并：
1) 0–3s 包装特写：紫色磨砂洗发水瓶与同系列紫色发膜罐并排放在浅灰大理石台面上，瓶在后、罐在前偏右，右侧是柔和自然窗光，固定机位缓慢推近。此镜不出现人物，只有商品。画外音（女声，普通话）：{毛躁打结？试试这罐洗发膏。}
2) 3–6s 膏体质地：一位年轻女性的手从打开的发膜罐中挖起珍珠白色膏体，膏体被拉起柔和的尖峰、绵密不滴落，45 度俯拍微距，焦点在指尖与膏体。只出现手，不出现脸。画外音（同一女声）：{手指一挖，膏体细腻好推开。}
3) 6–10s 揉搓泡沫：同一位女性在明亮浴室洗头，深棕色长发湿透披散，发丝覆盖厚厚一层绵密白色泡沫，她双手指腹揉搓，双眼微闭、表情放松。出镜口播（对镜头，原生对口型）：{揉开就是绵密泡沫，冲完顺滑。}
4) 10–12.5s 蓬松柔顺：头发已经吹干，深棕色长发蓬松丰盈、发根有空气感、发丝顺滑有自然光泽，她侧身用手托起并拨动发丝，展示蓬松与柔顺。出镜口播：{头发亮得像做了护理。}
5) 12.5–15s 持瓶收尾：同一位女性正面半身，双手在胸前拿着紫色洗发水瓶，微笑直视镜头。出镜口播：{柔顺有光泽，一罐就够了。}

一致性：全片只出现这一位女性；她的脸、深棕色长发、暖橘色亚麻 V 领长裙、蕾丝领边、珍珠扣、细金项链蓝宝石吊坠在每个镜头保持一致。商品必须是紫色磨砂洗发水瓶（白色按压泵头）与同系列紫色发膜罐，颜色、瓶型、泵头、标签版式与参考图一致。不复制参考拼版/多视图布局。
演示物理：膏体从罐中连续拉起不瞬移；泡沫在湿发上连续揉搓；手指不穿透发丝；头发由湿到干的变化只在镜头内部或切点之间以连续状态呈现。
转场：1→2 动作匹配（手指入画）；2→3 动作匹配（手指方向）；3→4 声音先入、泡沫形态匹配；4→5 视线与动作匹配；最后一镜定格约 0.5 秒后淡出。切点两侧商品位置、手部落点、机位高度与光线保持一致，不允许在切点上突变。
画面：哈苏中画幅写实，右侧自然窗光、柔和衰减，中低调曝光，真实皮肤纹理与毛孔、不磨皮不过曝，细胶片颗粒；无字幕、无贴纸、无水印、无价格、无夸张功效。
声音：保留原生口播与环境声（水声、泡沫揉搓声、瓶身轻碰声），不要 BGM。
`;

const result = await jobs.start({
  requestId: 'shampoo-ad-15s-03',
  images: [
    '/root/video-make/krea2-edit/shampoo-ad-15s/frames/f5-presenter.png',
    '/root/video-make/krea2-edit/shampoo-ad-15s/inputs/product-multiview.png',
  ],
  adMode: 'commerce',
  durationSec: 15,
  language: 'zh-CN',
  presenterGender: 'female',
  presenterReferenceId: 1,
  productReferenceId: 2,
  productName: 'BARE ANATOMY ULTRA SMOOTHING 洗发膏套装',
  productDescription:
    '紫色磨砂洗发水瓶 250ml 与同系列紫色发膜罐 250g 组成的洗护套装。洗发水主打柔顺发丝、减少毛躁、增加自然光泽；发膜为珍珠白色厚实膏体，洗发后使用。不得虚构医疗、生发或修复受损等未证实功效。',
  presenter:
    '成年女性，二十多岁，深棕色长发，暖橘色亚麻 V 领长裙、蕾丝领边、珍珠扣、细金项链蓝宝石吊坠；自然裸妆，真实皮肤纹理。',
  voice: '成年女性，音色温柔清亮、略带气声，普通话标准，语速自然偏慢，像朋友分享好物，不做叫卖式夸张。',
  packagingLock:
    '瓶身：BARE ANATOMY / EXPERT / ULTRA SMOOTHING Shampoo / Helps Smooth Hair, Add Shine & Reduce Frizz / 250 ml | 8.45 fl oz。罐身：BARE ANATOMY / ULTRA SMOOTHING Hair Mask / 250 g | 8.8 oz。只保留包装原有文字，不添加广告语。',
  requirements,
  subtitles: false,
  dryRun: false,
});

console.log(JSON.stringify(result, null, 2));

// Wait for the job to reach a terminal or approval state.
for (let i = 0; i < 240; i++) {
  await new Promise((r) => setTimeout(r, 5000));
  const s = await jobs.status({ jobId: result.jobId });
  console.log(`[${new Date().toISOString()}] status=${s.status} stage=${s.stage}`);
  if (['awaiting_approval', 'prepared', 'done', 'failed', 'cancelled', 'finished', 'finished_with_issues'].includes(s.status)) {
    console.log(JSON.stringify(s, null, 2).slice(0, 6000));
    break;
  }
}
jobs.close();