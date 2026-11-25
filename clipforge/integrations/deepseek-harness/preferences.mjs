import languages from './languages.json' with { type: 'json' };
const languageCodes = languages.map(item => item.locale);
import s from '@deepseek-ai/schemastery';

export const SETTINGS_NAMESPACE = 'clipforge-commerce';
export const preferenceDefaults = {
  adMode: 'commerce', language: 'th-TH', presenterGender: 'female', durationSec: 30,
  subtitles: true, generationMode: 'prepare', videoGenerationEnabled: false,
  presenter: '', voice: '', requirements: '',
  imageTranslationMode: 'auto', imageTranslationRegion: 'intl', imageTranslationEnvFile: '',
  wan3PromptEnhance: true,
  openmotionUrl: 'http://localhost:4173', openmotionDir: '', replicateTemplateId: '', replicateReferenceVideo: '',
  replicateMode: 'reference_video', videoResolution: '720P',
};
const choice = values => s.union(values.map(value => s.const(value)));
export const Preferences = s.object({
  adMode: choice(['commerce', 'fashion', 'showcase', 'replicate']).default('commerce').description('广告模式；showcase 为多变体展示，replicate 为复制爆款视频（OpenMotion）'),
  imageTranslationMode: choice(['auto', 'required', 'off']).default('auto').description('商品图片文字翻译'),
  imageTranslationRegion: choice(['intl', 'cn']).default('intl').description('图片翻译服务地域'),
  imageTranslationEnvFile: s.string().default('').description('图片翻译密钥文件路径（本机）'),
  wan3PromptEnhance: s.boolean().default(true).description('Wan3 提示词优化（wan3-pe 五段式重排，仅组织结构、不改广告形式）'),
  openmotionUrl: s.string().default('http://localhost:4173').description('OpenMotion 服务地址（模板库弹窗读取用）'),
  openmotionDir: s.string().default('').description('OpenMotion 仓库路径（复制爆款视频模式的运行基础）'),
  replicateTemplateId: s.string().default('').description('复制爆款视频：模板库选中的模板 ID'),
  replicateReferenceVideo: s.string().default('').description('复制爆款视频：直接复刻的爆款视频链接'),
  replicateMode: choice(['reference_video']).default('reference_video').description('复制爆款视频工作流（默认 reference_video 全参考）：reference_video＝原片直接作 wan3 运动参考输入，仅替换人物/服装/商品，默认剥离原片音轨防原声泄漏；穿搭逐件锁目标角色图，不回退旧文字复刻路径'),
  videoResolution: choice(['720P', '1080P', '480P']).default('720P').description('视频分辨率档位（默认 720P）'),
  language: choice(languageCodes).default('th-TH').description('广告语言'),
  presenterGender: choice(['female', 'male', 'auto']).default('female').description('主播性别'),
  durationSec: s.number().min(6).max(120).step(1).default(30).description('广告时长（秒）；replicate 模式允许至 120 秒'),
  subtitles: s.boolean().default(true).description('成片字幕'),
  generationMode: choice(['prepare', 'generate']).default('prepare').description('默认生成模式'),
  videoGenerationEnabled: s.boolean().default(false).description('允许调用视频模型'),
  presenter: s.string().default('').description('主播外观与场景'),
  voice: s.string().default('').description('音色与语速'),
  requirements: s.string().default('').description('其他创作要求'),
});
export function resolvePreferences(input = {}) {
  const p = Object.fromEntries(Object.entries(preferenceDefaults).map(([key, value]) => [key, input[key] ?? value]));
  if (!['commerce', 'fashion', 'showcase', 'replicate'].includes(p.adMode)) throw new Error('Invalid adMode');
  if (input.subtitles === undefined && (p.adMode === 'fashion' || p.adMode === 'showcase' || p.adMode === 'replicate')) p.subtitles = false;
  if (!languageCodes.includes(p.language)) throw new Error('Invalid language');
  if (!['female', 'male', 'auto'].includes(p.presenterGender)) throw new Error('Invalid presenterGender');
  if (!Number.isInteger(p.durationSec) || p.durationSec < (p.adMode === 'commerce' ? 15 : 6) || p.durationSec > (p.adMode === 'replicate' ? 120 : 30)) throw new Error('durationSec out of range for adMode');
  if (!['prepare', 'generate'].includes(p.generationMode)) throw new Error('Invalid generationMode');
  for (const key of ['subtitles', 'videoGenerationEnabled', 'wan3PromptEnhance']) if (typeof p[key] !== 'boolean') throw new Error(`Invalid ${key}`);
  for (const [key, max] of [['presenter', 8000], ['voice', 100], ['requirements', 20000], ['openmotionUrl', 2048], ['openmotionDir', 4096], ['replicateTemplateId', 200], ['replicateReferenceVideo', 2000]]) {
    if (typeof p[key] !== 'string' || p[key].length > max) throw new Error(`Invalid ${key}`);
  }
  if (!['reference_video', 'motion'].includes(p.replicateMode)) throw new Error('Invalid replicateMode');
  if (!['720P', '1080P', '480P'].includes(p.videoResolution)) throw new Error('Invalid videoResolution');
  if (!['auto', 'required', 'off'].includes(p.imageTranslationMode)) throw new Error('Invalid imageTranslationMode');
  if (!['intl', 'cn'].includes(p.imageTranslationRegion)) throw new Error('Invalid imageTranslationRegion');
  if (typeof p.imageTranslationEnvFile !== 'string' || p.imageTranslationEnvFile.length > 4096) throw new Error('Invalid imageTranslationEnvFile');
  return p;
}
