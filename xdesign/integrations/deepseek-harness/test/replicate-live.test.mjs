import test from 'node:test';
import assert from 'node:assert/strict';
import { densityCheck, buildReplicateShotPrompt, lintReplicatePrompt, pickStableStartFromEvents, gradePlanFor, lookBand, composeReplicateIndex, lintSourceActionTopology, lintSingleGenPrompt, writtenPromptErrors, writtenPromptRows } from '../replicate-live.mjs';

test('densityCheck 中文/英文密度硬约束', () => {
  assert.equal(densityCheck('今天开箱这只玫瑰金星期日历型。', 3.667, 'zh'), '');
  assert.ok(densityCheck('今天开箱这只玫瑰金星期日历型坑纹外圈总统链双窗显示全部都讲一遍', 3.667, 'zh'));
  assert.equal(densityCheck('Leak-proof, and everything stays fresh.', 3.333, 'en'), '');
  assert.ok(densityCheck('one two three four five six seven eight nine ten eleven twelve', 3.333, 'en'));
  assert.ok(densityCheck('', 2, 'zh'));
});

test('buildReplicateShotPrompt 五段+逐字台词+单人+原生口型，lint 全过', () => {
  const p = buildReplicateShotPrompt({ i: 2, t0: 1, t1: 4.667, line: '今天开箱这只玫瑰金星期日历型。', language: 'zh', product: { title: '玫瑰金腕表' }, presenter: 'black short hair man, navy suit' });
  for (const sec of ['[Core Task]', '[Plot Summary]', '[Audio Style]', '[Camera & Core Constraints]', '[Transitions & Cuts]', '[Negative Prompts]']) assert.ok(p.includes(sec), sec);
  assert.ok(p.includes('说: "今天开箱这只玫瑰金星期日历型。"') || p.includes('says: "今天开箱这只玫瑰金星期日历型。"'));
  assert.deepEqual(lintReplicatePrompt(p, { language: 'zh', dur: 3.667 }), []);
});

test('lintReplicatePrompt 拦截分屏/静音混音/塞词/缺台词', () => {
  const base = buildReplicateShotPrompt({ i: 1, t0: 0, t1: 2, line: '开箱。', language: 'zh' });
  assert.ok(lintReplicatePrompt(base.replace('single person full-frame (NO split-screen, NO diptych)', 'vertical split-screen diptych, two panels'), { language: 'zh', dur: 2 }).length);
  assert.ok(lintReplicatePrompt(base.replace('Native lip-synced', '生成静音，后期混 TTS 口播；Native lip-synced'), { language: 'zh', dur: 2 }).length);
  assert.ok(lintReplicatePrompt(base.replace('开箱。', '开箱开箱开箱开箱开箱开箱开箱开箱开箱开箱开箱开箱'), { language: 'zh', dur: 2 }).length);
  assert.ok(lintReplicatePrompt(base.replace('says: "开箱。"', 'says nothing'), { language: 'zh', dur: 2 }).length);
});

test('pickStableStartFromEvents 翻面前截断/稳定头选取', () => {
  assert.equal(pickStableStartFromEvents([], 3, 4), 0);
  assert.equal(pickStableStartFromEvents([{ type: 'change', magnitude: 3, t: 1, frames: 5 }], 3, 4), 0);
  assert.equal(pickStableStartFromEvents([{ type: 'change', magnitude: 40, t: 0.1, frames: 9 }], 3, 4), 0.4);
  assert.equal(pickStableStartFromEvents([{ type: 'change', magnitude: 40, t: 3.5, frames: 9 }], 3, 4), 0);
  assert.equal(pickStableStartFromEvents([{ type: 'change', magnitude: 40, t: 1, frames: 9 }], 3, 2), 0);
});

test('toneDrift 禁调色时代：成片色调须与 wan3 原片一致', async () => {
  const { toneDrift } = await import('../replicate-live.mjs');
  const raw = { luma: 148, contrast: 61.6, saturation: 0.134, warmth: 1.9 };
  assert.deepEqual(toneDrift({ luma: 148.5, contrast: 61.2, saturation: 0.136, warmth: 2.4 }, raw), []);
  assert.ok(toneDrift({ luma: 102, contrast: 57, saturation: 0.39, warmth: 38 }, raw).length >= 3);
});

