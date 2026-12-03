import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { preferenceDefaults } from '../preferences.mjs';

async function panel({ reject = false, writable = true, feed, feedError, detail, noSidebar = false } = {}) {
  let plugin, component, cursor = 0;
  const registeredSlots=[], rpcCalls=[], opened=[], tabTypes=[], hookStates=[], effects=[];
  const hooks = [], calls = [];
  const state = { status: 'ready', value: { ...preferenceDefaults }, writable, revision: 'rev-1' };
  const scope = {
    getSnapshot: () => state, subscribe: () => () => {},
    async mutate(ops, revision) {
      calls.push({ ops, revision });
      if (!reject) for (const op of ops) state.value[op.path[0]] = op.value;
    },
  };
  const react = {
    createElement: (tag, props, ...children) => typeof tag === 'function' ? tag(props) : ({ tag, props: props || {}, children: children.flat(Infinity) }),
    useSyncExternalStore: (subscribe, get) => { subscribe(() => {}); return get(); },
    useState(initial) { const index = cursor++; if (!(index in hooks)) hooks[index] = initial; return [hooks[index], next => { hooks[index] = typeof next === 'function' ? next(hooks[index]) : next; }]; },
    // Like the real hook, an effect re-runs only when a dependency changes; cleanups are kept but never invoked.
    useEffect(effect, deps) {
      const index = cursor++;
      if (deps && hookStates[index] && deps.every((value, i) => Object.is(value, hookStates[index][i]))) return;
      hookStates[index] = deps;
      effects.push(effect());
    },
    useRef(initial) { const index = cursor++; if (!(index in hooks)) hooks[index] = { current: initial }; return hooks[index]; },
  };
  vm.runInNewContext(await readFile(new URL('../client.js', import.meta.url), 'utf8'), {
    window: { __ModuleLoader__: { load({ id, factory }) { assert.equal(id, 'dsh-clipforge-commerce'); plugin = factory(name => { assert.equal(name, 'react'); return react; }); } } },
    fetch: async () => ({ ok: true, json: async () => ({ templates: [{ id: 't1', title: '项链开箱' }] }) }),
  });
  const components = new Map();
  const rpc = async (channel, endpoint, payload) => {
    rpcCalls.push({ channel, endpoint, payload });
    assert.equal(channel, '/api');
    if (feedError) throw new Error(feedError);
    return { ok: true, value: endpoint === 'clipforge-commerce/job' ? (typeof detail === 'function' ? detail(payload) : detail) : feed };
  };
  const ctx = { configForms: { get(id) { assert.equal(id, 'clipforge-commerce'); return scope; } },
    // A missing service leaves the injection dormant, as cordis does.
    inject(services, callback) { if (services.some(service => !ctx[service])) return () => {}; return callback(ctx); },
    effect(effect) { return effect(); }, layout: { selectPanel() {} },
    ...(noSidebar ? {} : {
      sidebarRightTabs: { register(definition) { tabTypes.push(definition); return () => {}; } },
      sidebarRight: { openTab(kind, options) { opened.push({ kind, options }); } },
    }),
    ...(feed === undefined && !feedError ? {} : { connection: { rpc: { call: rpc } } }), slots: {
      inject(_name, callback) { return callback(); },
      register(options, render) {
        registeredSlots.push(options.key ? `${options.name}[${options.key}]` : options.name);
        components.set(`${options.name}[${options.key ?? ''}]`, render);
        if (options.name === 'main') component = render;
        return () => {};
      },
    } };
  plugin.apply(ctx);
  const render = (which = 'main[clipforge-commerce]') => { cursor = 0; return components.get(which)(); };
  const draw = (which, props) => { cursor = 0; return components.get(which)(props); };
  const nodes = (tree, tag) => [tree, ...tree.children.filter(c => c && typeof c === 'object').flatMap(c => nodes(c, tag))].filter(n => n.tag === tag);
  const control = (tree, tag, name) => {
    const node = nodes(tree, tag).find(item => item.props['aria-label'] === name);
    assert.ok(node, name);
    return node;
  };
  return { render, draw, nodes, control, calls, state, registeredSlots, rpcCalls, opened, tabTypes, components };
}
const PROGRESS_TAB = 'sidebar.right.pane.tab[dsh-clipforge-commerce/progress]';
const settled = () => new Promise(resolve => setTimeout(resolve, 20));
const progressFixture = now => ({
  total: 2, truncated: false, jobs: [
    { jobId: 'job-1', status: 'awaiting_approval', stage: 'prompt_gate', adMode: 'commerce', durationSec: 20, title: '保温杯', createdAt: now - 300000, updatedAt: now, delivered: false, qualityStage: '', qualityIssues: 0, error: '', usage: { modelCalls: 1, imageSubmissions: 0, videoSubmissions: 0 },
      operations: [{ stage: 'ingest', status: 'completed', startedAt: new Date(now - 280000).toISOString(), finishedAt: new Date(now - 270000).toISOString() }, { stage: 'ugc_plan', status: 'completed', startedAt: new Date(now - 200000).toISOString(), finishedAt: new Date(now - 150000).toISOString() }, { stage: 'prompt_gate', status: 'completed', startedAt: new Date(now - 100000).toISOString(), finishedAt: new Date(now - 99000).toISOString() }],
      pendingApproval: { id: 'appr-1', kind: 'video', model: 'wan3.0-video', purpose: '生成广告片', requests: 1, billedSeconds: 20, estimatedCost: null }, approvalRemaining: 1 },
    { jobId: 'job-2', status: 'done', stage: 'finished', adMode: 'fashion', durationSec: 10, title: '项链', createdAt: now - 86400000, updatedAt: now - 80000000, delivered: true, qualityStage: 'finished', qualityIssues: 0, error: '', usage: { modelCalls: 0, imageSubmissions: 0, videoSubmissions: 1 }, operations: [{ stage: 'ingest', status: 'completed' }, { stage: 'deliver_video', status: 'completed' }] },
  ],
});
const progressDetail = () => ({
  jobId: 'job-1', status: 'awaiting_approval', stage: 'prompt_gate', adMode: 'commerce', error: '', promptGate: { status: 'passed', source: 'wan3-pe', at: '2026-12-03T00:00:00.000Z' },
  product: { title: '保温杯', description: '316 不锈钢真空保温杯' },
  images: [{ id: 1, referenceRole: 'presenter-product', description: '手持保温杯', qualityVerified: true, url: 'data:image/jpeg;base64,AAA' }, { id: 2, referenceRole: 'product-detail', description: '杯口细节', qualityVerified: true, url: 'data:image/jpeg;base64,BBB' }],
  bindings: { presenterReferenceId: 1, productReferenceId: 2 },
  plan: { presenter: '年轻女性', voice: '自然', environment: '明亮厨房', overview: '', scenes: [{ start: 0, end: 8, framing: '中景', action: '举起保温杯', dialogue: '早上装的热水，现在还是烫的。', referenceIds: [1, 2] }] },
  prompts: { final: '[主体] 女性手持保温杯……', source: 'wan3-pe', native: '[主体] 原始稿' },
  approval: { pending: { id: 'appr-1', kind: 'video', model: 'wan3.0-video', purpose: '生成广告片', requests: 1, billedSeconds: 20, estimatedCost: null }, remaining: 1 },
  video: { model: 'wan3.0-video', resolution: '720P', audioEnabled: true, taskId: '', submittedAt: null, submissionUncertain: false, pollingSince: null },
  quality: { status: '', issues: [], dialogue: { pass: null, recall: null, precision: null, errors: [] }, technical: { duration: null, width: null, height: null, nativeAudio: null }, subtitlesBurned: false, warnings: [] },
  replicate: null, delivery: { qualityStage: '', artifact: null, finishedAt: null },
});

