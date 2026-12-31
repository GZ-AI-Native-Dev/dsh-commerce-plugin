import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { preferenceDefaults } from '../preferences.mjs';

async function panel({ reject = false, writable = true, feed, feedError, detail, noSidebar = false, rpcImpl, locale, dom } = {}) {
  let plugin, component;
  const registeredSlots=[], slotOptions=[], rpcCalls=[], opened=[], tabTypes=[], effects=[];
  const calls = [], timers = [], intervals = [], windowEvents = new Map(), documentEvents = new Map();
  const state = { status: 'ready', value: { ...preferenceDefaults }, writable, revision: 'rev-1' };
  const scope = {
    getSnapshot: () => state, subscribe: () => () => {},
    async mutate(ops, revision) {
      calls.push({ ops, revision });
      if (!reject) for (const op of ops) state.value[op.path[0]] = op.value;
    },
  };
  // Hooks belong to one component: each function tag keeps its own frame by position, as separate component instances do.
  const frame = () => ({ hooks: [], states: [], cursor: 0, at: 0, kids: [] });
  let current = frame();
  const react = {
    createElement: (tag, props, ...children) => {
      if (typeof tag !== 'function') return { tag, props: props || {}, children: children.flat(Infinity) };
      const parent = current, own = parent.kids[parent.at] ?? (parent.kids[parent.at] = frame());
      parent.at++;
      return withFrame(own, () => tag(props));
    },
    useSyncExternalStore: (subscribe, get) => { subscribe(() => {}); return get(); },
    useState(initial) {
      const f = current, index = f.cursor++;
      if (!(index in f.hooks)) f.hooks[index] = typeof initial === 'function' ? initial() : initial;
      return [f.hooks[index], next => { f.hooks[index] = typeof next === 'function' ? next(f.hooks[index]) : next; }];
    },
    // Like the real hook, an effect re-runs only when a dependency changes; cleanups are kept but never invoked.
    useEffect(effect, deps) {
      const f = current, index = f.cursor++;
      if (deps && f.states[index] && deps.every((value, i) => Object.is(value, f.states[index][i]))) return;
      f.states[index] = deps;
      effects.push(effect());
    },
    useRef(initial) { const f = current, index = f.cursor++; if (!(index in f.hooks)) f.hooks[index] = { current: initial }; return f.hooks[index]; },
  };
  function withFrame(own, render) { const outer = current; own.cursor = 0; own.at = 0; current = own; try { return render(); } finally { current = outer; } }
  vm.runInNewContext(await readFile(new URL('../client.js', import.meta.url), 'utf8'), {
    window: { __ModuleLoader__: { load({ id, factory }) { assert.equal(id, 'dsh-xdesign-commerce'); plugin = factory(name => { assert.equal(name, 'react'); return react; }); } }, addEventListener: (type, fn) => windowEvents.set(type, fn), removeEventListener: (type, fn) => { if (windowEvents.get(type) === fn) windowEvents.delete(type); } },
    document: dom ?? { addEventListener: (type, fn) => documentEvents.set(type, fn), removeEventListener: (type, fn) => { if (documentEvents.get(type) === fn) documentEvents.delete(type); } },
    fetch: async () => ({ ok: true, json: async () => ({ templates: [{ id: 't1', title: '项链开箱' }] }) }),
    AbortController, URL, Blob, atob,
    // Manual timers: a test fires the poll and timeout callbacks itself instead of waiting real seconds.
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeout: id => { if (timers[id - 1]) timers[id - 1].fn = null; },
    setInterval: (fn, ms) => { intervals.push({ fn, ms }); return intervals.length; },
    clearInterval: id => { if (intervals[id - 1]) intervals[id - 1].fn = null; },
  });
  const components = new Map();
  const rpc = async (channel, endpoint, payload, signal) => {
    assert.ok(signal === undefined || signal instanceof AbortSignal, 'only a real AbortSignal may reach the host rpc (a string there breaks fetch)');
    rpcCalls.push({ channel, endpoint, payload });
    assert.equal(channel, '/api');
    if (rpcImpl) return rpcImpl({ channel, endpoint, payload, signal, call: rpcCalls.length });
    if (feedError) throw new Error(feedError);
    return { ok: true, value: endpoint === 'xdesign-commerce/job' ? (typeof detail === 'function' ? detail(payload) : detail) : feed };
  };
  const ctx = { configForms: { get(id) { assert.equal(id, 'xdesign-commerce'); return scope; } },
    // A missing service leaves the injection dormant, as cordis does.
    inject(services, callback) { if (services.some(service => !ctx[service])) return () => {}; return callback(ctx); },
    effect(effect) { return effect(); }, layout: { selectPanel() {} },
    ...(noSidebar ? {} : {
      sidebarRightTabs: { register(definition) { tabTypes.push(definition); return () => {}; } },
      sidebarRight: { openTab(kind, options) { opened.push({ kind, options }); } },
    }),
    ...(feed === undefined && !feedError ? {} : { connection: { rpc: { call: rpc } } }),
    ...(locale ? { locale: { getSnapshot: () => ({ active: locale }), subscribe: () => () => {} } } : {}),
    slots: {
      inject(_name, callback) { return callback(); },
      register(options, render) {
        slotOptions.push(options);
        // The host tells list entries apart by id.
        registeredSlots.push(options.id ? `${options.name}[${options.id}]` : options.key ? `${options.name}[${options.key}]` : options.name);
        components.set(`${options.name}[${options.id ?? options.key ?? ''}]`, render);
        if (options.name === 'main') component = render;
        return () => {};
      },
    } };
  plugin.apply(ctx);
  // A root keeps its frame from one render to the next, so its state survives like a mounted component's.
  const roots = new Map();
  const rootFrame = which => roots.get(which) ?? (roots.set(which, frame()), roots.get(which));
  const render = (which = 'main[xdesign-commerce]') => withFrame(rootFrame(which), () => components.get(which)());
  const draw = (which, props) => withFrame(rootFrame(which), () => components.get(which)(props));
  const nodes = (tree, tag) => [tree, ...tree.children.filter(c => c && typeof c === 'object').flatMap(c => nodes(c, tag))].filter(n => n.tag === tag);
  const control = (tree, tag, name) => {
    const node = nodes(tree, tag).find(item => item.props['aria-label'] === name);
    assert.ok(node, name);
    return node;
  };
  return { render, draw, nodes, control, calls, state, registeredSlots, slotOptions, rpcCalls, opened, tabTypes, components, timers, intervals, windowEvents, documentEvents };
}
test('while a job waits for a paid approval the asking step is held, not done; wan3_compile maps to the script node', async () => {
  const now = Date.now(), fixture = progressFixture(now);
  const held = { jobId: 'job-3', status: 'awaiting_approval', stage: 'native_ugc_video_submit', adMode: 'commerce', durationSec: 15, title: '法棍包', createdAt: now, updatedAt: now, error: '', usage: {}, pendingApproval: { id: 'k', kind: 'video', model: 'wan3.0-video-prime', purpose: '生成视频', requests: 1, billedSeconds: 15, estimatedCost: null },
    operations: [{ stage: 'ingest', status: 'completed' }, { stage: 'ugc_plan', status: 'completed' }, { stage: 'wan3_compile', status: 'completed' }, { stage: 'prompt_gate', status: 'completed' }, { stage: 'native_ugc_video_submit', status: 'awaiting_approval', startedAt: new Date(now - 60000).toISOString() }] };
  const { render, nodes } = await panel({ feed: { ...fixture, jobs: [held] }, detail: { ...progressDetail(), status: 'awaiting_approval' } });
  const cardPanel = await panel({ feed: { ...fixture, jobs: [held] } });
  cardPanel.render(PROGRESS_TAB); await quiet();
  const drawCard = cardPanel.draw;
  render(PROGRESS_TAB); await quiet();
  const rows = nodes(render(PROGRESS_TAB), 'li').filter(node => node.children[0]?.props.className === 'cfp-node');
  assert.deepEqual(rows.map(row => row.children[0].props['aria-label']), ['商品解析：已完成', '参考图：未开始', '脚本台词：已完成', '闸门：已完成', '审批：进行中', '视频生成：待确认后执行', '质检：未开始', '交付：未开始']);
  assert.equal(rows[5].children[0].props['data-state'], 'held');
  assert.equal(drawCard('tool.call.toolview[xdesign_commerce_status]', { toolName: 'xdesign_commerce_status', callId: 'c1' }).children[2].children[0], '法棍包 · 等待确认费用');
});

test('a replicate job that only extracted reference frames has no finished video yet', async () => {
  const now = Date.now(), feed = progressFixture(now);
  feed.jobs = [{ jobId: 'job-4', status: 'prepared', stage: 'replicate_video', adMode: 'replicate', durationSec: 15, title: '研磨机', createdAt: now, updatedAt: now, error: '', usage: {}, operations: [{ stage: 'ingest', status: 'completed' }, { stage: 'replicate_video', status: 'completed' }] }];
  const { render, nodes } = await panel({ feed });
  render(PROGRESS_TAB); await quiet();
  const rows = nodes(render(PROGRESS_TAB), 'li').filter(node => node.children[0]?.props.className === 'cfp-node');
  assert.deepEqual(rows.map(row => row.children[0].props['aria-label']).slice(4), ['审批：未开始', '视频生成：未开始', '质检：未开始', '交付：未开始']);
});

test('a stalled read is cut off by the timeout and polling goes on; the window returning to the foreground reloads at once', async () => {
  const fixture = progressFixture(Date.now());
  const polls = [];
  const { render, timers, windowEvents, documentEvents } = await panel({ feed: fixture, rpcImpl: async ({ endpoint, call }) => {
    if (endpoint !== 'xdesign-commerce/jobs') return { ok: true, value: progressDetail() };
    polls.push(call);
    // The first poll stalls and ignores the abort, like a queued connection would.
    if (polls.length === 1) return new Promise(() => {});
    return { ok: true, value: fixture };
  } });
  render(PROGRESS_TAB); await settled();
  assert.equal(polls.length, 1);
  const timeout = timers.find(timer => timer.ms === 20000);
  assert.ok(timeout, 'every read carries a 20 second deadline');
  timeout.fn(); await quiet();
  assert.match(JSON.stringify(render(PROGRESS_TAB)), /读取任务记录超时/);
  assert.equal(polls.length, 1, 'no second poll overlaps the stalled one');
  const poll = timers.filter(timer => timer.ms === 10000).at(-1);
  assert.ok(poll, 'a failed poll schedules the next one instead of stopping the loop');
  poll.fn(); await quiet();
  assert.equal(polls.length, 2);
  assert.doesNotMatch(JSON.stringify(render(PROGRESS_TAB)), /无法读取|超时/);
  assert.ok(windowEvents.get('focus') && windowEvents.get('pageshow') && documentEvents.get('visibilitychange'));
  const before = polls.length;
  windowEvents.get('focus')(); await settled();
  assert.equal(polls.length, before + 1, 'focus reloads immediately');
  documentEvents.get('visibilitychange')(); await settled();
  assert.equal(polls.length, before + 2);
});

const PROGRESS_TAB = 'sidebar.right.pane.tab[dsh-xdesign-commerce/progress]';
const settled = () => new Promise(resolve => setTimeout(resolve, 20));
// The update state answers over a few promise steps, each on its own tick.
const quiet = async () => { for (let step = 0; step < 5; step += 1) await settled(); };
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
  assert.equal(tabTypes[0].kind, 'xdesign-commerce-progress');
  assert.equal(tabTypes[0].id, 'dsh-xdesign-commerce/progress');
  assert.equal(tabTypes[0].title(), '制作进度');
  assert.equal(typeof tabTypes[0].guide[0].icon, 'function');
  assert.ok(registeredSlots.includes(PROGRESS_TAB));
  assert.ok(registeredSlots.includes('sidebar.right.pane.tab.title[dsh-xdesign-commerce/progress]'));
  for (const tool of ['create', 'resume', 'status']) assert.ok(registeredSlots.includes(`tool.call.toolview[xdesign_commerce_${tool}]`), tool);
  assert.equal(registeredSlots.filter(name => name.startsWith('main[')).length, 1, 'the settings page stays the only main slot');
});

