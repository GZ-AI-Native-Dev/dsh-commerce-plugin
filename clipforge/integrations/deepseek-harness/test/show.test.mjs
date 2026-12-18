import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {CommerceJobs,toolDefinitions} from '../jobs.mjs';import {SHOW,SHOW_TRANSITIONS,coverScale,planShow,renderShowHtml,showInput} from '../transition-show.mjs';
import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';

const template=await readFile(fileURLToPath(new URL('../show-template.html',import.meta.url)),'utf8');
const clip=(seconds=4,extra={})=>({seconds,padLead:0.6,file:`assets/a1.mp4`,label:'',subject:'',sky:false,motion:'low',sticker:null,shards:null,...extra});
const sticker={file:'assets/stk_1.png',x:100,y:300,w:300,h:300,cx:250,cy:450};

test('showInput 校验条数、路径、时长、文案与音频',()=>{
 const videos=['/tmp/a.mp4','/tmp/b.mp4','https://example.com/c.mp4'];
 assert.deepEqual(showInput({showVideos:videos}).showVideos,videos);
 assert.throws(()=>showInput({showVideos:['/tmp/a.mp4']}),/2–9/);
 assert.throws(()=>showInput({showVideos:Array.from({length:10},(_,i)=>`/tmp/${i}.mp4`)}),/2–9/);
 assert.throws(()=>showInput({showVideos:['/tmp/a.mp4','a.mp4']}),/绝对路径/);
 assert.throws(()=>showInput({showVideos:['/tmp/a.mp4','https://user:pw@example.com/b.mp4']}),/公开/);
 assert.throws(()=>showInput({showVideos:videos,showClipSeconds:1}),/2–10/);
 assert.throws(()=>showInput({showVideos:videos,showClipSeconds:'4'}),/2–10/);
 assert.throws(()=>showInput({showVideos:videos,showLabels:['a','b','c','d']}),/文案/);
 assert.throws(()=>showInput({showVideos:videos,showLabels:['字'.repeat(25)]}),/文案/);
 assert.throws(()=>showInput({showVideos:videos,showAudio:'loud'}),/keep 或 mute/);
 assert.deepEqual(showInput({showVideos:videos,showLabels:[' 甲 ','']}),{showVideos:videos,showClipSeconds:4,showLabels:['甲'],showAudio:'keep',showIntro:true,showStyle:'transitions',showCartoons:[]});
});

test('planShow 时长等于片头加各条之和，切点数比条数少一且相邻不重复',()=>{
 for(const n of [2,3,6,9]){
  const plan=planShow(Array.from({length:n},(_,i)=>clip(4,{label:'商品'})));
  assert.equal(plan.transitions.length,n-1);
  assert.equal(plan.clips.length,n);
  assert.ok(Math.abs(plan.duration-(plan.intro+n*4+0.05))<1e-6,'duration '+plan.duration);
  plan.transitions.forEach((t,i)=>{assert.equal(t.at,plan.clips[i].end);if(i)assert.notEqual(t.type,plan.transitions[i-1].type);});
  plan.clips.forEach(c=>assert.ok(c.window.dataDuration>=c.seconds));
 }
 const plan=planShow([clip(2.5),clip(3),clip(2)],{intro:false});
 assert.equal(plan.intro,0);assert.ok(Math.abs(plan.duration-7.55)<1e-6);
});

