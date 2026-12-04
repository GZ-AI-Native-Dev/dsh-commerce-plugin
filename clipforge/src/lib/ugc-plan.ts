export type AdMode = "commerce" | "fashion" | "showcase";

/** The model sees all product references together, never a product-only first frame. */
export interface UgcImage {
  id: number; url: string; description: string;
  packagingText: string[]; advertisingText: string[]; uncertainText: string[];
}
export interface ShotTransition {
  type: "continuous" | "action" | "graphic" | "eyeline" | "occlusion" | "whip" | "motivated_cut";
  outgoing: string; incoming: string;
}
export interface UgcScene {
  /** Incoming boundary: previous shot end and this shot opening, not extra footage. */
  transition?: ShotTransition;
  start: number; end: number; framing: string; action: string; dialogue: string;
  referenceIds: number[]; presenterVisible: boolean; mouthVisible: boolean;
  /** Aesthetic control for this shot: focal length / depth of field, light direction, camera-motion speed. */
  aesthetic?: string;
  anchors?: string[];
  sounds?: string;
  delivery?: "on_camera" | "voiceover" | "inner_monologue";
}
export interface UgcPlan {
  presenter: string; voice: string; environment: string;
  productLocks: string[]; scenes: UgcScene[];
  /** 总述: one sentence stating theme, perspective, narrative style and overall mood. */
  overview?: string;
  /** 全片文案主线：全部台词连起来要讲清的一件事；写手先定它再逐镜落句。不进入视频提示词。 */
  scriptIdea?: string;
  /** 参考素材引用: declarative bindings of what each Image N controls (identity / appearance / motion / scene). */
  referenceBindings?: string[];
  /** 音效/BGM: concrete ambient-sound design for this film. */
  sounds?: string;
  /** 风格/情绪: art style + color tone + mood. */
  style?: string;
  /** 负向提示词清单: film-specific artifacts to avoid, on top of the fixed UGC safety net. */
  negatives?: string[];
}
export const WAN_OPTIMIZATION_RULES = `五条优化原则（生成与审核都执行）：
1. 正向锚定优先：将无BGM定义为纯物理环境声纪实音轨，只含具体环境/动作声与人声；音色写明确音高、质感、语速。沉默或内心OS用眼神、呼吸、下颌张力承载情绪。
2. 消除歧义：动作、音轨、人物设定与参考绑定互相一致；dialogue为实际台词，delivery区分on_camera / voiceover / inner_monologue，后两者不用开口说话或口型同步。用户刻意的外貌/音色反差必须保留，不擅改身份或生理设定；只修复非刻意冲突。
3. 抽象词转具体：高级感落实为材质、定向光与构图，速度落实为运动方向、惯性、镜头跟随与物理反馈；商品/服饰用颜色、版型、材质逐一绑定。确认的包装字描述为物体表面的印刷纹理、正对镜头、平整低反光；不把字幕当包装字。方言按明确要求给出短声韵/词汇锚点，不臆造语言规则。
4. 每镜重申必要约束：每镜anchors含1–2个当前可见商品或人物的具体短锚点，每项不超过12词，重复关键颜色/款式/身份而非整段全局规则；每镜sounds不超过6个英文词，只写本镜独有的一声环境/动作音效，符合商品调性与场景。人声、音色、配乐有无与整片共有的环境底噪只在全片sounds与voice字段写一次，不逐镜重复。无对白镜头用表情动作保持情绪；有对白镜头由voice锚定声音归属，VO/内心OS保持嘴唇自然闭合。
5. 负向只兜底：negatives最多3项场景最高风险（如手部穿模、商品变形或VO说话口型），不堆砌无关禁令，不代替正向描述，不复制全局清单到每镜。
保持官方总述→真实参考引用→连续时间码分镜→声音/风格情绪→简短负向的结构。每镜一个动作，关键约束短句重复，其他信息只写一次。画幅、分辨率与总时长是 API 参数，不得写进 overview/style/environment 等任何字段；机位固定与硬切由编译器统一写入，style 只写影调、色彩与情绪。`;

export const TRANSITION_RULES = `相邻镜头连续性（按当前商品和素材规划，不能只写smooth/cinematic）：
先确定每个边界的具体连接依据，再写两镜动作。除第一镜外，每镜transition记录type、outgoing（上一镜结束时可见的连接状态）、incoming（本镜开头接续的状态），两句各不超过20个英文词；不重复整段动作或规则。时间段只是叙事节拍，不强制切镜，电商连续自拍优先continuous。
类型选择：continuous延续同一机位与动作；action保持同一只手、轨迹、方向和动作阶段，B从A已完成的阶段继续，不重新起手；graphic对应明确轮廓的位置、占比、视角，保留各自材质；eyeline先交代观看目标的方向高度，下一镜视角符合空间轴线；motivated_cut在观众认出动作或细节后清晰切换，给新画面可读的落点。
occlusion仅在已有不透明前景能完整遮满画面时使用，交代遮入、全覆盖、同向退出；whip明确摄像机方向及下一镜同向减速落稳，不能把主体移动当甩镜。不能凭空添加遮挡或默认每个切点都有模糊。不用长叠化掩盖姿态、景别或身份不匹配。
每镜一个主要动作，不同时安排换景、换装、旋转和复杂肢体运动。全身接细节时先以视线、手势或镜头接近明确观众注意的具体部位，再接同一部位；正面接背面优先让同一人沿同方向转身，下一镜继续已有肩部朝向，不重置姿态。若用户要求清晰匹配切换，按轮廓和位置对齐而非强加转身。匹配困难时优先减少同时变化的因素，保留用户明确创意；未授权换款时保持商品款式颜色，人物身份始终一致。光照、位置、尺度、运动方向按连接目的连续；刻意场景反差可保留。全身到细节要明确对应部位与动作落点，不把所有景别强制相同。不为了柔和而叠化两个不匹配的人物或服装；选择清晰的有动机切点或可执行的连续运动。不要把所有切换都写成禁止硬切、甩镜或模糊。
声音需要跨切点时在已有sounds字段写出具体声源与延续关系，遵循所选音轨设置，不凭空添加音乐。禁止凭静帧声称声音或动态已验证。
当前插件单次提交整片并直接下载：以上是生成前的转场目标，不是已验证剪辑。不追加后期、桥接模型调用或付费重试，不声称多张外观参考图能锁定首尾帧。参考图只承担已声明的身份、商品或场景用途。审核逐对核对outgoing与incoming，并同步修正相邻action/framing，保留合格部分。`;