test('the progress tab registers as a DSH right-sidebar page type with body, chip and guide entry', async () => {
  const { registeredSlots, tabTypes } = await panel();
  assert.equal(tabTypes.length, 1);
  assert.equal(tabTypes[0].kind, 'clipforge-commerce-progress');
  assert.equal(tabTypes[0].id, 'dsh-clipforge-commerce/progress');
  assert.equal(tabTypes[0].title(), '制作进度');
  assert.equal(typeof tabTypes[0].guide[0].icon, 'function');
  assert.ok(registeredSlots.includes(PROGRESS_TAB));
  assert.ok(registeredSlots.includes('sidebar.right.pane.tab.title[dsh-clipforge-commerce/progress]'));
  for (const tool of ['create', 'resume', 'status']) assert.ok(registeredSlots.includes(`tool.call.toolview[clipforge_commerce_${tool}]`), tool);
  assert.equal(registeredSlots.filter(name => name.startsWith('main[')).length, 1, 'the settings page stays the only main slot');
});

test('commerce tool cards show the live stage and open the progress tab; only create and resume open it by themselves', async () => {
  const { draw, opened, rpcCalls } = await panel({ feed: progressFixture(Date.now()) });
  const render = (tool) => { const card = draw(`tool.call.toolview[clipforge_commerce_${tool}]`, { toolName: `clipforge_commerce_${tool}`, callId: 'c1' }); return { text: JSON.stringify(card), button: card.children.at(-1) }; };
  let card = render('create');
  assert.equal(JSON.stringify(opened), '[{"kind":"clipforge-commerce-progress","options":{"revealIfOpened":true}}]');
  assert.deepEqual(rpcCalls, [{ channel: '/api', endpoint: 'clipforge-commerce/jobs', payload: null }]);
  await settled();
  card = render('create');
  assert.match(card.text, /保温杯 · 等待确认费用/);
  card.button.props.onClick();
  assert.equal(opened.length, 2);
  const before = opened.length;
  render('status');
  assert.equal(opened.length, before, 'a status query never forces the sidebar open');
  assert.match(render('status').text, /保温杯 · 等待确认费用/);
});