test('commerce tool cards show the live stage and open the progress tab; only create and resume open it by themselves', async () => {
  const { draw, opened, rpcCalls } = await panel({ feed: progressFixture(Date.now()) });
  const render = (tool) => { const card = draw(`tool.call.toolview[xdesign_commerce_${tool}]`, { toolName: `xdesign_commerce_${tool}`, callId: 'c1' }); return { text: JSON.stringify(card), button: card.children.at(-1) }; };
  let card = render('create');
  assert.equal(JSON.stringify(opened), '[{"kind":"xdesign-commerce-progress","options":{"revealIfOpened":true}}]');
  await settled();
  assert.deepEqual(rpcCalls, [{ channel: '/api', endpoint: 'xdesign-commerce/jobs', payload: null }]);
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
  assert.deepEqual(rpcCalls.map(call => call.endpoint).slice(-2), ['xdesign-commerce/jobs', 'xdesign-commerce/job']);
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
  render(PROGRESS_TAB); await quiet();
  const tree = render(PROGRESS_TAB);
  const rows = nodes(tree, 'li').filter(node => node.children[0]?.props.className === 'cfp-node');
  // A failed job will never start the rest of the path: those nodes were skipped, not still waiting.
  assert.deepEqual(rows.map(row => row.children[0].props['data-state']), ['done', 'skipped', 'failed', 'skipped', 'skipped', 'skipped', 'skipped', 'skipped']);
  assert.deepEqual(rows.map(row => row.children[0].props['aria-label']), ['商品解析：已完成', '参考图：未执行', '脚本台词：出错', '闸门：未执行', '审批：无需确认', '视频生成：未执行', '质检：未执行', '交付：未执行']);
  assert.equal(rows[2].children[0].props['aria-current'], 'step');
  assert.match(JSON.stringify(tree), /脚本模型超时/);
  assert.equal(nodes(tree, 'section')[0].props['aria-label'], '脚本台词详情');
});

test('the video node reports the submitted task id and a ticking wait clock instead of an estimated progress', async () => {
  const now = Date.now();
  const detail = progressDetail();
  Object.assign(detail.video, { taskId: 'task-99', submittedAt: new Date(now - 185000).toISOString(), pollingSince: new Date(now - 180000).toISOString() });
  const { render, nodes } = await panel({ feed: progressFixture(now), detail });
  render(PROGRESS_TAB); await settled(); render(PROGRESS_TAB); await settled();
  nodes(render(PROGRESS_TAB), 'li').filter(node => node.children[0]?.props.className === 'cfp-node')[5].children[0].props.onClick();
  const text = JSON.stringify(nodes(render(PROGRESS_TAB), 'section')[0]);
  assert.match(text, /task-99/); assert.match(text, /已提交，等待 3:0\d/); assert.match(text, /720P/); assert.match(text, /原生口型/);
  assert.match(text, /不显示估算进度/);
});

test('the panel and the tool card follow the newest created task, not whichever task last saved', async () => {
  const now = Date.now();
  // The older task keeps saving (newer updatedAt, sits first as the backend sorts), the newer task is quieter.
  const oldTask = { jobId: 'old-task', status: 'running', stage: 'native_ugc_video_poll', adMode: 'commerce', durationSec: 20, title: '旧任务', createdAt: now - 3600000, updatedAt: now, delivered: false, qualityStage: '', qualityIssues: 0, error: '', usage: {},
    operations: [{ stage: 'ingest', status: 'completed' }, { stage: 'ugc_plan', status: 'completed' }, { stage: 'prompt_gate', status: 'completed' }, { stage: 'native_ugc_video_submit', status: 'completed' }, { stage: 'native_ugc_video_poll', status: 'started', startedAt: new Date(now - 600000).toISOString() }] };
  const newTask = { jobId: 'new-task', status: 'running', stage: 'ugc_plan', adMode: 'commerce', durationSec: 15, title: '新任务', createdAt: now - 90000, updatedAt: now - 30000, delivered: false, qualityStage: '', qualityIssues: 0, error: '', usage: {},
    operations: [{ stage: 'ingest', status: 'completed' }, { stage: 'ugc_plan', status: 'started', startedAt: new Date(now - 30000).toISOString() }] };
  const feed = { total: 2, truncated: false, jobs: [oldTask, newTask] };
  const { render, nodes, draw } = await panel({ feed, detail: progressDetail() });
  render(PROGRESS_TAB); await quiet();
  const tree = render(PROGRESS_TAB);
  assert.equal(nodes(tree, 'select')[0].props.value, 'new-task', 'the newest created task is the one being followed');
  assert.match(JSON.stringify(tree), /新任务/);
  const card = draw('tool.call.toolview[xdesign_commerce_create]', { toolName: 'xdesign_commerce_create', callId: 'c1' });
  assert.match(JSON.stringify(card), /新任务 · 撰写分镜与台词/);
  assert.doesNotMatch(JSON.stringify(card), /旧任务/);
});

test('the delivery node is done only when the artifact has actually reached the conversation', async () => {
  const now = Date.now();
  const base = extra => ({ jobId: 'job-delivery', status: 'done', stage: 'finished', adMode: 'fashion', durationSec: 10, title: '项链', createdAt: now - 600000, updatedAt: now - 500000, delivered: true, qualityStage: 'finished', qualityIssues: 0, error: '', usage: { videoSubmissions: 1 },
    operations: [{ stage: 'ingest', status: 'completed' }, { stage: 'deliver_video', status: 'completed', startedAt: new Date(now - 510000).toISOString(), finishedAt: new Date(now - 500000).toISOString() }], ...extra });
  const rowsOf = async job => { const { render, nodes } = await panel({ feed: { total: 1, truncated: false, jobs: [job] }, detail: progressDetail() }); render(PROGRESS_TAB); await quiet(); return nodes(render(PROGRESS_TAB), 'li').filter(node => node.children[0]?.props.className === 'cfp-node'); };
  const delivered = rowsOf(base({ artifactDeliveredAt: now - 480000, artifactPublished: true }));
  assert.equal((await delivered).at(-1).children[0].props['data-state'], 'done');
  assert.equal((await delivered).at(-1).children[0].props['aria-label'], '交付：已完成');
  const waiting = rowsOf(base({ artifactDeliveredAt: null, artifactPublished: true }));
  assert.equal((await waiting).at(-1).children[0].props['data-state'], 'active');
  assert.equal((await waiting).at(-1).children[0].props['aria-label'], '交付：进行中');
  assert.match(JSON.stringify((await waiting).at(-1)), /等待发送到对话/);
  const legacy = rowsOf(base({}));
  assert.equal((await legacy).at(-1).children[0].props['data-state'], 'done', 'receipts without the new fields keep the legacy meaning');
  // The delivery detail says the same thing the node does, with the send-to-chat mechanism spelled out.
  const detail = progressDetail();
  Object.assign(detail, { jobId: 'job-delivery', status: 'done', delivery: { qualityStage: 'finished', artifact: { name: 'ad.mp4', bytes: 1048576 }, published: true, deliveredAt: null, finishedAt: new Date(now - 500000).toISOString() } });
  const { render, nodes } = await panel({ feed: { total: 1, truncated: false, jobs: [base({ artifactDeliveredAt: null, artifactPublished: true })] }, detail });
  render(PROGRESS_TAB); await quiet(); render(PROGRESS_TAB); await quiet();
  const text = JSON.stringify(nodes(render(PROGRESS_TAB), 'section')[0]);
  assert.match(text, /已生成 · 等待发送到对话/); assert.match(text, /让助手查询一次任务进度/);
  const deliveredDetail = progressDetail();
  Object.assign(deliveredDetail, { jobId: 'job-delivery', status: 'done', delivery: { qualityStage: 'finished', artifact: { name: 'ad.mp4', bytes: 1048576 }, published: true, deliveredAt: new Date(now - 480000).toISOString(), finishedAt: new Date(now - 500000).toISOString() } });
  const panel2 = await panel({ feed: { total: 1, truncated: false, jobs: [base({ artifactDeliveredAt: now - 480000, artifactPublished: true })] }, detail: deliveredDetail });
  panel2.render(PROGRESS_TAB); await quiet(); panel2.render(PROGRESS_TAB); await quiet();
  assert.doesNotMatch(JSON.stringify(nodes(panel2.render(PROGRESS_TAB), 'section')[0]), /已生成 · 等待发送到对话/);
  assert.match(JSON.stringify(nodes(panel2.render(PROGRESS_TAB), 'section')[0]), /已交付/);
});

test('a running node carries a ticking seconds clock, not a minute-granular label', async () => {
  const now = Date.now();
  const feed = progressFixture(now);
  feed.jobs = [{ jobId: 'job-live', status: 'running', stage: 'native_ugc_video_poll', adMode: 'commerce', durationSec: 20, title: '保温杯', createdAt: now - 400000, updatedAt: now, delivered: false, qualityStage: '', qualityIssues: 0, error: '', usage: {},
    operations: [{ stage: 'ingest', status: 'completed' }, { stage: 'ugc_plan', status: 'completed' }, { stage: 'prompt_gate', status: 'completed' }, { stage: 'native_ugc_video_submit', status: 'completed' }, { stage: 'native_ugc_video_poll', status: 'started', startedAt: new Date(now - 185000).toISOString() }] }];
  const { render, nodes, intervals } = await panel({ feed, detail: progressDetail() });
  render(PROGRESS_TAB); await quiet();
  const rows = nodes(render(PROGRESS_TAB), 'li').filter(node => node.children[0]?.props.className === 'cfp-node');
  assert.equal(rows[5].children[0].props['data-state'], 'active');
  assert.match(rows[5].children[0].children[2].children[0], /^3:0\d$/, 'the video node shows a live M:SS clock');
  assert.ok(intervals.some(interval => interval.ms === 1000), 'the panel clock ticks every second while a node runs');
});

test('the progress tab explains an unreadable feed instead of inventing progress', async () => {
  const { render } = await panel({ feedError: '当前 Harness 连接不支持读取任务记录' });
  render(PROGRESS_TAB); await settled();
  assert.match(JSON.stringify(render(PROGRESS_TAB)), /无法读取任务记录：当前 Harness 连接不支持读取任务记录/);
});