test('composeReplicateIndex 含 data-no-timeline 与切点时间线', () => {
  const html = composeReplicateIndex([0, 1, 4.667, 8, 10.067], 10.067);
  assert.ok(html.includes('data-no-timeline'));
  assert.ok(html.includes('data-start="1.000"') && html.includes('data-start="4.667"') && html.includes('data-start="8.000"'));
  assert.ok(html.includes('data-track-kind="audio"'));
});

test('fitShotWindow 台词完整性扩窗（口型安全，禁变速）', async () => {
  const { fitShotWindow, speechSpanFromSilence } = await import('../replicate-live.mjs');
  assert.deepEqual(fitShotWindow(1.0, 0.61, 1.22, 0, 2), { start: 0.46, need: 1.0, drift: 0 });
  assert.deepEqual(fitShotWindow(3.667, 0, 4.0, 0, 4), { start: 0, need: 4.0, drift: 0.333 });
  assert.deepEqual(fitShotWindow(2.067, 0.344, 2.12, 0, 3), { start: 0.194, need: 2.067, drift: 0 });
  assert.ok(fitShotWindow(2, 0, 4.5, 0, 4).error);
  assert.deepEqual(fitShotWindow(1.0, 0.61, 1.22, 0.5, 2), { start: 0.5, need: 1.0, drift: 0 });
});

test('outputWindowSeconds 不按计划时长裁台词，只裁台词后的静音尾巴', async () => {
  const { outputWindowSeconds } = await import('../replicate-live.mjs');
  assert.equal(outputWindowSeconds(15, 16.021, 15.769), 16.019);
  assert.equal(outputWindowSeconds(15, 18, 15.9), 16.15);
  assert.equal(outputWindowSeconds(15, 16.021, 16.021), 16.021);
  assert.equal(outputWindowSeconds(15, 18, 14), 15);
  assert.equal(outputWindowSeconds(15, 14.5, 14.5), 14.5);
  assert.equal(outputWindowSeconds(15, 15.04, 15.04), 15.04);
});

test('speechSpanFromSilence 静音补集=语音跨度', async () => {
  const { speechSpanFromSilence } = await import('../replicate-live.mjs');
  assert.deepEqual(speechSpanFromSilence([{ start: 0, end: 0.61 }, { start: 1.216, end: 1.535 }], 2), { start: 0.61, end: 2 });
  assert.deepEqual(speechSpanFromSilence([], 4), { start: 0, end: 4 });
});

test('dialogueWindowCheck 丢段/整窗静音拦截', async () => {
  const { dialogueWindowCheck } = await import('../replicate-live.mjs');
  assert.deepEqual(dialogueWindowCheck([{ t0: 0, t1: 1, hasSpeech: true }, { t0: 1, t1: 5, hasSpeech: true }]), []);
  assert.ok(dialogueWindowCheck([{ t0: 0, t1: 1, hasSpeech: true }, { t0: 8, t1: 10, hasSpeech: false }]).length);
});