test('pipeline nodes follow recorded operations, the approval row lights up pending fee facts, and no key leaks', async () => {
  const { render, nodes, control, rpcCalls } = await panel({ feed: progressFixture(Date.now()), detail: progressDetail() });
  render(PROGRESS_TAB); await settled();
  let tree = render(PROGRESS_TAB); await settled(); tree = render(PROGRESS_TAB);
  const rows = nodes(tree, 'li').filter(node => node.children[0]?.props.className === 'cfp-node');
  assert.deepEqual(rows.map(row => row.children[0].props['data-state']), ['done', 'waiting', 'done', 'done', 'active', 'waiting', 'waiting', 'waiting']);
  assert.deepEqual(rows.map(row => row.children[0].props['aria-label']), ['商品解析：已完成', '参考图：未开始', '脚本台词：已完成', '闸门：已完成', '审批：进行中', '视频生成：未开始', '质检：未开始', '交付：未开始']);
  assert.equal(rows[4].children[0].props['aria-current'], 'step', 'the active node is selected by default');
  const detail = nodes(tree, 'section')[0];
  assert.deepEqual(rpcCalls.map(call => call.endpoint).slice(-2), ['clipforge-commerce/jobs', 'clipforge-commerce/job']);
  assert.equal(JSON.stringify(rpcCalls.at(-1).payload), '{"jobId":"job-1"}');
  const text = JSON.stringify(detail);
  assert.match(text, /wan3\.0-video/); assert.match(text, /生成广告片/); assert.match(text, /1 次/); assert.match(text, /20 秒/); assert.match(text, /供应商未提供/);
  assert.match(text, /本面板只读/);
  assert.doesNotMatch(text, /appr-1/, 'the approval id stays in the conversation, not in the panel');
  rows[1].children[0].props.onClick(); tree = render(PROGRESS_TAB);
  assert.equal(nodes(tree, 'section')[0].props['aria-label'], '参考图详情');
  assert.deepEqual(nodes(tree, 'section')[0].children[0].children.map(item => item.children[0].children[0].props.src), ['data:image/jpeg;base64,AAA', 'data:image/jpeg;base64,BBB']);
  assert.match(JSON.stringify(nodes(tree, 'section')[0].children[1]), /人物参考/);
  assert.equal(nodes(tree, 'button').some(node => node.children[0] === '查看将提交的提示词 →'), false);
});

