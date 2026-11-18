/** The model sees all product references together, never a product-only first frame. */
export interface UgcImage {
  id: number; url: string; description: string;
  packagingText: string[]; advertisingText: string[]; uncertainText: string[];
}
export interface UgcScene {
  start: number; end: number; framing: string; action: string; dialogue: string;
  referenceIds: number[]; presenterVisible: boolean; mouthVisible: boolean;
}
export interface UgcPlan {
  presenter: string; voice: string; environment: string;
  productLocks: string[]; scenes: UgcScene[];
}
export const UGC_DIRECTION = `真人第一人称带货口播，主播面对手机前置镜头直接说话，拿实物演示。不是商品静物轮播，不是画外音配商品图。
同一位成年主播全片固定；如指定主播参考图，脸、发型、肤色、服装、配饰严格以该图为准，不能换脸、换装、变声。只有没有主播参考图也没有用户人设时，默认成年女性、棕色长卷发、白色家居上衣、自然妆容。
9:16竖屏，真实UGC手机质感，轻微手持自拍感，自然窗光、暖色居家背景。兴奋有感染力，稍快但清楚，动作轻快。
全片一条连续手持运镜：不硬切、不快切、不突然跳景别、不突然变焦，镜头运动缓慢连续。商品的花纹、颜色、形状、肩带与logo全程帧稳定，不变形不换款；主播的脸、发型、服装逐帧稳定；手部动作物理连续，不瞬移。
手与商品的交互符合物理规律：手指自然抓握，商品有重量感（肩带自然下垂、翻盖受重力闭合），不悬浮、不穿模、不变形，无多余肢体或扭曲关节；动作有连贯的起止，不瞬移。
30秒参考节奏：0–3秒真人露脸痛点钩子并带出商品；3–8秒拿实物介绍；8–14秒实际使用；14–20秒中景连续跟拍演示斜挎与肩背、展示肩带；20–26秒包装细节；26–30秒同一主播回画举商品、指向下方口播CTA。
至少开头、实际演示和结尾必须真人可见，开头和结尾嘴部清楚可见且口型与泰语逐字同步；特写可保留同一主播同期声音。
不要字幕、标题、贴纸、广告文字、水印式文案、商品卡、BGM、歌曲或背景伴奏；仅主播自然声音与轻微真实环境声。
包装文字与参考可辨认原字逐字一致，不能翻译、增删、拼错、变形。广告图版面上的泰文卖点不能印到包装上。
只能使用当前商品证实的用途和外观，不能把其他商品示例的品牌、洗头动作或功效套到当前商品。不要编造使用经历、价格、优惠或夸大效果。`;

export function validateUgcPlan(value: unknown, images: UgcImage[], duration: number, language: string, literalDialogue: string[] = []): UgcPlan {
  if (!value || typeof value !== 'object') throw new Error('UGC plan missing');
  const p = value as UgcPlan;
  for (const key of ['presenter', 'voice', 'environment'] as const) if (typeof p[key] !== 'string' || !p[key].trim()) throw new Error(`Missing ${key}`);
  if (!Array.isArray(p.productLocks) || !p.productLocks.length || p.productLocks.some(x => typeof x !== 'string' || !x.trim())) throw new Error('Missing product locks');
  if (!Array.isArray(p.scenes) || p.scenes.length < 4 || p.scenes.length > 8) throw new Error('UGC requires 4–8 timed scenes');
  let end = 0;
  for (const s of p.scenes) {
    if (!Number.isFinite(s.start) || !Number.isFinite(s.end) || s.start !== end || s.end <= s.start) throw new Error('UGC timeline must be contiguous');
    for (const key of ['framing','action','dialogue'] as const) if (typeof s[key] !== 'string' || !s[key].trim()) throw new Error(`Missing scene ${key}`);
    if (typeof s.presenterVisible !== 'boolean' || typeof s.mouthVisible !== 'boolean') throw new Error('Missing on-camera flags');
    if (!Array.isArray(s.referenceIds) || !s.referenceIds.length || s.referenceIds.some(id => !images.some(i => i.id === id))) throw new Error('Unknown image reference');
    if (language === 'th-TH' && (!/[\u0e00-\u0e7f]/.test(s.dialogue) || /[\u3400-\u9fff]/.test(s.dialogue))) throw new Error('Thai dialogue must remain Thai');
    end = s.end;
  }
  if (end !== duration) throw new Error('UGC timeline does not match requested runtime');
  const first = p.scenes[0], last = p.scenes.at(-1)!;
  if (first.end > 3 || !first.presenterVisible || !first.mouthVisible || !last.presenterVisible || !last.mouthVisible || p.scenes.filter(s => s.presenterVisible).length < 3) throw new Error('UGC requires visible speaking presenter at opening, demonstration and close');
  if (literalDialogue.length && (literalDialogue.length !== p.scenes.length || literalDialogue.some((line,i) => line !== p.scenes[i].dialogue))) throw new Error('User-supplied dialogue was changed');
  return p;
}