test('buildSingleGenPrompt 整片五段+逐镜台词+转场段，lint 全过', async () => {
  const { buildSingleGenPrompt, lintSingleGenPrompt } = await import('../replicate-live.mjs');
  const shots = [{ i: 1, t0: 0, t1: 1, line: '开箱。', action: 'sits on bed holding closed cream-and-black watch box, glances down', framing: 'medium waist-up, fixed camera, bed and headboard visible' }, { i: 2, t0: 1, t1: 5, line: '今天开箱这只玫瑰金星期日历型。', action: 'lifts lid revealing rose-gold watch on cushion, raises open box toward camera', framing: 'medium waist-up tightening to chest-up, fixed' }, { i: 3, t0: 5, t1: 8.36, line: '坑纹外圈，总统链，双窗显示。', action: 'close-up of open box on white bedding, hands tilt box so dial reads clearly', framing: 'macro close-up of watch in box, no face, slight handheld' }, { i: 4, t0: 8.36, t1: 10.427, line: '就这一刻，值了。', action: 'holds open box at chest toward camera, smiles and settles', framing: 'medium close-up chest-up, face visible, fixed' }];
  const environment = 'warm bedroom: dark tufted headboard, wood panel wall, white bedding, golden window light from right';
  const outfit = 'yellow-cream vertical striped pajama shirt open over white ribbed tank, matching striped pajama pants, thin necklace';
  const transitions = [{ at: 1, type: 'clean hard cut', condition: 'box settled' }, { at: 5, type: 'clean hard cut', condition: 'lid open steady' }, { at: 8.36, type: 'clean hard cut', condition: 'close-up readable' }];
  const p = buildSingleGenPrompt({ shots, language: 'zh', product: { title: '腕表' }, transitions, environment, outfit });
  assert.deepEqual(lintSingleGenPrompt(p, { shots, language: 'zh', environment, outfit }), []);
  assert.ok(lintSingleGenPrompt(p, { shots, language: 'zh', environment: '', outfit }).length);
  assert.deepEqual(lintSingleGenPrompt(p, { shots, language: 'zh', environment, outfit: '' }), []); // 未提供额外服装文字时采用目标角色图
  assert.ok(p.includes('[Transitions & Cuts]') && p.includes('Cut 3 at 8.36s'));
  assert.ok(p.includes('Hasselblad medium-format') && p.includes('hinge pivot'));
  assert.ok(p.includes('OVER-SMOOTH OR OVER-BRIGHT') && p.includes('pores') && p.includes('airbrushed skin'));
  assert.ok(p.includes('remains visible in every') && p.includes('vanishing tissue'));
  assert.ok(p.includes('OVER-BRIGHT') && p.includes('flood-filled'));
  const { exposureGate } = await import('../replicate-live.mjs');
  assert.deepEqual(exposureGate({ luma: 100 }, { luma: 99.7 }), []);
  assert.ok(exposureGate({ luma: 116.8 }, { luma: 99.7 }).length);
  const bad = p.replace(/^- Cut 2 .*$/m, '');
  assert.ok(lintSingleGenPrompt(bad, { shots, language: 'zh', environment, outfit }).length);
});

test('mergeCutClusters 转场burst保留首尾边界', async () => {
  const { mergeCutClusters } = await import('../replicate-live.mjs');
  assert.deepEqual(mergeCutClusters([5.37, 5.5, 5.57, 6.53, 6.97]), [5.37, 6.97]);
  assert.deepEqual(mergeCutClusters([1, 4.667, 8]), [1, 4.667, 8]);
  assert.deepEqual(mergeCutClusters([]), []);
});

test('reference_video 保留关键叙事拓扑并合并 AORAN 弱微切点', async () => {
  const { referenceTopologyBounds } = await import('../replicate-live.mjs');
  const cuts = [{t:4.875,change:54},{t:7.042,change:34.5},{t:8.375,change:41.6},{t:9.375,change:18.8},{t:9.875,change:22.8},{t:11.208,change:42.4},{t:12.208,change:46.9},{t:13.167,change:33.1}];
  const measured = referenceTopologyBounds(cuts, 14.958);
  assert.deepEqual(measured.errs, []);
  assert.equal(measured.sourceBounds.length - 1, 9);
  assert.equal(measured.bounds.length - 1, 7);
  assert.deepEqual(measured.mergedCuts,[9.375,9.875]);
  const collapsed = referenceTopologyBounds(cuts, 14.958, [0, 5, 10, 14.958]);
  assert.match(collapsed.errs.join(';'), /关键切点/);
  const nudged = referenceTopologyBounds(cuts, 14.958, [0,4.9,7.1,8.4,11.2,12.25,13.2,14.958]);
  assert.deepEqual(nudged.errs, []);
});

test('转场提示只执行明确机制，口播允许跨切点但不截断音节', async () => {
  const { normalizeTransitionPrompt, wan3PromptLengthErrors } = await import('../replicate-live.mjs');
  const prompt = normalizeTransitionPrompt('whip right; no dissolve unless specified, no whip, no black frame.');
  assert.match(prompt, /whip right/);
  assert.match(prompt, /only the specified transition/);
  assert.doesNotMatch(prompt, /no whip, no black frame/);
  assert.deepEqual(wan3PromptLengthErrors('x'.repeat(19000)), []);
  assert.match(wan3PromptLengthErrors('x'.repeat(19001)).join(';'), /本地安全上限19000/);
});