test('the script and gate nodes expose the prompt that will be submitted, with the pre-optimization draft folded away', async () => {
  const { render, nodes } = await panel({ feed: progressFixture(Date.now()), detail: progressDetail() });
  render(PROGRESS_TAB); await settled(); render(PROGRESS_TAB); await settled();
  nodes(render(PROGRESS_TAB), 'li').filter(node => node.children[0]?.props.className === 'cfp-node')[2].children[0].props.onClick();
  let tree = render(PROGRESS_TAB);
  let section = nodes(tree, 'section')[0];
  assert.equal(section.props['aria-label'], '脚本台词详情');
  const text = JSON.stringify(section);
  assert.match(text, /镜 1 · 0–8 秒/); assert.match(text, /中景/); assert.match(text, /早上装的热水，现在还是烫的。/); assert.match(text, /\[Image 1\]/);
  assert.doesNotMatch(text, /原始稿/, 'the script node shows the plan, not the prompt');
  nodes(tree, 'button').find(node => node.children[0] === '查看将提交的提示词 →').props.onClick();
  tree = render(PROGRESS_TAB); section = nodes(tree, 'section')[0];
  assert.equal(section.props['aria-label'], '闸门详情');
  assert.match(JSON.stringify(section), /已通过 · wan3-pe 优化稿/);
  const prompt = nodes(section, 'pre')[0];
  assert.equal(prompt.children[0], '[主体] 女性手持保温杯……');
  assert.equal(nodes(section, 'details')[0].children[1].children[0], '[主体] 原始稿');
});

test('a finished job marks the path done or skipped and a failed step turns its node red with the error', async () => {
  const now = Date.now();
  const feed = progressFixture(now);
  feed.jobs = [{ ...feed.jobs[1], status: 'failed', stage: 'ugc_plan', delivered: false, error: '脚本模型超时', operations: [{ stage: 'ingest', status: 'completed' }, { stage: 'ugc_plan', status: 'failed_or_unknown' }] }];
  const { render, nodes } = await panel({ feed, detail: { ...progressDetail(), status: 'failed', approval: { pending: null, remaining: null } } });
  render(PROGRESS_TAB); await settled(); await settled();
  const tree = render(PROGRESS_TAB);
  const rows = nodes(tree, 'li').filter(node => node.children[0]?.props.className === 'cfp-node');
  assert.deepEqual(rows.map(row => row.children[0].props['data-state']), ['done', 'waiting', 'failed', 'waiting', 'waiting', 'waiting', 'waiting', 'waiting']);
  assert.equal(rows[2].children[0].props['aria-current'], 'step');
  assert.match(JSON.stringify(tree), /脚本模型超时/);
  assert.equal(nodes(tree, 'section')[0].props['aria-label'], '脚本台词详情');
});

test('the video node reports the submitted task id and wait time instead of an estimated progress', async () => {
  const now = Date.now();
  const detail = progressDetail();
  Object.assign(detail.video, { taskId: 'task-99', submittedAt: new Date(now - 185000).toISOString(), pollingSince: new Date(now - 180000).toISOString() });
  const { render, nodes } = await panel({ feed: progressFixture(now), detail });
  render(PROGRESS_TAB); await settled(); render(PROGRESS_TAB); await settled();
  nodes(render(PROGRESS_TAB), 'li').filter(node => node.children[0]?.props.className === 'cfp-node')[5].children[0].props.onClick();
  const text = JSON.stringify(nodes(render(PROGRESS_TAB), 'section')[0]);
  assert.match(text, /task-99/); assert.match(text, /已提交，等待 \d+ 分钟/); assert.match(text, /720P/); assert.match(text, /原生口型/);
  assert.match(text, /不显示估算进度/);
});

test('the progress tab explains an unreadable feed instead of inventing progress', async () => {
  const { render } = await panel({ feedError: '当前 Harness 连接不支持读取任务记录' });
  render(PROGRESS_TAB); await settled();
  assert.match(JSON.stringify(render(PROGRESS_TAB)), /无法读取任务记录：当前 Harness 连接不支持读取任务记录/);
});

