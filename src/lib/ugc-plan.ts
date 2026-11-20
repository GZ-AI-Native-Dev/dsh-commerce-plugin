export type AdMode = "commerce" | "fashion";

/** The model sees all product references together, never a product-only first frame. */
export interface UgcImage {
  id: number; url: string; description: string;
  packagingText: string[]; advertisingText: string[]; uncertainText: string[];
}
export interface UgcScene {
  start: number; end: number; framing: string; action: string; dialogue: string;
  referenceIds: number[]; presenterVisible: boolean; mouthVisible: boolean;
  /** Aesthetic control for this shot: focal length / depth of field, light direction, camera-motion speed. */
  aesthetic?: string;
}
export interface UgcPlan {
  presenter: string; voice: string; environment: string;
  productLocks: string[]; scenes: UgcScene[];
  /** 总述: one sentence stating theme, perspective, narrative style and overall mood. */
  overview?: string;
  /** 参考素材引用: declarative bindings of what each Image N controls (identity / appearance / motion / scene). */
  referenceBindings?: string[];
  /** 音效/BGM: concrete ambient-sound design for this film. */
  sounds?: string;
  /** 风格/情绪: art style + color tone + mood. */
  style?: string;
  /** 负向提示词清单: film-specific artifacts to avoid, on top of the fixed UGC safety net. */
  negatives?: string[];
}
export const UGC_DIRECTION = `根据当前商品创作真人第一人称带货口播，主播面对手机亲口说话并自然演示实物。只使用已证实的外观与用途，不编造经历、价格、优惠或功效。
按 Wan 3.0 官方示例写精简提示词：总述与必要参考引用 → 带时间码的分镜（主体、场景、动作、摄影与对白）→ 风格情绪 → 简短负面清单。借用结构，不套用仙侠题材。
视觉描述字段用简洁英文；dialogue 严格使用目标语言，用户提供的对白逐字保留。每个字段只写它负责的信息，不复制规则、分析过程或整份图片清单。
overview 最多两句、40个英文词；presenter、voice、environment 各一句、20词以内；productLocks 最多3项；referenceBindings 只写必要的 Image N 与用途，每项一句，最多3项，不虚构 Audio/Video 引用。
每段 framing 与 aesthetic 各不超过15词，action 一至两句、不超过40词，只安排一个清晰可执行动作。sounds、style 各一句、不超过25词；negatives 最多3项商品特有的风险，每项不超过8词，不重复通用禁令。
9:16真实手机UGC，同一成年主播、服装、商品款式与环境保持一致。全片连续自拍近景或中近景，脸与商品同框，握持稳定，动作自然，时间段无缝衔接。首尾嘴部可见、口型同步。声音遵循用户要求，仅人声与轻微环境声，无配乐。
指定主播图时以该图的脸、发型、肤色、服装为准；商品颜色、花纹、形状以指定商品图为准。未指定人设时用成年女性、棕色长卷发、白色家居上衣、自然妆容。
包装仅保留清晰可确认原字，不把广告图文案印到商品上。不要字幕、广告叠字、水印、额外人物或商品变形。
按需求时长安排4–8段，每段2–5秒，开头不超过3秒：痛点钩子、商品展示与演示、收束CTA。无需逐段重复人物外貌、参考绑定、口型或全局限制。`;

/** Visual direction derived from the user's local fashion references, not uploaded model assets. */
export const FASHION_DIRECTION = `为当前商品创作时尚、趣味、高级的 editorial fashion film，以视觉创意和商品质感驱动，不写电商痛点口播或催单CTA。
参考风格：街头门廊、石墙、台阶的真实肌理；自然光、克制色彩与时装杂志构图；同一模特用细微表情、姿态和衣料运动展示商品。用同构图匹配剪辑切换背景或搭配，或用前景手势配合推镜、遮挡转场制造轻巧的视觉趣味。每片选择一个清楚的创意，不堆砌转场。
根据商品重新设计动作和趣味点：服装突出廓形与面料，包袋突出携带姿态和材质，其他商品转化为合理的时尚场景。保持当前商品颜色、版型、logo一致；只有真实提供多款且用户明确要求时才换款，不照搬参考视频的衣服或品牌。
允许全身、中景、细节特写与有动机的硬切/匹配剪辑；每镜一个可执行动作，写清景别、运镜与转场。人物身份保持一致，搭配和场景按镜头安排，未指定人物时按商品选择成年模特或无人商品场景，不使用默认白衣居家主播。
9:16竖屏，节奏从简洁亮相到趣味变化再到干净的商品定格。默认无对白、无旁白，dialogue 为 ""，voice 为 "No dialogue"；可设计简洁节奏配乐和动作音效。用户明确提供台词时保留原文与目标语言，露脸说话时口型同步。无字幕、广告叠字、水印。
严格按 Wan 3.0 官方结构生成：精简总述和真实素材 Image N 引用、连续时间码的 Shot 分镜、Style and mood、Negative prompt list。参考视频仅用于上述风格提炼，未上传视频，不编造 Video N 或 Audio N 引用。
视觉字段用英文：overview 最多40词，presenter/voice/environment 各20词以内；framing/aesthetic 各15词以内；每镜 action 最多40词；sounds/style 各25词以内；productLocks/referenceBindings/negatives 各最多3项短句。每项只写一次，不输出分析或规则清单。
每段2–5秒，时间首尾相接覆盖完整时长。6–10秒用2–4镜，15秒通常4镜，30秒6–8镜；不超过8镜。包装原字只采用已证实文字，不能编造卖点。`;