test('没有贴纸时不安排需要贴纸的转场，贴纸过小时不用 grow',()=>{
 const plain=planShow([clip(),clip(),clip(),clip(),clip(),clip()]);
 assert.ok(plain.transitions.every(t=>!SHOW_TRANSITIONS[t.type].needs.length));
 assert.equal(plain.clips.filter(c=>c.effects.some(e=>e.type==='lift')).length,0);
 assert.equal(plain.effects.filter(e=>['pop','lift','wobble','echo','redglow','arrow'].includes(e.type)).length,0);
 const tiny={...sticker,w:50,h:50};
 const big=planShow([clip(4,{sticker:tiny}),clip(4,{sticker:tiny})]);
 assert.ok(coverScale(big.clips[0].sticker)>SHOW.maxCover);
 assert.ok(big.transitions.every(t=>t.type!=='grow'&&t.type!=='ignite'));
 const large=planShow([clip(4,{sticker:{...sticker,w:3000,h:3000,cx:1500,cy:1800}}),clip(4,{sticker:{...sticker,w:3000,h:3000,cx:1500,cy:1800}})]);
 assert.equal(large.transitions[0].type,'grow');
 const small=planShow([clip(4,{sticker}),clip(4,{sticker:{...sticker,x:300}}),clip(4,{sticker:{...sticker,x:200}})]);
 assert.ok(small.clips[0].effects.some(e=>e.type==='pop'));
 assert.ok(small.clips[0].effects.some(e=>e.type==='lift'));
 assert.ok(small.clips[0].lift);
 assert.ok(small.clips.every(c=>c.effects.some(e=>e.type==='lift')&&c.lift));
 const tight=planShow([clip(4,{sticker}),clip(2.2,{sticker})]);
 assert.equal(tight.clips[1].effects.some(e=>e.type==='lift'),false);
 assert.equal(tight.clips[1].lift,null);
 assert.deepEqual(Object.keys(tight.clips[1].lifted).sort(),['cx','cy','left','right','top']);
});

test('碎片只在带贴纸的切点碎裂且每片一次',()=>{
 const plan=planShow([clip(4,{sticker}),clip(4,{sticker}),clip(4,{sticker}),clip(4,{sticker})]);
 assert.ok(plan.transitions.every(t=>!t.shatter));
 const cut=plan.transitions.findIndex(t=>['panels','dots','slide'].includes(t.type));
 const clips=Array.from({length:4},(_,i)=>clip(4,{sticker}));
 clips[cut].shards={pieces:[{file:'p.png',x:1,y:1,w:2,h:2,cx:2,cy:2}]};
 const shattered=planShow(clips);
 assert.equal(shattered.transitions.filter(t=>t.shatter).length,1);
 assert.equal(shattered.transitions[cut].shatter,true);
});

test('结束语只在末条足够长时出现，且不与片内文案重叠',()=>{
 const short=planShow([clip(4),clip(2)]);
 assert.equal(short.closing,'');
 const long=planShow([clip(4),clip(4)],{language:'en-US'});
 assert.equal(long.closing,'See you next time');
 assert.ok(long.closingAt>long.clips[1].end-2&&long.closingAt<long.clips[1].end);
 long.clips[1].effects.filter(e=>['tag','band'].includes(e.type)).forEach(e=>assert.ok(e.at+1.5<=long.closingAt));
 assert.equal(planShow([clip(4)],{language:'zh-TW'}).closing,'下期見');
 assert.equal(planShow([clip(4),clip(4)]).arrowText,'看这里');
});

test('renderShowHtml 生成可渲染工程：构图根、逐条视频与时间轴注册',()=>{
 const plan=planShow([clip(4,{sticker,label:'精华液'}),clip(4,{label:'面霜'}),clip(4)]);
 const html=renderShowHtml(template,plan);
 assert.match(html,/<main[^>]*data-composition-id="show"/);
 assert.match(html,new RegExp(`data-duration="${plan.duration}"`));
 assert.equal((html.match(/<video id="v\d"/g)||[]).length,3);
 assert.match(html,/window\.__timelines/);
 assert.match(html,/assets\/stk_1\.png/);
 assert.match(html,/精华液/);
 for(const marker of ['/*__SHOW__*/','/*__BURSTS__*/','<!--__SHOTS__-->','<!--__STICKERS__-->','<!--__PANELS__-->','<!--__ECHOES__-->','<!--__TAGS__-->','<!--__INTRO__-->','__DURATION__'])assert.ok(!html.includes(marker),marker);
 assert.throws(()=>renderShowHtml('<html></html>',plan),/缺少/);
 const shots=[...html.matchAll(/id="(s\d+)"/g)].map(m=>m[1]);
 assert.deepEqual(shots,['s2','s1','s0']);
});