test('without the right-sidebar service the tool cards still register and the open button is a no-op', async () => {
  const { registeredSlots, draw } = await panel({ noSidebar: true, feed: progressFixture(Date.now()) });
  assert.equal(registeredSlots.includes(PROGRESS_TAB), false);
  assert.ok(registeredSlots.includes('tool.call.toolview[clipforge_commerce_create]'));
  const card = () => draw('tool.call.toolview[clipforge_commerce_create]', { toolName: 'clipforge_commerce_create', callId: 'c1' });
  card(); await settled();
  assert.match(JSON.stringify(card()), /保温杯 · 等待确认费用/);
  assert.doesNotThrow(() => card().children.at(-1).props.onClick());
});
test('plugin manager remains a single native row with only its enable switch',async()=>{
 const {registeredSlots}=await panel();
 assert.ok(registeredSlots.includes('main[clipforge-commerce]'));
 assert.ok(registeredSlots.includes('sidebar.panellist'));
 for(const forbidden of ['plugins.item','settings.section','plugins.detail.actions'])assert.ok(!registeredSlots.includes(forbidden),forbidden);
});
test('Harness panel saves typed select values atomically with a revision fence', async () => {
 const { render, nodes, control, calls, state } = await panel();
 let tree = render();
 assert.equal(nodes(tree, 'select').length, 10);
 assert.equal(control(tree,'select','主播参考图').props.value,'single');
 control(tree, 'select', '广告语言').props.onChange({ target: { value: 'zh-CN' } });
 tree = render(); control(tree, 'select', '广告时长').props.onChange({ target: { value: '20' } });
 tree = render(); control(tree, 'button', '成片字幕').props.onClick();
 await nodes(render(), 'form')[0].props.onSubmit({ preventDefault() {} });
 assert.equal(calls.length, 1); assert.equal(calls[0].revision, 'rev-1');
 assert.equal(state.value.durationSec, 20); assert.equal(state.value.subtitles, false); assert.equal(state.value.language, 'zh-CN');
 assert.match(JSON.stringify(render()), /已保存/);
});
test('panel never reports a rejected or conflicting save as successful', async () => {
 const { render, nodes, control } = await panel({ reject: true });
 control(render(), 'select', '广告语言').props.onChange({ target: { value: 'en-US' } });
 await nodes(render(), 'form')[0].props.onSubmit({ preventDefault() {} });
 assert.match(JSON.stringify(render()), /保存未成功/);
});
test('read-only Harness connections cannot edit panel controls', async () => {
 const { render, nodes } = await panel({ writable: false });
 assert.equal(nodes(render(), 'fieldset')[0].props.disabled, true);
});

test('every catalog language is selectable, persisted and displayed as the translation target', async () => {
 const catalog = JSON.parse(await readFile(new URL('../languages.json', import.meta.url), 'utf8'));
 const { render, nodes, control, state } = await panel();
 const choices = control(render(), 'select', '广告语言').children;
 assert.deepEqual(Array.from(choices, option => option.props.value), catalog.map(item => item.locale));
 for (const item of catalog) {
   control(render(), 'select', '广告语言').props.onChange({ target: { value: item.locale } });
   await nodes(render(), 'form')[0].props.onSubmit({ preventDefault() {} });
   assert.equal(state.value.language, item.locale);
   const target = nodes(render(), 'span').find(node => node.children[0] === '目标语言：');
   assert.equal(target.children[1], item.label);
 }
});

test('fashion selection atomically saves mode, short runtime and clean-frame defaults', async () => {
 const {render,nodes,control,state}=await panel();
 control(render(),'select','广告模式').props.onChange({target:{value:'fashion'}});
 await nodes(render(),'form')[0].props.onSubmit({preventDefault(){}});
 assert.equal(state.value.adMode,'fashion');assert.equal(state.value.subtitles,false);assert.equal(state.value.durationSec,15);
 assert.match(JSON.stringify(render()),/时尚 · 趣味/);
});

test('replicate mode exposes its workflow rows and reference link', async () => {
 const {render,nodes,control,state}=await panel();
 assert.equal(nodes(render(),'select').length,10);
 assert.ok(!nodes(render(),'select').some(node=>node.props['aria-label']==='复刻工作流'));
 assert.equal(control(render(),'button','成片字幕').props['aria-checked'],true);
 control(render(),'select','广告模式').props.onChange({target:{value:'replicate'}});
 let tree=render();
 assert.equal(nodes(tree,'select').length,11);
 assert.equal(control(tree,'select','广告时长').props.value,'30');
 control(tree,'select','复刻工作流').props.onChange({target:{value:'reference_video'}});
 nodes(tree,'input').find(node=>node.props.id==='cf-replicateReferenceVideo').props.onChange({target:{value:'https://example.com/viral.mp4'}});
 await nodes(render(),'form')[0].props.onSubmit({preventDefault(){}});
 assert.equal(state.value.adMode,'replicate');assert.equal(state.value.replicateMode,'reference_video');assert.equal(state.value.replicateReferenceVideo,'https://example.com/viral.mp4');
 control(render(),'button','成片字幕').props.onClick();
 nodes(render(),'button').find(node=>node.props['aria-label']==='选择爆款模板').props.onClick();
 assert.ok(JSON.stringify(render()).includes('cf-tpl'));
 await nodes(render(),'form')[0].props.onSubmit({preventDefault(){}});
 assert.equal(state.value.subtitles,false);
});