export function validateUgcPlan(value: unknown, images: UgcImage[], duration: number, language: string, literalDialogue: string[] = [], adMode: AdMode = "commerce"): UgcPlan {
  const fashion = adMode === "fashion";
  if (!value || typeof value !== 'object') throw new Error('UGC plan missing');
  const p = value as UgcPlan;
  for (const key of ['presenter', 'voice', 'environment'] as const) if (typeof p[key] !== 'string' || !p[key].trim()) throw new Error(`Missing ${key}`);
  if (!Array.isArray(p.productLocks) || !p.productLocks.length || p.productLocks.some(x => typeof x !== 'string' || !x.trim())) throw new Error('Missing product locks');
  // Official Wan 3.0 formula sections: every one is optional in the plan so the compiler
  // can back-fill a safe default, but a present value must be real text (empty strings
  // would silently produce blank sections in the compiled prompt).
  if (p.overview !== undefined && (typeof p.overview !== 'string' || !p.overview.trim())) throw new Error('Invalid overview');
  if (p.referenceBindings !== undefined && (!Array.isArray(p.referenceBindings) || p.referenceBindings.some(x => typeof x !== 'string' || !x.trim()))) throw new Error('Invalid reference bindings');
  if (p.sounds !== undefined && (typeof p.sounds !== 'string' || !p.sounds.trim())) throw new Error('Invalid sounds');
  if (p.style !== undefined && (typeof p.style !== 'string' || !p.style.trim())) throw new Error('Invalid style');
  if (p.negatives !== undefined && (!Array.isArray(p.negatives) || p.negatives.some(x => typeof x !== 'string' || !x.trim()))) throw new Error('Invalid negatives');
  if (!Array.isArray(p.scenes) || p.scenes.length < (fashion ? 2 : 4) || p.scenes.length > 8) throw new Error(fashion ? 'Fashion requires 2–8 timed scenes' : 'UGC requires 4–8 timed scenes');
  let end = 0;
  for (const s of p.scenes) {
    if (!Number.isFinite(s.start) || !Number.isFinite(s.end) || s.start !== end || s.end <= s.start) throw new Error('UGC timeline must be contiguous');
    for (const key of ['framing','action'] as const) if (typeof s[key] !== 'string' || !s[key].trim()) throw new Error(`Missing scene ${key}`);
    if (typeof s.dialogue !== 'string' || (!fashion && !s.dialogue.trim())) throw new Error('Missing scene dialogue');
    if (s.aesthetic !== undefined && (typeof s.aesthetic !== 'string' || !s.aesthetic.trim())) throw new Error(`Invalid scene aesthetic at ${s.start}s`);
    if (typeof s.presenterVisible !== 'boolean' || typeof s.mouthVisible !== 'boolean') throw new Error('Missing on-camera flags');
    if (!Array.isArray(s.referenceIds) || !s.referenceIds.length || s.referenceIds.some(id => !images.some(i => i.id === id))) throw new Error('Unknown image reference');
    // Official Wan 3.0 shot pacing: every segment runs 2–5 seconds. Long beats are the
    // documented cause of temporal drift, and the guide's timecode spec is explicit.
    if (s.end - s.start < 2 || s.end - s.start > 5) throw new Error(`Scene ${s.start}s must run 2–5 seconds, got ${s.end - s.start}s`);
    if (s.dialogue.trim() && language === 'th-TH' && (!/[\u0e00-\u0e7f]/.test(s.dialogue) || /[\u3400-\u9fff]/.test(s.dialogue))) throw new Error('Thai dialogue must remain Thai');
    // Single-framing guarantee: the camera must stay a close-up on the face + hand-held product.
    // Require an explicit face/close-up marker in the framing. A body / medium / full-body shot
    // has none — that reframe is what collapsed Wan's temporal consistency into the roll2
    // identity drift. A positive check avoids false-flagging good framings that merely say
    // "不切身体/包装特写" or "不拉远到全身".
    if (!fashion && !/近景|中近景|自拍|只拍脸|面部特写|脸部特写|面部近景|close[- ]up|selfie/i.test(s.framing)) throw new Error(`Scene ${s.start}s framing is not a face close-up: ${s.framing}`);
    end = s.end;
  }
  if (end !== duration) throw new Error('UGC timeline does not match requested runtime');
  const first = p.scenes[0], last = p.scenes.at(-1)!;
  if (!fashion && (first.end > 3 || !first.presenterVisible || !first.mouthVisible || !last.presenterVisible || !last.mouthVisible || p.scenes.filter(s => s.presenterVisible).length < 3)) throw new Error('UGC requires visible speaking presenter at opening, demonstration and close');
  if (literalDialogue.length && (literalDialogue.length !== p.scenes.length || literalDialogue.some((line,i) => line !== p.scenes[i].dialogue))) throw new Error('User-supplied dialogue was changed');
  return p;
}