/** 口播调性档位：决定台词的叙事结构与措辞标准，以及整份提示词的画面语汇。 */
export type ToneRegister = 'sensory' | 'care' | 'functional' | 'generic';
export interface ToneProfile { category: string; register: ToneRegister; guide: string; visual: string; }
const TONE_PROFILES: Array<{ category: string; register: ToneRegister; pattern: RegExp; guide: string; visual: string }> = [
  { category: '香水/香氛', register: 'sensory', pattern: /香水|香氛|淡香精|香精|香薰|perfume|fragrance|eau de (parfum|toilette)|cologne|\bedp\b|\bedt\b/i,
    guide: '感官型：写气息带来的情绪、气质与场景记忆，句子短、克制、有留白；不写用法步骤、用量、"好闻/好用"这类工具评价；全片只留一个记忆点，不堆卖点',
    visual: '画面走感官广告语汇：暗一档的暖调侧光或逆光、玻璃与液体的高光和折射、缓起缓停的手部动作、细节特写（喷头、瓶颈、手腕、锁骨）、浅景深与轻微颗粒；场景取有质感的真实空间（傍晚卧室、酒店梳妆台、丝绒窗帘），不用白墙棚拍或明亮客厅那种电商布光；转场以动作匹配和细节接力为主，节奏留白' },
  { category: '美妆/珠宝/服饰/腕表/包袋', register: 'sensory', pattern: /美妆|彩妆|口红|唇釉|粉底|眼影|精华|面霜|珠宝|首饰|项链|耳环|戒指|腕表|手表|包袋|手袋|单肩包|手提包|斜挎包|双肩包|腋下包|法棍包|腰包|胸包|钱包|托特包|水桶包|链条包|邮差包|贝壳包|帆布包|皮革?包|书包|背包(?!装)|服饰|连衣裙|lipstick|serum|foundation|jewel(l)?ry|necklace|earring|watch|handbag|makeup|\bbag\b|tote|crossbody|purse|backpack/i,
    guide: '审美型：写质感、光泽、上身气场与场合感，从一个细节讲出它带来的感受或适合的场合；不堆成分、不喊"超值好用"',
    visual: '画面走 editorial 美妆语汇：皮肤质感与光泽的真实微距、柔和定向光、布料与金属的材质特写、上身效果的从容中景；转场用视线与动作匹配，节奏克制不催促，不用促销式快切' },
  { category: '母婴/洗护/健康', register: 'care', pattern: /婴儿|宝宝|尿不湿|尿布|湿巾|洗发|护发|沐浴|牙膏|牙刷|卫生巾|维生素|保健品|baby|diaper|wipe|shampoo|conditioner|toothpaste|supplement|skincare/i,
    guide: '关怀型：讲使用后的真实体感与安心感，像有经验的朋友叮嘱；语气温柔笃定，不制造焦虑，不用医学承诺',
    visual: '画面走温暖生活纪实语汇：清晨或午后自然光、干净整洁的真实家居、手势轻柔、节奏舒缓；让"用完之后的松弛感"成为画面主体，不用夸张对比或焦虑化演示' },
  { category: '食品/饮品', register: 'sensory', pattern: /零食|饮料|咖啡|茶|糕点|糖果|巧克力|酒|snack|drink|coffee|tea|chocolate|candy|wine/i,
    guide: '感官型：写入口的滋味、香气与享用它的那一刻；不念配料表和营养参数',
    visual: '画面走食欲感语汇：暖色自然光、入口瞬间与质地流动的微距、一两帧慢动作点缀、真实餐桌场景；转场以动作匹配接力（拿起→入口→表情），节奏轻快但不急促' },
  { category: '3C/家电/工具/日用', register: 'functional', pattern: /手机|耳机|充电|数据线|吸尘|扫地机|电饭|空气炸|风扇|加湿|灯|工具|键盘|鼠标|收纳|清洁|纸巾|洗衣|phone|earbud|charger|vacuum|appliance|\bfan\b|keyboard|cleaner|tissue/i,
    guide: '功能型：讲清一个真实用法与一个看得见的结果，口语直接；不念参数表，不用"用量刚刚好"式空话',
    visual: '画面走清晰可信的功能演示语汇：明亮均匀的自然光、使用前后结果同框可见、手持稳定、动作完整看得见起落；转场用动作匹配切入细节，节奏明快但每镜留足看清结果的时间' },
];
const GENERIC_TONE: ToneProfile = { category: '日用/其他', register: 'generic', guide: '先判断商品是解决问题还是提供体验：解决问题用功能型（痛点→演示→结果），提供体验用感官型（场景→体验→情绪落点）；两条路都不写空洞评价', visual: '先判断商品是解决问题还是提供体验：解决问题用清晰的功能演示语汇（明亮自然光、结果同框、动作完整），提供体验用感官型语汇（定向光、材质微距、留白节奏）；不要默认套电商棚拍或明亮客厅' };

/** 由商品名、商品事实与逐图盘点识别品类调性；识别不到时交给写手按商品自行判断。 */
export function classifyProductTone(title = '', description = '', inventory = ''): ToneProfile {
  const hits = (text: string, pattern: RegExp) => pattern.test(text);
  for (const profile of TONE_PROFILES) {
    if (hits(title, profile.pattern) || hits(description, profile.pattern) || hits(inventory, profile.pattern)) return profile;
  }
  return GENERIC_TONE;
}