test('switch rows persist on/off values and refinement saves explicit on', async () => {
 const {render,nodes,control,state}=await panel();
 assert.equal(control(render(),'button','参考图精修').props['aria-checked'],false);
 for (const name of ['参考图精修','视频模型调用']) control(render(),'button',name).props.onClick();
 control(render(),'button','成片字幕').props.onClick();
 await nodes(render(),'form')[0].props.onSubmit({preventDefault(){}});
 assert.equal(state.value.referenceSetMode,'on');assert.equal(state.value.videoGenerationEnabled,true);assert.equal(state.value.subtitles,false);
 assert.equal(control(render(),'button','提示词优化').props['aria-checked'],true);
});

test('config controls link labels and descriptions and retain full option titles',async()=>{
 const {render,nodes}=await panel();
 const tree=render();
 for(const field of nodes(tree,'select')){
   assert.ok(field.props.id);
   assert.ok(field.props.title);
   assert.ok(nodes(tree,'label').some(label=>label.props.htmlFor===field.props.id));
   assert.ok(nodes(tree,'small').some(help=>help.props.id===field.props['aria-describedby']));
 }
 for(const field of nodes(tree,'button').filter(node=>node.props.role==='switch')){
   assert.ok(nodes(tree,'label').some(label=>label.props.htmlFor===field.props.id));
   assert.ok(nodes(tree,'small').some(help=>help.props.id===field.props['aria-describedby']));
 }
});

test('collapsed text editors retain values and reset discards only unsaved edits',async()=>{
 const {render,nodes,control,state}=await panel();
 const summaries=nodes(render(),'summary');
 assert.equal(summaries.length,2);
 assert.ok(summaries.some(node=>node.props['aria-label']==='编辑主播与场景'));
 const input=nodes(render(),'textarea').find(node=>node.props.id==='cf-presenter');
 input.props.onChange({target:{value:'窗边人物，黑色外套'}});
 assert.match(JSON.stringify(nodes(render(),'summary')),/黑色外套/);
 await nodes(render(),'form')[0].props.onSubmit({preventDefault(){}});
 nodes(render(),'textarea').find(node=>node.props.id==='cf-presenter').props.onChange({target:{value:'未保存文本'}});
 control(render(),'button','重新载入设置').props.onClick();
 assert.equal(nodes(render(),'textarea').find(node=>node.props.id==='cf-presenter').props.value,state.value.presenter);
 assert.equal(state.value.presenter,'窗边人物，黑色外套');
 assert.equal(control(render(),'button','保存设置').props.disabled,true);
});

test('creative controls persist and model connection fields stay out of the panel',async()=>{
 const {render,nodes,control,state}=await panel();
 for (const [name,value] of [['广告语言','en-US'],['主播性别','male'],['广告时长','18'],['视频分辨率','1080P'],['生成模式','generate'],['图片文字翻译','off']]){control(render(),'select',name).props.onChange({target:{value}});}
 control(render(),'button','成片字幕').props.onClick();
 for (const name of ['视频模型调用','参考图精修']) control(render(),'button',name).props.onClick();
 const setText=(key,value)=>{const field=nodes(render(),'input').concat(nodes(render(),'textarea')).find(n=>n.props.id==='cf-'+key);assert.ok(field,key);field.props.onChange({target:{value}});};
 for (const [key,value] of [['voice','低沉自然男声'],['presenter','成年男性，石墙前'],['requirements','展示真实材质']])setText(key,value);
 await nodes(render(),'form')[0].props.onSubmit({preventDefault(){}});
 for (const [key,value] of Object.entries({language:'en-US',presenterGender:'male',durationSec:18,subtitles:false,generationMode:'generate',videoGenerationEnabled:true,referenceSetMode:'on',imageTranslationMode:'off',videoResolution:'1080P',voice:'低沉自然男声',presenter:'成年男性，石墙前',requirements:'展示真实材质'}))assert.equal(state.value[key],value,key);
 const labels=nodes(render(),'label').map(node=>node.children[0]);for(const forbidden of ['脚本模型 API 地址','脚本模型名称','本机密钥文件路径','通用运行参数 JSON（毫秒）'])assert.ok(!labels.includes(forbidden),forbidden);
});