test('without the right-sidebar service the tool cards still register and the open button is a no-op', async () => {
  const { registeredSlots, draw } = await panel({ noSidebar: true, feed: progressFixture(Date.now()) });
  assert.equal(registeredSlots.includes(PROGRESS_TAB), false);
  assert.ok(registeredSlots.includes('tool.call.toolview[xdesign_commerce_create]'));
  const card = () => draw('tool.call.toolview[xdesign_commerce_create]', { toolName: 'xdesign_commerce_create', callId: 'c1' });
  card(); await settled();
  assert.match(JSON.stringify(card()), /保温杯 · 等待确认费用/);
  assert.doesNotThrow(() => card().children.at(-1).props.onClick());
});
test('plugin manager keeps its rows free of configuration sections; only the Versions section and the showcase sit on the plugin page, and no page carries a check button',async()=>{
 const {registeredSlots,render,nodes}=await panel();
 assert.ok(registeredSlots.includes('main[xdesign-commerce]'));
 assert.ok(registeredSlots.includes('sidebar.panellist[xdesign-commerce]'));
 assert.deepEqual(registeredSlots.filter(name=>name.startsWith('plugins.')), ['plugins.detail.section[xdesign-doc]', 'plugins.detail.section[xdesign-commerce]', 'plugins.detail.section[xdesign-showcase]'], 'the plugin page carries the localized detail, Versions section and the showcase');
 render(); await settled();
 assert.equal(nodes(render(), 'button').some(node => node.children.includes('检查更新')), false, 'the commerce panel has no check button');
 assert.equal(nodes(render(), 'div').some(node => node.props.className === 'cf-update'), false);
});
const clockOf = value => { const time = new Date(value); return `${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`; };
const VERSIONS_SECTION = 'plugins.detail.section[xdesign-commerce]';
const SHOWCASE_SECTION = 'plugins.detail.section[xdesign-showcase]';
const PAGE_PKG = { name: 'dsh-xdesign-commerce', version: '0.8.62', installed: true, availability: 'profile', official: false, enabled: true, rows: [] };

test('the plugin page shows the showcase for this bundle only, grouped by mode, and loads each clip from the host when hovered', async () => {
  const asked = [];
  const { draw, nodes } = await panel({ feed: { jobs: [], total: 0, truncated: false }, rpcImpl: async ({ endpoint, payload }) => {
    assert.equal(endpoint, 'xdesign-commerce/showcase');
    asked.push(payload.name);
    return { ok: true, value: { type: payload.name.endsWith('.jpg') ? 'image/jpeg' : 'video/mp4', bytes: Buffer.from('clip').toString('base64') } };
  } });
  const section = subject => draw(SHOWCASE_SECTION, { subject });
  assert.equal(section({ kind: 'bundle', pkg: { name: 'other-plugin' } }), null, "another plugin's page shows no showcase");
  const tree = section({ kind: 'bundle', pkg: PAGE_PKG });
  await quiet();
  const groups = nodes(tree, 'div').filter(node => node.props.className === 'cf-show-group');
  assert.deepEqual(groups.map(group => nodes(group, 'div').find(node => node.props.className === 'cf-show-mode').children[0]), ['电商口播', '复刻爆款', '时尚广告']);
  const cards = nodes(tree, 'div').filter(node => node.props.className === 'cf-show-card');
  assert.deepEqual(cards.map(card => nodes(card, 'span').find(node => node.props.className === 'cf-show-title').children[0]), ['咖啡机', '免洗洗发巾', '透明饮料手提袋', 'LV OnTheGo 托特包', '馋典贝 黄鱼酥', '奶油色挂脖长裙', '玫瑰金腕表']);
  assert.deepEqual(cards.map(card => nodes(card, 'video').length), [1, 1, 1, 2, 2, 1, 1], 'a remake shows the original beside the remake');
  assert.equal(nodes(tree, 'button').find(node => node.props.className === 'cf-show-sound').children[0], '声音：开');
  const posters = ['talking-espresso.jpg', 'talking-towel.jpg', 'talking-tote.jpg', 'lv-original.jpg', 'lv-remake.jpg', 'fish-original.jpg', 'fish-remake.jpg', 'fashion-halter.jpg', 'fashion-watch.jpg'].sort();
  assert.deepEqual([...new Set(asked)].sort(), posters, 'posters load with the page');
  await cards[0].props.onPointerEnter(); await quiet();
  assert.deepEqual([...new Set(asked)].sort(), [...posters, 'talking-espresso.mp4'].sort(), 'the video loads when the pointer rests on the card');
  assert.equal(cards[0].props['aria-label'], '咖啡机，悬停或聚焦播放');
});