export function compileUgcPrompt(plan: UgcPlan, images: UgcImage[], duration: number, language: string, packagingLock = '', userVoice = '', presenterReferenceId?: number, productReferenceId?: number): string {
  return [
    ...images.map(i => `@图${i.id} / Image ${i.id} 是${i.description}\n包装可辨文字（原字锁定）:${JSON.stringify(i.packagingText)}\n广告图文案（不得进入包装或视频叠字）:${JSON.stringify(i.advertisingText)}\n无法确认的文字（不得猜写）:${JSON.stringify(i.uncertainText)}`),
    `制作完整${duration}秒9:16真人第一人称带货口播视频。参考素材锁定指定主播身份和商品外观，不得把纯商品图片作为开场画面。`,
    UGC_DIRECTION,
    presenterReferenceId ? `主播身份最高优先级硬锁：@图${presenterReferenceId} / Image ${presenterReferenceId} 中的同一位女孩本人作为唯一主播。严格保留她的脸型五官、发型发色、肤色、服装和配饰，不是重新生成一个相似风格的女孩。她对镜头亲口介绍并亲手演示，不能只当背景模特或静态照片。此身份覆盖任何默认棕色卷发/白衣人设。` : '',
    productReferenceId ? `商品款式最高优先级硬锁：@图${productReferenceId} / Image ${productReferenceId} 中实际拿着/背着的同一款产品、颜色、花纹和配件。其他图片若颜色/花纹不同，只能辅助理解结构，不得混入本片，不能换色或换款。` : '',
    `主播定妆硬锁：${plan.presenter}\n声音硬锁：${userVoice ? `${userVoice}；模型声音描述（${plan.voice}）必须与之一致` : plan.voice}\n场景硬锁：${plan.environment}`,
    `全片商品锚点：${plan.productLocks.join('；')}`, packagingLock ? `用户指定包装文字硬锁（原文，不可改写）：${packagingLock}` : '',
    `对白语言：${language}。必须实际生成有声对白，不是静音动作，也不是后期画外音；所有露脸口播音画同步。以下花括号内是唯一要说的台词，花括号不出现在画面。`,
    ...plan.scenes.map(s => `${s.start}-${s.end}s：${s.framing}；${s.action}；参考${s.referenceIds.map(id=>`@图${id} (Image ${id})`).join('、')}；${s.presenterVisible ? '同一主播在画面内' : '商品/手部特写，同一主播声音连续'}；${s.mouthVisible ? '嘴部可见，严格口型同步' : '本段无需强行露脸'}。{${s.dialogue}}`),
    '最终检查：同一位主播、同一声音、同一产品。只读上述对白；不朗读导演指令。不添加字幕/文字贴片/背景音乐，不改变包装文字。不静物轮播，不无人口播，不用单张产品图平移缩放替代真人演示。不硬切、不快切、不跳景别，商品与主播全程逐帧稳定、不变形不换款。',
  ].filter(Boolean).join('\n\n');
}
