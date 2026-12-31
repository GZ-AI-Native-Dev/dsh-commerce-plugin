import languages from './languages.json' with { type: 'json' };
const languageCodes = languages.map(item => item.locale);
import s from '@deepseek-ai/schemastery';

export const SETTINGS_NAMESPACE = 'xdesign-commerce';
export const UI_LANGUAGES = ['zh', 'zh-TW', 'en', 'ja', 'ko', 'es', 'fr', 'de', 'pt', 'ru', 'it', 'ar', 'hi', 'th', 'vi', 'id', 'tr'];
export const preferenceDefaults = {
  uiLanguage: 'auto',
  creativeDirection: 'ad',
  adMode: 'commerce', language: 'th-TH', presenterGender: 'female', durationSec: 30,
  subtitles: true, generationMode: 'prepare', videoGenerationEnabled: false,
  presenter: '', voice: '', requirements: '',
  priceCurrency: 'USD', priceVideoPerSecond: 0, priceImage: 0, priceScript: 0,
  imageTranslationMode: 'auto', imageTranslationRegion: 'intl', imageTranslationEnvFile: '',
  wan3PromptEnhance: true,
  presenterSheet: 'single',
  openmotionUrl: 'http://localhost:4173', openmotionDir: '', replicateTemplateId: '', replicateReferenceVideo: '',
  replicateMode: 'motion', videoResolution: '720P',
  showClipSeconds: 4, showAudio: 'keep', showIntro: true, showStyle: 'transitions', showMattePython: '',
};
const choice = values => s.union(values.map(value => s.const(value)));
export const Preferences = s.object({
  uiLanguage: choice(['auto', ...UI_LANGUAGES]).default('auto').description('插件界面语言：auto 跟随 Harness，或选择常用语言'),
  creativeDirection: choice(['ui', 'ad']).default('ad').description('创作方向：ui＝UI 设计（复刻/创新自动路由与组件/风格库）；ad＝广告模式（电商口播、时尚、复刻、show、网页推广）'),
  adMode: choice(['commerce', 'fashion', 'replicate', 'show', 'promote']).default('commerce').description('广告模式：电商口播、时尚广告、复刻爆款视频、转场show、网页推广'),
  imageTranslationMode: choice(['auto', 'required', 'off']).default('auto').description('商品图片文字翻译'),
  presenterSheet: choice(['single', 'turnaround']).default('single').description('主播参考图布局：single 单张白底高清（默认）；turnaround 脸部特写+正侧背三视图。创作要求明确写三视图/多视角/turnaround 时自动按三视图'),
  imageTranslationRegion: choice(['intl', 'cn']).default('intl').description('图片翻译服务地域'),
  imageTranslationEnvFile: s.string().default('').description('图片翻译密钥文件路径（本机）'),
  wan3PromptEnhance: s.boolean().default(true).description('Wan3 五段式提示词（由已审核分镜表确定性编译，不调用模型）'),
  openmotionUrl: s.string().default('http://localhost:4173').description('OpenMotion 服务地址（模板库弹窗读取用）'),
  openmotionDir: s.string().default('').description('OpenMotion 仓库路径（复制爆款视频模式的运行基础）'),
  replicateTemplateId: s.string().default('').description('复制爆款视频：模板库选中的模板 ID'),
  replicateReferenceVideo: s.string().default('').description('复制爆款视频：直接复刻的爆款视频链接'),
  replicateMode: choice(['motion','reference_video']).default('motion').description('复制爆款视频工作流（默认 motion，规则24）：motion＝参考图+文字：任务先给出参考片目检帧，由调用方目检后手写场景、演示流程、分镜与台词（按目标商品真实用法，不继承原片动作链/嘴形/切点）；reference_video＝原片直接作 wan3 运动参考输入（仅同款商品保留原片动作时用），默认剥离原片音轨防原声泄漏；穿搭逐件锁目标角色图'),
  videoResolution: choice(['720P', '1080P', '480P']).default('720P').description('视频分辨率档位（默认 720P）'),
  showClipSeconds: s.number().min(2).max(10).step(0.5).default(4).description('转场show：每条短视频的成片时长（秒）'),
  showAudio: choice(['keep', 'mute']).default('keep').description('转场show：保留每条短视频原声或静音'),
  showIntro: s.boolean().default(true).description('转场show：页叠式片头'),
  showStyle: choice(['transitions', 'pip']).default('transitions').description('转场show：编排风格（逐条转场或画中画）'),
  showMattePython: s.string().default('').description('转场show：装有 rembg 的 Python 解释器路径（留空则自动查找；找不到时不加贴纸动效）'),
  language: choice(languageCodes).default('th-TH').description('广告语言'),
  presenterGender: choice(['female', 'male', 'auto']).default('female').description('主播性别'),
  durationSec: s.number().min(5).max(120).step(1).default(30).description('广告时长（秒）；网页推广 5–30 秒，时尚 6–30 秒，replicate 模式允许至 120 秒'),
  subtitles: s.boolean().default(true).description('成片字幕'),
  generationMode: choice(['prepare', 'generate']).default('prepare').description('默认生成模式'),
  videoGenerationEnabled: s.boolean().default(false).description('允许调用视频模型'),
  presenter: s.string().default('').description('主播外观与场景'),
  voice: s.string().default('').description('音色与语速'),
  requirements: s.string().default('').description('其他创作要求'),
  priceCurrency: choice(['USD', 'CNY']).default('USD').description('消费金额货币单位'),
  priceVideoPerSecond: s.number().min(0).max(100000).step(0.001).default(0).description('视频单价（每秒；用于「本月消费」估算，0=未配置）'),
  priceImage: s.number().min(0).max(100000).step(0.001).default(0).description('图片生成/精修单价（每张；用于「本月消费」估算，0=未配置）'),
  priceScript: s.number().min(0).max(100000).step(0.001).default(0).description('脚本/审核模型单价（每次；用于「本月消费」估算，0=未配置）'),
});
export function resolvePreferences(input = {}) {
  const p = Object.fromEntries(Object.entries(preferenceDefaults).map(([key, value]) => [key, input[key] ?? value]));
  if (!['auto', ...UI_LANGUAGES].includes(p.uiLanguage)) throw new Error('Invalid uiLanguage');
  if (!['ui', 'ad'].includes(p.creativeDirection)) throw new Error('Invalid creativeDirection');
  if (!['commerce', 'fashion', 'replicate', 'show', 'promote'].includes(p.adMode)) throw new Error('Invalid adMode');
  if (input.subtitles === undefined && (p.adMode === 'fashion' || p.adMode === 'replicate' || p.adMode === 'promote')) p.subtitles = false;
  if (!languageCodes.includes(p.language)) throw new Error('Invalid language');
  if (!['female', 'male', 'auto'].includes(p.presenterGender)) throw new Error('Invalid presenterGender');
  if (!Number.isInteger(p.durationSec) || p.durationSec < (p.adMode === 'commerce' ? 15 : p.adMode === 'promote' ? 5 : 6) || p.durationSec > (p.adMode === 'replicate' ? 120 : 30)) throw new Error('durationSec out of range for adMode');
  if (!['prepare', 'generate'].includes(p.generationMode)) throw new Error('Invalid generationMode');
  for (const key of ['subtitles', 'videoGenerationEnabled', 'wan3PromptEnhance']) if (typeof p[key] !== 'boolean') throw new Error(`Invalid ${key}`);
  for (const [key, max] of [['presenter', 8000], ['voice', 100], ['requirements', 20000], ['openmotionUrl', 2048], ['openmotionDir', 4096], ['replicateTemplateId', 200], ['replicateReferenceVideo', 2000]]) {
    if (typeof p[key] !== 'string' || p[key].length > max) throw new Error(`Invalid ${key}`);
  }
  if (!['reference_video', 'motion'].includes(p.replicateMode)) throw new Error('Invalid replicateMode');
  if (!['720P', '1080P', '480P'].includes(p.videoResolution)) throw new Error('Invalid videoResolution');
  if (!Number.isFinite(p.showClipSeconds) || p.showClipSeconds < 2 || p.showClipSeconds > 10) throw new Error('Invalid showClipSeconds');
  if (!['keep', 'mute'].includes(p.showAudio)) throw new Error('Invalid showAudio');
  if (typeof p.showIntro !== 'boolean') throw new Error('Invalid showIntro');
  if (!['transitions', 'pip'].includes(p.showStyle)) throw new Error('Invalid showStyle');
  if (typeof p.showMattePython !== 'string' || p.showMattePython.length > 4096) throw new Error('Invalid showMattePython');
  if (!['auto', 'required', 'off'].includes(p.imageTranslationMode)) throw new Error('Invalid imageTranslationMode');
  if (!['single', 'turnaround'].includes(p.presenterSheet)) throw new Error('Invalid presenterSheet');
  if (!['intl', 'cn'].includes(p.imageTranslationRegion)) throw new Error('Invalid imageTranslationRegion');
  if (typeof p.imageTranslationEnvFile !== 'string' || p.imageTranslationEnvFile.length > 4096) throw new Error('Invalid imageTranslationEnvFile');
  if (!['USD', 'CNY'].includes(p.priceCurrency)) throw new Error('Invalid priceCurrency');
  for (const key of ['priceVideoPerSecond', 'priceImage', 'priceScript']) {
    if (typeof p[key] !== 'number' || !Number.isFinite(p[key]) || p[key] < 0 || p[key] > 100000) throw new Error(`Invalid ${key}`);
  }
  return p;
}