test('ai-transition 转场逐边界包含动作前后相、连续锚点与口播同步策略', async () => {
  const { transitionPlanErrors, transitionPromptPlan } = await import('../replicate-live.mjs');
  const bounds = [0, 4.875, 7.042];
  const good = [{
    at: 4.875,
    type: 'action match clean hard cut',
    outgoing: 'right hand closes around the tongs while the gaze follows the griddle',
    incoming: 'the same right hand continues lifting the tongs without restarting the reach',
    continuity: 'same hand, tongs, gaze direction, griddle state, camera axis and window light',
    condition: 'cut after the fingers visibly secure the tongs and before the upward lift begins',
    dialogue: 'the complete dialogue crosses the cut naturally; never cut inside a syllable or phoneme',
    audio: '',
  }];
  assert.deepEqual(transitionPlanErrors(good, bounds), []);
  const planned = transitionPromptPlan(good);
  assert.match(planned[0].condition, /OUT /);
  assert.match(planned[0].condition, /SPEECH /);
  assert.ok(transitionPlanErrors([{ at: 4.875, type: 'clean hard cut', condition: 'previous shot action settled' }], bounds).length >= 4);
});

test('全参考模式锁定角色穿搭并保留原片动作拓扑与交互道具', async () => {
  const {buildReferenceVideoPrompt, lintReferenceVideoPrompt}=await import('../replicate-live.mjs');
  const shots=[{i:1,t0:0,t1:5,line:'打开礼盒，腕表质感一眼就能看到。',action:'opens the presentation box and reveals the target watch on its pillow',framing:'medium shot, stationary camera'}];
  for(const extra of [{personOutfit:'navy suit, white shirt'}, {outfitText:'user specified green jacket'}, {outfit:'red cotton shirt',map:{person:1,outfit:2,product:3,video:1}}]){
    const args={shots,language:'zh',environment:'warm bedroom, directional window light',camera:'stationary medium shot with natural handheld sway',actionTopology:['opens the same presentation box and reveals its contents'],interactionProps:['neutral outer package','presentation box','watch pillow'],...extra};
    const prompt=buildReferenceVideoPrompt(args);
    assert.match(prompt,/clothing worn in \[Video 1\] is NOT a reference and must not be copied/);
    assert.match(prompt,/TARGET-PRODUCT PROMOTION LOCK/);
    assert.match(prompt,/SOURCE ACTION TOPOLOGY LOCK/);
    assert.match(prompt,/Required interaction props retained.*neutral outer package/);
    assert.match(prompt,/must not invent a new use or wearing action/);
    assert.match(prompt,/target product or its containing package remains the primary visible subject/);
    assert.match(prompt,/skipped unboxing phase, invented wearing action, instant watch on wrist/);
    assert.match(prompt,/final hero hold is no longer than 0\.5 seconds/);
    assert.deepEqual(lintReferenceVideoPrompt(prompt,args),[]);
    assert.ok(lintReferenceVideoPrompt(prompt.replaceAll('SOURCE ACTION TOPOLOGY LOCK','REMOVED TOPOLOGY LOCK'),args).some(x=>x.includes('动作拓扑锁')));
    assert.ok(!prompt.includes('the woman from'));
  }
});

test('真实打包引擎：分析（xcoder）无需逐次确认、缓存复用，失败不自动重试', async()=>{
  const {NativeEngine}=await import('../engine.mjs');let calls=0;
  const engine=new NativeEngine({fetchImpl:async()=>{calls++;return new Response(JSON.stringify({choices:[{message:{content:'{"ok":true}'}}]}),{status:200});}});
  const job={input:{adMode:'replicate'}};
  const c={llm:{model:'fixture',baseUrl:'https://example.invalid',apiKey:'test'},usageJob:job,persistUsage:async()=>{}};
  const content=[{type:'text',text:'识别目标角色穿搭'}];
  assert.deepEqual(await engine.ask(c,content),{ok:true});assert.equal(calls,1);
  assert.deepEqual(await engine.ask(c,content),{ok:true});assert.equal(calls,1);
  const other=[{type:'text',text:'另一项分析'}];assert.deepEqual(await engine.ask(c,other),{ok:true});assert.equal(calls,2);
  engine.fetch=async()=>{calls++;return new Response('{"message":"failed"}',{status:500});};
  await assert.rejects(engine.ask(c,[{type:'text',text:'第三项分析'}]),/HTTP 500/);assert.equal(calls,3);
  await assert.rejects(engine.ask(c,[{type:'text',text:'第四项分析'}]),/HTTP 500/);assert.equal(calls,4);
});

