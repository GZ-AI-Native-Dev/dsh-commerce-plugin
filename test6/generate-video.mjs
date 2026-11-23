#!/usr/bin/env node
// KAISTEEL 30s 口播广告 — Wan 3.0 (wan3.0-video-prime) t2v + audio:true
// 流程：临时上传 3 张精修产品图 (oss://) → 提交 video-synthesis (异步) → 轮询 tasks → 下载视频。
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

const ROOT = '/root/video-make';
const OUT_DIR = join(ROOT, 'test6');

// ---- 读取 .env ----
const env = (await readFile(join(ROOT, '.env'), 'utf8')).split(/\r?\n/);
const get = k => env.find(l => l.startsWith(k + '='))?.slice(k.length + 1).replace(/^['"]|['"]$/g, '');
const key = get('DASHSCOPE_API_KEY');
const base = 'https://dashscope-intl.aliyuncs.com/api/v1';
if (!key) throw new Error('缺少 DASHSCOPE_API_KEY');

const MODEL = 'wan3.0-video-prime';

// ---- 临时上传（官方 oss:// 临时文件，复刻 clipforge/src/lib/dashscope-upload.ts）----
async function uploadTempFile(bytes, filename) {
  const policyRes = await fetch(`${base}/uploads?action=getPolicy&model=${encodeURIComponent(MODEL)}`, {
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    redirect: 'error', signal: AbortSignal.timeout(30000),
  });
  if (!policyRes.ok) throw new Error('getPolicy HTTP ' + policyRes.status);
  const { data } = await policyRes.json();
  for (const f of ['upload_host','upload_dir','oss_access_key_id','signature','policy','x_oss_object_acl','x_oss_forbid_overwrite']) {
    if (typeof data?.[f] !== 'string' || !data[f]) throw new Error('upload policy 字段缺失: ' + f);
  }
  const keyName = `${data.upload_dir.replace(/\/$/, '')}/${randomUUID()}.${filename.split('.').pop()}`;
  const form = new FormData();
  for (const [name, value] of Object.entries({
    OSSAccessKeyId: data.oss_access_key_id, Signature: data.signature, policy: data.policy,
    'x-oss-object-acl': data.x_oss_object_acl, 'x-oss-forbid-overwrite': data.x_oss_forbid_overwrite,
    key: keyName, success_action_status: '200',
  })) form.append(name, value);
  form.append('file', new Blob([new Uint8Array(bytes)], { type: 'image/png' }), filename);
  const up = await fetch(data.upload_host, { method: 'POST', body: form, redirect: 'error', signal: AbortSignal.timeout(60000) });
  if (!up.ok) throw new Error('OSS 上传失败 HTTP ' + up.status);
  return `oss://${keyName}`;
}

// ---- 口播文案（逐字保留，用户确认稿）----
const voiceover = '厨房，是家人聚在一起的地方。现在，把它带到户外。KAISTEEL 可移动户外厨房，铝合金与不锈钢外壳，SUS304 实心台面，电动开合，一开即宴，一合即景。PRO、MAX、CUSTOM 三大系列，可选石英或烧结石材。最长十五年质保，从中国直发。把烹饪与相聚，搬到你最爱的户外空间。KAISTEEL，户外厨房新选择。';

// ---- 提示词（wan3-pe 五段结构；参考图逐一定义角色与采用范围）----
const prompt = [
  '[核心任务]',
  '生成一支 30 秒户外生活方式电影质感的品牌口播广告片，产品为 KAISTEEL 可移动户外厨房。产品外观参考：图1 采用产品的整体外部结构、颜色、材质与合拢状态；图2 采用产品开启状态下的内部台面布局、水槽、炉头与烤架细节；图3 采用 MAX 系列的外观结构特征。全片采用暖色自然光、真实高端户外生活方式摄影风格，16:9 横屏。',
  '',
  '[剧情概要]',
  '1. 0-5秒：黄昏暖金色光线，现代住宅庭院草坪上，图1 所示合拢状态的可移动户外厨房静静伫立，镜头缓慢推进，背景有绿植与露台。',
  '2. 5-11秒：顶棚与烤架盖电动缓缓升起打开，不锈钢面板平滑展开，露出图2 所示的开启状态，内部台面在光线下泛出金属光泽，镜头从外观过渡到内部特写。',
  '3. 11-17秒：内部细节特写，SUS304 实心台面、水槽、炉头与烤架，拉丝金属质感，轻微蒸汽与火焰细节，镜头缓慢横移。',
  '4. 17-23秒：一家人和好友围在户外厨房旁烹饪、上菜、举杯相碰，欢声笑语，温暖的生活方式氛围。',
  '5. 23-27秒：图3 所示 MAX 系列产品出现在庭院中，展示 PRO、MAX、CUSTOM 三大系列并列陈列。',
  '6. 27-30秒：夜晚，合拢的柜体亮起内嵌灯带，镜头缓缓拉远，KAISTEEL 品牌标识收尾。',
  '',
  '[音频风格]',
  '全程一位沉稳温暖的中国男性口播，配轻快温暖的原声吉他与环境音（虫鸣、欢笑、杯盏轻碰），节奏舒缓，吐字清晰。',
  '',
  '[镜头与核心约束]',
  '电影级缓慢运镜，稳定流畅的剪辑，暖色自然光，真实摄影质感，产品结构与材质必须与参考图全程保持一致。',
].join('\n') + `. 旁白: "${voiceover}"`;

await mkdir(OUT_DIR, { recursive: true });
await writeFile(join(OUT_DIR, 'prompt.txt'), prompt, 'utf8');

// ---- 复制精修图到 test6 并上传参考图 ----
const refImages = ['custom-closed-state.png', 'custom-open-state.png', 'catalog-max-1.png'];
const media = [];
for (const f of refImages) {
  const src = join(ROOT, 'ads/kaisteel-30s/refined', f);
  await copyFile(src, join(OUT_DIR, f));
  const url = await uploadTempFile(await readFile(src), f);
  media.push({ type: 'reference_image', url });
  console.error(`[upload] ${f} -> ${url}`);
}

// ---- 提交异步任务 ----
const body = JSON.stringify({
  model: MODEL,
  input: { prompt, media },
  parameters: { duration: 30, resolution: '1080P', ratio: '16:9', audio: true, prompt_extend: false },
});
const headers = {
  Authorization: `Bearer ${key}`,
  'Content-Type': 'application/json',
  'X-DashScope-Async': 'enable',
  'X-DashScope-DataInspection': '{"input":"disable","output":"disable"}',
};
const submit = await fetch(base + '/services/aigc/video-generation/video-synthesis', {
  method: 'POST', headers, body, redirect: 'error', signal: AbortSignal.timeout(60000),
});
const submitText = await submit.text();
let submitJson;
try { submitJson = JSON.parse(submitText); } catch { throw new Error('提交 HTTP ' + submit.status + ' 非JSON：' + submitText.slice(0, 500)); }
if (!submit.ok) throw new Error('提交失败 HTTP ' + submit.status + '：' + submitText.slice(0, 500));
const taskId = submitJson.output?.task_id;
if (!taskId) throw new Error('未返回任务ID：' + submitText.slice(0, 500));
console.error(`[submitted] task_id=${taskId} request_id=${submitJson.request_id || ''}`);
await writeFile(join(OUT_DIR, 'task_id.txt'), taskId + '\n', 'utf8');

// ---- 轮询直至终态 ----
const deadline = Date.now() + 40 * 60 * 1000;
while (Date.now() < deadline) {
  await new Promise(r => setTimeout(r, 15000));
  const st = await fetch(base + `/tasks/${taskId}`, { headers: { Authorization: `Bearer ${key}` }, redirect: 'error', signal: AbortSignal.timeout(30000) });
  const stJson = await st.json();
  const s = stJson.output?.task_status;
  console.error(`[poll] ${s} @ ${new Date().toISOString()}`);
  if (s === 'SUCCEEDED') {
    const videoUrl = stJson.output.video_url;
    if (!videoUrl) throw new Error('SUCCEEDED 但无 video_url：' + JSON.stringify(stJson.output).slice(0, 500));
    const dl = await fetch(videoUrl, { redirect: 'follow', signal: AbortSignal.timeout(300000) });
    if (!dl.ok) throw new Error('视频下载失败 HTTP ' + dl.status);
    const out = join(OUT_DIR, 'kaisteel-30s-voiceover.mp4');
    await writeFile(out, Buffer.from(await dl.arrayBuffer()));
    console.log(JSON.stringify({ taskId, out, size: (await readFile(out)).length, videoUrl }, null, 2));
    process.exit(0);
  }
  if (s === 'FAILED' || s === 'CANCELED') {
    throw new Error('任务 ' + s + '：' + JSON.stringify({ code: stJson.output?.code, message: stJson.output?.message, error_message: stJson.output?.error_message }));
  }
}
throw new Error('40 分钟超时仍未完成，task_id=' + taskId);
