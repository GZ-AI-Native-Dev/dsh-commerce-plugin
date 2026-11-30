import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { preferenceDefaults } from '../preferences.mjs';

async function panel({ reject = false, writable = true } = {}) {
  let plugin, component, cursor = 0;
  const registeredSlots=[];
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
    useSyncExternalStore: (_subscribe, get) => get(),
    useState(initial) { const index = cursor++; if (!(index in hooks)) hooks[index] = initial; return [hooks[index], next => { hooks[index] = typeof next === 'function' ? next(hooks[index]) : next; }]; },
    useEffect(effect) { const index = cursor++; if (!(index in hooks)) hooks[index] = effect(); },
    useRef(initial) { const index = cursor++; if (!(index in hooks)) hooks[index] = { current: initial }; return hooks[index]; },
  };
  vm.runInNewContext(await readFile(new URL('../client.js', import.meta.url), 'utf8'), {
    window: { __ModuleLoader__: { load({ id, factory }) { assert.equal(id, 'dsh-clipforge-commerce'); plugin = factory(name => { assert.equal(name, 'react'); return react; }); } } },
    fetch: async () => ({ ok: true, json: async () => ({ templates: [{ id: 't1', title: '项链开箱' }] }) }),
  });
  const ctx = { configForms: { get(id) { assert.equal(id, 'clipforge-commerce'); return scope; } },
    inject(_services, callback) { return callback(ctx); }, layout: { selectPanel() {} }, slots: {
      inject(_name, callback) { return callback(); },
      register(options, render) { registeredSlots.push(options.name); if (options.name === 'main') component = render; return () => {}; },
    } };
  plugin.apply(ctx);
  const render = () => { cursor = 0; return component(); };
  const nodes = (tree, tag) => [tree, ...tree.children.filter(c => c && typeof c === 'object').flatMap(c => nodes(c, tag))].filter(n => n.tag === tag);
  const control = (tree, tag, name) => {
    const node = nodes(tree, tag).find(item => item.props['aria-label'] === name);
    assert.ok(node, name);
    return node;
  };
  return { render, nodes, control, calls, state, registeredSlots };
}
test('plugin manager remains a single native row with only its enable switch',async()=>{
 const {registeredSlots}=await panel();
 assert.ok(registeredSlots.includes('main'));
 assert.ok(registeredSlots.includes('sidebar.panellist'));
 for(const forbidden of ['plugins.item','settings.section','plugins.detail.actions'])assert.ok(!registeredSlots.includes(forbidden),forbidden);
});
test('Harness panel saves typed select values atomically with a revision fence', async () => {
 const { render, nodes, control, calls, state } = await panel();
 let tree = render();
 assert.equal(nodes(tree, 'select').length, 9);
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
 assert.equal(nodes(render(),'select').length,9);
 assert.ok(!nodes(render(),'select').some(node=>node.props['aria-label']==='复刻工作流'));
 assert.equal(control(render(),'button','成片字幕').props['aria-checked'],true);
 control(render(),'select','广告模式').props.onChange({target:{value:'replicate'}});
 let tree=render();
 assert.equal(nodes(tree,'select').length,10);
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