test('实际提交体保留原片视频输入，强制720P/adaptive/原生音频',async()=>{
 const {NativeEngine}=await import('../engine.mjs');let body,headers;
 const engine=new NativeEngine({fetchImpl:async(_url,req)=>{body=JSON.parse(req.body);headers=req.headers;return new Response('{"output":{"task_id":"mock-task"}}');}});
 engine.dataImage=async path=>'data:image/png;base64,'+path;
 const c={referenceSetMode:'off',video:{model:'wan3.0-video-prime',baseUrl:'https://example.invalid',apiKey:'test',options:{audio:false,resolution:'1080P',prompt_extend:true}}};
 const job={input:{adMode:'replicate',durationSec:10},images:[{id:1,path:'character'},{id:2,path:'product'}],referenceVideoUrl:'oss://silent-reference.mp4',videoRatio:'adaptive',nativePrompt:'approved prompt'};
 assert.equal(await engine.submit(c,job),'mock-task');
 assert.equal(body.model,'wan3.0-video-prime');assert.equal(body.parameters.resolution,'720P');assert.equal(body.parameters.audio,true);assert.equal(body.parameters.ratio,'adaptive');assert.equal(body.parameters.prompt_extend,false);
 assert.deepEqual(body.input.media.map(x=>x.type),['reference_image','reference_image','reference_video']);assert.equal(headers['X-DashScope-OssResourceResolve'],'enable');
});

test('顺序与双向语检拦住末段93%命中却额外填词的漏检',async()=>{
 const {dialogueMatchScore}=await import('../replicate-live.mjs');
 assert.equal(dialogueMatchScore(['a','b','c'],['a','b','c']).pass,true);
 assert.equal(dialogueMatchScore(['a','b','c'],['c','b','a']).pass,false);
 assert.equal(dialogueMatchScore(['a','b','c'],['a','b','c','x','x']).pass,false);
 assert.equal(dialogueMatchScore(['a','b','c'],['a','b','c','a','b','c']).pass,false);
 assert.equal(dialogueMatchScore(['one'],['someone']).pass,false);
 assert.equal(dialogueMatchScore([],[]).pass,false);
});

test('本地ASR预算排除尾部音乐并合并重叠语音窗',async()=>{
 const {speechBudgetPlan,speechBudgetCheck,speechChunksFromTranscript}=await import('../replicate-live.mjs');
 const chunks=speechChunksFromTranscript('CHUNKS reference.mp4 [[0,5.6,"voice"],[5.6,13.32,"voice"]]\n');
 const plan=speechBudgetPlan([0,5.37,6.97,14.867],[],'zh',{speechChunks:chunks});
 assert.deepEqual(plan.map(w=>w.targetChars),[16,5,19]);assert.equal(plan[2].speechEnd,13.32);
 assert.equal(speechBudgetPlan([0,5],[],'zh',{speechChunks:[[0,3,'a'],[2,4,'b']]} )[0].refSpeechSpan,4);
 assert.ok(speechBudgetCheck([{...plan[0],line:'每天一粒软糖，补够营养'}],'zh').errs.length);
 assert.deepEqual(speechBudgetCheck([{...plan[0],line:'这是拜耳的男士软糖，嚼着吃很方便'}],'zh').errs,[]);
 assert.ok(speechBudgetCheck([{...plan[0],line:''}],'zh').errs.length);
 assert.ok(speechBudgetCheck([{...plan[1],mouthVisible:false,line:'这段话太长太长根本念不完'}],'zh').errs.length);
 assert.throws(()=>speechChunksFromTranscript('CHUNKS ref.mp4 []'),/未识别/);
});