test('ad duration options stay inside each mode validation range',async()=>{
 const {render,control}=await panel();
 const options=()=>control(render(),'select','广告时长').children.map(option=>Number(option.props.value));
 assert.equal(Math.min(...options()),15);assert.equal(Math.max(...options()),30);
 control(render(),'select','广告模式').props.onChange({target:{value:'fashion'}});
 assert.equal(Math.min(...options()),6);assert.equal(Math.max(...options()),30);
 control(render(),'select','广告模式').props.onChange({target:{value:'replicate'}});
 assert.equal(Math.min(...options()),6);assert.equal(Math.max(...options()),120);
});

test('replicate mode locks subtitles off and cannot save an ineffective caption flag',async()=>{
 const {render,nodes,control,state}=await panel();
 control(render(),'select','广告模式').props.onChange({target:{value:'replicate'}});
 const toggle=control(render(),'button','成片字幕');
 assert.equal(toggle.props.disabled,true);
 assert.equal(toggle.props['aria-checked'],false);
 toggle.props.onClick();
 await nodes(render(),'form')[0].props.onSubmit({preventDefault(){}});
 assert.equal(state.value.subtitles,false);
 assert.match(JSON.stringify(render()),/复刻模式固定关闭/);
});

test('replicate mode disables controls that do not participate in the flow',async()=>{
 const {render,nodes,control}=await panel();
 control(render(),'select','广告模式').props.onChange({target:{value:'replicate'}});
 for(const name of ['主播性别','广告时长','精修返修次数','图片文字翻译','翻译服务地域'])assert.equal(control(render(),'select',name).props.disabled,true,name);
 assert.notEqual(control(render(),'select','视频分辨率').props.disabled,true);
 for(const name of ['成片字幕','参考图精修'])assert.equal(control(render(),'button',name).props.disabled,true,name);
 for(const id of ['cf-voice','cf-presenter'])assert.equal(nodes(render(),'input').concat(nodes(render(),'textarea')).find(n=>n.props.id===id).props.disabled,true,id);
 for(const name of ['广告语言','复刻工作流','生成模式'])assert.notEqual(control(render(),'select',name).props.disabled,true,name);
 for(const name of ['视频模型调用','提示词优化'])assert.notEqual(control(render(),'button',name).props.disabled,true,name);
 assert.notEqual(nodes(render(),'textarea').find(n=>n.props.id==='cf-requirements').props.disabled,true);
 assert.match(JSON.stringify(render()),/复刻模式：时长跟随参考片/);
});

test('panel save always persists the current refinement switch (default off)',async()=>{
 const {render,nodes,control,state}=await panel();
 control(render(),'select','广告语言').props.onChange({target:{value:'en-US'}});
 await nodes(render(),'form')[0].props.onSubmit({preventDefault(){}});
 assert.equal(state.value.referenceSetMode,'off');
 control(render(),'button','参考图精修').props.onClick();
 await nodes(render(),'form')[0].props.onSubmit({preventDefault(){}});
 assert.equal(state.value.referenceSetMode,'on');
});

const text = node => JSON.stringify(node);
function stat(tree, label) {
  const find = node => node.tag === 'section' && node.props['aria-label'] === label ? node : (node.children || []).filter(child => child && typeof child === 'object').map(find).find(Boolean);
  return find(tree);
}
const DAY = 86400000;
function feedFixture(now) {
  const job = (jobId, extra) => ({ status: 'done', stage: 'finished', adMode: 'commerce', language: 'zh-CN', durationSec: 15, title: jobId, createdAt: now, updatedAt: now, elapsedSec: 60, delivered: true, qualityStage: 'finished', qualityIssues: 0, error: '', videoModel: '', usage: { modelCalls: 0, imageSubmissions: 0, videoSubmissions: 0 }, ...extra });
  return { total: 4, truncated: false, jobs: [
    job('running-job-1', { status: 'running', stage: 'ugc_plan', adMode: 'replicate', durationSec: 6, delivered: false, qualityStage: '', updatedAt: now - 1000 }),
    job('done-clean-2', { adMode: 'replicate', durationSec: 6, createdAt: now - DAY, usage: { modelCalls: 2, imageSubmissions: 0, videoSubmissions: 1 } }),
    job('failed-job-3', { status: 'failed', stage: 'replicate_video', delivered: false, qualityStage: '', createdAt: now - 2000, error: 'replicate_video: upstream HTTP 502', usage: { modelCalls: 1, imageSubmissions: 2, videoSubmissions: 0 } }),
    job('done-issues-4', { stage: 'finished_with_issues', adMode: 'fashion', qualityStage: 'finished_with_issues', qualityIssues: 2, createdAt: now - 40 * DAY, updatedAt: now - 40 * DAY }),
  ] };
}