/** 台词写法硬规则，与品类调性一起注入写手 brief 并作为评审标准。 */
const DIALOGUE_CLICHES = '刚刚好、超好用、绝了、爱了、yyds、闭眼入、家人们、宝子们、谁懂啊、不允许你还不知道、不踩雷、心情都不一样';
export const DIALOGUE_CRAFT_RULES = `台词写法（commerce 有对白时执行）：
1. 先定全片主线再分句：把全部台词按顺序连起来，必须是一段完整连贯的话——开场让人停下，中段按一个顺序推进（由外到内、由看到用、由物到人），结尾有落点。先写出 scriptIdea（这条主线的一句话），再逐镜落句；相邻句之间要有承接或递进，禁止写成互不相干的并列短句。
2. 每句是人在说话，不是报画面：写完整的口语句子，带主语、语气或感受；禁止名词短语式的看图说话（如"提手打结""缝线是奶白色""挂在胸前"）。
3. 台词与画面一致：每句讲本镜画面里看得见的部位、动作或使用状态，句中的细节必须出现在这一镜；要讲的是它好在哪，而不是把画面念一遍。
4. 美感：长短句交错，有自然停顿和节奏；全片留一个让人记住的表达，结尾一句收得稳；不堆形容词、不列卖点。个别句子可以是承接、情绪反应或与观众的互动，不必句句讲卖点，但全片连读须围绕这件商品。
5. 调性随品类：功能型商品才用"痛点→演示→收束"；感官型/审美型商品用"场景或情绪进入→感官体验→情绪落点"，禁止把香水、美妆、珠宝写成用法说明或用量描述。
6. 禁用套话与空洞评价：${DIALOGUE_CLICHES}。同一卖点全片只说一次，相邻镜头句式不雷同，不用同义词凑句。
7. 只写已证实的商品事实：外观、材质、用法、使用场景与使用感受可以写；不编造价格、优惠、功效或经历。
8. 念出来检验：口语、自然停顿、无书面语与翻译腔；非中文语言用当地口语短句，不逐字翻译中文。
整份提示词与商品调性一致：场景、光线、镜头语言、节奏与转场都按下方「画面调性」写，不得套用与品类无关的电商模板画面；台词里的感受必须由画面承接。`;

export function dialogueToneBrief(tone: ToneProfile): string {
  return `商品品类调性：${tone.category}（${tone.register}）。台词调性：${tone.guide}。画面调性：${tone.visual}\n${DIALOGUE_CRAFT_RULES}`;
}

/** 台词闸评审标准：口播/时尚/展示三种模式统一。逐句评通顺、画面一致、得体（含与本镜画面一致），另评全片整体的逻辑、美感与是否围绕商品。 */
export const DIALOGUE_REVIEW_RULES = `台词评审标准：逐句评审，另评全片整体。每句按三项打 1–5 分，任一项不过即低于 4 分：
1. 通顺：念出来别扭、语序混乱、句子残缺、书面语或翻译腔，或为凑时长填字。
2. 画面一致：句中讲的部位、动作或使用状态须在本镜画面里出现（未提供画面时不评）；只把画面念一遍（名词短语式的报画面，如"提手打结"）同样不合格，台词要讲它好在哪。
3. 得体：符合品类调性与当地口语习惯，无套话与空洞评价（${DIALOGUE_CLICHES}），不夸张、不油腻，不编造价格、功效或经历。
逐句只评以上三项。
全片整体分（overall.score）任一不过即低于 4 分：
a. 逻辑：全部台词按顺序连读是一条主线，相邻句有承接或递进，不是互不相干的并列短句；结尾有落点。
b. 美感：长短句交错、有节奏，全片有一个记得住的表达。
c. 围绕商品：全片整体围绕这件商品（外观、材质、用法、体感、使用场景），落点在商品上。单句可以服务于整体效果——承接过渡、情绪反应、节奏留白、与观众互动（如"看馋了吧？""来，尝一条！"）都合格，不要求句句介绍商品；整段与商品无关的寒暄或抒情才不合格。
台词可以讲画面之外的商品信息与使用感受。替代表达保持原语言；改写时同时照顾全片连读与画面一致，不为了贴合画面把句子改成报画面。`;

export function dialogueReviewBrief(tone: ToneProfile): string {
  return `商品品类调性：${tone.category}（${tone.register}）。台词调性：${tone.guide}\n${DIALOGUE_REVIEW_RULES}`;
}