test('复刻口播按完整语义句跨切点，九镜不再拆成九个短词',async()=>{
 const {dialogueSpanPlan,buildReferenceVideoPrompt,lintReferenceVideoPrompt}=await import('../replicate-live.mjs');
 const bounds=[0,4.875,7.042,8.375,9.375,9.875,11.208,12.208,13.167,14.958];
 const spans=dialogueSpanPlan(bounds,'zh');
 assert.deepEqual(spans.map(x=>[x.startShot,x.endShot]),[[1,1],[2,5],[6,9]]);
 const utterances=['早餐煎蛋培根和吐司，一锅就能轻松搞定。','方形锅面够宽，食材铺开以后翻面更顺手。','直接夹出装盘，早餐热乎还少洗一个锅。'];
 const shots=bounds.slice(0,-1).map((t,i)=>{const shot=i+1,span=spans.find(x=>x.startShot===shot),owner=spans.find(x=>x.startShot<shot&&x.endShot>=shot);return {i:shot,t0:t,t1:bounds[i+1],line:span?utterances[span.utterance-1]:'',dialogueEndShot:span?.endShot||owner.endShot,continuationOf:owner?.startShot,action:'Continue one physically correct griddle demonstration with continuous hand contact.',framing:'front medium product shot'};});
 const transitions=bounds.slice(1,-1).map((at,i)=>({at,type:'clean hard cut',condition:'OUT same hand; IN same contact; LOCK food and pan; CUT next action phase; SPEECH utterance continues without cutting a syllable'}));
 const prompt=buildReferenceVideoPrompt({shots,language:'zh',product:{name:'griddle'},presenter:'target man',environment:'same bright home kitchen and directional window light',camera:'same key front-facing shot sizes and camera rhythm',transitions,map:{person:1,product:2,video:1},topology:{mergedCuts:[9.375,9.875]}});
 assert.equal((prompt.match(/says at a natural pace:/g)||[]).length,3);
 assert.equal((prompt.match(/Continue the same utterance/g)||[]).length,6);
 assert.equal((prompt.match(/finish it no later than/g)||[]).length,3);
 assert.equal((prompt.match(/stop speaking completely/g)||[]).length,3);
 assert.doesNotMatch(prompt,/complete utterance continues naturally through Shot/);
 assert.match(prompt,/VISUAL MOTION FLUENCY AND NATURAL CLEAR DIALOGUE ARE THE HIGHEST PRIORITIES/);
 assert.match(prompt,/ACTION COMPLETENESS AND DIALOGUE CONTINUITY OUTRANK EXACT CUT TIMING AND RAW SHOT COUNT/);
 assert.match(prompt,/Intentionally merged source micro-cuts: 9\.375, 9\.875s/);
 assert.deepEqual(lintReferenceVideoPrompt(prompt,{shots,language:'zh',environment:'same bright home kitchen and directional window light',camera:'same nine front-facing shot sizes and camera rhythm',map:{person:1,product:2,video:1}}),[]);
});

// 规则23（2026-11-26 腕表 v1 教训）：v2 保护句在场还不够，提示词里不得残留与动作拓扑锁冲突的 v1 类指令
const V1_OVERRIDE = 'If a source-film action is incompatible with the target product, the shot plan and correct target-product use override that source action.';
const V1_TRANSLATE = 'Translate the source box and wallet handling into physically correct wristwatch handling: hold the watch by its bracelet links and place it on the left wrist.';
const V1_OLD_LOCK = 'TARGET-PRODUCT PROMOTION LOCK: the target product is the primary visual subject in every shot and remains clearly visible throughout the film, except for a brief physically motivated hand occlusion.';
const wrap = (core, action) => `[Core Task]\n${core}\n\n[Plot Summary]\n1. Shot 1 0.00-2.00 sec: ${action}; FRAMING/CAMERA: medium shot\n\n[Audio Style]\nnative lip-synced dialogue\n\n[Negative Prompts]\ninvented wearing action, skipped unboxing phase`;

test('lintSourceActionTopology：v1 类指令逐条 FAIL', () => {
  assert.match(lintSourceActionTopology(V1_OVERRIDE).join('\n'), /压过原片动作/);
  assert.match(lintSourceActionTopology(V1_TRANSLATE).join('\n'), /改写成目标商品用法/);
  assert.match(lintSourceActionTopology(V1_OLD_LOCK).join('\n'), /旧版宣传锁/);
  const removed = lintSourceActionTopology('Remove every source wallet, key ring, package, tissue and branded box.').join('\n');
  assert.match(removed, /删除交互必需的包装\/道具（package）/);
  assert.match(removed, /删除交互必需的包装\/道具（tissue）/);
  assert.match(lintSourceActionTopology('Exclude the entire right female panel, necklace, all boxes, paper and source branding.').join('\n'), /（all boxes）/);
  assert.doesNotMatch(lintSourceActionTopology(V1_TRANSLATE + '\n[Negative Prompts]\nremove every package and box').join('\n'), /（package）/);
});

