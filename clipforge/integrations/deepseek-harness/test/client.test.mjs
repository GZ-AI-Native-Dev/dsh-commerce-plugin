import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { preferenceDefaults } from '../preferences.mjs';

async function panel({ reject = false, writable = true } = {}) {
  let plugin, component, cursor = 0;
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
  };
  vm.runInNewContext(await readFile(new URL('../client.js', import.meta.url), 'utf8'), {
    window: { __ModuleLoader__: { load({ id, factory }) { assert.equal(id, 'dsh-clipforge-commerce'); plugin = factory(name => { assert.equal(name, 'react'); return react; }); } } },
  });
  const ctx = { configForms: { get(id) { assert.equal(id, 'clipforge-commerce'); return scope; } },
    inject(_services, callback) { return callback(ctx); }, layout: { selectPanel() {} }, slots: {
      inject(_name, callback) { return callback(); },
      register(options, render) { if (options.name === 'main') component = render; return () => {}; },
    } };
  plugin.apply(ctx);
  const render = () => { cursor = 0; return component(); };
  const nodes = (tree, tag) => [tree, ...tree.children.filter(c => c && typeof c === 'object').flatMap(c => nodes(c, tag))].filter(n => n.tag === tag);
  return { render, nodes, calls, state };
}
test('Harness panel saves typed select values atomically with a revision fence', async () => {
  const { render, nodes, calls, state } = await panel();
  let tree = render();
  const selects = nodes(tree, 'select');
  assert.equal(selects.length, 10);
  selects[1].props.onChange({ target: { value: 'zh-CN' } });
  tree = render(); nodes(tree, 'select')[3].props.onChange({ target: { value: '20' } });
  tree = render(); nodes(tree, 'select')[4].props.onChange({ target: { value: 'false' } });
  await nodes(render(), 'form')[0].props.onSubmit({ preventDefault() {} });
  assert.equal(calls.length, 1); assert.equal(calls[0].revision, 'rev-1');
  assert.equal(state.value.durationSec, 20); assert.equal(state.value.subtitles, false); assert.equal(state.value.language, 'zh-CN');
  assert.match(JSON.stringify(render()), /已保存/);
});
test('panel never reports a rejected or conflicting save as successful', async () => {
  const { render, nodes } = await panel({ reject: true });
  nodes(render(), 'select')[1].props.onChange({ target: { value: 'en-US' } });
  await nodes(render(), 'form')[0].props.onSubmit({ preventDefault() {} });
  assert.match(JSON.stringify(render()), /保存未成功/);
});
test('read-only Harness connections cannot edit panel controls', async () => {
  const { render, nodes } = await panel({ writable: false });
  assert.equal(nodes(render(), 'fieldset')[0].props.disabled, true);
});

test('every catalog language is selectable, persisted and displayed as the translation target', async () => {
  const catalog = JSON.parse(await readFile(new URL('../languages.json', import.meta.url), 'utf8'));
  const { render, nodes, state } = await panel();
  const choices = nodes(render(), 'select')[1].children;
  assert.deepEqual(Array.from(choices, option => option.props.value), catalog.map(item => item.locale));
  for (const item of catalog) {
    nodes(render(), 'select')[1].props.onChange({ target: { value: item.locale } });
    await nodes(render(), 'form')[0].props.onSubmit({ preventDefault() {} });
    assert.equal(state.value.language, item.locale);
    const target = nodes(render(), 'span').find(node => node.children[0] === '目标语言：');
    assert.equal(target.children[1], item.label);
  }
});

test('fashion selection atomically saves mode, short runtime and clean-frame defaults', async () => {
 const {render,nodes,state}=await panel();
 nodes(render(),'select')[0].props.onChange({target:{value:'fashion'}});
 await nodes(render(),'form')[0].props.onSubmit({preventDefault(){}});
 assert.equal(state.value.adMode,'fashion');assert.equal(state.value.subtitles,false);assert.equal(state.value.durationSec,15);
 assert.match(JSON.stringify(render()),/时尚 · 趣味/);
});

test('all creative controls and model connection fields persist through the panel',async()=>{
 const {render,nodes,state}=await panel();
 for(const [index,value]of [[1,'en-US'],[2,'male'],[3,'18'],[4,'false'],[5,'generate'],[6,'true'],[7,'off'],[8,'off']]){nodes(render(),'select')[index].props.onChange({target:{value}});}
 const setText=(label,value)=>{const field=nodes(render(),'label').find(n=>n.children[0]===label);assert.ok(field,label);field.children.find(n=>n?.tag==='input'||n?.tag==='textarea').props.onChange({target:{value}});};
 for(const [label,value]of [['音色与语速','低沉自然男声'],['主播外观与场景','成年男性，石墙前'],['创意补充','展示真实材质'],['脚本模型名称','script-custom'],['参考图精修模型名称','image-custom'],['视频生成模型名称','video-custom'],['图片翻译模型名称','translation-custom'],['图片与脚本审核模型名称','review-custom']])setText(label,value);
 await nodes(render(),'form')[0].props.onSubmit({preventDefault(){}});
 for(const [key,value]of Object.entries({language:'en-US',presenterGender:'male',durationSec:18,subtitles:false,generationMode:'generate',videoGenerationEnabled:true,imageTranslationMode:'off',referenceSetMode:'off',voice:'低沉自然男声',presenter:'成年男性，石墙前',requirements:'展示真实材质',xcoderModel:'script-custom',imageModel:'image-custom',videoModel:'video-custom',imageTranslationModel:'translation-custom',reviewModel:'review-custom'}))assert.equal(state.value[key],value,key);
});