test('dashboard renders real job records from the Harness connection instead of placeholders', async () => {
  const feed = feedFixture(Date.now());
  const { render, nodes, rpcCalls } = await panel({ feed });
  let tree = render();
  assert.match(text(tree), /正在读取任务记录/);
  await settled(); tree = render();
  assert.deepEqual(rpcCalls, [{ channel: '/api', endpoint: 'clipforge-commerce/jobs', payload: null }]);
  const value = label => nodes(stat(tree, label), 'div').find(node => node.props.className === 'cf-stat-value').children[0];
  const note = label => nodes(stat(tree, label), 'div').find(node => node.props.className === 'cf-stat-note').children[0];
  assert.equal(value('成片产出'), '2'); assert.equal(note('成片产出'), '4 个任务 · 成片率 50%');
  assert.equal(value('生成用量'), '6'); assert.equal(note('生成用量'), '视频 1 · 图片 2 · 脚本审核 3 次');
  assert.equal(value('质检表现'), '1/2'); assert.equal(note('质检表现'), '1 个成片带有质检问题');
  const columns = nodes(tree, 'div').filter(node => node.props.className === 'cf-col');
  assert.equal(columns.length, 14);
  assert.equal(columns[13].children[0].children.length, 2);
  assert.equal(columns[12].children[0].children.length, 1);
  assert.equal(columns[0].children[0].children.length, 1, 'a task older than the window is not charted');
  assert.ok(columns.slice(0, 12).every(column => column.children[0].children.length === 1), 'days without tasks draw a baseline only');
  const jobs = nodes(tree, 'ul').find(node => node.props.className === 'cf-jobs').children;
  assert.deepEqual(jobs.map(job => job.children[1].children[0].children[0]), ['running-job-1', 'done-clean-2', 'failed-job-3', 'done-issues-4']);
  assert.deepEqual(jobs.map(job => job.children[2].children[0]), ['进行中', '已完成', '失败', '已完成']);
  assert.equal(jobs[2].children[1].children[2].children[0], 'replicate_video: upstream HTTP 502');
  assert.match(jobs[0].children[1].children[1].children[0], /^复刻爆款 · 6 秒 · \d\d-\d\d \d\d:\d\d$/);
  assert.ok(nodes(tree, 'span').some(node => node.props.className === 'cf-feed-state' && /4 个任务 · 更新于 \d\d:\d\d:\d\d/.test(node.children[0])));
  assert.equal(rpcCalls.length, 1, 'a running job keeps the feed polling');
});

test('dashboard explains an unreadable or empty task feed instead of inventing numbers', async () => {
  for (const options of [{ feedError: '当前 Harness 连接不支持读取任务记录' }, {}]) {
    const { render, nodes } = await panel(options);
    render(); await settled();
    const tree = render();
    assert.match(text(tree), /无法读取任务记录/);
    assert.equal(nodes(tree, 'div').filter(node => node.props.className === 'cf-chart').length, 0);
    assert.ok(nodes(tree, 'span').some(node => node.props.className === 'cf-feed-state' && node.children[0] === '读取失败'));
    assert.ok(nodes(tree, 'div').filter(node => node.props.className === 'cf-stat-value').every(node => node.children[0] === '—'));
  }
  const { render, nodes } = await panel({ feed: { jobs: [], total: 0, truncated: false } });
  render(); await settled();
  const tree = render();
  assert.match(text(tree), /暂无任务数据/); assert.match(text(tree), /暂无任务记录/);
  assert.equal(nodes(tree, 'div').filter(node => node.props.className === 'cf-chart').length, 0);
});