test('lintSourceActionTopology：合法的替换/删除不误报', () => {
  assert.deepEqual(lintSourceActionTopology('Exclude the source presenter, black top, jeans, jewellery, protein bag, shaker, sachets, scoop, glass and every protein-powder action or result.'), []);
  assert.deepEqual(lintSourceActionTopology('Replace source-product-specific contents and branding, but retain neutral packaging, lids, tissue, trays and pillows. Remove the protein bag, shaker, sachets, scoop and drinking glass completely.'), []);
  assert.deepEqual(lintSourceActionTopology('Keep all background elements exactly as they appear in [Video 1]; remove only the old product identity, old product-specific contents and old branding, never the packaging or props needed for the visible action.'), []);
  assert.deepEqual(lintSourceActionTopology('Reference motion adoption EXCLUDES lips, tongue, jaw and all mouth articulation.'), []);
});

test('lintSourceActionTopology：镜头动作里的佩戴类动作须在源动作拓扑里有依据', () => {
  const unboxing = 'Explicit source action topology: S1 Seated man opens the rigid outer carton, parts tissue and grips the closed inner box. → S2 Same hands lift the inner box and open its lid to reveal fitted contents.. Required interaction props retained from the source action chain: cream outer carton.';
  const wear = 'From the same grip, the right hand guides the bracelet around the left wrist and closes the clasp continuously';
  assert.match(lintSourceActionTopology(wrap(unboxing, wear)).join('\n'), /Shot 1 动作含原片没有的「佩戴」类动作（显式源动作拓扑未声明）/);
  assert.deepEqual(lintSourceActionTopology(wrap(unboxing, 'reveal the rose-gold watch seated on a fitted pillow, never removing or wearing it')), []);
  assert.deepEqual(lintSourceActionTopology(wrap(unboxing, 'Tighter close-up tilts the same open box toward camera while fingertips trace the bezel')), []);
  const wearingRef = 'Explicit source action topology: S1 Man lifts the watch from the tray and puts the watch on his left wrist.. Required interaction props retained from the source action chain: cream tray.';
  assert.deepEqual(lintSourceActionTopology(wrap(wearingRef, 'he places the watch on his left wrist')), []);
  // 没有显式源动作拓扑（旧模板）时：只认「明确归属于原片」的佩戴描述，改写指令本身不算依据
  assert.match(lintSourceActionTopology(wrap(V1_TRANSLATE, wear)).join('\n'), /Shot 1 动作含原片没有的「佩戴」类动作（对原片的描述里无佩戴依据/);
  assert.deepEqual(lintSourceActionTopology(wrap('Keep from [Video 1]: the man puts on the necklace in the same bedroom', wear)), []);
});

test('lintSourceActionTopology：真实归档回归（腕表 v1 FAIL / v2 PASS）', async (t) => {
  const { readFile, access } = await import('node:fs/promises');
  const dir = new URL('../../../../krea2-edit/', import.meta.url);
  const read = async (name) => { const p = new URL(`${name}.mp4.reproduction/prompt.txt`, dir); try { await access(p); return readFile(p, 'utf8'); } catch { return null; } };
  const v1 = await read('clone-watch-man-v1'), v2 = await read('clone-watch-man-v2');
  if (!v1 || !v2) return t.skip('归档提示词不在本工作区（插件单独安装时）');
  const e1 = lintSourceActionTopology(v1), e2 = lintSourceActionTopology(v2);
  assert.ok(e1.some((e) => /删除交互必需的包装\/道具（package）/.test(e)), e1.join('\n'));
  assert.ok(e1.some((e) => /「佩戴」类动作/.test(e)), e1.join('\n'));
  assert.ok(e1.some((e) => /压过原片动作/.test(e)) && e1.some((e) => /改写成目标商品用法/.test(e)), e1.join('\n'));
  assert.deepEqual(e2, []);
});