/** Compile only film direction, keeping the analysis inventory in the downloadable plan. */
export function compileUgcPrompt(plan: UgcPlan, images: UgcImage[], duration: number, language: string, packagingLock = '', userVoice = '', presenterReferenceId?: number, productReferenceId?: number, adMode: AdMode = "commerce"): string {
  const fashion = adMode === "fashion";
  const hasDialogue = plan.scenes.some(scene => scene.dialogue.trim());
  const sentence = (text: string) => text.trim().replace(/[。.!;；]+$/, '') + '.';
  const unique = (items: string[]) => [...new Set(items.map(x => x.trim()).filter(Boolean))];
  const time = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  const bindings = [
    presenterReferenceId ? `Presenter appearance references Image ${presenterReferenceId}` : '',
    productReferenceId ? `Product appearance references Image ${productReferenceId}` : '',
    ...(plan.referenceBindings ?? []).filter(binding => {
      const refs = [...binding.matchAll(/Image\s+(\d+)/gi)].map(m => Number(m[1]));
      return refs.length > 0 && refs.every(id => images.some(image => image.id === id))
        && !/\b(?:Audio|Video)\s+\d+/i.test(binding)
        && !refs.some(id => id === presenterReferenceId || id === productReferenceId);
    }),
  ];
  const packaging = packagingLock || unique(images
    .filter(image => image.id === productReferenceId)
    .flatMap(image => image.packagingText)).join(', ');
  const intro = [
    plan.overview || (fashion ? 'Playful editorial fashion film, a poised reveal, a visual surprise, and a clean product finish' : 'First-person product demonstration, from an engaging opening to a confident call to action'),
    `${duration} seconds, 9:16. ${fashion ? "Rhythmic editorial shots" : "One continuous selfie take with seamless timed beats"}`,
    `Presenter: ${plan.presenter}. Setting: ${plan.environment}`,
    ...bindings,
    `Product: ${unique(plan.productLocks).join('; ')}`,
    packaging ? `Exact product lettering: ${packaging}` : '',
    hasDialogue ? `The presenter speaks ${language}, lip sync. Voice: ${userVoice || plan.voice}` : "No dialogue or voiceover",
  ].filter(Boolean).map(sentence).join(' ');
  const negatives = unique([
    'No subtitles or advertising overlays', 'no watermarks', ...(!fashion ? ['no background music'] : []),
    'no identity drift', 'no product deformation', 'no unnatural motion',
    ...(plan.negatives ?? []),
  ]);
  return [
    intro,
    ...plan.scenes.map((scene, i) => `Shot ${i + 1} (${time(scene.start)}-${time(scene.end)}): ${[scene.framing, scene.action, scene.aesthetic].filter((x): x is string => Boolean(x)).map(sentence).join(' ')}${scene.dialogue.trim() ? ` The presenter says: "${scene.dialogue}"` : ''}`),
    `Style and mood: ${sentence(plan.style || (fashion ? 'Editorial fashion photography, natural light, restrained color, playful confidence' : 'Authentic smartphone UGC, warm natural light, relaxed and engaging'))} ${sentence(plan.sounds || 'Soft ambient and handling sounds')}`,
    `Negative prompt list: ${sentence(negatives.join(', '))}`,
  ].join('\n\n');
}