async function fixture({renderResult}={}){
 const dir=await mkdtemp(join(tmpdir(),'show-mode-test-'));const calls=[];
 const c={jobsDir:dir,llm:{model:'Xcoder1.0',baseUrl:'https://api.xcodex.vip/v1',apiKey:''},video:{},imageTranslation:{},preferences:{adMode:'commerce',language:'zh-CN',durationSec:30,generationMode:'prepare'}};
 const engine={directory:()=>dir,show:async(cfg,job)=>{calls.push({name:'show',job,cfg});if(job.input.dryRun)return {prepared:true,plan:{},planPath:'/plan.json',projectPath:'/index.html'};return renderResult;},inspectContent:async()=>({issues:[]})};
 const jobs=new CommerceJobs(async()=>c,{engine,publishFile:async()=>({attachmentId:'sha256:'+'a'.repeat(64),name:'show.mp4',bytes:100})});
 return {jobs,c,calls,engine};
}
const wait=async jobs=>{await Promise.all([...jobs.active.values()]);};
const showArgs={requestId:'show-request-1',adMode:'show',showVideos:['/tmp/a.mp4','/tmp/b.mp4','/tmp/c.mp4'],showClipSeconds:3,showLabels:['第一款'],showAudio:'mute',dryRun:true};

test('show 模式不需要商品链接、商品图与模型密钥，dry run 停在 prepared 且不抓商品',async()=>{
 const {jobs,calls,engine}=await fixture();
 engine.ingest=async()=>{throw new Error('show 不应抓商品');};
 await jobs.start(showArgs);await wait(jobs);
 const job=await jobs.status({jobId:showArgs.requestId});
 assert.equal(job.status,'prepared');assert.equal(job.stage,'ready_for_render');
 assert.deepEqual(job.input.showVideos,showArgs.showVideos);assert.equal(job.input.showClipSeconds,3);assert.equal(job.input.showAudio,'mute');assert.equal(job.input.subtitles,false);
 assert.equal(calls.length,1);assert.equal(calls[0].name,'show');
 assert.equal((await jobs.list()).jobs[0].usage.videoSubmissions,0);
 assert.ok(!job.artifact);
});

test('show 渲染后交付成片，质检问题写入 finished_with_issues',async()=>{
 const {jobs,c}=await fixture({renderResult:{videoPath:'/tmp/show-final.mp4',qualityReport:{status:'fail',issues:[{kind:'black',detail:'1.0–1.2s'}]}}});
 c.videoGenerationEnabled=false;
 await jobs.start({...showArgs,requestId:'show-request-2',dryRun:false});await wait(jobs);
 const job=await jobs.status({jobId:'show-request-2'});
 assert.equal(job.status,'done');assert.equal(job.stage,'finished_with_issues');assert.equal(job.videoPath,'/tmp/show-final.mp4');
 assert.ok(job.artifact);assert.equal((await jobs.list()).jobs[0].usage.videoSubmissions,0);
 const {jobs:clean}=await fixture({renderResult:{videoPath:'/tmp/show-final.mp4',qualityReport:{status:'pass',issues:[]}}});
 await clean.start({...showArgs,requestId:'show-request-3',dryRun:false});await wait(clean);
 const ok=await clean.status({jobId:'show-request-3'});assert.equal(ok.stage,'finished');
});

test('show 入参不合法时不创建任务',async()=>{
 const {jobs,calls}=await fixture();
 await assert.rejects(jobs.start({...showArgs,showVideos:['/tmp/a.mp4']}),/2–9/);
 await assert.rejects(jobs.start({...showArgs,showVideos:['/tmp/a.mp4','/tmp/b.mp4'],showClipSeconds:20}),/2–10/);
 assert.equal(calls.length,0);
});

test('其他三种模式仍要求商品链接或商品图',async()=>{
 const {jobs,c}=await fixture();c.llm.apiKey='test-key';
 await assert.rejects(jobs.start({requestId:'commerce-request-1',adMode:'commerce'}),/商品链接或商品图/);
 await assert.rejects(jobs.start({requestId:'commerce-request-2',adMode:'show'}),/2–9/);
 const tool=toolDefinitions(jobs).find(x=>x.name==='clipforge_commerce_create');
 assert.deepEqual(tool.parameters.properties.adMode.enum,['commerce','fashion','replicate','show','promote']);
 assert.ok(tool.parameters.properties.showVideos);
});