export const UGC_DIRECTION = `根据当前商品创作真人第一人称带货口播，主播面对手机亲口说话并自然演示实物。只使用已证实的外观与用途，不编造经历、价格、优惠或功效。
按 Wan 3.0 官方示例写精简提示词：总述与必要参考引用 → 带时间码的分镜（主体、场景、动作、摄影与对白）→ 风格情绪 → 简短负面清单。借用结构，不套用仙侠题材。
视觉描述字段用简洁英文；dialogue 严格使用目标语言，用户提供的对白逐字保留。每个字段只写它负责的信息，不复制规则、分析过程或整份图片清单。
overview 最多两句、40个英文词；presenter、voice、environment 各一句、20词以内；productLocks 最多3项；referenceBindings 只写必要的 Image N 与用途，每项一句，最多3项，不虚构 Audio/Video 引用。
每段 framing 与 aesthetic 各不超过15词，action 一至两句、不超过40词，只安排一个清晰可执行动作。每镜sounds不超过6个英文词，只写本镜独有的一声环境/动作音效，符合商品调性与环境；人声与配乐有无只在全片sounds与voice写一次。style 一句、不超过25词；negatives 最多3项商品特有的风险，每项不超过8词，不重复通用禁令。
9:16真实手机UGC，同一成年主播、服装、商品款式与环境保持一致。全片自拍近景或中近景，脸与商品同框，握持稳定，动作自然；每镜内机位固定，镜与镜之间干净硬切，不写一镜到底、无缝衔接之类的话。首尾嘴部可见、口型同步。声音遵循用户要求，音轨以现场人声与具体物理环境/动作声构成。
指定主播图时以该图的脸、发型、肤色、服装为准；商品颜色、花纹、形状以指定商品图为准。未指定人设时用成年女性、棕色长卷发、白色家居上衣、自然妆容。
包装仅保留清晰可确认原字，不把广告图文案印到商品上。不要字幕、广告叠字、水印、额外人物或商品变形。
按需求时长安排4–8段，每段2–5秒，开头不超过3秒。叙事结构随品类调性走：功能型商品用痛点钩子→演示→收束；感官型/审美型商品用场景与情绪进入→感官体验→情绪落点，不套痛点与催单。每条信息全片只写一次：主播身份、服装、音色、光线基调只在总述字段写；逐镜只写本镜的景别、动作、转场、道具当前状态（见道具状态链）与本镜声源，anchors 不复述主播发型服装，aesthetic 只在该镜光线/色调与场景默认不同时才写，不重复全局规则。
道具状态链：凡出现按下、打开、拧开、取出等操作，该部件从第1镜首帧起就必须处于可操作状态（如按喷头 → 瓶盖已取下放在台面上、喷头裸露），并在每镜 anchors 与 productLocks 里把该部件写成当前状态（如「瓶盖取下立在台面上、喷头裸露」），不要只写部件名称（如「透明瓶盖」会画出盖着的瓶子）；切点两侧同一物体状态一致，变化只能在镜内以连续动作发生；未使用的道具全程不动。
${WAN_OPTIMIZATION_RULES}
${TRANSITION_RULES}`;

/** Visual direction derived from the user's local fashion references, not uploaded model assets. */
export const FASHION_DIRECTION = `为当前商品创作时尚、趣味、高级的 editorial fashion film，以视觉创意和商品质感驱动，不写电商痛点口播或催单CTA。
参考风格：街头门廊、石墙、台阶的真实肌理；自然光、克制色彩与时装杂志构图；同一模特以清楚的动作起点、变化和回应展示商品，让身体重心与衣料惯性形成灵动感。用同构图匹配剪辑切换背景或搭配，或用前景手势配合推镜、遮挡转场制造轻巧的视觉趣味。每片选择一个清楚的创意，不堆砌转场。
根据商品重新设计动作和趣味点：服装突出廓形与面料，包袋突出携带姿态和材质，其他商品转化为合理的时尚场景。保持当前商品颜色、版型、logo一致；只有真实提供多款且用户明确要求时才换款，不照搬参考视频的衣服或品牌。
允许全身、中景、细节特写与有动机的硬切/匹配剪辑；每镜一个可执行动作，写清景别、运镜与转场。人物身份保持一致，搭配和场景按镜头安排，未指定人物时按商品选择成年模特或无人商品场景，不使用默认白衣居家主播。
9:16竖屏，节奏从有动作的亮相到趣味变化，再以简洁的视觉落点收束，避免长时间静物定格填时长。默认无对白、无旁白，dialogue 为 ""，voice 为 "No dialogue"；可设计简洁节奏配乐和动作音效。用户明确提供台词时保留原文与目标语言，露脸说话时口型同步。无字幕、广告叠字、水印。
严格按 Wan 3.0 官方结构生成：精简总述和真实素材 Image N 引用、连续时间码的 Shot 分镜、Style and mood、Negative prompt list。参考视频仅用于上述风格提炼，未上传视频，不编造 Video N 或 Audio N 引用。
视觉字段用英文：overview 最多40词，presenter/voice/environment 各20词以内；framing/aesthetic 各15词以内；每镜 action 最多40词，sounds 6词以内（只写本镜一声环境/动作音效）；style 25词以内；productLocks/referenceBindings/negatives 各最多3项短句。除每镜必要的短锚点外每项只写一次，不输出分析或规则清单。
每段2–5秒，时间首尾相接覆盖完整时长。6–10秒用2–4镜，15秒通常4镜，30秒6–8镜；不超过8镜。包装原字只采用已证实文字，不能编造卖点。
${WAN_OPTIMIZATION_RULES}
${TRANSITION_RULES}`;

/** 多变体展示：从素材中自动挑选不同模特、不同颜色变体、不同使用场景，轮换出演一条广告。 */
export const SHOWCASE_DIRECTION = `为当前商品创作多变体展示广告（showcase）：商品图中存在多个不同颜色变体和/或不同模特上身时，按“不同模特 × 不同颜色变体 × 不同使用场景”轮换出镜，做成一条有变化的展示短片，而不是单一模特单一颜色的固定叙事。
选角与变体绑定：从素材中挑选2–3位彼此不同的成年模特，每人锁定一个真实存在的颜色变体；没有足够不同模特素材时，用不同颜色变体加不同场景补足变化。presenter 写成演员表：逐人描述身份（发型、肤色、体态、服装搭配）与所穿颜色变体，不虚构素材中不存在的颜色或款式。
每镜锁定：每镜anchors必须写明本镜模特的身份锚点和该镜颜色变体的具体锚点（颜色、版型、关键细节）；referenceBindings逐图声明 Image N 锁定哪位模特/哪个变体/哪种场景。不同模特与变体之间用同一母题串联（如相同的迈步、转身、抽绳整理动作或同构图位置匹配），用有动机的转场切变体，不靠叠化掩盖身份或颜色跳变。
姿势、表情与动作多样化：每镜模特的坐姿/站姿、镜头方向（正脸/侧脸/低头/抬眼）、面部状态（素面/配饰/微表情）与手部动作必须彼此不同，参考街头快切片：同一位模特坐木质门廊台阶、另一位戴方框眼镜坐红砖墙前、另一位戴窄墨镜盘腿坐绿色卷帘门前——每人一个可执行的小动作（扶包、拢头发、调整抽绳、点地），镜头按镜快切，每镜动作有起幅和落幅，不重复上一镜的构图与姿势。
场景多样化：不同模特/变体分配不同使用场景（街头、球场边、室内窗边等真实环境），同一商品在不同环境中的真实使用与展示，不套用单一棚拍模板。
一致性纪律：同一条镜头内身份与颜色变体不变；同一模特跨镜身份一致；同一变体跨镜颜色一致。未出现的变体不得凭空出现，不复制素材里的广告叠字、拼版或色卡缩略图。
其余遵循时尚片工艺：9:16竖屏，默认无对白无旁白，dialogue为""、voice为"No dialogue"；每镜一个可执行动作；包装原字只采用已证实文字。
${WAN_OPTIMIZATION_RULES}
${TRANSITION_RULES}`;