test('the plugin page carries a Versions section laid out like the ones DSH draws itself, for this bundle only', async () => {
  const installed = { jobs: [], total: 0, truncated: false };
  const fresh = [];
  let snapshot = { state: 'idle', current: '0.8.62', latest: '0.8.64', hasUpdate: true, publishedAt: '2026-12-08T12:00:00.000Z', message: '', registry: 'https://registry.example/plugins/registry',
    newer: [{ version: '0.8.64', publishedAt: '2026-12-08T12:00:00.000Z' }, { version: '0.8.63', publishedAt: '2026-12-07T12:00:00.000Z' }], checkedAt: '2026-12-08T10:08:00.000Z' };
  const { draw, nodes, rpcCalls, intervals } = await panel({ feed: installed, rpcImpl: async ({ endpoint, payload }) => {
    if (endpoint !== 'xdesign-commerce/update') return { ok: true, value: installed };
    if (payload.action === 'install') { snapshot = { ...snapshot, state: 'installing', target: payload.version, from: '0.8.62', step: 'downloading', steps: ['checking', 'downloading'] }; }
    if (payload.action === 'check' && payload.fresh) fresh.push(payload.action);
    return { ok: true, value: snapshot };
  } });
  const section = subject => draw(VERSIONS_SECTION, { subject });
  const bundle = { kind: 'bundle', pkg: PAGE_PKG };
  const title = tree => nodes(tree, 'span').find(node => node.props.className === 'cf-ver-title').children[0];
  const sub = tree => nodes(tree, 'span').find(node => node.props.className === 'cf-ver-sub')?.children[0];
  const buttons = tree => nodes(tree, 'button').filter(node => ['cf-ver-btn', 'cf-ver-more'].includes(node.props.className));
  const dialog = tree => nodes(tree, 'div').find(node => node.props.className === 'cf-upd');
  for (const other of [{ kind: 'item', id: 'agent' }, { kind: 'bundle', pkg: { ...PAGE_PKG, name: 'dsh-im' } }]) {
    assert.equal(section(other), null, 'another page gets no Versions section');
  }
  assert.ok(section({ kind: 'row', pkg: PAGE_PKG, row: { rowId: 'xdesign-commerce', moduleName: 'dsh-xdesign-commerce', enabled: true } }));
  await quiet();
  let tree = section(bundle);
  assert.equal(nodes(tree, 'h4')[0].children[0], '版本');
  assert.ok(nodes(tree, 'style').some(node => /\.cf-ver-panel\{/.test(node.children[0])), 'the section brings its own rules too');
  assert.equal(title(tree), '可更新到 0.8.64'); assert.equal(sub(tree), '发布于 2026-12-08');
  assert.deepEqual(buttons(tree).map(node => node.children.filter(child => ['string', 'number'].includes(typeof child)).join('')), ['重新检查', '更新', '2 个版本']);
  const summary = nodes(tree, 'button').find(node => node.props.className === 'cf-ver-summary');
  assert.equal(summary.props['aria-expanded'], false);
  assert.equal(nodes(tree, 'li').length, 0, 'the newer versions stay folded behind the summary');
  tree = section({ ...bundle }); nodes(tree, 'button').find(node => node.props.className === 'cf-ver-more').props.onClick({ stopPropagation() {} });
  tree = section(bundle);
  assert.equal(nodes(tree, 'button').find(node => node.props.className === 'cf-ver-summary').props['aria-expanded'], true);
  assert.deepEqual(nodes(tree, 'li').map(row => row.children[0].children[0].children[0]), ['0.8.64', '0.8.63', '0.8.62']);
  assert.deepEqual(nodes(tree, 'span').filter(node => node.props.className === 'cf-ver-tag').map(node => node.children[0]), ['最新', '已安装']);
  assert.deepEqual(nodes(tree, 'span').filter(node => node.props.className === 'cf-ver-date').map(node => node.children[0]), ['2026-12-08', '2026-12-07']);
  assert.deepEqual(nodes(tree, 'dl').map(fact => [fact.children[0].children[0], fact.children[1].children[0]]), [['安装源', 'registry.example'], ['检查于', clockOf('2026-12-08T10:08:00.000Z')]]);
  const row = nodes(tree, 'li')[1];
  await nodes(row, 'button')[0].props.onClick(); await settled();
  tree = section(bundle);
  assert.equal(nodes(dialog(tree), 'h3')[0].children[0], '更新 Xdesign 插件');
  assert.equal(nodes(dialog(tree), 'p')[0].children[0], '0.8.62 → 0.8.63', 'a version chosen from the list is the one the dialog confirms');
  await nodes(nodes(dialog(tree), 'div').find(node => node.props.className === 'cf-upd-foot'), 'button')[1].props.onClick(); await quiet();
  assert.equal(rpcCalls.at(-1).payload.action, 'install'); assert.equal(rpcCalls.at(-1).payload.version, '0.8.63');
  tree = section(bundle);
  assert.equal(title(tree), '正在更新到 0.8.63…'); assert.equal(buttons(tree).at(-1).children.at(-1), '查看进度');
  snapshot = { state: 'succeeded', target: '0.8.63', from: '0.8.62', restart: false, acknowledged: false, steps: ['checking', 'downloading'], current: '0.8.63', latest: '0.8.63', hasUpdate: false, newer: [], acknowledged: false, message: '' };
  intervals.filter(interval => interval.fn).at(-1).fn(); await quiet();
  tree = section(bundle);
  assert.equal(nodes(dialog(tree), 'h3')[0].children[0], '已更新到 0.8.63');
  snapshot = { ...snapshot, state: 'idle', checkedAt: '2026-12-08T10:30:00.000Z' };
  await nodes(nodes(dialog(tree), 'div').find(node => node.props.className === 'cf-upd-foot'), 'button')[0].props.onClick(); await quiet();
  assert.equal(rpcCalls.at(-2).payload.action, 'ack');
  assert.equal(rpcCalls.at(-1).payload.action, 'check'); assert.equal(fresh.length, 1, 'the check after an update asks the registry afresh');
  tree = section(bundle);
  assert.equal(dialog(tree), undefined);
  assert.equal(title(tree), '已是最新版本'); assert.equal(sub(tree), `上次检查于 ${clockOf('2026-12-08T10:30:00.000Z')}`);
  assert.deepEqual(buttons(tree).map(node => node.children.at(-1)), ['重新检查']);
});

test('the section\'s check looks again and offers the update it finds; an unreachable source is said in the section and can be retried', async () => {
  let snapshot = { state: 'idle', current: '0.8.62', latest: '0.8.62', hasUpdate: false, newer: [], checkedAt: '2026-12-08T10:08:00.000Z', message: '' };
  let down = false;
  const { draw, nodes, rpcCalls } = await panel({ feed: { jobs: [], total: 0, truncated: false }, rpcImpl: async ({ endpoint, payload }) => {
    if (endpoint !== 'xdesign-commerce/update') return { ok: true, value: { jobs: [], total: 0, truncated: false } };
    if (down) throw new Error('插件源返回 HTTP 503');
    if (payload.action === 'check' && payload.fresh) snapshot = { ...snapshot, latest: '0.8.64', hasUpdate: true, newer: [{ version: '0.8.64', publishedAt: null }] };
    return { ok: true, value: snapshot };
  } });
  const bundle = { kind: 'bundle', pkg: PAGE_PKG };
  const section = () => draw(VERSIONS_SECTION, { subject: bundle });
  const title = tree => nodes(tree, 'span').find(node => node.props.className === 'cf-ver-title').children[0];
  const dialog = tree => nodes(tree, 'div').find(node => node.props.className === 'cf-upd');
  section(); await quiet();
  section(); await quiet();
  assert.equal(title(section()), '已是最新版本');
  await nodes(section(), 'button').find(node => node.children.includes('重新检查')).props.onClick(); await quiet();
  assert.equal(rpcCalls.at(-1).payload.fresh, true);
  assert.equal(title(section()), '可更新到 0.8.64');
  assert.equal(dialog(section()), undefined, 'a check leaves the update to be chosen from the section');
  await nodes(section(), 'button').find(node => node.children.includes('更新')).props.onClick(); await settled();
  assert.equal(nodes(dialog(section()), 'h3')[0].children[0], '更新 Xdesign 插件', 'the section offers the update its fresh check found');
  nodes(dialog(section()), 'div').find(node => node.props.className === 'cf-upd-foot').children[0].props.onClick(); await settled();
  down = true;
  await nodes(section(), 'button').find(node => node.children.includes('重新检查')).props.onClick(); await quiet();
  assert.equal(title(section()), '无法检查更新');
  assert.equal(nodes(section(), 'span').find(node => node.props.className === 'cf-ver-sub').children[0], '插件源返回 HTTP 503');
  down = false;
  await nodes(section(), 'button').find(node => node.children.includes('重试')).props.onClick(); await quiet();
  assert.equal(title(section()), '可更新到 0.8.64');
});

test('the notice that an update finished is shown once: the first time the plugin page shows after it, until it is dismissed', async () => {
  let snapshot = { state: 'succeeded', target: '0.8.63', from: '0.8.62', restart: false, acknowledged: false, steps: ['checking', 'downloading', 'installing'], current: '0.8.63', latest: '0.8.63', hasUpdate: false, newer: [], checkedAt: '2026-12-08T10:08:00.000Z', message: '' };
  const { draw, nodes, rpcCalls } = await panel({ feed: { jobs: [], total: 0, truncated: false }, rpcImpl: async ({ endpoint, payload }) => {
    if (endpoint !== 'xdesign-commerce/update') return { ok: true, value: { jobs: [], total: 0, truncated: false } };
    if (payload.action === 'ack') snapshot = { ...snapshot, acknowledged: true };
    return { ok: true, value: snapshot };
  } });
  const bundle = { kind: 'bundle', pkg: PAGE_PKG };
  const section = () => draw(VERSIONS_SECTION, { subject: bundle });
  const dialog = tree => nodes(tree, 'div').find(node => node.props.className === 'cf-upd');
  const title = tree => nodes(tree, 'span').find(node => node.props.className === 'cf-ver-title').children[0];
  section(); await quiet();
  assert.equal(title(section()), '已是最新版本', 'the page says how the plugin stands');
  assert.equal(nodes(dialog(section()), 'h3')[0].children[0], '已更新到 0.8.63');
  const backdrop = dialog(section());
  await backdrop.props.onClick({ target: backdrop, currentTarget: backdrop }); await quiet();
  assert.equal(rpcCalls.at(-2).payload.action, 'ack', 'leaving the notice by its backdrop dismisses it');
  assert.equal(rpcCalls.at(-1).payload.action, 'check', 'and looks at the registry again');
  assert.equal(dialog(section()), undefined);
  assert.equal(nodes(section(), 'span').find(node => node.props.className === 'cf-ver-title').children[0], '已是最新版本', 'opening the page again shows how the plugin stands, not the notice again');
});
test('Harness panel saves typed select values atomically with a revision fence', async () => {
 const { render, nodes, control, calls, state } = await panel();
 let tree = render();
 assert.equal(nodes(tree, 'select').length, 11);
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
 assert.equal(nodes(render(),'select').length,11);
 assert.ok(!nodes(render(),'select').some(node=>node.props['aria-label']==='复刻工作流'));
 assert.equal(control(render(),'button','成片字幕').props['aria-checked'],true);
 control(render(),'select','广告模式').props.onChange({target:{value:'replicate'}});
 let tree=render();
 assert.equal(nodes(tree,'select').length,12);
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

test('creative controls persist and script model connection fields stay out of the panel',async()=>{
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
    job('running-job-1', { status: 'running', stage: 'ugc_plan', adMode: 'replicate', durationSec: 6, delivered: false, qualityStage: '', updatedAt: now - 1000, elapsedSec: 95 }),
    job('done-clean-2', { adMode: 'replicate', durationSec: 6, createdAt: now - DAY, elapsedSec: 60, usage: { modelCalls: 2, imageSubmissions: 0, videoSubmissions: 1 } }),
    job('failed-job-3', { status: 'failed', stage: 'replicate_video', delivered: false, qualityStage: '', createdAt: now - 2000, elapsedSec: 20, error: 'replicate_video: upstream HTTP 502', usage: { modelCalls: 1, imageSubmissions: 2, videoSubmissions: 0 } }),
    job('done-issues-4', { stage: 'finished_with_issues', adMode: 'fashion', qualityStage: 'finished_with_issues', qualityIssues: 2, createdAt: now - 40 * DAY, updatedAt: now - 40 * DAY, elapsedSec: 180 }),
  ] };
}

test('dashboard renders real job records from the Harness connection instead of placeholders', async () => {
  const feed = feedFixture(Date.now());
  const { render, nodes, rpcCalls } = await panel({ feed });
  let tree = render();
  assert.match(text(tree), /正在读取任务记录/);
  await settled(); tree = render();
  assert.deepEqual(rpcCalls.map(call => `${call.channel} ${call.endpoint} ${JSON.stringify(call.payload)}`), ['/api xdesign-commerce/jobs null'], 'the jobs feed is read once; the registry is looked at on the plugin page only, not from this panel');
  const value = label => nodes(stat(tree, label), 'div').find(node => node.props.className === 'cf-stat-value').children[0];
  const note = label => nodes(stat(tree, label), 'div').find(node => node.props.className === 'cf-stat-note').children[0];
  assert.equal(value('成片产出'), '2'); assert.equal(note('成片产出'), '4 个任务 · 成片率 50%');
  assert.equal(value('生成用量'), '6'); assert.equal(note('生成用量'), '视频 1 · 图片 2 · 脚本审核 3 次');
  assert.equal(value('本月消费'), '未配置'); assert.equal(note('本月消费'), '在「模型 · 计价」填写单价后统计');
  assert.equal(nodes(tree, 'div').some(node => ['cf-duration-head', 'cf-duration-value'].includes(node.props.className)), false, 'the chart carries no label row above it, like the Retention reference');
  const hits = nodes(tree, 'button').filter(node => node.props.className === 'cf-duration-hit');
  assert.deepEqual(hits.map(hit => hit.props['aria-label']), ['done-issues-4，耗时 3 分 00 秒', 'failed-job-3，耗时 20 秒', 'done-clean-2，耗时 1 分 00 秒', 'running-job-1，耗时 1 分 35 秒'], 'every task is a step from the oldest to the newest');
  assert.deepEqual(hits.map(hit => hit.props['data-peak']), [true, false, false, false]);
  const tips = () => nodes(tree, 'span').filter(node => node.props.className === 'cf-duration-tip');
  assert.equal(tips()[0].children[0], '3 分 00 秒', 'the peak keeps a short value pill like the reference');
  assert.equal(tips()[1].children[0], 'failed-job-3 · 20 秒', 'a hovered step also names its task');
  const chart = nodes(tree, 'div').find(node => node.props.className === 'cf-chart cf-duration-chart');
  assert.deepEqual(chart.children.filter(node => node?.tag).slice(2).map(node => node.tag), ['button', 'span', 'button', 'span', 'button', 'span', 'button', 'span'], 'each pill sits in the chart right after its own step, so it is positioned against the whole chart');
  const line = nodes(tree, 'path').find(node => node.props.className === 'cf-duration-line');
  assert.match(line.props.d, /^M0 48H180V126\.2+3H360V106\.6+7H540V89\.5+6H720$/, 'the chart is one stepped line from the oldest to the newest task');
  assert.equal(nodes(tree, 'path').find(node => node.props.className === 'cf-duration-area').props.fill, 'url(#cf-duration-stripes)', 'the area under the line is filled with light stripes');
  const dot = () => nodes(tree, 'span').find(node => node.props.className === 'cf-duration-dot');
  assert.ok(dot(), 'one marker sits on the current point');
  assert.equal(dot().props['data-index'], 0, 'the marker starts on the longest task');
  for (const [tag, gone] of [['g', 'cf-duration-segment'], ['g', 'cf-duration-join'], ['path', 'cf-duration-divider'], ['rect', 'cf-duration-pill']]) assert.equal(nodes(tree, tag).filter(node => node.props.className === gone).length, 0, `${gone} is replaced by the Retention-style chart`);
  hits[1].props.onMouseEnter(); tree = render();
  assert.equal(dot().props['data-index'], 1, 'the marker moves to the hovered step');
  hits[1].props.onMouseLeave(); tree = render();
  assert.equal(dot().props['data-index'], 0, 'leaving returns the marker to the peak');
  hits[2].props.onFocus(); tree = render();
  assert.equal(dot().props['data-index'], 2, 'keyboard focus has the same interaction');
  hits[2].props.onBlur(); tree = render();
  assert.equal(dot().props['data-index'], 0);
  const styles = nodes(tree, 'style').map(node => node.children[0]).join('\n');
  assert.match(styles, /\.cf-duration-hit:hover\+\.cf-duration-tip,\.cf-duration-hit:focus-visible\+\.cf-duration-tip/);
  assert.match(styles, /\.cf button\.cf-duration-hit\{[^}]*height:auto[^}]*box-shadow:none/);
  assert.match(styles, /\.cf button\.cf-duration-hit:hover:not\(:disabled\)\{background:transparent\}/);
  assert.match(styles, /\.cf-duration-tip\{[^}]*border-radius:999px[^}]*background:#fffffff2/);
  assert.match(styles, /\.cf-duration-hit\[data-peak=true\]\+\.cf-duration-tip\{opacity:1\}/);
  assert.match(styles, /\.cf-duration-chart:hover \.cf-duration-hit\[data-peak=true\]:not\(:hover\)\+\.cf-duration-tip[^}]*opacity:0/, 'only one pill shows while another step is hovered');
  assert.doesNotMatch(styles, /\.cf-duration-tip:after/, 'the value pill floats above the point without an arrow tail');
  assert.equal(nodes(tree, 'div').filter(node => node.props.className === 'cf-col').length, 0, 'daily columns are replaced by per-task durations');
  const statIcons = ['成片产出', '生成用量', '本月消费'].map(label => { const tile = nodes(stat(tree, label), 'span').find(node => node.props.className === 'cf-stat-icon'); return [tile.props['data-kind'], tile.children[0].tag, tile.children[0].children[0].props.href]; });
  assert.deepEqual(statIcons, [['done', 'svg', '#cf-icon-film'], ['usage', 'svg', '#cf-icon-spark'], ['spend', 'svg', '#cf-icon-wallet']], 'each overview card carries a flat icon tile in its own hue');
  assert.match(styles, /\.cf-stat-icon\{[^}]*background:color-mix\(in srgb,var\(--c1\)/, 'the icon tile is tinted with the card hue');
  assert.match(styles, /\.cf-meter-seg\{[^}]*height:100%;border-radius:3px[^}]*background:var\(--c1\)/, 'the meters are flat single-colour bars');
  assert.doesNotMatch(styles, /cf-hatch|--c2|linear-gradient\(180deg,var/, 'the striped and shaded stat graphics are replaced by flat colours');
  const jobs = nodes(tree, 'ul').find(node => node.props.className === 'cf-jobs').children;
  assert.deepEqual(jobs.map(job => job.children[1].children[0].children[0]), ['running-job-1', 'done-clean-2', 'failed-job-3', 'done-issues-4']);
  assert.deepEqual(jobs.map(job => job.children[2].children[0]), ['进行中', '已完成', '失败', '已完成']);
  assert.equal(jobs[2].children[1].children[2].children[0], 'replicate_video: upstream HTTP 502');
  assert.match(jobs[0].children[1].children[1].children[0], /^复刻爆款 · 6 秒 · \d\d-\d\d \d\d:\d\d$/);
  assert.ok(nodes(tree, 'span').some(node => node.props.className === 'cf-feed-state' && /4 个任务 · 更新于 \d\d:\d\d:\d\d/.test(node.children[0])));
  assert.equal(rpcCalls.filter(call => call.endpoint === 'xdesign-commerce/jobs').length, 1, 'a running job keeps the feed polling');
});

test('the spend card totals the current month from the configured unit prices',async()=>{
  const now=Date.now();
  const job=(jobId,createdAt,durationSec,usage)=>({jobId,status:'done',stage:'finished',adMode:'commerce',durationSec,title:jobId,createdAt,updatedAt:createdAt,elapsedSec:10,delivered:true,qualityStage:'finished',qualityIssues:0,error:'',usage});
  const previousMonth=new Date(now);previousMonth.setDate(1);previousMonth.setMonth(previousMonth.getMonth()-1);
  const feed={total:3,truncated:false,jobs:[
    job('this-a',now,15,{modelCalls:4,imageSubmissions:2,videoSubmissions:1}),
    job('this-b',now,10,{modelCalls:1,imageSubmissions:1,videoSubmissions:0}),
    job('last-month',previousMonth.getTime(),30,{modelCalls:9,imageSubmissions:9,videoSubmissions:1})]};
  const {render,nodes,state}=await panel({feed});
  Object.assign(state.value,{priceCurrency:'USD',priceVideoPerSecond:0.5,priceImage:0.1,priceScript:0.01});
  render();await settled();
  let tree=render();
  const value=label=>nodes(stat(tree,label),'div').find(node=>node.props.className==='cf-stat-value').children[0];
  const note=label=>nodes(stat(tree,label),'div').find(node=>node.props.className==='cf-stat-note').children[0];
  assert.equal(value('本月消费'),'$ 7.85','15s video + 3 images + 5 script calls at the configured prices');
  assert.equal(note('本月消费'),'视频 15 秒 · 图片 3 张 · 脚本审核 5 次','only this month counts');
  state.value.priceCurrency='CNY';tree=render();
  assert.equal(value('本月消费'),'¥ 7.85','the currency follows the setting');
});

test('the config model button opens the model dialog and saving persists image and video connection fields',async()=>{
  const {render,nodes,state}=await panel();
  const open=nodes(render(),'button').find(node=>node.props['aria-label']==='模型');
  assert.ok(open,'a model button sits in the config head');
  assert.ok(nodes(render(),'button').some(node=>node.props['aria-label']==='配置图片精修模型'),'the config list also offers an image refinement model row');
  open.props.onClick();
  const modal=()=>nodes(render(),'div').find(node=>node.props.className==='cf-modal cf-model-modal');
  assert.ok(modal(),'clicking it opens the model dialog');
  const sections=nodes(modal(),'section').map(node=>node.props['aria-label']);
  assert.deepEqual(sections,['图片精修','生成视频','计价'],'the dialog configures both models and the unit prices behind the spend card');
  const field=key=>nodes(render(),'input').concat(nodes(render(),'textarea'),nodes(render(),'select')).find(node=>node.props.id==='cf-model-'+key);
  const values={imageModel:'qwen-image-edit',imageProvider:'alibaba',imageBaseUrl:'https://dashscope.aliyuncs.com/api/v1',imageApiKeyEnv:'MY_IMAGE_KEY',imageEndpoint:'/services/aigc/multimodal-generation/generation',videoModel:'wan3.0-video-prime',videoProvider:'alibaba',videoBaseUrl:'https://dashscope.aliyuncs.com/api/v1',videoApiKeyEnv:'MY_VIDEO_KEY',priceCurrency:'CNY',priceVideoPerSecond:'0.5',priceImage:'0.1',priceScript:'0.01'};
  for(const [key,value] of Object.entries(values))field(key).props.onChange({target:{value}});
  await nodes(render(),'form')[0].props.onSubmit({preventDefault(){}});
  for(const [key,value] of Object.entries(values))assert.equal(String(state.value[key]),String(value),key);
  assert.deepEqual([state.value.priceVideoPerSecond,state.value.priceImage,state.value.priceScript],[0.5,0.1,0.01],'prices are saved as numbers, not strings');
});

test('the model dialog refuses a non-https base url for either model',async()=>{
  const {render,nodes}=await panel();
  nodes(render(),'button').find(node=>node.props['aria-label']==='模型').props.onClick();
  const save=()=>nodes(render(),'button').find(node=>node.props.id==='cf-model-save');
  assert.equal(save().props.disabled,false);
  nodes(render(),'input').find(node=>node.props.id==='cf-model-videoBaseUrl').props.onChange({target:{value:'http://example.com/api'}});
  assert.equal(save().props.disabled,true,'an insecure video endpoint cannot be saved');
  assert.match(JSON.stringify(render()),/生成视频的接口地址必须使用 HTTPS/);
  nodes(render(),'input').find(node=>node.props.id==='cf-model-videoBaseUrl').props.onChange({target:{value:'https://dashscope.aliyuncs.com/api/v1'}});
  assert.equal(save().props.disabled,false);
  nodes(render(),'input').find(node=>node.props.id==='cf-model-imageBaseUrl').props.onChange({target:{value:'http://example.com/api'}});
  assert.equal(save().props.disabled,true,'an insecure image endpoint cannot be saved either');
  assert.match(JSON.stringify(render()),/图片精修的接口地址必须使用 HTTPS/);
});

test('a recent task opens its input and output materials',async()=>{
  const now=Date.now();
  const detail={...progressDetail(),delivery:{qualityStage:'finished',artifact:{name:'ad.mp4',bytes:2048},published:true,deliveredAt:new Date(now-1000).toISOString(),finishedAt:new Date(now-2000).toISOString()}};
  const {render,nodes,rpcCalls}=await panel({feed:progressFixture(now),detail});
  render();await settled();
  const row=nodes(render(),'ul').find(node=>node.props.className==='cf-jobs').children[0];
  assert.equal(row.props.role,'button','every recent task row is clickable');
  assert.match(row.props['aria-label'],/查看任务素材/);
  row.props.onClick();render();await quiet();
  const modal=()=>nodes(render(),'div').find(node=>node.props.className==='cf-modal cf-job-modal');
  assert.ok(modal(),'clicking a task opens its materials view');
  const sections=nodes(modal(),'section').map(node=>node.props['aria-label']);
  assert.deepEqual(sections,['输入','输出'],'the view only splits into input and output');
  const text=JSON.stringify(modal());
  assert.match(text,/data:image\/jpeg;base64,AAA/,'input thumbnails come from the detail route');
  const prompt=nodes(modal(),'pre').find(node=>node.props.className==='cf-prompt-text');
  assert.ok(prompt,'the prompt sits in its own fixed-height scroll box');
  assert.match(prompt.children[0],/女性手持保温杯/,'the box shows the compiled prompt');
  assert.match(JSON.stringify(modal()),/wan3-pe 五段式 · \d+ 字/,'the box reports its source and length');
  assert.match(text,/ad\.mp4/);assert.match(text,/已交付/);
  assert.doesNotMatch(text,/质检|台词完整率|纯净率|分镜与台词/,'quality feedback is not shown in this view');
  assert.equal(rpcCalls.filter(call=>call.endpoint==='xdesign-commerce/job').length,1,'the materials view reads the job detail once');
  nodes(modal(),'button').find(node=>node.props['aria-label']==='关闭').props.onClick();
  assert.equal(modal(),undefined);
});

const BUNDLE = { kind: 'bundle', pkg: PAGE_PKG };
const pageParts = (nodes, draw) => {
  const tree = draw(VERSIONS_SECTION, { subject: BUNDLE });
  const dialog = nodes(tree, 'div').find(node => node.props.className === 'cf-upd');
  return {
    dialog,
    sectionTitle: nodes(tree, 'span').find(node => node.props.className === 'cf-ver-title')?.children[0],
    button: label => nodes(tree, 'button').find(node => ['cf-ver-btn', 'cf-ver-more'].includes(node.props.className) && node.children.includes(label)),
    title: dialog && nodes(dialog, 'h3')[0].children[0],
    foot: dialog ? nodes(nodes(dialog, 'div').find(node => node.props.className === 'cf-upd-foot'), 'button') : [],
    steps: dialog ? nodes(dialog, 'li').map(node => [node.children[1].children[0], node.props['data-state']]) : [],
    text: dialog ? nodes(dialog, 'p').map(node => node.children[0]).filter(Boolean) : [],
  };
};
const IDLE = { state: 'idle', current: '0.8.60', latest: '0.8.61', hasUpdate: true, publishedAt: '2026-12-06T02:00:00.000Z', message: '', registry: 'https://registry.example/plugins/registry' };
const RUNNING = { state: 'installing', target: '0.8.61', from: '0.8.60', current: '0.8.60', latest: '0.8.61', hasUpdate: true, message: '' };
const updateRpc = answers => async ({ endpoint, payload }) => endpoint !== 'xdesign-commerce/update' ? { ok: true, value: { jobs: [], total: 0, truncated: false } } : { ok: true, value: answers(payload) };

test('the Versions section offers a newer version from the plugin registry; the dialog confirms it, follows the steps, and can be left to run in the background', async () => {
  let current = { ...IDLE };
  const acked = [];
  const { draw, nodes, rpcCalls, intervals } = await panel({ feed: { jobs: [], total: 0, truncated: false }, rpcImpl: updateRpc(payload => {
    if (payload.action === 'check') return current;
    if (payload.action === 'install') { current = { ...RUNNING, step: 'downloading', steps: ['checking', 'downloading'], received: 250, total: 1000 }; return current; }
    if (payload.action === 'ack') { acked.push(payload.action); current = { ...current, acknowledged: true }; return current; }
    current = { ...current, step: 'installing', steps: ['checking', 'downloading', 'installing'], received: 0, total: 0 };
    return current;
  }) });
  draw(VERSIONS_SECTION, { subject: BUNDLE }); await quiet();
  const view = () => pageParts(nodes, draw);
  const click = async label => { const button = view().button(label); assert.ok(button, `the section offers「${label}」`); await button.props.onClick(); await quiet(); };
  assert.equal(view().sectionTitle, '可更新到 0.8.61');
  assert.equal(view().dialog, undefined, 'the section does not open anything by itself');
  await click('更新');
  assert.equal(view().title, '更新 Xdesign 插件');
  assert.deepEqual(view().text, ['0.8.60 → 0.8.61', '新版本（约 480 MB）会先完整下载并校验，期间可以照常使用；随后插件会短暂停止并切换到新版本。安装失败时会保留或重新安装 0.8.60。']);
  assert.equal(nodes(view().dialog, 'div').find(node => node.props.className === 'cf-upd-row').children[1].children[0], 'https://registry.example/plugins/registry');
  assert.deepEqual(view().foot.map(node => node.children[0]), ['取消', '更新']);
  await view().foot[1].props.onClick(); await quiet();
  assert.equal(rpcCalls.at(-1).payload.action, 'install'); assert.equal(rpcCalls.at(-1).payload.version, '0.8.61');
  assert.equal(view().title, '正在更新到 0.8.61');
  assert.deepEqual(view().steps, [['检查 0.8.61', 'done'], ['下载 0.8.61（25%）', 'running']]);
  assert.deepEqual(view().foot.map(node => node.children[0]), ['后台运行']);
  await view().foot[0].props.onClick(); await settled();
  assert.equal(view().dialog, undefined, 'the dialog closes');
  assert.equal(view().sectionTitle, '正在更新到 0.8.61…');
  await click('查看进度');
  assert.ok(view().dialog, 'the section opens the dialog again while the update goes on');
  assert.equal(intervals.filter(interval => interval.fn).at(-1).ms, 2000);
  current = { state: 'succeeded', target: '0.8.61', from: '0.8.60', restart: false, acknowledged: false, steps: ['checking', 'downloading', 'installing'], current: '0.8.61', latest: '0.8.61', hasUpdate: false, message: '' };
  intervals.filter(interval => interval.fn).at(-1).fn(); await quiet();
  assert.equal(view().title, '已更新到 0.8.61');
  assert.deepEqual(view().steps.map(step => step[1]), ['done', 'done', 'done']);
  assert.equal(view().text.at(-1), '新版本已经开始运行。');
  assert.deepEqual(view().foot.map(node => node.children[0]), ['完成']);
  await view().foot[0].props.onClick(); await quiet();
  assert.equal(view().dialog, undefined);
  assert.deepEqual(acked, ['ack']);
  assert.equal(view().sectionTitle, '已是最新版本', 'the outcome was said once, in the dialog; the section says how the plugin stands');
  assert.equal(rpcCalls.at(-1).payload.fresh, true, 'and looks at the registry again');
  // The Host keeps answering with the finished update until the next one; a newer version found after it is still offered.
  current = { ...current, latest: '0.8.62', hasUpdate: true };
  await click('重新检查');
  assert.equal(view().sectionTitle, '可更新到 0.8.62', 'a check after a finished update finds the newer version without a restart');
  await click('更新');
  assert.equal(view().title, '更新 Xdesign 插件');
  assert.equal(view().text[0], '0.8.61 → 0.8.62');
});

test('a copy that loads in place of one an update took away shows that update still going on, without opening anything', async () => {
  let snapshot = { ...RUNNING, step: 'removing', steps: ['checking', 'downloading', 'installing', 'removing'], acknowledged: true };
  const { draw, nodes, rpcCalls } = await panel({ feed: { jobs: [], total: 0, truncated: false }, rpcImpl: updateRpc(() => snapshot) });
  draw(VERSIONS_SECTION, { subject: BUNDLE }); await quiet();
  const view = () => pageParts(nodes, draw);
  assert.equal(view().dialog, undefined);
  assert.equal(view().sectionTitle, '正在更新到 0.8.61…');
  const before = rpcCalls.length;
  await view().button('查看进度').props.onClick(); await settled();
  assert.deepEqual(view().steps, [['检查 0.8.61', 'done'], ['下载 0.8.61', 'done'], ['安装 0.8.61', 'done'], ['停止并移除 0.8.60', 'running']]);
  assert.equal(rpcCalls.slice(before).some(call => call.payload.action === 'install'), false, 'a second update does not start while one is running');
});

test('a failed install keeps the reason in its dialog, where the retry installs', async () => {
  const installed = [];
  const failed = { state: 'failed', target: '0.8.61', from: '0.8.60', message: 'Harness 未能安装 0.8.61：ERR_PNPM_FETCH_404；已恢复到 0.8.60', steps: ['checking', 'downloading', 'installing'], current: '0.8.60', latest: '0.8.61', hasUpdate: true, broken: false };
  const { draw, nodes } = await panel({ feed: { jobs: [], total: 0, truncated: false }, rpcImpl: updateRpc(payload => {
    if (payload.action === 'install') { installed.push(payload.version); return { ...RUNNING, step: 'installing', steps: ['checking', 'installing'] }; }
    return failed;
  }) });
  draw(VERSIONS_SECTION, { subject: BUNDLE }); await quiet();
  const view = () => pageParts(nodes, draw);
  assert.equal(view().sectionTitle, '未能更新到 0.8.61');
  assert.equal(view().dialog, undefined);
  // The Host keeps reporting the failure until the next install, so the retry installs instead of checking again.
  await view().button('重试').props.onClick(); await settled();
  assert.equal(view().title, '未能更新到 0.8.61');
  assert.deepEqual(view().steps.map(step => step[1]), ['done', 'done', 'failed']);
  assert.deepEqual(view().foot.map(node => node.children[0]), ['关闭', '重试']);
  await view().foot[1].props.onClick(); await quiet();
  assert.deepEqual(installed, ['0.8.61']);
  assert.equal(view().title, '正在更新到 0.8.61');
});

test('重新检查 asks the registry afresh, while opening the page is content with the cached answer', async () => {
  let current = '0.8.60';
  const { draw, nodes, rpcCalls } = await panel({ feed: { jobs: [], total: 0, truncated: false }, rpcImpl: updateRpc(payload => {
    if (payload.fresh) current = '0.8.61';
    return { state: 'idle', current, latest: current, hasUpdate: false, message: '' };
  }) });
  draw(VERSIONS_SECTION, { subject: BUNDLE }); await quiet();
  const view = () => pageParts(nodes, draw);
  const checks = () => rpcCalls.filter(call => call.endpoint === 'xdesign-commerce/update').map(call => JSON.stringify(call.payload));
  assert.deepEqual(checks(), ['{"action":"check"}']);
  assert.equal(view().sectionTitle, '已是最新版本');
  await view().button('重新检查').props.onClick(); await quiet();
  assert.deepEqual(checks(), ['{"action":"check"}', '{"action":"check","fresh":true}']);
  assert.equal(view().sectionTitle, '已是最新版本');
});

test('under HMR the new copy answers the next poll, and the dialog settles on the outcome without asking for a restart', async () => {
  let current = IDLE;
  const done = restart => ({ state: 'succeeded', target: '0.8.61', from: '0.8.60', restart, acknowledged: true, steps: ['checking'], current: '0.8.61', latest: '0.8.61', hasUpdate: false, message: '' });
  const landed = { state: 'idle', current: '0.8.61', latest: '0.8.61', hasUpdate: false, message: '' };
  const { draw, nodes, intervals } = await panel({ feed: { jobs: [], total: 0, truncated: false }, rpcImpl: updateRpc(payload => payload.action === 'check' ? current : payload.action === 'install' ? RUNNING
    : payload.action === 'ack' ? (current = done(false)) : (current = landed)) });
  draw(VERSIONS_SECTION, { subject: BUNDLE }); await quiet();
  const view = () => pageParts(nodes, draw);
  await view().button('更新').props.onClick(); await quiet();
  await view().foot[1].props.onClick(); await quiet();
  assert.equal(view().title, '正在更新到 0.8.61');
  intervals.filter(interval => interval.fn).at(-1).fn(); await quiet();
  assert.equal(view().title, '已更新到 0.8.61');
  assert.equal(view().text.at(-1), '新版本已经开始运行。');
  await view().foot[0].props.onClick(); await quiet();
  assert.equal(view().dialog, undefined);
  assert.equal(view().sectionTitle, '已是最新版本', 'nothing about the finished update stays on the page');
});

test('when the new version waits for a restart the dialog says so', async () => {
  const landed = acknowledged => ({ state: 'succeeded', target: '0.8.61', from: '0.8.60', restart: true, acknowledged, steps: ['checking', 'downloading', 'installing'], current: '0.8.61', latest: '0.8.61', hasUpdate: false, message: '' });
  let current = IDLE;
  const { draw, nodes, intervals } = await panel({ feed: { jobs: [], total: 0, truncated: false }, rpcImpl: updateRpc(payload => payload.action === 'check' ? current
    : payload.action === 'install' ? RUNNING : payload.action === 'ack' ? (current = landed(true)) : (current = landed(false))) });
  draw(VERSIONS_SECTION, { subject: BUNDLE }); await quiet();
  const view = () => pageParts(nodes, draw);
  await view().button('更新').props.onClick(); await settled();
  await view().foot[1].props.onClick(); await settled();
  intervals.filter(interval => interval.fn).at(-1).fn(); await quiet();
  assert.equal(view().title, '已更新到 0.8.61');
  assert.equal(view().text.at(-1), '已安装 0.8.61，重启 Harness 后生效。');
  await view().foot[0].props.onClick(); await quiet();
  assert.equal(view().dialog, undefined);
  assert.equal(view().sectionTitle, '已是最新版本', 'the restart is asked for in the dialog, once');
});

test('dashboard charts up to twelve recent task durations as dense steps', async () => {
  const feed = feedFixture(Date.now());
  feed.jobs = Array.from({ length: 16 }, (_, index) => ({ ...feed.jobs[index % feed.jobs.length], jobId: `job-${index}`, title: `任务 ${index}`, elapsedSec: 20 + index }));
  const { render, nodes } = await panel({ feed: { ...feed, total: 16 } });
  render(); await settled();
  const tree = render();
  const hits = nodes(tree, 'button').filter(node => node.props.className === 'cf-duration-hit');
  assert.equal(hits.length, 12);
  assert.deepEqual(hits.map(hit => hit.props['aria-label']), Array.from({ length: 12 }, (_, index) => `任务 ${11 - index}，耗时 ${31 - index} 秒`));
  assert.equal(hits[0].props['data-peak'], true, 'the oldest of the shown tasks is the longest in this fixture');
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

test('the header summarises status, finished steps and the last refresh; finished steps show how long they took', async () => {
  const now = Date.now();
  const { render, nodes, control, components } = await panel({ feed: progressFixture(now), detail: progressDetail() });
  render(PROGRESS_TAB); await settled();
  const loading = nodes(render(PROGRESS_TAB), 'div').find(node => node.props.className === 'cfp-skeleton');
  assert.equal(loading?.children.length, 3, 'the detail shows a skeleton instead of a bare loading line');
  await quiet();
  let tree = render(PROGRESS_TAB);
  const pipelineSheet = () => nodes(tree, 'style').map(node => node.children[0]).find(text => /\.cfp-nodes/.test(text));
  const by = cls => nodes(tree, 'span').filter(node => node.props.className === cls).map(node => [node.props['data-tone'], node.children[0]]);
  assert.deepEqual(by('cfp-pill'), [['held', '待确认'], ['active', '进行中']], 'the job status and the selected node state read as pills');
  assert.deepEqual(by('cfp-steps'), [[undefined, '已完成 3/8 步']]);
  assert.equal(by('cfp-fresh')[0][0], 'live'); assert.match(by('cfp-fresh')[0][1], /^更新于 \d\d:\d\d:\d\d$/);
  const head = nodes(tree, 'div').find(node => node.props.className === 'cfp-detail-head');
  assert.equal(head.children[0].children[0], '审批', 'the detail card names the node it belongs to');
  const rows = nodes(tree, 'li').filter(node => node.children[0]?.props.className === 'cfp-node');
  assert.ok(rows[0].props['data-reached'], 'a finished step colours the line to the next one');
  assert.equal(rows[0].children[0].children[2].children[0], '10 秒', 'a finished step shows the time it took');
  assert.equal(rows[0].children[0].children[2].props.title, '本步用时 10 秒');
  assert.equal(rows[0].children[0].children[0].props['data-state'], 'done');
  // The running step uses crisp vector strokes and a smooth blue gradient, without pixel blocks or halo layers.
  assert.deepEqual(rows[4].children[0].children[0].children.map(child => child.tag), ['svg']);
  assert.ok(rows[4].props['data-reached'],'the running step is on the walked path');
  assert.match(rows[4].children[0].children[2].children[0], /^\d+(?::[0-5]\d){1,2}$/, 'numeric timestamps never produce NaN durations');
  assert.doesNotMatch(text(tree), /NaN/);
  assert.match(pipelineSheet(), /\.cfp \.cfp-node\[data-state=active\]\{[^}]*linear-gradient/);
  assert.match(pipelineSheet(), /\.cfp \.cfp-node\[data-state=active\]:after\{[^}]*cfp-breathe 2\.4s ease-in-out/);
  const activeMark = rows[4].children[0].children[0].children[0];
  assert.equal(activeMark.props.className, 'cfp-mark');
  assert.deepEqual(activeMark.children.map(child => child.tag), ['circle', 'path']);
  assert.equal(activeMark.children[1].props.className, 'cfp-spin');
  assert.ok(nodes(tree, 'rect').every(node => !node.props.className?.startsWith('cfp-')), 'no pixel rectangles remain in the progress view');
  assert.doesNotMatch(pipelineSheet(), /cfp-halo|cfp-px|steps\(/);
  assert.match(pipelineSheet(), /--cfp-live:#2f62f3/);
  assert.match(pipelineSheet(), /\.cfp-breathe\{[^}]*cfp-pulse 2s ease-in-out/, 'the tab title dot breathes smoothly too');
  assert.equal(nodes(tree, 'i').filter(node => node.props.className === 'cfp-breathe').length, 0, 'the title dot lives in the title slot, not the body');
  const title = components.get('sidebar.right.pane.tab.title[dsh-xdesign-commerce/progress]')();
  assert.deepEqual(nodes(title, 'i').map(node => node.props.className), ['cfp-breathe'], 'a running job lights the tab title');
  assert.equal(title.props.title, '有任务正在进行');
  control(tree, 'select', '任务').props.onChange({ target: { value: 'job-2' } });
  tree = render(PROGRESS_TAB);
  assert.deepEqual(nodes(tree, 'span').filter(node => node.props.className === 'cfp-pill').map(node => [node.props['data-tone'], node.children[0]]), [['done', '已完成'], ['done', '已完成']]);
  assert.equal(nodes(tree, 'span').find(node => node.props.className === 'cfp-steps').children[0], '已完成 2/2 步', 'skipped steps leave the count');
});

test('a failed refresh keeps the last data and says so; the tool card carries its own styles', async () => {
  const fixture = progressFixture(Date.now());
  let reads = 0;
  const { render, draw, nodes, timers } = await panel({ feed: fixture, rpcImpl: async ({ endpoint }) => {
    if (endpoint !== 'xdesign-commerce/jobs') return { ok: true, value: progressDetail() };
    if (++reads > 1) throw new Error('连接断开');
    return { ok: true, value: fixture };
  } });
  render(PROGRESS_TAB); await quiet();
  // One more poll fails: the last snapshot stays on screen with the state of the connection next to it.
  // A poll that already ran has a cleared callback; the pending one is the last live timer.
  const poll = timers.filter(timer => timer.ms === 1000 && timer.fn).at(-1);
  poll.fn(); await quiet();
  const tree = render(PROGRESS_TAB);
  const fresh = nodes(render(PROGRESS_TAB), 'span').find(node => node.props.className === 'cfp-fresh');
  assert.equal(fresh.props['data-tone'], 'broken'); assert.equal(fresh.children[0], '连接中断 · 自动重试中');
  assert.equal(nodes(tree, 'li').filter(node => node.children[0]?.props.className === 'cfp-node').length, 8, 'the last good data stays');
  const card = draw('tool.call.toolview[xdesign_commerce_status]', { toolName: 'xdesign_commerce_status', callId: 'c1' });
  assert.equal(card.children[0].tag, 'style', 'the tool card is styled even when the progress tab was never opened');
  assert.match(card.children[0].children[0], /\.cfp-tool\{/); assert.match(card.children[0].children[0], /\.cfp-tool-link/);
  assert.equal(card.children.at(-1).children[0], '查看进度');
});

test('the interface language is configurable and localizes the config panel, sidebar entry and progress tab', async () => {
  const fixture = progressFixture(Date.now());
  const { render, draw, nodes, control, state, slotOptions, tabTypes } = await panel({ feed: fixture, rpcImpl: async ({ endpoint }) => ({ ok: true, value: endpoint === 'xdesign-commerce/job' ? progressDetail() : fixture }) });
  const sidebarLabel = () => slotOptions.find(option => option.name === 'sidebar.panellist' && option.id === 'xdesign-commerce').label();
  let tree = render();
  assert.equal(control(tree, 'select', '界面语言').props.value, 'auto');
  const uiLanguages = ['zh', 'zh-TW', 'en', 'ja', 'ko', 'es', 'fr', 'de', 'pt', 'ru', 'it', 'ar', 'hi', 'th', 'vi', 'id', 'tr'];
  const languageNames = ['简体中文', '繁體中文', 'English', '日本語', '한국어', 'Español', 'Français', 'Deutsch', 'Português', 'Русский', 'Italiano', 'العربية', 'हिन्दी', 'ไทย', 'Tiếng Việt', 'Bahasa Indonesia', 'Türkçe'];
  const expectedOptions = [['auto', '跟随 Harness'], ...uiLanguages.map((code, i) => [code, languageNames[i]])];
  assert.deepEqual(nodes(control(tree, 'select', '界面语言'), 'option').map(option => [option.props.value, option.children[0]]), expectedOptions);
  assert.equal(sidebarLabel(), 'Xdesign');
  assert.equal(tabTypes.at(-1).title(), '制作进度');

  control(tree, 'select', '界面语言').props.onChange({ target: { value: 'en' } });
  await nodes(render(), 'form')[0].props.onSubmit({ preventDefault() {} });
  assert.equal(state.value.uiLanguage, 'en');
  await quiet();
  tree = render();
  assert.equal(control(tree, 'select', 'Interface language').props.value, 'en');
  assert.deepEqual(nodes(control(tree, 'select', 'Interface language'), 'option').map(option => [option.props.value, option.children[0]]), [['auto', 'Follow Harness'], ...uiLanguages.map((code, i) => [code, languageNames[i]])]);
  assert.equal(control(tree, 'select', 'Ad language').props.value, 'th-TH');
  assert.equal(control(tree, 'select', 'Ad language').props.title, 'Thai');
  assert.ok(control(tree, 'button', 'Save settings'));
  assert.ok(control(tree, 'select', 'Ad mode'));
  const panelText = JSON.stringify(tree);
  for (const text of ['Creation overview', 'Videos delivered', 'Generation usage', 'Monthly spend']) assert.ok(panelText.includes(text), text);
  assert.deepEqual(nodes(tree, 'div').filter(node => node.props.className === 'cf-group-title').map(node => node.children[0]), ['Interface', 'Creative direction', 'Production preferences', 'Models', 'Product image text']);
  const jobs = nodes(tree, 'li').filter(node => node.props.className === 'cf-job');
  assert.equal(nodes(jobs[0], 'span').find(node => node.props.className === 'cf-job-status').children[0], 'Awaiting approval');
  assert.match(nodes(jobs[0], 'div').find(node => node.props.className === 'cf-job-meta').children[0], /^E-commerce talking · 20s/);
  assert.equal(nodes(jobs[1], 'span').find(node => node.props.className === 'cf-job-status').children[0], 'Done');
  assert.match(nodes(jobs[1], 'div').find(node => node.props.className === 'cf-job-meta').children[0], /^Fashion ad · 10s/);
  assert.equal(sidebarLabel(), 'Xdesign');
  const tab = tabTypes.at(-1);
  assert.equal(tab.title(), 'Production progress');
  assert.equal(tab.guide[0].title(), 'Xdesign production progress');
  assert.equal(tab.guide[0].description(), 'Node-by-node progress from product parsing to delivery, prompts, and QA');
  assert.equal(draw('tool.call.toolview[xdesign_commerce_status]', { toolName: 'xdesign_commerce_status', callId: 'c1' }).children.at(-1).children[0], 'View progress');
  const tabTree = render(PROGRESS_TAB); await quiet();
  const rows = nodes(tabTree, 'li').filter(node => node.children[0]?.props.className === 'cfp-node');
  assert.equal(rows[0].children[0].props['aria-label'], 'Product: Done');
  assert.equal(rows[1].children[0].props['aria-label'], 'References: Not started');
});

test('auto follows the Harness locale while an explicit interface language wins', async () => {
  const auto = await panel({ locale: 'en-US' });
  let tree = auto.render();
  assert.equal(auto.control(tree, 'select', 'Interface language').props.value, 'auto');
  assert.ok(JSON.stringify(tree).includes('Creation overview'));
  auto.state.value.uiLanguage = 'zh';
  tree = auto.render();
  assert.equal(auto.control(tree, 'select', '界面语言').props.value, 'zh');
  assert.ok(JSON.stringify(tree).includes('创作概览'));

  const chinese = await panel({ locale: 'zh-CN' });
  tree = chinese.render();
  assert.equal(chinese.control(tree, 'select', '界面语言').props.value, 'auto');
  assert.ok(JSON.stringify(tree).includes('创作概览'));

  const explicit = await panel({ locale: 'zh-CN' });
  explicit.state.value.uiLanguage = 'en';
  tree = explicit.render();
  assert.equal(explicit.control(tree, 'select', 'Interface language').props.value, 'en');
  assert.ok(JSON.stringify(tree).includes('Creation overview'));
});

test('common interface languages translate the panel, follow regional host locales, and set right-to-left direction', async () => {
  const japanese = await panel({ locale: 'ja-JP' });
  let tree = japanese.render();
  assert.equal(japanese.control(tree, 'select', 'インターフェース言語').props.value, 'auto');
  assert.ok(JSON.stringify(tree).includes('作成の概要'));
  assert.equal(japanese.slotOptions.find(option => option.name === 'sidebar.panellist' && option.id === 'xdesign-commerce').label(), 'Xdesign');

  const german = await panel({ locale: 'zh-CN' });
  german.state.value.uiLanguage = 'de';
  tree = german.render();
  assert.ok(JSON.stringify(tree).includes('Erstellungsübersicht'));
  assert.ok(JSON.stringify(tree).includes('Einstellungen speichern'));
  assert.equal(german.nodes(formOf(german, tree), 'option').filter(option => option.props.value === 'de' && option.children[0] === 'Deutsch').length, 1);

  const arabic = await panel({ locale: 'fr-FR' });
  arabic.state.value.uiLanguage = 'ar';
  tree = arabic.render();
  assert.equal(arabic.nodes(tree, 'form')[0].props.dir, 'rtl');
  assert.ok(JSON.stringify(tree).includes('نظرة عامة على الخلق'));

  const traditional = await panel({ locale: 'zh-TW' });
  tree = traditional.render();
  assert.ok(JSON.stringify(tree).includes('創作概覽'));
  assert.equal(traditional.components.has('plugins.detail.section[xdesign-doc]'), true);
});
function formOf(harness, tree) { return harness.nodes(tree, 'form')[0]; }

test('the plugin detail page renders localized title, banner, markdown and selected language in RTL', async () => {
  const now = Date.now();
  const detail = await panel({
    feed: progressFixture(now),
    rpcImpl: async ({ endpoint, payload }) => {
      if (endpoint === 'xdesign-commerce/detail') return { ok: true, value: {
        language: payload.language, title: 'Xdesign', description: 'Ein Produktlink rein.',
        markdown: '## Installieren\n\nPaket hinzufügen.\n\n| Feld | Wert |\n| --- | --- |\n| `llm*` | Modell |',
        banner: { type: 'image/jpeg', bytes: '/9j/4AAQ' },
      } };
      return { ok: true, value: payload };
    },
  });
  detail.state.value.uiLanguage = 'de';
  const subject = { kind: 'bundle', pkg: { name: 'dsh-xdesign-commerce' } };
  assert.ok(detail.registeredSlots.includes('plugins.detail.section[xdesign-doc]'));
  detail.draw('plugins.detail.section[xdesign-doc]', { subject });
  await quiet();
  const section = detail.draw('plugins.detail.section[xdesign-doc]', { subject });
  assert.equal(section.tag, 'section');
  assert.equal(section.props['data-plugin-doc'], '');
  assert.equal(section.props.dir, 'ltr');
  assert.ok(detail.rpcCalls.some(call => call.endpoint === 'xdesign-commerce/detail' && call.payload?.language === 'de'));
  const image = detail.nodes(section, 'img')[0];
  assert.match(image.props.src, /^data:image\/jpeg;base64,\/9j\/4AAQ$/);
  assert.equal(detail.nodes(section, 'h2')[0].children[0], 'Installieren');
  assert.ok(detail.nodes(section, 'table').length === 1);
  assert.ok(detail.nodes(section, 'code').some(node => node.children[0] === 'llm*'));

  detail.state.value.uiLanguage = 'ar';
  detail.draw('plugins.detail.section[xdesign-doc]', { subject });
  await quiet();
  const rtl = detail.draw('plugins.detail.section[xdesign-doc]', { subject });
  assert.equal(rtl.props.dir, 'rtl');
});

test('the plugin list card and plugin detail header follow the selected UI language', async () => {
  const el = (text = '') => {
    const attrs = {};
    return {
      textContent: text, style: {},
      getAttribute: name => attrs[name] ?? null,
      setAttribute: (name, value) => { attrs[name] = value; },
      hasAttribute: name => Object.prototype.hasOwnProperty.call(attrs, name),
      querySelector: () => null, querySelectorAll: () => [],
    };
  };
  const cardTitle = el('Xdesign');
  const cardDesc = el('给一个商品链接或几张商品图，直接生成短视频：支持 56 种语言');
  cardTitle.setAttribute('aria-label', '打开Xdesign详情');
  cardTitle.setAttribute('aria-describedby', 'desc-1');
  const card = { querySelector: sel => sel === 'button' ? cardTitle : sel === '[class*="cardDesc"]' ? cardDesc : null, querySelectorAll: () => [] };
  const detailTitle = el('Xdesign');
  const detailDesc = el('中文简介');
  const hostMarkdown = el('中文正文');
  const sections = { firstElementChild: hostMarkdown };
  const detailRoot = { querySelector: sel => sel === 'h3' ? detailTitle : sel === '[class*="detailDesc"]' ? detailDesc : sel === '[class*="detailSections"]' ? sections : null };
  const page = {
    addEventListener: () => {}, removeEventListener: () => {},
    getElementById: id => id === 'desc-1' ? cardDesc : null,
    querySelector: sel => sel === '[data-plugin-detail="dsh-xdesign-commerce"]' ? detailRoot : sel === '[data-plugin-package="dsh-xdesign-commerce"]' ? card : null,
    querySelectorAll: () => [],
  };
  const now = Date.now();
  const p = await panel({
    feed: progressFixture(now), dom: page, locale: 'en-US',
    rpcImpl: async ({ endpoint, payload }) => {
      if (endpoint === 'xdesign-commerce/detail') {
        assert.equal(payload.language, 'en');
        return { ok: true, value: { language: 'en', title: 'Xdesign', description: 'Turn a product link into a short sales video.' } };
      }
      return { ok: true, value: progressFixture(now) };
    },
  });
  await quiet();
  assert.equal(cardTitle.textContent, 'Xdesign');
  assert.equal(cardTitle.getAttribute('aria-label'), '打开Xdesign详情');
  assert.equal(cardDesc.textContent, 'Turn a product link into a short sales video.');
  assert.equal(detailTitle.textContent, 'Xdesign');
  assert.equal(detailDesc.textContent, 'Turn a product link into a short sales video.');
  assert.equal(hostMarkdown.style.display, 'none');
  assert.ok(p.rpcCalls.some(call => call.endpoint === 'xdesign-commerce/detail' && call.payload?.language === 'en'));
});

test('long values in the video preset card wrap and the card scrolls instead of clipping', async () => {
  const { render } = await panel({ feed: progressFixture(Date.now()) });
  const tree = render();
  const styles = JSON.stringify(tree);
  assert.ok(styles.includes('grid-template-columns:repeat(auto-fit,minmax(132px,1fr))'));
  assert.ok(styles.includes('.cf-preset-row strong{font-weight:600;color:#2b3140;min-width:0;margin-left:auto;text-align:end;overflow-wrap:anywhere'));
  assert.ok(styles.includes('overflow-y:auto;overflow-x:hidden;padding:18px 20px 20px'));
});

test('the plugin detail page localizes the showcase, versions section and update dialog in English', async () => {
  const now = Date.now();
  const { draw, nodes, state } = await panel({
    feed: progressFixture(now),
    rpcImpl: async ({ endpoint }) => {
      if (endpoint === 'xdesign-commerce/showcase') return { ok: true, value: { bytes: '', type: 'video/mp4' } };
      if (endpoint === 'xdesign-commerce/update') return { ok: true, value: { state: 'idle', current: '0.8.93', hasUpdate: true, latest: '0.8.94', publishedAt: '2026-12-10T00:00:00.000Z', registry: 'https://registry.npmjs.org', checkedAt: new Date(now).toISOString(), newer: [] } };
      return { ok: true, value: progressFixture(now) };
    },
  });
  state.value.uiLanguage = 'en';
  const subject = { kind: 'bundle', pkg: { name: 'dsh-xdesign-commerce' } };
  const showcase = draw('plugins.detail.section[xdesign-showcase]', { subject });
  assert.deepEqual(nodes(showcase, 'div').filter(node => node.props.className === 'cf-show-mode').map(node => node.children[0]), ['E-commerce talking', 'Viral remake', 'Fashion ad']);
  assert.deepEqual(nodes(showcase, 'span').filter(node => node.props.className === 'cf-show-title').map(node => node.children[0]), ['Espresso machine', 'No-rinse shampoo towel', 'Clear drink tote bag', 'LV OnTheGo tote', 'Chandi Bei yellow croaker crisps', 'Cream halter dress', 'Rose-gold watch']);
  assert.deepEqual(nodes(showcase, 'span').filter(node => node.props.className === 'cf-show-meta').map(node => node.children[0]), ['30s', '15s · subtitled', '15s · subtitled', '15s', '20s']);
  assert.deepEqual(nodes(showcase, 'span').filter(node => node.props.className === 'cf-show-tag').map(node => node.children[0]), ['Original', 'Remake', 'Original', 'Remake']);
  assert.equal(nodes(showcase, 'h4')[0].children[0], 'Showcase');
  assert.ok(nodes(showcase, 'span').some(node => node.props.className === 'cf-show-hint' && node.children[0] === 'Hover to play, move away to pause'));
  assert.ok(nodes(showcase, 'button').some(node => node.props.className === 'cf-show-sound' && node.children[0] === 'Sound: on'));
  assert.ok(nodes(showcase, 'div').some(node => node.props.className === 'cf-show-card' && node.props['aria-label'] === 'Hover or focus to play Espresso machine'));

  draw('plugins.detail.section[xdesign-commerce]', { subject });
  await quiet();
  let versions = draw('plugins.detail.section[xdesign-commerce]', { subject });
  assert.ok(nodes(versions, 'button').some(node => node.children.includes('Check again')));
  assert.ok(JSON.stringify(versions).includes('Update available: 0.8.94'));
  const update = nodes(versions, 'button').find(node => node.children.length === 1 && node.children[0] === 'Update');
  assert.ok(update);
  update.props.onClick();
  versions = draw('plugins.detail.section[xdesign-commerce]', { subject });
  assert.ok(JSON.stringify(versions).includes('Update Xdesign plugin'));
  assert.ok(JSON.stringify(versions).includes('Install source'));
  assert.ok(JSON.stringify(versions).includes('The new version (about 480 MB)'));
  assert.ok(nodes(versions, 'button').some(node => node.children[0] === 'Cancel'));
});

test('promote mode exposes source-to-storyboard video workflow and locks inapplicable media settings', async () => {
  const { render, nodes, control, state } = await panel();
  const initial = control(render(), 'select', '广告模式');
  assert.ok(Array.from(initial.children, option => option.props.value).includes('promote'));
  control(render(), 'select', '广告模式').props.onChange({ target: { value: 'promote' } });
  let tree = render();
  const duration = control(tree, 'select', '广告时长');
  assert.equal(duration.props.disabled, false);
  assert.equal(duration.props.value, '30');
  const durationValues = Array.from(duration.children, option => option.props.value);
  assert.equal(durationValues[0], '5');
  assert.equal(durationValues.at(-1), '30');
  assert.equal(control(tree, 'button', '成片字幕').props['aria-checked'], false);
  assert.equal(control(tree, 'button', '成片字幕').props.disabled, true);
  for (const name of ['主播性别', '主播参考图', '精修返修次数', '图片文字翻译', '翻译服务地域']) {
    const field = nodes(tree, 'select').find(node => node.props['aria-label'] === name);
    assert.ok(field, name);
    assert.equal(field.props.disabled, true, name);
  }
  const refine = nodes(tree, 'button').find(node => node.props['aria-label'] === '参考图精修');
  assert.ok(refine);
  assert.equal(refine.props.disabled, true);
  for (const key of ['voice', 'presenter']) {
    const field = nodes(tree, 'textarea').concat(nodes(tree, 'input')).find(node => node.props.id === 'cf-' + key);
    assert.ok(field, key);
    assert.equal(field.props.disabled, true, key);
  }
  const serialized = JSON.stringify(tree);
  assert.match(serialized, /网页推广：在对话中只发送一个公开网页链接/);
  assert.match(serialized, /xdesign-web-promote/);
  assert.match(serialized, /网页推广 · 来源简报 · 创意概念三选一 · 分镜 · 视频生成/);
  control(render(), 'select', '广告时长').props.onChange({ target: { value: '12' } });
  tree = render();
  assert.equal(control(tree, 'select', '广告时长').props.value, '12');
  await nodes(render(), 'form')[0].props.onSubmit({ preventDefault() {} });
  assert.equal(state.value.adMode, 'promote');
  assert.equal(state.value.subtitles, false);
  assert.equal(state.value.durationSec, 12);
});

test('creative direction classifies UI Design and Ad mode, hides ad-only controls in UI mode and persists the choice', async () => {
  const { render, nodes, control, state } = await panel();
  const uiButton = control(render(), 'button', 'UI 设计');
  const adButton = control(render(), 'button', '广告模式');
  assert.equal(uiButton.props['aria-pressed'], false);
  assert.equal(adButton.props['aria-pressed'], true);
  assert.ok(control(render(), 'select', '广告模式'));

  uiButton.props.onClick();
  let tree = render();
  assert.equal(control(tree, 'button', 'UI 设计').props['aria-pressed'], true);
  assert.equal(control(tree, 'button', '广告模式').props['aria-pressed'], false);
  assert.equal(nodes(tree, 'select').some(node => node.props['aria-label'] === '广告模式'), false);
  assert.equal(nodes(tree, 'select').some(node => node.props['aria-label'] === '广告语言'), false);
  assert.ok(JSON.stringify(tree).includes('xdesign_ui_design'));
  assert.ok(JSON.stringify(tree).includes('当前方向 · UI 设计'));
  assert.ok(JSON.stringify(tree).includes('UI 设计'));
  await nodes(render(), 'form')[0].props.onSubmit({ preventDefault() {} });
  assert.equal(state.value.creativeDirection, 'ui');
  assert.match(JSON.stringify(render()), /已保存。接下来在对话中描述 UI 页面或组件需求/);

  control(render(), 'button', '广告模式').props.onClick();
  tree = render();
  assert.equal(control(tree, 'button', '广告模式').props['aria-pressed'], true);
  assert.equal(control(tree, 'button', 'UI 设计').props['aria-pressed'], false);
  assert.ok(control(tree, 'select', '广告模式'));
  assert.ok(control(tree, 'button', '成片字幕'));
  await nodes(render(), 'form')[0].props.onSubmit({ preventDefault() {} });
  assert.equal(state.value.creativeDirection, 'ad');
  assert.equal(state.value.adMode, 'commerce');
});