test('pe 重整回灌：闸门要求的字面量缺任何一个都补回整条，补回后过闸', async () => {
  const { missingRealismClauses, HASSELBLAD_STYLE, LIGHT_REALISM } = await import('../replicate-live.mjs');
  const full = buildReplicateShotPrompt({ i: 1, t0: 0, t1: 3, line: '开箱。', language: 'zh', product: {}, presenter: '', requirements: '', outfit: '', framing: '' });
  assert.deepEqual(missingRealismClauses(full), []);
  // 模型保留了条款首句、改写了后面的字面量：只看首句的旧判定不触发，闸门却按字面量拦下整单
  const paraphrased = full
    .replace('SKIN MUST NOT BE OVER-SMOOTH OR OVER-BRIGHT — visible pores', 'SKIN LOOKS NATURAL — fine texture')
    .replace('no flood-filled bright ambient', 'no flat ambient');
  assert.ok(/Hasselblad medium-format/.test(paraphrased) && /OVER-BRIGHT/.test(paraphrased));
  assert.deepEqual(lintReplicatePrompt(paraphrased, { language: 'zh', dur: 3 }).filter((e) => /皮肤|环境光/.test(e)), ['缺皮肤不过滑不过亮条款', '缺环境光不过亮条款']);
  const miss = missingRealismClauses(paraphrased);
  assert.deepEqual(miss, [HASSELBLAD_STYLE, LIGHT_REALISM]);
  assert.deepEqual(lintReplicatePrompt(paraphrased.replace('[Plot Summary]', miss.join(' ') + '\n\n[Plot Summary]'), { language: 'zh', dur: 3 }), []);
});

test('手写提示词闸（replicatePrompt）：上限 10000，逐镜行的时间码、动作、机位逐镜校验', () => {
  const shots = [{ i: 1, t0: 0, t1: 3 }, { i: 2, t0: 3, t1: 5.4 }];
  const prompt = '[Core Task]\nx\n\n[Plot Summary]\n1. Shot 1 0.00-3.00 sec: ' + 'a'.repeat(60) + '; FRAMING/CAMERA: fixed medium shot, smiling into the lens. The presenter says at a natural pace: "Hello there."\n2. Shot 2 3.00-5.40 sec: ' + 'b'.repeat(60) + '; FRAMING/CAMERA: fixed close-up on hands. Continuation: Continue the same utterance started in Shot 1 without pausing or restarting.\n\n[Audio Style]\ny\n\n[Transitions & Cuts]\n\n[Negative Prompts]\nn';
  assert.deepEqual(writtenPromptErrors(prompt, shots), []);
  assert.deepEqual(writtenPromptRows(prompt, shots).map((r) => [r.i, r.t0, r.t1, r.action.length, r.framing]), [[1, 0, 3, 60, 'fixed medium shot, smiling into the lens.'], [2, 3, 5.4, 60, 'fixed close-up on hands.']]);
  assert.match(writtenPromptErrors(prompt + 'x'.repeat(10000), shots)[0], /手写提示词 \d+ 字符超过上限 10000：压缩场景\/材质\/排除清单的重复描述/);
  const missing = writtenPromptErrors(prompt.replace(/^2\. Shot 2[^\n]*\n/m, ''), shots).join('|');
  assert.match(missing, /^镜头2 缺逐镜行（应为 2\. Shot 2 3\.00-5\.40 sec: 动作; FRAMING\/CAMERA: 机位\. 台词）$/);
  const short = prompt.replace('a'.repeat(60), 'a'.repeat(59)).replace('fixed close-up on hands.', 'close-up.').replace('3.00-5.40 sec', '3.00-5.50 sec');
  const errs = writtenPromptErrors(short, shots);
  assert.match(errs.join('|'), /镜头1 动作描述仅 59 字符/);
  assert.match(errs.join('|'), /镜头2 缺 FRAMING\/CAMERA 机位描述/);
  assert.match(errs.join('|'), /镜头2 逐镜行起止时间 3-5\.5 与分镜边界 3\.00-5\.40 不一致/);
  const linted = lintSingleGenPrompt(prompt, { shots, language: 'en-US', written: true });
  assert.equal(linted.some((e) => /缺显式环境描述|缺显式动作描述|缺逐字台词/.test(e)), false, linted.join('|'));
});