export interface PlanningLimits {minSceneSec:number;maxSceneSec:number;minScenes:number;maxScenes:number;firstSceneMaxSec:number;requireTransitions:boolean;}
/** Repair only timing, preserving shot order, actions, references and literal dialogue. */
export function normalizePlanTiming(plan: UgcPlan, duration: number): UgcPlan {
  if (!Array.isArray(plan?.scenes) || !plan.scenes.length) return plan;
  const result = structuredClone(plan);
  const weights = result.scenes.map(s => Number.isFinite(s.end-s.start) && s.end>s.start ? s.end-s.start : 1);
  const total = weights.reduce((a,b)=>a+b,0);let elapsed=0;
  result.scenes.forEach((s,i)=>{s.start=elapsed;elapsed=i===weights.length-1?duration:Math.round((elapsed+duration*weights[i]/total)*1000)/1000;s.end=elapsed;});
  return result;
}

export function validateUgcPlan(value: unknown, images: UgcImage[], duration: number, language: string, literalDialogue: string[] = [], adMode: AdMode = "commerce", requireTransitions = false, limits?: PlanningLimits): UgcPlan {
  const fashion = adMode === "fashion" || adMode === "showcase";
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
  if (!Array.isArray(p.scenes) || p.scenes.length < (limits?.minScenes ?? (fashion ? 2 : 4)) || (limits ? limits.maxScenes>0 && p.scenes.length>limits.maxScenes : p.scenes.length>8)) throw new Error(fashion ? 'Fashion requires 2–8 timed scenes' : 'UGC requires 4–8 timed scenes');
  for (const [index, scene] of p.scenes.entries()) {
    const t = scene.transition;
    if (index === 0 && t !== undefined) throw new Error('镜头1（开头）不应有 incoming transition');
    if (index > 0 && requireTransitions && !t) throw new Error(`镜头${index + 1}缺少转场：requireTransitions=true 时必须给出 transition（type/outgoing/incoming）`);
    if (t !== undefined) {
      if (!t || !['continuous','action','graphic','eyeline','occlusion','whip','motivated_cut'].includes(t.type)) throw new Error(`镜头${index + 1} transition.type=${JSON.stringify(t?.type)} 无效；允许 continuous/action/graphic/eyeline/occlusion/whip/motivated_cut`);
      for (const key of ['outgoing','incoming'] as const) {
        if (typeof t[key] !== 'string' || !t[key].trim() || t[key].trim().split(/\s+/).length > 20 || t[key].length > 240) throw new Error(`镜头${index + 1} transition.${key} 无效：须为不超过20词、240字符的非空连接状态`);
      }
    }
  }
  let end = 0;
  for (const [index, s] of p.scenes.entries()) {
    const shot = index + 1;
    if (!Number.isFinite(s.start) || !Number.isFinite(s.end) || s.start !== end || s.end <= s.start) throw new Error(`镜头${shot}时间轴不连续：需要 start=${end}s 且 end>start，实际 start=${s.start}s end=${s.end}s`);
    for (const key of ['framing','action'] as const) if (typeof s[key] !== 'string' || !s[key].trim()) throw new Error(`镜头${shot}缺少 ${key}（须为非空字符串）`);
    if (s.delivery !== undefined && !['on_camera','voiceover','inner_monologue'].includes(s.delivery)) throw new Error(`镜头${shot} dialogue.delivery=${JSON.stringify(s.delivery)} 无效；允许 on_camera / voiceover / inner_monologue`);
    if (s.anchors !== undefined && (!Array.isArray(s.anchors) || s.anchors.length > 2 || s.anchors.some(a => typeof a !== 'string' || !a.trim()))) throw new Error(`镜头${shot} anchors 无效：须为最多2个非空字符串`);
    if (s.sounds !== undefined && (typeof s.sounds !== 'string' || !s.sounds.trim())) throw new Error(`镜头${shot} sounds 无效：须为非空字符串`);
    if (s.sounds !== undefined && s.sounds.trim().split(/\s+/).length > 6) throw new Error(`镜头${shot} sounds 须为不超过6个英文词的本镜音效：只写本镜独有的一声环境/动作音效，人声、配乐有无与环境底噪只写在全片 sounds 与 voice`);
    if (typeof s.dialogue !== 'string' || (!fashion && !s.dialogue.trim())) throw new Error(`镜头${shot}缺少 dialogue（非时尚模式每镜必须有台词）`);
    // 台词密度硬闸（与复刻路径同阈值）：中文≤5字/秒、英文≤2.8词/秒（容差1.15）。
    if (s.dialogue.trim()) {
      const zh = (s.dialogue.match(/[\u4e00-\u9fff]/g) || []).length;
      const seconds = s.end - s.start;
      if (/^zh/i.test(language) || zh > s.dialogue.length * 0.3) {
        if (zh > seconds * 5 * 1.15) throw new Error(`镜头${shot}台词过密：${zh}字 > ${seconds.toFixed(1)}s×5字/s×1.15；须缩短台词或加长镜头`);
      } else {
        const words = s.dialogue.split(/\s+/).filter(Boolean).length;
        if (words > seconds * 2.8 * 1.15) throw new Error(`镜头${shot}台词过密：${words}词 > ${seconds.toFixed(1)}s×2.8词/s×1.15；须缩短台词或加长镜头`);
      }
    }
    if (s.aesthetic !== undefined && (typeof s.aesthetic !== 'string' || !s.aesthetic.trim())) throw new Error(`镜头${shot} aesthetic 无效（start=${s.start}s）`);
    if (typeof s.presenterVisible !== 'boolean' || typeof s.mouthVisible !== 'boolean') throw new Error(`镜头${shot}缺少 presenterVisible/mouthVisible 布尔标记`);
    if (!Array.isArray(s.referenceIds) || !s.referenceIds.length || s.referenceIds.some(id => !images.some(i => i.id === id))) throw new Error(`镜头${shot} referenceIds 引用了不存在的图片编号：${JSON.stringify(s.referenceIds)}；可用编号 ${images.map(i=>i.id).join(',')}`);
    // Official Wan 3.0 shot pacing: every segment runs 2–5 seconds. Long beats are the
    // documented cause of temporal drift, and the guide's timecode spec is explicit.
    if (limits ? (s.end-s.start<limits.minSceneSec || limits.maxSceneSec>0 && s.end-s.start>limits.maxSceneSec) : (s.end - s.start < 2 || s.end - s.start > 5)) throw new Error(`镜头${shot}时长 ${s.end - s.start}s 不符合 2–5 秒；请调整 start/end`);
    // Dialogue language is reviewed by the configured model for all supported locales.
    // Single-framing guarantee: the camera must stay a close-up on the face + hand-held product.
    // Require an explicit face/close-up marker in the framing. A body / medium / full-body shot
    // has none — that reframe is what collapsed Wan's temporal consistency into the roll2
    // identity drift. A positive check avoids false-flagging good framings that merely say
    // "不切身体/包装特写" or "不拉远到全身".
    if (!limits && !fashion && !/近景|中近景|自拍|只拍脸|面部特写|脸部特写|面部近景|close[- ]up|selfie/i.test(s.framing)) throw new Error(`镜头${shot} framing 不是面部近景：${JSON.stringify(s.framing)}；须含近景/中近景/自拍/close-up 等标记`);
    end = s.end;
  }
  if (end !== duration) throw new Error(`镜头时间轴总长 ${end}s 与请求时长 ${duration}s 不一致`);
  const first = p.scenes[0], last = p.scenes.at(-1)!;
  // 首镜允许纯商品特写配画外音；仍要求结尾主播露脸说话且全片至少 3 镜有主播。
  if (!limits && !fashion && (!last.presenterVisible || ((!last.delivery || last.delivery === 'on_camera') && !last.mouthVisible) || p.scenes.filter(s => s.presenterVisible).length < 3)) throw new Error('UGC requires visible speaking presenter at close and in at least 3 shots');
  if (limits?.firstSceneMaxSec && first.end>limits.firstSceneMaxSec) throw new Error('Opening exceeds configured limit');
  if (literalDialogue.length && (literalDialogue.length !== p.scenes.length || literalDialogue.some((line,i) => line !== p.scenes[i].dialogue))) throw new Error('User-supplied dialogue was changed');
  return p;
}

/** Gate-visible transition labels: each label carries a cut-type keyword gate-video-prompt.mjs recognises. */
export const TRANSITION_LABEL: Record<ShotTransition['type'], string> = {
  continuous: 'continuous match', action: 'action match', graphic: 'graphic match',
  eyeline: 'eyeline gaze match', occlusion: 'occlusion', whip: 'whip', motivated_cut: 'motivated cut',
};

const sentence = (text: string) => text.trim().replace(/[。.!;；]+$/, '') + '.';
const unique = (items: string[]) => [...new Set(items.map(x => x.trim()).filter(Boolean))];
const clock = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${(seconds % 60).toFixed(Number.isInteger(seconds)?0:3).padStart(Number.isInteger(seconds)?2:6, '0')}`;
const CAMERA_RULE = {
  commerce: "Selfie framing in every shot; the camera does not move within a shot; shots are joined by clean hard cuts",
  fashion: "Rhythmic editorial shots",
};
const SPOKEN_LANGUAGE: Record<string, string> = { en: 'English', zh: 'Mandarin', th: 'Thai', ja: '日本語', ko: '한국어', vi: 'Vietnamese', id: 'Indonesian', ms: 'Malay' };
const IMAGE_SCOPE = { presenter: 'face, hair and outfit only', product: 'structure, material, color and print only' };
const imageBindings = (plan: UgcPlan, images: UgcImage[], presenterReferenceId?: number, productReferenceId?: number, scoped = false): string[] => [
  presenterReferenceId ? `Presenter appearance references Image ${presenterReferenceId}${scoped ? ` (${IMAGE_SCOPE.presenter})` : ''}` : '',
  productReferenceId ? `Product appearance references Image ${productReferenceId}${scoped ? ` (${IMAGE_SCOPE.product})` : ''}` : '',
  ...(plan.referenceBindings ?? []).filter(binding => {
    const refs = [...binding.matchAll(/Image\s+(\d+)/gi)].map(m => Number(m[1]));
    return refs.length > 0 && refs.every(id => images.some(image => image.id === id))
      && !/\b(?:Audio|Video)\s+\d+/i.test(binding)
      && !refs.some(id => id === presenterReferenceId || id === productReferenceId);
  }),
];
const planNegatives = (plan: UgcPlan): string[] => unique([
  'No subtitles or advertising overlays', 'no watermarks',
  // 多人形负面词统一由下方固定否定句承载（写法可被闸门识别为否定表述）；
  // 过滤 plan 自带的同类词，避免「避免分屏」等非规范否定写法误触单人闸门。
  ...(plan.negatives ?? []).filter(x => !/分屏|双\s*panel|split[- ]screen|diptych|two panels|both panels/i.test(x)),
]);
const productPackaging = (plan: UgcPlan, images: UgcImage[], packagingLock: string, productReferenceId?: number): string =>
  packagingLock || unique(images.filter(image => image.id === productReferenceId).flatMap(image => image.packagingText || [])).join(', ');
// 画幅/分辨率是 API 参数：写手偶发写进 style/overview 时在五段式编译稿里剔除，避免严格闸门 FAIL 后回退原始稿。
const noApiParams = (text: string) => text.replace(/\b(?:9:16|16:9|21:9|4:3|3:4|1:1)\b\s*[-–—,:]?\s*/gi, ' ').replace(/\s{2,}/g, ' ').trim();
const defaultStyle = (fashion: boolean) => fashion ? 'Editorial fashion photography, natural light, restrained color, playful confidence' : 'Authentic smartphone UGC, warm natural light, relaxed and engaging';

/** Compile only film direction, keeping the analysis inventory in the downloadable plan. */
export function compileUgcPrompt(plan: UgcPlan, images: UgcImage[], duration: number, language: string, packagingLock = '', userVoice = '', presenterReferenceId?: number, productReferenceId?: number, adMode: AdMode = "commerce"): string {
  const fashion = adMode === "fashion" || adMode === "showcase";
  const hasDialogue = plan.scenes.some(scene => scene.dialogue.trim());
  const time = clock;
  const bindings = imageBindings(plan, images, presenterReferenceId, productReferenceId);
  const packaging = productPackaging(plan, images, packagingLock, productReferenceId);
  const intro = [
    plan.overview || (fashion ? 'Playful editorial fashion film, a poised reveal, a visual surprise, and a clean product finish' : 'First-person product demonstration, from an engaging opening to a confident call to action'),
    `${duration} seconds, 9:16. ${fashion ? CAMERA_RULE.fashion : CAMERA_RULE.commerce}`,
    `Presenter: ${plan.presenter}. Setting: ${plan.environment}`,
    ...bindings,
    `Product: ${unique(plan.productLocks).join('; ')}`,
    packaging ? `Exact product lettering: ${packaging}` : '',
    hasDialogue ? `Dialogue language: ${language}. Voice: ${userVoice || plan.voice}` : "No dialogue or voiceover",
    fashion ? '' : `Audio: only the per-shot physical sounds${hasDialogue ? ' and the specified voice' : ''}`,
  ].filter(Boolean).map(sentence).join(' ');
  // 音色、音频范围、主播身份与场景只在总述写一次；逐镜只写本镜特有的内容。
  return [
    intro,
    ...plan.scenes.map((scene, i) => {
      // 内联转场标记：每个非首镜都写 Opening(...)，缺省按 continuous match（电商连续自拍默认），
      // 保证 gate-video-prompt.mjs 的逐边界转场校验对自由格式 commerce/fashion 提示词同样生效。
      const incoming = i === 0 ? '' : scene.transition
        ? `Opening (${TRANSITION_LABEL[scene.transition.type] ?? scene.transition.type}): ${scene.transition.incoming}`
        : 'Opening (continuous match): the same presenter, product and setting continue';
      const next = plan.scenes[i + 1]?.transition;
      const outgoing = next ? `End cue: ${next.outgoing}` : '';
      // 原始编译稿保留自由格式口播标记（回退路径，不改变既有闸门行为）。
      const dialogue = spokenLine(scene) ? (scene.delivery === 'inner_monologue' ? `Inner thought: "${scene.dialogue}"` : scene.delivery === 'voiceover' ? `Voiceover: "${scene.dialogue}"` : `The presenter says: "${scene.dialogue}" (lip sync)`) : '';
      const audio = scene.sounds || (fashion ? plan.sounds || 'Footsteps and fabric rustle' : 'Physical location sound: soft room tone and product handling');
      const performance = scene.delivery !== 'on_camera' && (scene.delivery === 'voiceover' || scene.delivery === 'inner_monologue') && scene.presenterVisible ? 'Lips gently closed; emotion through gaze and breathing' : '';
      return `${i + 1}. Shot ${i + 1} (${time(scene.start)}-${time(scene.end)}): ${[scene.framing, incoming, scene.action, scene.aesthetic, ...(scene.anchors?.length ? scene.anchors : plan.productLocks.slice(0, 1)), performance, `Sound: ${audio}`, outgoing].filter((x): x is string => Boolean(x)).map(sentence).join(' ')}${dialogue ? ' ' + dialogue : ''}`;
    }),
    `Style and mood: ${sentence(plan.style || defaultStyle(fashion))} ${sentence(plan.sounds || 'Soft ambient and handling sounds')}`,
    `Negative prompt list: ${sentence(planNegatives(plan).join(', '))}`,
  ].join('\n\n');
}

const spokenLine = (scene: UgcScene) => Boolean(scene.dialogue.trim());
const dialogueLine = (scene: UgcScene, languageName?: string): string => {
  const line = scene.dialogue.trim();
  if (!line) return '';
  if (scene.delivery === 'voiceover') return `The presenter says (voiceover${languageName ? ', ' + languageName : ''}): "${line}"`;
  if (scene.delivery === 'inner_monologue') return `The presenter thinks (inner monologue): "${line}"`;
  return `The presenter says: "${line}" (lip sync)`;
};

/** 单一主播时，用词已全部包含在 presenter 描述里的锚点；[Core Task] 已写一次，逐镜不再重复。 */
const restatesPresenter = (anchor: string, presenter: string): boolean => {
  const words = (text: string) => [...new Set(text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [])];
  const known = new Set(words(presenter));
  const used = words(anchor);
  return used.length > 0 && used.every(word => known.has(word));
};

export interface Wan3Clauses { realism: string; light: string; physics: string; extraNegatives?: string }

/**
 * wan3-pe five-section prompt rendered deterministically from the approved plan: the planning model
 * writes every shot and transition once under the injected rules, and this only places each field —
 * nothing is re-written, summed up or dropped by a second model pass. The strict gate then checks it.
 * Information that the film states once (camera rule, presenter appearance, per-cut line condition)
 * is emitted once.
 */
export function compileWan3Prompt(plan: UgcPlan, images: UgcImage[], language: string, packagingLock = '', userVoice = '', presenterReferenceId?: number, productReferenceId?: number, adMode: AdMode = "commerce", clauses: Wan3Clauses): string {
  const fashion = adMode === "fashion" || adMode === "showcase";
  const hasDialogue = plan.scenes.some(scene => scene.dialogue.trim());
  const languageName = SPOKEN_LANGUAGE[String(language).split(/[-_]/)[0].toLowerCase()] || language;
  const packaging = productPackaging(plan, images, packagingLock, productReferenceId);
  // 多模特轮换（showcase）的每镜身份锚点指向不同的人，不按单一 presenter 去重。
  const shotAnchors = (scene: UgcScene): string[] => !scene.anchors?.length ? plan.productLocks.slice(0, 1)
    : adMode === 'showcase' ? scene.anchors : scene.anchors.filter(anchor => !restatesPresenter(anchor, plan.presenter));
  const core = [
    noApiParams(plan.overview || (fashion ? 'Playful editorial fashion film, a poised reveal, a visual surprise, and a clean product finish' : 'First-person product demonstration, from an engaging opening to a confident call to action')),
    `Style and mood: ${noApiParams(plan.style || defaultStyle(fashion))}`,
    `Presenter: ${plan.presenter}`,
    ...imageBindings(plan, images, presenterReferenceId, productReferenceId, true),
    `Setting: ${noApiParams(plan.environment)}`,
    `Product: ${unique(plan.productLocks).join('; ')}`,
    packaging ? `Exact product lettering: ${packaging}` : '',
  ].filter(Boolean).map(sentence).join(' ');
  const plot = [
    ...(hasDialogue ? [`Spoken language: ${languageName} (${language}).`] : []),
    ...plan.scenes.map((scene, i) => {
      const performance = (scene.delivery === 'voiceover' || scene.delivery === 'inner_monologue') && scene.presenterVisible ? 'Lips gently closed; emotion through gaze and breathing' : '';
      const audio = scene.sounds || (fashion ? 'Footsteps and fabric rustle' : 'Physical location sound: soft room tone and product handling');
      const line = dialogueLine(scene, languageName);
      return `${i + 1}. Shot ${i + 1} (${clock(scene.start)}-${clock(scene.end)}): FRAMING/CAMERA: ${sentence(scene.framing)} ${[scene.action, scene.aesthetic, ...shotAnchors(scene), performance, `Sound: ${audio}`].filter((x): x is string => Boolean(x)).map(sentence).join(' ')}${line ? ' ' + sentence(line) : ''}`;
    }),
  ].join('\n');
  const cuts = plan.scenes.slice(1).map((scene, i) => {
    const previous = plan.scenes[i];
    const type = scene.transition ? TRANSITION_LABEL[scene.transition.type] ?? scene.transition.type : 'continuous match';
    return `Cut ${i + 1} at ${Number(previous.end).toFixed(2)}s (Shot ${i + 1} to Shot ${i + 2}), ${type}: OUT: ${sentence(scene.transition?.outgoing || previous.action)} IN: ${sentence(scene.transition?.incoming || scene.action)}`;
  });
  // 切点连贯性（分镜转场 skill 的通过条件：身份与肢体不变、动作阶段向前推进、轨迹连续）全片写一次。
  const transitions = cuts.length ? ['Across every cut: same presenter, outfit and product in the same hand, same light direction; the next shot continues the same posture and action phase and does not restart the gesture.', ...cuts] : [];
  // 出镜口播的镜头说完再切；画外音不露嘴，不受此限。
  const afterLine = plan.scenes.flatMap((scene, i) => i < plan.scenes.length - 1 && spokenLine(scene) && scene.delivery !== 'voiceover' ? [i + 1] : []);
  if (afterLine.length) {
    const every = afterLine.length === plan.scenes.length - 1;
    transitions.push(`${every ? 'Each cut' : `Cut ${afterLine.join(', ')}`} ${every || afterLine.length === 1 ? 'lands' : 'land'} after the outgoing shot's spoken line is finished.`);
  }
  const audioStyle = [
    hasDialogue ? `Voice: ${userVoice || plan.voice}` : 'No dialogue or voiceover',
    plan.sounds || 'Soft ambient and handling sounds',
    fashion ? '' : `Only the per-shot physical sounds${hasDialogue ? ' and the specified voice' : ''}`,
  ].filter(Boolean).map(sentence).join(' ');
  return [
    `[Core Task]\n${core}`,
    `[Plot Summary]\n${plot}`,
    ...(transitions.length ? [`[Transitions & Cuts]\n${transitions.join('\n')}`] : []),
    `[Audio Style]\n${audioStyle}`,
    `[Camera & Core Constraints]\n${[fashion ? CAMERA_RULE.fashion : CAMERA_RULE.commerce, clauses.realism, clauses.light, clauses.physics].filter(Boolean).map(sentence).join(' ')}`,
    `[Negative Prompts]\n${sentence([...planNegatives(plan), clauses.extraNegatives || ''].filter(Boolean).join(', '))}`,
  ].join('\n\n');
}
